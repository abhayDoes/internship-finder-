const env = require('../config/env');
const AppError = require('../utils/AppError');

/**
 * Catches requests to undefined routes and forwards a 404 AppError.
 */
function notFoundHandler(req, _res, next) {
  next(new AppError(`Route not found: ${req.method} ${req.originalUrl}`, 404));
}

/**
 * Central Express error-handling middleware.
 * Normalizes known validation, database, and auth errors into { message, errors? }.
 */
function errorHandler(err, _req, res, _next) {
  let statusCode = err.statusCode || 500;
  let message = err.message || 'Internal server error';
  let errors = err.errors;

  // Zod request/schema validation errors
  if (err.name === 'ZodError') {
    statusCode = 400;
    message = 'Validation failed';
    errors = err.issues.map((issue) => ({
      field: issue.path.join('.'),
      message: issue.message,
    }));
  }

  // Mongoose invalid ObjectId / type cast errors (return 400 instead of 500)
  if (err.name === 'CastError') {
    statusCode = 400;
    message = `Invalid ${err.path || 'resource ID'}`;
    errors = undefined;
  }

  // Mongoose schema validation errors
  if (err.name === 'ValidationError') {
    statusCode = 400;
    message = 'Validation failed';
    errors = Object.values(err.errors || {}).map((item) => ({
      field: item.path,
      message: item.message,
    }));
  }

  // MongoDB duplicate key errors (e.g. duplicate email on registration)
  if (err.code === 11000) {
    statusCode = 409;
    const duplicateFields = Object.keys(err.keyValue || {});
    message =
      duplicateFields.length > 0
        ? `Duplicate value for ${duplicateFields.join(', ')}`
        : 'Resource already exists';
    errors = duplicateFields.map((field) => ({
      field,
      message: `${field} is already in use`,
    }));
  }

  // JWT verification and expiration errors
  if (err.name === 'JsonWebTokenError') {
    statusCode = 401;
    message = 'Invalid authentication token';
    errors = undefined;
  }

  if (err.name === 'TokenExpiredError') {
    statusCode = 401;
    message = 'Authentication token expired';
    errors = undefined;
  }

  // Hide raw internal error details in production for unexpected 500s
  if (statusCode >= 500 && env.NODE_ENV === 'production' && !err.isOperational) {
    message = 'Internal server error';
    errors = undefined;
  }

  if (statusCode >= 500 && env.NODE_ENV !== 'test') {
    console.error(err);
  }

  const payload = { message };
  if (errors && (!Array.isArray(errors) || errors.length > 0)) {
    payload.errors = errors;
  }

  // Never expose stack traces in production (or test responses)
  if (env.NODE_ENV === 'development' && statusCode >= 500 && err.stack) {
    payload.stack = err.stack;
  }

  res.status(statusCode).json(payload);
}

module.exports = { notFoundHandler, errorHandler };
