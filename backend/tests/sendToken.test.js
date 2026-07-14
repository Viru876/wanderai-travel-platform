/**
 * Unit tests for utils/sendToken.
 *
 * Verifies the single source of truth for issuing an authenticated session:
 *   - the correct HTTP status code is used
 *   - the `wanderai_token` cookie is set with the required security flags
 *     (httpOnly, 7-day maxAge)
 *   - the `sameSite`/`secure` pair is environment-dependent: production uses
 *     `sameSite: 'none'` + `secure: true` (required for the cross-site
 *     frontend/backend deployment on separate Render subdomains), while
 *     non-production uses `sameSite: 'lax'` + `secure: false` (so it still
 *     works over plain HTTP on localhost)
 *   - the response body excludes the password and reports success
 *   - the signed JWT decodes to a payload carrying the user's id
 *
 * Validates: Requirements 2.1, 2.2, 1.10
 */
const jwt = require('jsonwebtoken');
const sendToken = require('../src/utils/sendToken');

const SEVEN_DAYS_MS = 7 * 24 * 60 * 60 * 1000;
const TEST_JWT_SECRET = 'test-jwt-secret-value';

/**
 * Build a mock Express `res` whose status/cookie/json methods are chainable
 * jest mocks (each returns the same res, mirroring Express behavior).
 */
function createMockRes() {
  const res = {};
  res.status = jest.fn().mockReturnValue(res);
  res.cookie = jest.fn().mockReturnValue(res);
  res.json = jest.fn().mockReturnValue(res);
  return res;
}

function sampleUser() {
  return {
    id: 'user-123',
    name: 'Virendra Singh',
    email: 'traveler@example.com',
    password: 'super-secret-hash',
    bio: 'Exploring the world.',
  };
}

describe('sendToken', () => {
  const originalEnv = process.env;

  beforeEach(() => {
    // Fresh copy of env for each test so NODE_ENV toggling is isolated.
    process.env = { ...originalEnv, JWT_SECRET: TEST_JWT_SECRET };
  });

  afterEach(() => {
    process.env = originalEnv;
    jest.clearAllMocks();
  });

  it('responds with the provided status code', () => {
    const res = createMockRes();
    sendToken(sampleUser(), 201, res);

    expect(res.status).toHaveBeenCalledWith(201);
  });

  it('sets the wanderai_token cookie with a string token and the required options', () => {
    const res = createMockRes();
    sendToken(sampleUser(), 200, res);

    expect(res.cookie).toHaveBeenCalledTimes(1);
    const [cookieName, token, options] = res.cookie.mock.calls[0];

    expect(cookieName).toBe('wanderai_token');
    expect(typeof token).toBe('string');
    expect(token.length).toBeGreaterThan(0);
    expect(options).toMatchObject({
      httpOnly: true,
      maxAge: SEVEN_DAYS_MS,
    });
  });

  it('uses sameSite: lax and secure: false outside production', () => {
    process.env.NODE_ENV = 'development';
    const res = createMockRes();
    sendToken(sampleUser(), 200, res);

    const [, , options] = res.cookie.mock.calls[0];
    expect(options.sameSite).toBe('lax');
    expect(options.secure).toBe(false);
  });

  it('uses sameSite: none and secure: true in production (required for cross-site cookies)', () => {
    process.env.NODE_ENV = 'production';
    const res = createMockRes();
    sendToken(sampleUser(), 200, res);

    const [, , options] = res.cookie.mock.calls[0];
    expect(options.sameSite).toBe('none');
    expect(options.secure).toBe(true);
  });

  it('responds with success and a sanitized user (no password)', () => {
    const res = createMockRes();
    sendToken(sampleUser(), 200, res);

    expect(res.json).toHaveBeenCalledTimes(1);
    const body = res.json.mock.calls[0][0];

    expect(body.success).toBe(true);
    expect(body.user).toBeDefined();
    expect(body.user.password).toBeUndefined();
    expect(body.user.id).toBe('user-123');
    expect(body.user.email).toBe('traveler@example.com');
  });

  it('signs a token that decodes to a payload containing the user id', () => {
    const res = createMockRes();
    const user = sampleUser();
    sendToken(user, 200, res);

    const [, token] = res.cookie.mock.calls[0];
    const decoded = jwt.verify(token, TEST_JWT_SECRET);

    expect(decoded.id).toBe(user.id);
  });
});

describe('sendToken.getCookieSecurityOptions', () => {
  const originalEnv = process.env;

  beforeEach(() => {
    process.env = { ...originalEnv };
  });

  afterEach(() => {
    process.env = originalEnv;
  });

  it('is exported so callers (e.g. the logout clearCookie call) can reuse the exact same options', () => {
    expect(typeof sendToken.getCookieSecurityOptions).toBe('function');
  });

  it('returns the same options sendToken itself uses to set the cookie, for both environments', () => {
    process.env.NODE_ENV = 'production';
    expect(sendToken.getCookieSecurityOptions()).toEqual({ sameSite: 'none', secure: true });

    process.env.NODE_ENV = 'development';
    expect(sendToken.getCookieSecurityOptions()).toEqual({ sameSite: 'lax', secure: false });
  });
});
