/**
 * sendToken — single source of truth for issuing an authenticated session.
 *
 * Signs a stateless JWT identifying the user, stores it in the `wanderai_token`
 * httpOnly cookie, and responds with the sanitized user (password excluded).
 * Centralizing this logic keeps every auth flow (register, login) consistent
 * with the platform's security posture (DRY):
 *   - httpOnly cookie mitigates XSS token theft.
 *   - sameSite: 'strict' mitigates CSRF.
 *   - secure only in production so local HTTP development still works.
 *   - 7-day expiry matches the JWT `expiresIn`.
 *
 * Satisfies requirements: 2.1, 2.2, 1.10
 */
const jwt = require('jsonwebtoken');

// Cookie lifetime and JWT expiry kept in sync at 7 days.
const SEVEN_DAYS_MS = 7 * 24 * 60 * 60 * 1000;
const TOKEN_COOKIE_NAME = 'wanderai_token';

/**
 * Produce a copy of the user with the password field removed.
 *
 * Supports both Sequelize model instances (via `toJSON()`) and plain objects,
 * so callers can pass either without leaking the bcrypt hash.
 *
 * @param {object} user - A Sequelize User instance or a plain user object.
 * @returns {object} A shallow copy of the user without the `password` field.
 */
function sanitizeUser(user) {
  // Sequelize instances expose toJSON(); plain objects fall back to a copy.
  const plain = typeof user.toJSON === 'function' ? user.toJSON() : { ...user };
  delete plain.password;
  return plain;
}

/**
 * Sign a session JWT, set the auth cookie, and send the JSON response.
 *
 * @param {object} user - The authenticated user (Sequelize instance or object).
 *   Must expose an `id` used as the JWT subject.
 * @param {number} statusCode - HTTP status code for the response (e.g. 200/201).
 * @param {import('express').Response} res - Express response object.
 * @returns {import('express').Response} The Express response, for chaining/testing.
 */
module.exports = (user, statusCode, res) => {
  const token = jwt.sign({ id: user.id }, process.env.JWT_SECRET, {
    expiresIn: '7d',
  });

  return res
    .status(statusCode)
    .cookie(TOKEN_COOKIE_NAME, token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'strict',
      maxAge: SEVEN_DAYS_MS,
    })
    .json({ success: true, user: sanitizeUser(user) });
};
