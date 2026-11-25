const express = require('express');
const { requireAuth } = require('../middleware/auth');
const asyncHandler = require('../utils/asyncHandler');
const { getMe } = require('../controllers/authController');

const router = express.Router();

router.get('/me', requireAuth, asyncHandler(getMe));

module.exports = router;
