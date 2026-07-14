/**
 * ApiError
 *
 * A typed, HTTP-aware error used throughout the WanderAI backend.
 *
 * Services throw an `ApiError` to signal an expected failure together with the
 * HTTP status code the client should receive (e.g. a 502 when the AI returns an
 * unparseable response, a 404 for an unknown weather location, a 403 for an
 * ownership violation). The central error handler inspects `statusCode` and
 * `isOperational` to shape the JSON response and to decide whether stack traces
 * should be hidden in production.
 *
 * Usage:
 *   throw new ApiError(502, 'AI returned an unparseable response');
 *   throw new ApiError(404, 'Location not found');
 *
 * Satisfies requirements: 3.6, 3.7, 6.4, 6.5, 10.4
 */
class ApiError extends Error {
  /**
   * @param {number} statusCode - HTTP status code associated with the error.
   * @param {string} message - Human-readable, client-safe error message.
   * @param {boolean} [isOperational=true] - `true` for expected/operational
   *   errors that are safe to surface to the client; `false` for unexpected
   *   programming errors.
   */
  constructor(statusCode, message, isOperational = true) {
    super(message);

    // Distinguish this error type from generic Errors in logs and handlers.
    this.name = this.constructor.name;

    this.statusCode = statusCode;
    this.isOperational = isOperational;

    // Capture a clean stack trace that excludes this constructor frame.
    if (typeof Error.captureStackTrace === 'function') {
      Error.captureStackTrace(this, this.constructor);
    }
  }
}

module.exports = ApiError;
