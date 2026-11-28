const jwt = require('jsonwebtoken');
const env = require('../config/env');

/**
 * Sign a JWT with an explicit expiry and pinned HS256 algorithm.
 */
function signAccessToken(userId) {
  return jwt.sign({ sub: userId.toString() }, env.JWT_SECRET, {
    algorithm: 'HS256',
    expiresIn: env.JWT_EXPIRES_IN,
  });
}

module.exports = { signAccessToken };
