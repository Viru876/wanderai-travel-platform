/**
 * Unit tests for weatherService.
 *
 * Covers buildQuery, normalizeCurrent, normalizeForecast, and getWeather
 * (with axios mocked). Validates the normalized shape, the 404 -> ApiError(404)
 * mapping, other failures -> ApiError(503), forecast resilience (empty array on
 * forecast failure), and the 400 rejection when no location is supplied.
 *
 * Validates: Requirements 6.3, 6.4, 6.5, 6.6
 */

jest.mock('axios');

const axios = require('axios');
const ApiError = require('../src/utils/ApiError');
const {
  getWeather,
  buildQuery,
  normalizeCurrent,
  normalizeForecast,
} = require('../src/services/weatherService');

// Sample OpenWeather /weather payload.
const sampleWeather = {
  name: 'Jaipur',
  main: { temp: 27.6, feels_like: 28.4, humidity: 42 },
  weather: [{ main: 'Clear', description: 'clear sky', icon: '01d' }],
  wind: { speed: 3.6 },
};

// Sample OpenWeather /forecast payload with multiple 3-hour steps spanning
// two calendar days.
const sampleForecast = {
  list: [
    { dt_txt: '2024-01-15 09:00:00', main: { temp: 20.2 }, weather: [{ main: 'Clouds', icon: '02d' }] },
    { dt_txt: '2024-01-15 12:00:00', main: { temp: 24.9 }, weather: [{ main: 'Clear', icon: '01d' }] },
    { dt_txt: '2024-01-15 15:00:00', main: { temp: 23.1 }, weather: [{ main: 'Clear', icon: '01d' }] },
    { dt_txt: '2024-01-16 09:00:00', main: { temp: 18.4 }, weather: [{ main: 'Rain', icon: '10d' }] },
    { dt_txt: '2024-01-16 12:00:00', main: { temp: 21.7 }, weather: [{ main: 'Rain', icon: '10d' }] },
  ],
};

beforeEach(() => {
  jest.clearAllMocks();
});

describe('buildQuery', () => {
  it('returns { lat, lon } when both coordinates are provided', () => {
    expect(buildQuery({ lat: 26.9, lon: 75.8 })).toEqual({ lat: 26.9, lon: 75.8 });
  });

  it('prefers coordinates over a city when both are supplied', () => {
    expect(buildQuery({ city: 'Jaipur', lat: 26.9, lon: 75.8 })).toEqual({ lat: 26.9, lon: 75.8 });
  });

  it('returns { q: "City" } for a city only', () => {
    expect(buildQuery({ city: 'Jaipur' })).toEqual({ q: 'Jaipur' });
  });

  it('returns { q: "City,Country" } when a country is provided', () => {
    expect(buildQuery({ city: 'Jaipur', country: 'IN' })).toEqual({ q: 'Jaipur,IN' });
  });

  it('throws ApiError 400 when neither a city nor coordinates are provided', () => {
    expect(() => buildQuery({})).toThrow(ApiError);
    try {
      buildQuery({});
    } catch (err) {
      expect(err.statusCode).toBe(400);
    }
  });

  it('throws ApiError 400 when only one coordinate is provided', () => {
    expect(() => buildQuery({ lat: 26.9 })).toThrow(ApiError);
    try {
      buildQuery({ lat: 26.9 });
    } catch (err) {
      expect(err.statusCode).toBe(400);
    }
  });

  it('treats an empty-string city with no coordinates as missing input (400)', () => {
    expect(() => buildQuery({ city: '' })).toThrow(ApiError);
  });
});

describe('normalizeCurrent', () => {
  it('normalizes a current-weather payload into the compact shape', () => {
    expect(normalizeCurrent(sampleWeather)).toEqual({
      location: 'Jaipur',
      temp: 28, // Math.round(27.6)
      feelsLike: 28, // Math.round(28.4)
      condition: 'Clear',
      description: 'clear sky',
      icon: '01d',
      humidity: 42,
      windSpeed: 3.6,
    });
  });

  it('rounds temperature and feels-like values', () => {
    const result = normalizeCurrent({
      name: 'Test',
      main: { temp: 10.49, feels_like: 10.51, humidity: 50 },
      weather: [{ main: 'Clouds', description: 'overcast', icon: '04d' }],
      wind: { speed: 1 },
    });
    expect(result.temp).toBe(10);
    expect(result.feelsLike).toBe(11);
  });

  it('handles a missing weather array without throwing', () => {
    const result = normalizeCurrent({ name: 'Test', main: { temp: 5, feels_like: 4, humidity: 80 }, wind: {} });
    expect(result.condition).toBeUndefined();
    expect(result.description).toBeUndefined();
    expect(result.icon).toBeUndefined();
    expect(result.location).toBe('Test');
  });
});

describe('normalizeForecast', () => {
  it('collapses 3-hour steps to one entry per calendar day', () => {
    expect(normalizeForecast(sampleForecast)).toEqual([
      { date: '2024-01-15', temp: 20, condition: 'Clouds', icon: '02d' },
      { date: '2024-01-16', temp: 18, condition: 'Rain', icon: '10d' },
    ]);
  });

  it('returns an empty array for missing or malformed data', () => {
    expect(normalizeForecast({})).toEqual([]);
    expect(normalizeForecast({ list: null })).toEqual([]);
    expect(normalizeForecast(undefined)).toEqual([]);
  });
});

describe('getWeather', () => {
  it('returns the normalized shape including a forecast array on success', async () => {
    axios.get
      .mockResolvedValueOnce({ data: sampleWeather })
      .mockResolvedValueOnce({ data: sampleForecast });

    const result = await getWeather({ city: 'Jaipur', country: 'IN' });

    expect(result).toEqual({
      location: 'Jaipur',
      temp: 28,
      feelsLike: 28,
      condition: 'Clear',
      description: 'clear sky',
      icon: '01d',
      humidity: 42,
      windSpeed: 3.6,
      forecast: [
        { date: '2024-01-15', temp: 20, condition: 'Clouds', icon: '02d' },
        { date: '2024-01-16', temp: 18, condition: 'Rain', icon: '10d' },
      ],
    });
    expect(Array.isArray(result.forecast)).toBe(true);
  });

  it('maps a 404 from the weather call to ApiError 404 "Location not found"', async () => {
    axios.get.mockRejectedValueOnce({ response: { status: 404 } });

    await expect(getWeather({ city: 'Nowhereville' })).rejects.toMatchObject({
      statusCode: 404,
      message: 'Location not found',
    });
  });

  it('maps any other weather-call failure to ApiError 503', async () => {
    axios.get.mockRejectedValueOnce(new Error('network down'));

    await expect(getWeather({ city: 'Jaipur' })).rejects.toMatchObject({
      statusCode: 503,
    });
  });

  it('returns current weather with an empty forecast when the forecast call fails', async () => {
    axios.get
      .mockResolvedValueOnce({ data: sampleWeather })
      .mockRejectedValueOnce(new Error('forecast unavailable'));

    const result = await getWeather({ city: 'Jaipur' });

    expect(result.location).toBe('Jaipur');
    expect(result.temp).toBe(28);
    expect(result.forecast).toEqual([]);
  });

  it('throws ApiError 400 when no location inputs are provided', async () => {
    await expect(getWeather({})).rejects.toMatchObject({ statusCode: 400 });
    expect(axios.get).not.toHaveBeenCalled();
  });
});
