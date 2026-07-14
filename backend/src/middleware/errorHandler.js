/**
 * errorHandler — central Express error-handling middleware.
 *
 * This is the single error exit point for the WanderAI backend. Controllers
 * wrapped in `asyncHandler` forward rejected promises via `next(err)`, and
 * services throw typed `ApiError`s; every one of them lands here. The handler
 * resolves an appropriate HTTP status code and a client-safe message, then
 * responds with a uniform `{ success: false, message }` JSON envelope.
 *
 * It also translates a handful of well-known third-party error shapes into
 * meaningful HTTP responses:
 *   - SequelizeUniqueConstraintError -> 409 (resource already exists)
 *   - SequelizeValidationError       -> 400 (joined validation messages)
 *   - JsonWebTokenError              -> 401 (invalid token)
 *   - TokenExpiredError              -> 401 (session expired)
 *
 * In non-production environments the full error (including stack) is logged to
 * aid debugging. In production, stack traces and internal details are withheld
 * from both the logs' response body to avoid leaking implementation details.
 *
 * Note: this must be registered LAST, after all routes, and must keep the
 * four-argument signature so Express recognizes it as an error handler.
 *
 * Satisfies requirements: 2.5, 2.6, 10.4, 10.5, 11.7
 *
 * @param {Error} err - The error forwarded from a route/middleware.
 * @param {import('express').Request} req - The incoming request.
 * @param {import('express').Response} res - The outgoing response.
 * @param {import('express').NextFunction} next - Express next callback.
 */
// eslint-disable-next-line no-unused-vars
module.exports = (err, req, res, next) => {
  const isProduction = process.env.NODE_ENV === 'production';

  // Start from the error's own hints, falling back to a safe 500 default.
  let statusCode = err.statusCode || 500;
  let message = err.message || 'Internal server error';

  // Translate well-known error shapes into meaningful HTTP responses.
  switch (err.name) {
    case 'SequelizeUniqueConstraintError':
      statusCode = 409;
      message = 'Resource already exists';
      break;

    case 'SequelizeValidationError':
      statusCode = 400;
      message = Array.isArray(err.errors)
        ? err.errors.map((e) => e.message).join(', ')
        : message;
      break;

    case 'JsonWebTokenError':
      statusCode = 401;
      message = 'Invalid token';
      break;

    case 'TokenExpiredError':
      statusCode = 401;
      message = 'Session expired';
      break;

    default:
      break;
  }

  // Log the full error (with stack) outside of production to aid debugging.
  if (!isProduction) {
    // eslint-disable-next-line no-console
    console.error(err);
  }

  // In production, never expose internal details for unexpected 5xx errors.
  if (isProduction && statusCode >= 500) {
    message = 'Internal server error';
  }

  res.status(statusCode).json({ success: false, message });
};
