/**
 * weatherService
 *
 * The single owner of every OpenWeather concern in the WanderAI backend.
 * Controllers stay thin and delegate here; this module is solely responsible
 * for:
 *   - resolving a location from either a city (+ optional country) or a
 *     latitude/longitude pair,
 *   - fetching the current weather and a 5-day forecast from OpenWeather,
 *   - normalizing both responses into the compact shape the client consumes,
 *     and
 *   - translating any HTTP/network failure into a typed `ApiError`.
 *
 * The service reports an unknown location as `ApiError(404)` and any other
 * upstream failure as `ApiError(503)`; it rejects a request that supplies
 * neither a city nor a coordinate pair with `ApiError(400)`. The forecast call
 * is best-effort: if the current-weather call succeeds but the forecast call
 * fails, the service still returns the current weather with an empty forecast
 * array rather than failing the whole request.
 *
 * `normalizeCurrent` and `normalizeForecast` are exported alongside
 * `getWeather` so unit tests can target the pure normalization logic without
 * hitting the live API.
 *
 * Satisfies requirements: 6.1, 6.2, 6.3, 6.4, 6.5, 6.6, 10.3
 */

const axios = require('axios');
const ApiError = require('../utils/ApiError');

// OpenWeather Current Weather + 5-day/3-hour Forecast API base URL.
const BASE = 'https://api.openweathermap.org/data/2.5';

/**
 * Build the OpenWeather query fragment from the supplied location inputs.
 *
 * Prefers explicit coordinates when both `lat` and `lon` are present; otherwise
 * falls back to a `q` city query, appending the country code when provided.
 *
 * @param {Object} params - Location inputs.
 * @param {string} [params.city] - City name.
 * @param {string} [params.country] - Optional ISO country code / name.
 * @param {number|string} [params.lat] - Latitude.
 * @param {number|string} [params.lon] - Longitude.
 * @returns {Object} An object with either `{ lat, lon }` or `{ q }`.
 * @throws {ApiError} 400 when neither a city nor a lat/lon pair is provided.
 */
function buildQuery({ city, country, lat, lon } = {}) {
  const hasCoords = lat != null && lat !== '' && lon != null && lon !== '';
  if (hasCoords) {
    return { lat, lon };
  }

  if (city) {
    return { q: `${city}${country ? ',' + country : ''}` };
  }

  throw new ApiError(400, 'A city or coordinates are required');
}

/**
 * Normalize a raw OpenWeather current-weather payload into the compact shape
 * the client consumes.
 *
 * @param {Object} data - The raw OpenWeather `/weather` response body.
 * @returns {Object} Normalized current-weather object.
 */
function normalizeCurrent(data) {
  const main = data.main || {};
  const wind = data.wind || {};
  const weather = Array.isArray(data.weather) ? data.weather[0] : undefined;

  return {
    location: data.name,
    temp: Math.round(main.temp),
    feelsLike: Math.round(main.feels_like),
    condition: weather?.main,
    description: weather?.description,
    icon: weather?.icon,
    humidity: main.humidity,
    windSpeed: wind.speed,
  };
}

/**
 * Normalize a raw OpenWeather 5-day/3-hour forecast payload into a compact
 * daily summary. The forecast list contains 3-hour steps; this collapses them
 * to one representative entry per calendar day.
 *
 * @param {Object} data - The raw OpenWeather `/forecast` response body.
 * @returns {Array<{date: string, temp: number, condition: string, icon: string}>}
 *   A compact per-day forecast array (empty when no usable data is present).
 */
function normalizeForecast(data) {
  const list = Array.isArray(data?.list) ? data.list : [];
  const seen = new Set();
  const daily = [];

  for (const entry of list) {
    // `dt_txt` looks like "2024-01-15 12:00:00"; take the date portion.
    const date = typeof entry.dt_txt === 'string' ? entry.dt_txt.split(' ')[0] : undefined;
    if (!date || seen.has(date)) {
      continue;
    }
    seen.add(date);

    const main = entry.main || {};
    const weather = Array.isArray(entry.weather) ? entry.weather[0] : undefined;

    daily.push({
      date,
      temp: Math.round(main.temp),
      condition: weather?.main,
      icon: weather?.icon,
    });
  }

  return daily;
}

/**
 * Fetch and normalize the current weather plus a 5-day forecast for a location.
 *
 * @param {Object} params - Location inputs.
 * @param {string} [params.city] - City name.
 * @param {string} [params.country] - Optional country code / name.
 * @param {number|string} [params.lat] - Latitude.
 * @param {number|string} [params.lon] - Longitude.
 * @returns {Promise<Object>} Normalized current weather with a `forecast` array.
 * @throws {ApiError} 400 when no location is provided, 404 for an unknown
 *   location, 503 for any other upstream failure.
 */
async function getWeather({ city, country, lat, lon } = {}) {
  const query = buildQuery({ city, country, lat, lon });

  const params = {
    ...query,
    appid: process.env.OPENWEATHER_API_KEY,
    units: 'metric',
  };

  let current;
  try {
    const { data } = await axios.get(`${BASE}/weather`, { params });
    current = normalizeCurrent(data);
  } catch (err) {
    if (err instanceof ApiError) {
      throw err;
    }
    if (err?.response?.status === 404) {
      throw new ApiError(404, 'Location not found');
    }
    throw new ApiError(503, 'Weather service is temporarily unavailable');
  }

  // The forecast is best-effort: a failure here must not sink the whole
  // request when the current weather already succeeded.
  let forecast = [];
  try {
    const { data } = await axios.get(`${BASE}/forecast`, { params });
    forecast = normalizeForecast(data);
  } catch (err) {
    forecast = [];
  }

  return { ...current, forecast };
}

module.exports = {
  getWeather,
  buildQuery,
  normalizeCurrent,
  normalizeForecast,
};
