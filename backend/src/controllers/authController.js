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
 * `googleAuth` verifies a Google ID token server-side (google-auth-library)
 * and issues the exact same `wanderai_token` session cookie via `sendToken`,
 * so the rest of the app (protected routes, `req.user`) works unchanged
 * regardless of how the user signed in.
 *
 * Satisfies requirements: 1.1, 1.2, 1.3, 1.4, 1.5, 1.6, 1.7, 1.8, 1.9, 1.10, 10.1
 */

'use strict';

const { OAuth2Client } = require('google-auth-library');

const asyncHandler = require('../utils/asyncHandler');
const ApiError = require('../utils/ApiError');
const sendToken = require('../utils/sendToken');
const { getCookieSecurityOptions } = sendToken;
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
      ...getCookieSecurityOptions(),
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

/**
 * POST /api/auth/google
 *
 * Verify a Google ID token (the `credential` produced by the frontend's
 * `<GoogleLogin>` button) server-side, then find-or-create the corresponding
 * account and issue the same `wanderai_token` session cookie normal
 * login/register use, so the rest of the app works unchanged.
 *
 * Lookup order: by `googleId` first, then by `email`. An existing
 * password-based account found by email is linked (its `googleId` is set) so
 * a user who registered with a password can later add Google sign-in without
 * creating a duplicate account. If no account exists at all, one is created
 * with no password (Google-only account).
 *
 * - 400 when `credential` is missing.
 * - 500 when the server has no `GOOGLE_CLIENT_ID` configured.
 * - 401 when the credential fails verification.
 * - 200 with the sanitized user on success (issued via `sendToken`).
 */
exports.googleAuth = asyncHandler(async (req, res) => {
  const { credential } = req.body || {};

  if (!credential) {
    throw new ApiError(400, 'Google credential is required');
  }

  const clientId = process.env.GOOGLE_CLIENT_ID;
  if (!clientId) {
    throw new ApiError(500, 'Google sign-in is not configured on the server');
  }

  const client = new OAuth2Client(clientId);

  let payload;
  try {
    const ticket = await client.verifyIdToken({ idToken: credential, audience: clientId });
    payload = ticket.getPayload();
  } catch (err) {
    throw new ApiError(401, 'Invalid Google credential');
  }

  const { sub: googleId, email, name, picture } = payload || {};

  let user = await User.findOne({ where: { googleId } });

  if (!user) {
    user = await User.findOne({ where: { email } });

    if (user && !user.googleId) {
      // Link the existing password-based account to this Google identity.
      user.googleId = googleId;
      await user.save();
    }
  }

  if (!user) {
    user = await User.create({
      name,
      email,
      googleId,
      avatar: picture,
      password: null,
    });
  }

  sendToken(user, 200, res);
});
