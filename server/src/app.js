const fs = require('fs');
const path = require('path');
const express = require('express');
const helmet = require('helmet');
const cors = require('cors');
const morgan = require('morgan');
const mongoose = require('mongoose');
const env = require('./config/env');
const { connectDB } = require('./config/db');
const AppError = require('./utils/AppError');
const authRoutes = require('./routes/authRoutes');
const userRoutes = require('./routes/userRoutes');
const applicationRoutes = require('./routes/applicationRoutes');
const companyRoutes = require('./routes/companyRoutes');
const jobRoutes = require('./routes/jobRoutes');
const { notFoundHandler, errorHandler } = require('./middleware/errorHandler');

const app = express();

// Trust first proxy hop in production / Vercel / EC2 Nginx so rate limiting sees real client IPs
if (env.NODE_ENV === 'production' || process.env.VERCEL) {
  app.set('trust proxy', 1);
}

const allowedOrigins = env.CLIENT_ORIGIN.split(',')
  .map((origin) => origin.trim().replace(/\/+$/, ''))
  .filter(Boolean);

// Security headers (allow HTTPS images for company logos/avatars served from Crustdata/S3)
app.use(
  helmet({
    contentSecurityPolicy: {
      directives: {
        ...helmet.contentSecurityPolicy.getDefaultDirectives(),
        'img-src': ["'self'", 'data:', 'https:'],
      },
    },
  })
);

// Restrict CORS to configured frontend origin(s), ignoring trailing slash differences
app.use(
  cors({
    origin(origin, callback) {
      if (!origin) return callback(null, true);
      const normalized = origin.trim().replace(/\/+$/, '');
      if (allowedOrigins.includes(normalized)) {
        return callback(null, true);
      }
      // On Vercel deployments, allow deployed *.vercel.app frontends and previews cleanly
      if (process.env.VERCEL && /^https:\/\/[^/]+\.vercel\.app$/i.test(normalized)) {
        return callback(null, true);
      }
      return callback(new AppError('Origin not allowed by CORS', 403));
    },
    credentials: true,
  })
);

// HTTP request logging during local development only
if (env.NODE_ENV === 'development') {
  app.use(morgan('dev'));
}

// Parse JSON bodies with a sensible payload limit
app.use(express.json({ limit: '10kb' }));

// Health check endpoint to verify server availability
app.get('/api/health', async (req, res) => {
  if (req.query.checkDb === '1' && env.NODE_ENV !== 'test' && mongoose.connection.readyState !== 1) {
    try {
      await connectDB();
    } catch {
      // Leave dbConnected as false cleanly
    }
  }
  res.status(200).json({
    status: 'ok',
    environment: env.NODE_ENV,
    dbConnected: mongoose.connection.readyState === 1,
    timestamp: new Date().toISOString(),
  });
});

// Ensure MongoDB connection is established on serverless cold starts before hitting DB routes
async function ensureDatabaseConnection(_req, _res, next) {
  if (env.NODE_ENV === 'test' || mongoose.connection.readyState === 1) {
    return next();
  }
  try {
    await connectDB();
    return next();
  } catch (err) {
    const safeReason = (err?.message || 'Unknown error').replace(/:\/\/[^@]+@/g, '://***@');
    return next(
      new AppError(
        `Database connection unavailable (${err?.name || 'Error'}: ${safeReason}). Check MONGO_URI and MongoDB Atlas Network Access (0.0.0.0/0).`,
        503
      )
    );
  }
}

// API routes
app.use('/api/auth', ensureDatabaseConnection, authRoutes);
app.use('/api/users', ensureDatabaseConnection, userRoutes);
app.use('/api/applications', ensureDatabaseConnection, applicationRoutes);
app.use('/api/companies', ensureDatabaseConnection, companyRoutes);
app.use('/api/jobs', ensureDatabaseConnection, jobRoutes);

// In containerized production builds, serve the compiled Vite frontend when present;
// otherwise return a crisp API root payload so "/" never 404s on backend-only deployments.
const publicDir = path.resolve(__dirname, '../public');
if (env.NODE_ENV === 'production' && fs.existsSync(path.join(publicDir, 'index.html'))) {
  app.use(express.static(publicDir));
  app.get('*', (req, res, next) => {
    if (req.path.startsWith('/api')) {
      return next();
    }
    return res.sendFile(path.join(publicDir, 'index.html'));
  });
} else {
  app.get('/', (_req, res) => {
    res.status(200).json({
      status: 'ok',
      service: 'Launchpad API',
      health: '/api/health',
    });
  });
}

// 404 and central error handlers must stay registered after all routes
app.use(notFoundHandler);
app.use(errorHandler);

module.exports = app;
