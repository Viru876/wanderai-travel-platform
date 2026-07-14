/**
 * geminiService
 *
 * The single owner of every AI concern in the WanderAI backend. Controllers
 * stay thin and delegate here; this module is solely responsible for:
 *   - constructing the strict-JSON itinerary prompt from trip parameters,
 *   - invoking the Google Gemini model (configurable via `GEMINI_MODEL`,
 *     defaulting to `gemini-3.5-flash`),
 *   - defensively parsing the model's raw text response,
 *   - validating the parsed object against the required itinerary schema, and
 *   - translating any SDK/network/parse failure into a typed `ApiError`.
 *
 * The service never returns a partial or corrupt itinerary: on any failure it
 * throws an `ApiError` (502 for unparseable/malformed output, 503 for SDK or
 * network failures) so the central error handler can shape the client response.
 *
 * `parseResponse` and `validateShape` are exported alongside `generateItinerary`
 * so unit and property tests can target the pure parsing/validation logic
 * without invoking the live model.
 *
 * Satisfies requirements: 3.1, 3.2, 3.3, 3.4, 3.5, 3.6, 3.7, 10.2, 10.3
 */

const { GoogleGenerativeAI } = require('@google/generative-ai');
const ApiError = require('../utils/ApiError');

// Initialize the Gemini client from the environment secret and pin the model.
// Reads the key from an environment variable per the security requirements.
// The model name is configurable via GEMINI_MODEL (falling back to a current,
// stable flash model) so a future Gemini model retirement can be handled with
// an environment change instead of a code change.
const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY);
const MODEL_NAME = process.env.GEMINI_MODEL || 'gemini-3.5-flash';
const model = genAI.getGenerativeModel({ model: MODEL_NAME });

/**
 * Build a strict-JSON-only prompt instructing Gemini to return an itinerary
 * that conforms EXACTLY to the WanderAI schema.
 *
 * @param {Object} params - Trip parameters.
 * @param {string} params.destination - Destination city/place.
 * @param {string} [params.country] - Destination country.
 * @param {number} params.duration - Number of days; the itinerary must contain
 *   exactly this many day entries.
 * @param {number|string} [params.budget] - Overall trip budget.
 * @param {string} [params.budgetType] - budget | moderate | luxury.
 * @param {string} [params.travelStyle] - adventure | culture | relaxation | ...
 * @param {string} [params.companions] - solo | couple | family | friends.
 * @param {string} [params.startDate] - Trip start date.
 * @param {string[]|string} [params.interests] - Traveler interests.
 * @returns {string} The fully-formed prompt string.
 */
function buildPrompt(params) {
  const {
    destination,
    country,
    duration,
    budget,
    budgetType,
    travelStyle,
    companions,
    startDate,
    interests,
  } = params || {};

  // Normalize interests into a readable, comma-separated string.
  const interestsText = Array.isArray(interests)
    ? interests.join(', ')
    : interests || 'general sightseeing';

  const locationText = country ? `${destination}, ${country}` : destination;

  return `You are an expert travel planner. Create a detailed ${duration}-day travel itinerary for ${locationText}.

Traveler profile:
- Destination: ${destination}
- Country: ${country || 'N/A'}
- Duration: ${duration} days
- Overall budget: ${budget != null ? budget : 'flexible'}
- Budget type: ${budgetType || 'moderate'}
- Travel style: ${travelStyle || 'balanced'}
- Companions: ${companions || 'solo'}
- Start date: ${startDate || 'flexible'}
- Interests: ${interestsText}

Respond with STRICT JSON ONLY. Do NOT include markdown, code fences, comments, or any prose before or after the JSON. Output a single JSON object matching EXACTLY this schema:
{
  "overview": string,
  "highlights": string[],
  "bestTimeToVisit": string,
  "localLanguage": string,
  "currency": string,
  "itinerary": [
    {
      "day": number,
      "title": string,
      "theme": string,
      "morning": string,
      "afternoon": string,
      "evening": string,
      "accommodation": string,
      "estimatedDailyBudget": number
    }
  ],
  "cuisine": string[],
  "packingList": {
    "essentials": string[],
    "clothing": string[],
    "electronics": string[],
    "documents": string[]
  },
  "budgetBreakdown": {
    "accommodation": number,
    "food": number,
    "transport": number,
    "activities": number,
    "misc": number
  },
  "travelTips": string[],
  "emergencyContacts": string[]
}

Rules:
- The "itinerary" array MUST contain EXACTLY ${duration} day entries, one per day, with "day" numbered from 1 to ${duration}.
- All monetary fields ("estimatedDailyBudget" and every value in "budgetBreakdown") MUST be numbers, not strings.
- Every listed key MUST be present. Return JSON only.`;
}

/**
 * Strip markdown code fences and stray surrounding text from a raw model
 * response, then parse the enclosed JSON object.
 *
 * @param {string} raw - The raw text returned by the model.
 * @returns {Object} The parsed JSON object.
 * @throws {ApiError} 502 when no JSON object braces are found or when the
 *   sliced content is not valid JSON.
 */
