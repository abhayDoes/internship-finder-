/**
 * Wraps async Express route handlers so rejected promises
 * automatically flow into the central error-handling middleware.
 */
function asyncHandler(fn) {
  return (req, res, next) => {
    Promise.resolve(fn(req, res, next)).catch(next);
  };
}

module.exports = asyncHandler;
