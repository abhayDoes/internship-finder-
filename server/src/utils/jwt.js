const jwt = require('jsonwebtoken');
const env = require('../config/env');

/**
 * Sign a short- or medium-lived JWT containing the user's MongoDB ID as `sub`.
 */
function signAccessToken(userId) {
  return jwt.sign({ sub: userId.toString() }, env.JWT_SECRET, {
    expiresIn: env.JWT_EXPIRES_IN,
  });
}

module.exports = { signAccessToken };
