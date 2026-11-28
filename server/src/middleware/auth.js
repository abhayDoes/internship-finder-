const jwt = require('jsonwebtoken');
const mongoose = require('mongoose');
const env = require('../config/env');
const User = require('../models/User');
const AppError = require('../utils/AppError');
const asyncHandler = require('../utils/asyncHandler');

/**
 * Protects routes by verifying the Bearer JWT in the Authorization header
 * and loading the corresponding user into req.user.
 */
const requireAuth = asyncHandler(async (req, _res, next) => {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    throw new AppError('Authentication required', 401);
  }

  const token = authHeader.slice('Bearer '.length).trim();
  if (!token) {
    throw new AppError('Authentication required', 401);
  }

  // Pin HS256 to reject alg=none or asymmetric key-confusion tokens
  const payload = jwt.verify(token, env.JWT_SECRET, { algorithms: ['HS256'] });
  if (!payload || !payload.sub || !mongoose.isValidObjectId(payload.sub)) {
    throw new AppError('Invalid authentication token', 401);
  }

  const user = await User.findById(payload.sub);
  if (!user) {
    throw new AppError('User no longer exists', 401);
  }

  req.user = user;
  next();
});

module.exports = { requireAuth };
