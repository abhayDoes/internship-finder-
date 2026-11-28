const bcrypt = require('bcryptjs');
const User = require('../models/User');
const AppError = require('../utils/AppError');
const { signAccessToken } = require('../utils/jwt');

const BCRYPT_SALT_ROUNDS = 12;
// Precomputed cost-12 hash used when an email is not found to reduce login timing differences.
const DUMMY_PASSWORD_HASH =
  '$2b$12$qxF090fiR3xh7bT0zmBg2.qLkcnuKUg6/ZrLS41gQE.lJ/5yrLDAC';

/**
 * POST /api/auth/register
 * Creates a new user account with a hashed password and returns a JWT.
 */
async function register(req, res) {
  const { name, email, password } = req.body;

  const existingUser = await User.findOne({ email });
  if (existingUser) {
    throw new AppError('Email is already registered', 409);
  }

  const passwordHash = await bcrypt.hash(password, BCRYPT_SALT_ROUNDS);
  const user = await User.create({ name, email, passwordHash });
  const token = signAccessToken(user._id);

  res.status(201).json({ token, user });
}

/**
 * POST /api/auth/login
 * Authenticates an existing user and returns a JWT.
 */
async function login(req, res) {
  const { email, password } = req.body;

  // Explicitly select passwordHash because the schema marks it select: false.
  const user = await User.findOne({ email }).select('+passwordHash');
  const hashToCompare = user ? user.passwordHash : DUMMY_PASSWORD_HASH;
  const isMatch = await bcrypt.compare(password, hashToCompare);

  if (!user || !isMatch) {
    throw new AppError('Invalid email or password', 401);
  }

  const token = signAccessToken(user._id);

  // Convert via toJSON so passwordHash is stripped before sending the response.
  res.status(200).json({ token, user: user.toJSON() });
}

/**
 * GET /api/users/me
 * Returns the authenticated user's profile (req.user set by requireAuth).
 */
async function getMe(req, res) {
  res.status(200).json({ user: req.user });
}

module.exports = { register, login, getMe };
