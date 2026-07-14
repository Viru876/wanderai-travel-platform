/**
 * Unit tests for the geminiService parsing and validation logic.
 *
 * These tests target the pure, deterministic parts of the service
 * (`parseResponse` and `validateShape`) without invoking the live Gemini
 * model. They cover:
 *   - parsing clean, fenced, and prose-wrapped JSON payloads,
 *   - rejection of unparseable / invalid payloads with a typed ApiError(502),
 *   - acceptance of a fully-valid itinerary fixture, and
 *   - rejection of itineraries missing required keys or with wrong types.
 *
 * Covers task 5.2 — Requirements 3.2, 3.6.
 */

const { parseResponse, validateShape } = require('../src/services/geminiService');
const ApiError = require('../src/utils/ApiError');

/**
 * Build a fully-valid itinerary object matching the WanderAI schema.
 * `days` controls how many itinerary day entries are generated so tests can
 * exercise the expected-duration check.
 */
function buildValidItinerary(days = 2) {
  const itinerary = [];
  for (let i = 1; i <= days; i += 1) {
    itinerary.push({
      day: i,
      title: `Day ${i}`,
      theme: 'Exploration',
      morning: 'Visit the old town',
      afternoon: 'Museum tour',
      evening: 'Riverside dinner',
      accommodation: 'Central Hotel',
      estimatedDailyBudget: 120,
    });
  }

  return {
    overview: 'A wonderful trip full of culture and cuisine.',
    highlights: ['Old town', 'Local market'],
    bestTimeToVisit: 'Spring',
    localLanguage: 'English',
    currency: 'EUR',
    itinerary,
    cuisine: ['Pasta', 'Gelato'],
    packingList: {
      essentials: ['Passport', 'Wallet'],
      clothing: ['Jacket'],
      electronics: ['Phone charger'],
      documents: ['Booking confirmations'],
    },
    budgetBreakdown: {
      accommodation: 400,
      food: 200,
      transport: 150,
      activities: 100,
      misc: 50,
    },
    travelTips: ['Carry cash for markets'],
    emergencyContacts: ['112'],
  };
}

describe('geminiService.parseResponse', () => {
  test('parses a clean JSON object string', () => {
    const payload = { overview: 'hello', highlights: ['a', 'b'] };
    const raw = JSON.stringify(payload);

    expect(parseResponse(raw)).toEqual(payload);
  });

  test('parses a payload wrapped in ```json fences', () => {
    const payload = { overview: 'fenced', currency: 'INR' };
    const raw = '```json\n' + JSON.stringify(payload) + '\n```';

    expect(parseResponse(raw)).toEqual(payload);
  });

  test('parses JSON with stray prose before and after the object', () => {
    const payload = { overview: 'dirty', highlights: ['x'] };
    const raw =
      'Sure! Here is your itinerary:\n' +
      JSON.stringify(payload) +
      '\nLet me know if you need changes.';

    expect(parseResponse(raw)).toEqual(payload);
  });

  test('throws ApiError 502 when there are no braces / not parseable', () => {
    expect.assertions(3);
    try {
      parseResponse('there is absolutely no json here');
    } catch (err) {
      expect(err).toBeInstanceOf(ApiError);
      expect(err).toBeInstanceOf(Error);
      expect(err.statusCode).toBe(502);
    }
  });

  test('throws ApiError 502 on invalid JSON inside braces', () => {
    expect.assertions(2);
    // Braces exist but the enclosed content is not valid JSON.
    const raw = '{ this is : not, valid json }';
    try {
      parseResponse(raw);
    } catch (err) {
      expect(err).toBeInstanceOf(ApiError);
      expect(err.statusCode).toBe(502);
    }
  });

  test('throws ApiError 502 when input is not a string', () => {
    expect.assertions(2);
    try {
      parseResponse(null);
    } catch (err) {
      expect(err).toBeInstanceOf(ApiError);
      expect(err.statusCode).toBe(502);
    }
  });
});

describe('geminiService.validateShape', () => {
  test('accepts a fully-valid itinerary object', () => {
    const valid = buildValidItinerary(3);
    expect(() => validateShape(valid)).not.toThrow();
    expect(validateShape(valid)).toBe(valid);
  });

  test('throws ApiError 502 when a required top-level key is missing (overview)', () => {
    expect.assertions(2);
    const data = buildValidItinerary();
    delete data.overview;
    try {
      validateShape(data);
    } catch (err) {
      expect(err).toBeInstanceOf(ApiError);
      expect(err.statusCode).toBe(502);
    }
  });

  test('throws ApiError 502 when packingList is missing', () => {
    expect.assertions(2);
    const data = buildValidItinerary();
    delete data.packingList;
    try {
      validateShape(data);
    } catch (err) {
      expect(err).toBeInstanceOf(ApiError);
      expect(err.statusCode).toBe(502);
    }
  });

  test('throws ApiError 502 when an itinerary day is missing a field', () => {
    expect.assertions(2);
    const data = buildValidItinerary();
    delete data.itinerary[0].morning;
    try {
      validateShape(data);
    } catch (err) {
      expect(err).toBeInstanceOf(ApiError);
      expect(err.statusCode).toBe(502);
    }
  });

  test('throws ApiError 502 when estimatedDailyBudget is not a number', () => {
    expect.assertions(2);
    const data = buildValidItinerary();
    data.itinerary[0].estimatedDailyBudget = '120';
    try {
      validateShape(data);
    } catch (err) {
      expect(err).toBeInstanceOf(ApiError);
      expect(err.statusCode).toBe(502);
    }
  });

  test('throws ApiError 502 when expectedDuration does not match itinerary length', () => {
    expect.assertions(2);
    const data = buildValidItinerary(2);
    try {
      // The fixture has 2 days but we assert 5 were expected.
      validateShape(data, 5);
    } catch (err) {
      expect(err).toBeInstanceOf(ApiError);
      expect(err.statusCode).toBe(502);
    }
  });
});
