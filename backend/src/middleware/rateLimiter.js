/**
 * rateLimiter — abuse-protection middleware for the WanderAI API.
 *
 * Exposes two express-rate-limit instances that guard the API against abuse and
 * brute-force attacks:
 *
 *   - `generalLimiter` caps overall traffic per client to 100 requests every
 *     15 minutes. It is applied globally under `/api`.
 *   - `authLimiter` applies a stricter 10 requests per 15 minutes to
 *     authentication endpoints (register, login). It uses
 *     `skipSuccessfulRequests: true` so that only failed attempts count toward
 *     the limit — this blunts credential stuffing and brute-force attacks
 *     without penalizing legitimate users who log in successfully.
 *
 * Both limiters return the standardized `RateLimit-*` headers and omit the
 * legacy `X-RateLimit-*` headers, and respond with a JSON body consistent with
 * the rest of the API (`{ success: false, message }`).
 *
 * Satisfies requirements: 11.4, 11.5
 */
const rateLimit = require('express-rate-limit');

// 15 minutes, expressed in milliseconds — shared window for both limiters.
const FIFTEEN_MINUTES = 15 * 60 * 1000;

/**
 * General API limiter: 100 requests per 15 minutes per client.
 * Mounted globally on `/api` to protect all endpoints from excessive traffic.
 */
const generalLimiter = rateLimit({
  windowMs: FIFTEEN_MINUTES,
  max: 100,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    message: 'Too many requests, please try again later.',
  },
});

/**
 * Authentication limiter: 10 requests per 15 minutes per client.
 * Applied to auth operations (register, login). Successful requests are skipped
 * so only failed authentication attempts count toward the limit.
 */
const authLimiter = rateLimit({
  windowMs: FIFTEEN_MINUTES,
  max: 10,
  standardHeaders: true,
  legacyHeaders: false,
  skipSuccessfulRequests: true,
  message: {
    success: false,
    message: 'Too many authentication attempts, please try again later.',
  },
});

module.exports = { generalLimiter, authLimiter };
