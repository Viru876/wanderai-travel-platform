/**
 * Property-based tests for the geminiService itinerary parser/validator.
 *
 * Framework: Jest + fast-check (per the design's testing strategy).
 * Module under test: src/services/geminiService.js
 *
 * PROPERTY — AI schema conformance (Requirement 3.6):
 *   For arbitrary model output (arbitrary raw strings and arbitrary JSON-ish
 *   objects), calling `parseResponse` and then `validateShape` MUST either:
 *     (a) return a fully schema-valid Itinerary_Object, OR
 *     (b) throw an `ApiError` with statusCode 502.
 *   It MUST NEVER return a partial/invalid object, and MUST NEVER throw a
 *   non-ApiError. Malformed model output never propagates as a success.
 *
 * **Validates: Requirements 3.6**
 */

const fc = require('fast-check');
const { parseResponse, validateShape } = require('../src/services/geminiService');
const ApiError = require('../src/utils/ApiError');

// ---------------------------------------------------------------------------
// Independent, test-side schema checker.
//
// This mirrors the required Itinerary_Object schema but is written separately
// from the implementation so the property test does not merely re-assert the
// implementation's own logic. Any object returned by validateShape MUST satisfy
// this checker to count as "fully valid".
// ---------------------------------------------------------------------------
const isString = (v) => typeof v === 'string';
const isNumber = (v) => typeof v === 'number';
const isStringArray = (v) => Array.isArray(v) && v.every(isString);
const isPlainObject = (v) => v != null && typeof v === 'object' && !Array.isArray(v);

function isFullyValidItinerary(data) {
  if (!isPlainObject(data)) return false;

  // Required top-level string fields.
  for (const key of ['overview', 'bestTimeToVisit', 'localLanguage', 'currency']) {
    if (!isString(data[key])) return false;
  }

  // Required top-level string-array fields.
  for (const key of ['highlights', 'cuisine', 'travelTips', 'emergencyContacts']) {
    if (!isStringArray(data[key])) return false;
  }

  // itinerary: non-empty array of well-formed day objects.
  if (!Array.isArray(data.itinerary) || data.itinerary.length === 0) return false;
  for (const day of data.itinerary) {
    if (!isPlainObject(day)) return false;
    if (!isNumber(day.day)) return false;
    for (const key of ['title', 'theme', 'morning', 'afternoon', 'evening', 'accommodation']) {
      if (!isString(day[key])) return false;
    }
    if (!isNumber(day.estimatedDailyBudget)) return false;
  }

  // packingList: object with four required string-array fields.
  if (!isPlainObject(data.packingList)) return false;
  for (const key of ['essentials', 'clothing', 'electronics', 'documents']) {
    if (!isStringArray(data.packingList[key])) return false;
  }

  // budgetBreakdown: object with five required numeric fields.
  if (!isPlainObject(data.budgetBreakdown)) return false;
  for (const key of ['accommodation', 'food', 'transport', 'activities', 'misc']) {
    if (!isNumber(data.budgetBreakdown[key])) return false;
  }

  return true;
}

/**
 * Run a single trial: feed `input` through parseResponse -> validateShape and
 * assert the invariant. Structured so that assertion failures are never
 * swallowed by the try/catch that classifies ApiErrors.
 */
function runTrial(input) {
  let result;
  let thrown;
  try {
    result = validateShape(parseResponse(input));
  } catch (err) {
    thrown = err;
  }

  if (thrown !== undefined) {
    // (b) Any failure must surface as an ApiError with statusCode 502 — never
    // a raw TypeError, SyntaxError, or any other non-ApiError.
    expect(thrown).toBeInstanceOf(ApiError);
    expect(thrown.statusCode).toBe(502);
  } else {
    // (a) A returned object must be fully schema-valid — never partial.
    expect(isFullyValidItinerary(result)).toBe(true);
  }
}

// ---------------------------------------------------------------------------
// Generators
// ---------------------------------------------------------------------------

// A generator that builds a fully-valid itinerary object. Random subsets of its
// keys are dropped/corrupted below so the object generator produces a mix of
// valid and invalid payloads.
const dayArb = fc.record({
  day: fc.integer(),
  title: fc.string(),
  theme: fc.string(),
  morning: fc.string(),
  afternoon: fc.string(),
  evening: fc.string(),
  accommodation: fc.string(),
  estimatedDailyBudget: fc.double({ noNaN: true }),
});

const validItineraryArb = fc.record({
  overview: fc.string(),
  highlights: fc.array(fc.string()),
  bestTimeToVisit: fc.string(),
  localLanguage: fc.string(),
  currency: fc.string(),
  itinerary: fc.array(dayArb, { minLength: 1, maxLength: 5 }),
  cuisine: fc.array(fc.string()),
  packingList: fc.record({
    essentials: fc.array(fc.string()),
    clothing: fc.array(fc.string()),
    electronics: fc.array(fc.string()),
    documents: fc.array(fc.string()),
  }),
  budgetBreakdown: fc.record({
    accommodation: fc.double({ noNaN: true }),
    food: fc.double({ noNaN: true }),
    transport: fc.double({ noNaN: true }),
    activities: fc.double({ noNaN: true }),
    misc: fc.double({ noNaN: true }),
  }),
  travelTips: fc.array(fc.string()),
  emergencyContacts: fc.array(fc.string()),
});

const REQUIRED_KEYS = [
  'overview',
  'highlights',
  'bestTimeToVisit',
  'localLanguage',
  'currency',
  'itinerary',
  'cuisine',
  'packingList',
  'budgetBreakdown',
  'travelTips',
  'emergencyContacts',
];

// A generator producing objects with random subsets of the required keys (with
// occasionally corrupted values), which are then JSON.stringify'd. Most will be
// missing keys or have wrong types -> expect ApiError 502; occasionally the full
// set survives with correct types -> expect a valid object.
const partialObjectArb = fc
  .tuple(
    validItineraryArb,
    // Which keys to keep.
    fc.subarray(REQUIRED_KEYS, { minLength: 0, maxLength: REQUIRED_KEYS.length }),
    // Random extra junk values to sometimes overwrite kept keys with wrong types.
    fc.dictionary(
      fc.constantFrom(...REQUIRED_KEYS),
      fc.oneof(fc.integer(), fc.boolean(), fc.constant(null), fc.string())
    )
  )
  .map(([full, keptKeys, corruptions]) => {
    const obj = {};
    for (const key of keptKeys) {
      obj[key] = key in corruptions ? corruptions[key] : full[key];
    }
    return JSON.stringify(obj);
  });

describe('geminiService parser/validator — AI schema conformance property', () => {
  test('parseResponse+validateShape over arbitrary raw strings: valid object OR ApiError(502)', () => {
    fc.assert(
      fc.property(fc.string(), (raw) => {
        runTrial(raw);
      }),
      { numRuns: 300 }
    );
  });

  test('parseResponse+validateShape over random-subset JSON objects: valid object OR ApiError(502)', () => {
    fc.assert(
      fc.property(partialObjectArb, (jsonStr) => {
        runTrial(jsonStr);
      }),
      { numRuns: 300 }
    );
  });

  test('fully-valid itinerary JSON always returns a schema-valid object (pass branch is reachable)', () => {
    fc.assert(
      fc.property(validItineraryArb, (obj) => {
        const result = validateShape(parseResponse(JSON.stringify(obj)));
        expect(isFullyValidItinerary(result)).toBe(true);
      }),
      { numRuns: 100 }
    );
  });
});