function parseResponse(raw) {
  if (typeof raw !== 'string') {
    throw new ApiError(502, 'AI returned an unparseable response');
  }

  // Remove ```json / ``` fences and trim surrounding whitespace.
  const cleaned = raw
    .replace(/```json/gi, '')
    .replace(/```/g, '')
    .trim();

  // Slice from the first "{" to the last "}" to discard any stray prose.
  const start = cleaned.indexOf('{');
  const end = cleaned.lastIndexOf('}');
  if (start === -1 || end === -1 || end < start) {
    throw new ApiError(502, 'AI returned an unparseable response');
  }

  try {
    return JSON.parse(cleaned.slice(start, end + 1));
  } catch (err) {
    throw new ApiError(502, 'AI response was not valid JSON');
  }
}

/**
 * Validate that a parsed object conforms to the required itinerary schema:
 * every required top-level key is present and each array/object field has the
 * correct type. Performs a best-effort check that the itinerary length matches
 * the requested duration.
 *
 * @param {Object} data - The parsed itinerary object.
 * @param {number} [expectedDuration] - Expected number of itinerary day
 *   entries; when provided, a mismatch is treated as malformed output.
 * @returns {Object} The same `data` object when valid.
 * @throws {ApiError} 502 when any required key is missing or of the wrong type.
 */
function validateShape(data, expectedDuration) {
  if (!data || typeof data !== 'object' || Array.isArray(data)) {
    throw new ApiError(502, 'AI returned a malformed itinerary');
  }

  const malformed = (detail) =>
    new ApiError(502, `AI returned a malformed itinerary: ${detail}`);

  const isString = (v) => typeof v === 'string';
  const isStringArray = (v) => Array.isArray(v) && v.every(isString);
  const isPlainObject = (v) =>
    v != null && typeof v === 'object' && !Array.isArray(v);

  // Required top-level string fields.
  for (const key of ['overview', 'bestTimeToVisit', 'localLanguage', 'currency']) {
    if (!isString(data[key])) {
      throw malformed(`"${key}" must be a string`);
    }
  }

  // Required top-level string-array fields.
  for (const key of ['highlights', 'cuisine', 'travelTips', 'emergencyContacts']) {
    if (!isStringArray(data[key])) {
      throw malformed(`"${key}" must be an array of strings`);
    }
  }

  // itinerary: array of day objects with the required fields.
  if (!Array.isArray(data.itinerary) || data.itinerary.length === 0) {
    throw malformed('"itinerary" must be a non-empty array');
  }
  for (const day of data.itinerary) {
    if (!isPlainObject(day)) {
      throw malformed('each itinerary entry must be an object');
    }
    if (typeof day.day !== 'number') {
      throw malformed('itinerary entry "day" must be a number');
    }
    for (const key of [
      'title',
      'theme',
      'morning',
      'afternoon',
      'evening',
      'accommodation',
    ]) {
      if (!isString(day[key])) {
        throw malformed(`itinerary entry "${key}" must be a string`);
      }
    }
    if (typeof day.estimatedDailyBudget !== 'number') {
      throw malformed('itinerary entry "estimatedDailyBudget" must be a number');
    }
  }

  // packingList: object with four required string-array fields.
  if (!isPlainObject(data.packingList)) {
    throw malformed('"packingList" must be an object');
  }
  for (const key of ['essentials', 'clothing', 'electronics', 'documents']) {
    if (!isStringArray(data.packingList[key])) {
      throw malformed(`packingList "${key}" must be an array of strings`);
    }
  }

  // budgetBreakdown: object with five required numeric fields.
  if (!isPlainObject(data.budgetBreakdown)) {
    throw malformed('"budgetBreakdown" must be an object');
  }
  for (const key of ['accommodation', 'food', 'transport', 'activities', 'misc']) {
    if (typeof data.budgetBreakdown[key] !== 'number') {
      throw malformed(`budgetBreakdown "${key}" must be a number`);
    }
  }

  // Best-effort: the itinerary should contain exactly `duration` entries.
  if (
    typeof expectedDuration === 'number' &&
    Number.isFinite(expectedDuration) &&
    expectedDuration > 0 &&
    data.itinerary.length !== expectedDuration
  ) {
    throw malformed(
      `itinerary must contain exactly ${expectedDuration} day entries`
    );
  }

  return data;
}

/**
 * Generate a full travel itinerary via Gemini from the supplied trip
 * parameters. Builds the prompt, invokes the model, parses and validates the
 * response, and returns the validated itinerary object.
 *
 * Never returns a partial object: any parse/validation failure surfaces as an
 * `ApiError(502)`, while SDK/network failures surface as an `ApiError(503)`.
 *
 * @param {Object} params - Trip parameters (see `buildPrompt`).
 * @returns {Promise<Object>} The validated itinerary object.
 * @throws {ApiError} 502 for unparseable/malformed output, 503 for SDK/network
 *   failures.
 */
async function generateItinerary(params) {
  try {
    const result = await model.generateContent(buildPrompt(params));
    const text = result.response.text();
    const data = parseResponse(text);
    validateShape(data, params ? params.duration : undefined);
    return data;
  } catch (err) {
    // Preserve typed, client-safe errors (e.g. parse/validation 502s).
    if (err instanceof ApiError) {
      throw err;
    }
    // Log the real error server-side for debugging before translating it into
    // a client-safe response, so SDK/network failures (e.g. a retired model
    // name) are visible in server logs instead of being silently swallowed.
    console.error(
      '[geminiService] Gemini API call failed:',
      err?.status || err?.statusCode,
      err?.message || err
    );
    // Any SDK/network failure is translated to a 503.
    throw new ApiError(503, 'AI service is temporarily unavailable');
  }
}

module.exports = {
  buildPrompt,
  parseResponse,
  validateShape,
  generateItinerary,
};
