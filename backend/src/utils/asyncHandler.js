/**
 * asyncHandler — higher-order wrapper for async Express route handlers.
 *
 * Wraps an async controller `(req, res, next)` so that any rejected promise is
 * forwarded to `next(err)`, letting the central errorHandler middleware handle
 * it. This removes repetitive try/catch blocks from every controller (DRY).
 */
module.exports = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);
