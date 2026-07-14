/**
 * sendToken — single source of truth for issuing an authenticated session.
 *
 * Signs a stateless JWT identifying the user, stores it in the `wanderai_token`
 * httpOnly cookie, and responds with the sanitized user (password excluded).
 * Centralizing this logic keeps every auth flow (register, login, Google
 * sign-in) consistent with the platform's security posture (DRY):
 *   - httpOnly cookie mitigates XSS token theft.
 *   - In production the frontend and backend live on different Render
 *     subdomains (different sites per browser same-site rules), so the cookie
 *     must be `sameSite: 'none'` + `secure: true` — the only combination
 *     browsers will actually send cross-site. Outside production (local dev,
 *     same-origin via the Vite proxy) `sameSite: 'lax'` + `secure: false`
 *     keeps the cookie working over plain HTTP on localhost.
 *   - 7-day expiry matches the JWT `expiresIn`.
 *
 * Satisfies requirements: 2.1, 2.2, 1.10
 */
const jwt = require('jsonwebtoken');

// Cookie lifetime and JWT expiry kept in sync at 7 days.
const SEVEN_DAYS_MS = 7 * 24 * 60 * 60 * 1000;
const TOKEN_COOKIE_NAME = 'wanderai_token';

/**
 * Compute the `sameSite`/`secure` cookie option pair for the current
 * environment. Cross-site deployments (production) require `sameSite: 'none'`
 * paired with `secure: true`; browsers reject `sameSite: 'none'` cookies that
 * aren't marked secure. Non-production keeps `sameSite: 'lax'` and
 * `secure: false` so the cookie still works over plain HTTP on localhost.
 *
 * @returns {{ sameSite: 'none'|'lax', secure: boolean }}
 */
function getCookieSecurityOptions() {
  const isProduction = process.env.NODE_ENV === 'production';
  return {
    sameSite: isProduction ? 'none' : 'lax',
    secure: isProduction,
  };
}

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
      ...getCookieSecurityOptions(),
      maxAge: SEVEN_DAYS_MS,
    })
    .json({ success: true, user: sanitizeUser(user) });
};

module.exports.getCookieSecurityOptions = getCookieSecurityOptions;
