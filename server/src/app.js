const fs = require('fs');
const path = require('path');
const express = require('express');
const helmet = require('helmet');
const cors = require('cors');
const morgan = require('morgan');
const env = require('./config/env');
const authRoutes = require('./routes/authRoutes');
const userRoutes = require('./routes/userRoutes');
const applicationRoutes = require('./routes/applicationRoutes');
const companyRoutes = require('./routes/companyRoutes');
const jobRoutes = require('./routes/jobRoutes');
const { notFoundHandler, errorHandler } = require('./middleware/errorHandler');

const app = express();

// Trust first proxy hop in production (e.g. Render/Railway/Nginx) so rate limiting sees real client IPs
if (env.NODE_ENV === 'production') {
  app.set('trust proxy', 1);
}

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

// Restrict CORS strictly to the configured frontend origin
app.use(
  cors({
    origin: env.CLIENT_ORIGIN,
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
app.get('/api/health', (_req, res) => {
  res.status(200).json({
    status: 'ok',
    environment: env.NODE_ENV,
    timestamp: new Date().toISOString(),
  });
});

// API routes
app.use('/api/auth', authRoutes);
app.use('/api/users', userRoutes);
app.use('/api/applications', applicationRoutes);
app.use('/api/companies', companyRoutes);
app.use('/api/jobs', jobRoutes);

// In containerized production builds, serve the compiled Vite frontend when present
const publicDir = path.resolve(__dirname, '../public');
if (env.NODE_ENV === 'production' && fs.existsSync(path.join(publicDir, 'index.html'))) {
  app.use(express.static(publicDir));
  app.get('*', (req, res, next) => {
    if (req.path.startsWith('/api')) {
      return next();
    }
    return res.sendFile(path.join(publicDir, 'index.html'));
  });
}

// 404 and central error handlers must stay registered after all routes
app.use(notFoundHandler);
app.use(errorHandler);

module.exports = app;
