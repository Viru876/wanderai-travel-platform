/**
 * aiController
 *
 * A thin HTTP boundary for AI-powered itinerary generation. This controller
 * contains NO business logic: it validates only the shape of the incoming
 * request, delegates all prompt construction, model invocation, parsing, and
 * error translation to `geminiService`, and shapes the successful response.
 *
 * Satisfies requirements: 3.8, 10.1
 */

const asyncHandler = require('../utils/asyncHandler');
const ApiError = require('../utils/ApiError');
const geminiService = require('../services/geminiService');

/**
 * POST /api/ai/generate
 *
 * Validate that the request body carries a non-empty `destination` and a
 * positive integer `duration`, then delegate to the service to produce a
 * validated itinerary. Responds `200` with `{ success, data }`.
 *
 * @throws {ApiError} 400 when `destination` or `duration` is missing/invalid.
 */
const generate = asyncHandler(async (req, res) => {
  const { destination, duration } = req.body || {};

  const hasDestination =
    typeof destination === 'string' && destination.trim().length > 0;
  const hasDuration =
    typeof duration === 'number' &&
    Number.isInteger(duration) &&
    duration > 0;

  if (!hasDestination || !hasDuration) {
    throw new ApiError(400, 'destination and a positive duration are required');
  }

  const itinerary = await geminiService.generateItinerary(req.body);

  res.status(200).json({ success: true, data: itinerary });
});

module.exports = { generate };
