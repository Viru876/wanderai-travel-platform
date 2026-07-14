/**
 * WanderAI — Authentication Middleware
 * Plan Smarter. Travel Better. Powered by AI.
 *
 * Verifies the stateless session carried by the `wanderai_token` httpOnly
 * cookie and attaches the resolved user to `req.user` for downstream handlers.
 *
 * Behavior:
 *   - Missing cookie            -> ApiError(401, 'Not authenticated')
 *   - Malformed/expired token   -> the jsonwebtoken error propagates to the
 *                                  central errorHandler, which maps
 *                                  JsonWebTokenError/TokenExpiredError to 401.
 *   - Valid token, no such user -> ApiError(401, 'Not authenticated')
 *   - Valid token, user found   -> req.user is set and next() is called.
 *
 * A user is never attached to the request when authentication fails. The
 * handler is wrapped with asyncHandler so any thrown/rejected error is
 * forwarded to the central errorHandler as the single error exit point.
 *
 * Satisfies requirements: 2.3, 2.4
 */

'use strict';

const jwt = require('jsonwebtoken');
const asyncHandler = require('../utils/asyncHandler');
const ApiError = require('../utils/ApiError');
const { User } = require('../models');

/** Name of the httpOnly cookie that carries the signed session JWT. */
const TOKEN_COOKIE_NAME = 'wanderai_token';

/**
 * Express middleware that authenticates the request from the session cookie.
 *
 * @param {import('express').Request} req - Incoming request; expects cookies to
 *   be parsed (cookie-parser) so `req.cookies` is available.
 * @param {import('express').Response} res - Express response object.
 * @param {import('express').NextFunction} next - Continuation callback.
 */
module.exports = asyncHandler(async (req, res, next) => {
  const token = req.cookies?.[TOKEN_COOKIE_NAME];

  // No cookie means the request is unauthenticated; never attach a user.
  if (!token) {
    throw new ApiError(401, 'Not authenticated');
  }

  // An invalid or expired token throws here; the error propagates to the
  // central errorHandler which translates it into the correct 401 response.
  const decoded = jwt.verify(token, process.env.JWT_SECRET);

  // Resolve the user by the id embedded in the token. The User model's toJSON
  // already excludes the password, so the attached user is safe to serialize.
  const user = await User.findByPk(decoded.id);

  // A valid token for a user that no longer exists must not authenticate.
  if (!user) {
    throw new ApiError(401, 'Not authenticated');
  }

  req.user = user;
  next();
});
