/**
 * weatherController
 *
 * A thin HTTP adapter over `weatherService`. Its only responsibilities are to
 * read the location inputs off the request, apply a lightweight presence check,
 * delegate to the service, and shape the success response. All weather-specific
 * logic (location resolution, upstream calls, normalization, error typing)
 * lives in the service, keeping this controller free of business rules.
 *
 * Satisfies requirements: 6.1, 6.2, 6.6, 10.1
 */

const asyncHandler = require('../utils/asyncHandler');
const ApiError = require('../utils/ApiError');
const weatherService = require('../services/weatherService');

/**
 * GET current weather + forecast for a location.
 *
 * Accepts either a `city` (with optional `country`) or a `lat`/`lon` pair via
 * the query string. Validates that at least one usable location form is
 * present before delegating; the service enforces the same rule as a safety
 * net.
 *
 * @route GET /api/weather
 */
const getWeather = asyncHandler(async (req, res) => {
  const { city, country, lat, lon } = req.query;

  const hasCoords = lat != null && lat !== '' && lon != null && lon !== '';
  if (!city && !hasCoords) {
    throw new ApiError(400, 'A city or coordinates are required');
  }

  const data = await weatherService.getWeather({ city, country, lat, lon });

  res.status(200).json({ success: true, data });
});

module.exports = { getWeather };
