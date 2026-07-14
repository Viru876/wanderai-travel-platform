/**
 * WanderAI — Auth Controller
 * Plan Smarter. Travel Better. Powered by AI.
 *
 * Thin HTTP controllers for authentication and profile management. Each handler
 * only validates request shape, delegates persistence to the `User` model, and
 * shapes the response (issuing the session via `sendToken` where appropriate).
 * All business rules that go beyond simple presence/length validation live in
 * the model layer (password hashing, email format, uniqueness, bio length),
 * keeping controllers free of business logic per the layered architecture.
 *
 * Every handler is wrapped with `asyncHandler`, so any thrown `ApiError` or
 * rejected promise is forwarded to the central `errorHandler` — the single
 * error exit point. The Sequelize model's `toJSON` override and `sendToken`
 * both strip the password, so it never appears in any response body.
 *
 * Satisfies requirements: 1.1, 1.2, 1.3, 1.4, 1.5, 1.6, 1.7, 1.8, 1.9, 1.10, 10.1
 */

'use strict';

const asyncHandler = require('../utils/asyncHandler');
const ApiError = require('../utils/ApiError');
const sendToken = require('../utils/sendToken');
const { User } = require('../models');

/** Name of the httpOnly cookie that carries the signed session JWT. */
const TOKEN_COOKIE_NAME = 'wanderai_token';

/** Maximum allowed length of a user bio (mirrors the model constraint). */
const MAX_BIO_LENGTH = 200;

/**
 * POST /api/auth/register
 *
 * Create a new account, issue a session cookie, and return the created user
 * without the password field.
 *
 * - 400 when name, email, or password is missing.
 * - 409 when the email is already registered.
 * - 201 with the sanitized user on success.
 *
 * The model's `isEmail` validator and unique constraint provide defense in
 * depth: a SequelizeValidationError/UniqueConstraintError raised by `create`
 * is translated by the central errorHandler to 400/409 respectively.
 */
exports.register = asyncHandler(async (req, res) => {
  const { name, email, password } = req.body || {};

  if (!name || !email || !password) {
    throw new ApiError(400, 'Name, email, and password are required');
  }

  const existing = await User.findOne({ where: { email } });
  if (existing) {
    throw new ApiError(409, 'Email already registered');
  }

  // Password hashing is handled by the model's beforeSave hook.
  const user = await User.create({ name, email, password });

  sendToken(user, 201, res);
});

/**
 * POST /api/auth/login
 *
 * Verify credentials, issue a session cookie, and return the authenticated user
 * without the password field.
 *
 * - 400 when email or password is missing.
 * - 401 with a generic message when the email is unknown or the password does
 *   not match (the same message either way, to avoid leaking which is wrong).
 * - 200 with the sanitized user on success.
 */
exports.login = asyncHandler(async (req, res) => {
  const { email, password } = req.body || {};

  if (!email || !password) {
    throw new ApiError(400, 'Email and password are required');
  }

  const user = await User.findOne({ where: { email } });

  // Use the same generic error for "no such user" and "wrong password" so the
  // response never reveals whether the email exists.
  if (!user || !(await user.comparePassword(password))) {
    throw new ApiError(401, 'Invalid email or password');
  }

  sendToken(user, 200, res);
});

/**
 * POST /api/auth/logout
 *
 * Clear the `wanderai_token` cookie regardless of authentication state. The
 * cookie options mirror those used when the cookie was set so the browser
 * reliably removes it.
 *
 * - 200 with a confirmation payload.
 */
exports.logout = asyncHandler(async (req, res) => {
  res
    .clearCookie(TOKEN_COOKIE_NAME, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'strict',
    })
    .status(200)
    .json({ success: true, message: 'Logged out' });
});

/**
 * GET /api/auth/me
 *
 * Return the currently authenticated user (attached to `req.user` by the auth
 * middleware). The model's `toJSON` override excludes the password.
 *
 * - 200 with the current user.
 */
exports.me = asyncHandler(async (req, res) => {
  res.status(200).json({ success: true, user: req.user });
});

/**
 * PUT /api/auth/profile
 *
 * Update the authenticated user's name, bio, and avatar, then return the
 * updated user without the password field. Only provided fields are changed.
 *
 * - 400 when bio exceeds the maximum length (the model also enforces this).
 * - 200 with the updated user on success.
 */
exports.updateProfile = asyncHandler(async (req, res) => {
  const { name, bio, avatar } = req.body || {};

  if (typeof bio === 'string' && bio.length > MAX_BIO_LENGTH) {
    throw new ApiError(400, `Bio must be ${MAX_BIO_LENGTH} characters or fewer`);
  }

  const user = req.user;

  if (name !== undefined) user.name = name;
  if (bio !== undefined) user.bio = bio;
  if (avatar !== undefined) user.avatar = avatar;

  await user.save();

  res.status(200).json({ success: true, user });
});
