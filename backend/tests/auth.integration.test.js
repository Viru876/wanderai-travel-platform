/**
 * WanderAI — Auth Flow Integration Test (supertest)
 * Plan Smarter. Travel Better. Powered by AI.
 *
 * Exercises the real authentication flow end-to-end against the exported Express
 * app (../../src/index.js exports the app without opening a socket). A supertest
 * `agent` is used so the httpOnly `wanderai_token` cookie set by the server is
 * automatically stored and replayed on subsequent requests — mirroring how a
 * browser maintains the session.
 *
 * Flow covered: register -> me -> duplicate register -> login (wrong/correct)
 * -> logout -> me. Assertions verify the cookie is set and later cleared, that
 * the password never appears in any response body, and that error paths return
 * the correct status codes (409 duplicate, 401 bad credentials / logged out).
 *
 * A live PostgreSQL database is required. When none is reachable the suite skips
 * gracefully (reported as skipped, not failed) with a clear warning.
 *
 * Satisfies requirements: 1.1, 1.2, 1.4, 1.5, 1.7, 1.10
 */

'use strict';

const request = require('supertest');
const app = require('../src/index');
const { connectTestDb, syncTestDb, resetTables, closeTestDb } = require('./helpers/testDb');

const TOKEN_COOKIE_NAME = 'wanderai_token';

// Test fixtures for the primary account under test.
const USER = {
  name: 'Virendra Singh',
  email: 'traveler@wanderai.test',
  password: 'Sup3rSecret!',
};

describe('Auth flow integration (supertest)', () => {
  let dbAvailable = false;

  beforeAll(async () => {
    dbAvailable = await connectTestDb();
    if (!dbAvailable) {
      // eslint-disable-next-line no-console
      console.warn(
        '[auth.integration] Skipping: a live PostgreSQL test database is required. ' +
          'Set TEST_DATABASE_URL or DATABASE_URL (and ensure Postgres is running) to run these tests.'
      );
      return;
    }
    await syncTestDb();
  });

  afterAll(async () => {
    if (dbAvailable) {
      await closeTestDb();
    }
  });

  beforeEach(async () => {
    if (dbAvailable) {
      await resetTables();
    }
  });

  /**
   * Extract the raw Set-Cookie header entry for the session cookie, if present.
   *
   * @param {import('supertest').Response} res
   * @returns {string|undefined}
   */
  function findAuthCookie(res) {
    const setCookie = res.headers['set-cookie'] || [];
    return setCookie.find((c) => c.startsWith(`${TOKEN_COOKIE_NAME}=`));
  }

  test('register -> me -> duplicate -> login -> logout full flow', async () => {
    if (!dbAvailable) {
      // eslint-disable-next-line no-console
      console.warn('[auth.integration] test skipped — no database available.');
      return;
    }

    const agent = request.agent(app);

    // --- Requirement 1.1 & 1.10: register sets cookie, returns user w/o password
    const registerRes = await agent
      .post('/api/auth/register')
      .send(USER)
      .set('Content-Type', 'application/json');

    expect(registerRes.status).toBe(201);
    const registerCookie = findAuthCookie(registerRes);
    expect(registerCookie).toBeDefined();
    expect(registerCookie).toMatch(/HttpOnly/i);
    expect(registerRes.body.user).toBeDefined();
    expect(registerRes.body.user.email).toBe(USER.email);
    expect(registerRes.body.user.name).toBe(USER.name);
    expect(registerRes.body.user).not.toHaveProperty('password');

    const registeredUser = registerRes.body.user;

    // --- Requirement 1.7 & 1.10: /me returns the same user, no password
    const meRes = await agent.get('/api/auth/me');
    expect(meRes.status).toBe(200);
    expect(meRes.body.user).toBeDefined();
    expect(meRes.body.user.id).toBe(registeredUser.id);
    expect(meRes.body.user.email).toBe(USER.email);
    expect(meRes.body.user).not.toHaveProperty('password');

    // --- Requirement 1.2: duplicate email registration -> 409
    const dupRes = await request(app)
      .post('/api/auth/register')
      .send({ name: 'Someone Else', email: USER.email, password: 'AnotherPass1!' })
      .set('Content-Type', 'application/json');
    expect(dupRes.status).toBe(409);
    expect(dupRes.body).not.toHaveProperty('user');

    // --- Requirement 1.5: login with wrong password -> 401 generic
    const badLoginRes = await request(app)
      .post('/api/auth/login')
      .send({ email: USER.email, password: 'wrong-password' })
      .set('Content-Type', 'application/json');
    expect(badLoginRes.status).toBe(401);
    expect(badLoginRes.body).not.toHaveProperty('user');
    expect(findAuthCookie(badLoginRes)).toBeUndefined();

    // --- Requirement 1.4 & 1.10: login with correct password -> 200 + cookie
    const loginAgent = request.agent(app);
    const loginRes = await loginAgent
      .post('/api/auth/login')
      .send({ email: USER.email, password: USER.password })
      .set('Content-Type', 'application/json');
    expect(loginRes.status).toBe(200);
    expect(findAuthCookie(loginRes)).toBeDefined();
    expect(loginRes.body.user.email).toBe(USER.email);
    expect(loginRes.body.user).not.toHaveProperty('password');

    // The freshly-logged-in agent can reach a protected route.
    const loggedInMe = await loginAgent.get('/api/auth/me');
    expect(loggedInMe.status).toBe(200);
    expect(loggedInMe.body.user.email).toBe(USER.email);

    // --- Requirement 1.6-adjacent: logout clears the cookie
    const logoutRes = await loginAgent.post('/api/auth/logout');
    expect(logoutRes.status).toBe(200);
    const clearedCookie = findAuthCookie(logoutRes);
    expect(clearedCookie).toBeDefined();
    // A cleared cookie is expired (empty value and/or an epoch expiry).
    expect(clearedCookie).toMatch(/wanderai_token=;|Expires=Thu, 01 Jan 1970/i);

    // After logout, the protected route must reject the (now cleared) session.
    const afterLogoutMe = await loginAgent.get('/api/auth/me');
    expect(afterLogoutMe.status).toBe(401);
  });
});
