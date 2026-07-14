/**
 * WanderAI — Shared Integration Test DB Harness
 * Plan Smarter. Travel Better. Powered by AI.
 *
 * A small, resilient helper shared by the backend integration test suites
 * (supertest). Integration tests exercise the real Express app against a real
 * PostgreSQL database, but a live Postgres may not be available in every
 * environment (CI sandboxes, local machines without a DB). This harness lets
 * each suite degrade gracefully: `connectTestDb()` reports whether a database
 * is reachable so the suite can skip (rather than fail) when it is not.
 *
 * Responsibilities:
 *   - connectTestDb(): ensure required env vars exist, then probe the DB with
 *     `sequelize.authenticate()`. Returns true when reachable, false otherwise.
 *   - syncTestDb(): force-sync the schema for a clean slate.
 *   - resetTables(): truncate Expense, TravelPlan, User (cascade) between tests.
 *   - closeTestDb(): close the connection pool.
 *
 * The require of ../../src/models is wrapped in try/catch so a misconfigured or
 * unavailable data layer never crashes the whole test process at import time.
 */

'use strict';

// Ensure a JWT secret exists before anything signs/verifies a token. Tests
// must never depend on a real secret, so provide a deterministic fallback.
if (!process.env.JWT_SECRET) {
  process.env.JWT_SECRET = 'wanderai-test-secret';
}

// Prefer an explicit test database URL, then a general DATABASE_URL, so the
// harness targets a throwaway database when one is provided by the environment.
if (!process.env.DATABASE_URL && process.env.TEST_DATABASE_URL) {
  process.env.DATABASE_URL = process.env.TEST_DATABASE_URL;
}

// Resiliently load the data layer. If the models (and their Sequelize instance)
// cannot be required for any reason, expose null so callers can skip cleanly.
let models = null;
let loadError = null;
try {
  // eslint-disable-next-line global-require
  models = require('../../src/models');
} catch (err) {
  loadError = err;
}

/**
 * Probe whether a PostgreSQL database is reachable for integration testing.
 *
 * Sets any missing required environment (JWT_SECRET) and prefers
 * TEST_DATABASE_URL / DATABASE_URL when present. Attempts
 * `sequelize.authenticate()` and reports the outcome without throwing.
 *
 * @returns {Promise<boolean>} true when the database is reachable, else false.
 */
async function connectTestDb() {
  if (!models || !models.sequelize) {
    return false;
  }
  try {
    await models.sequelize.authenticate();
    return true;
  } catch (err) {
    return false;
  }
}

/**
 * Force-sync the schema so every run starts from a clean, current schema.
 *
 * @returns {Promise<void>}
 */
async function syncTestDb() {
  if (!models || !models.sequelize) {
    throw new Error('Test DB not available: models failed to load');
  }
  await models.sequelize.sync({ force: true });
}

/**
 * Truncate the core tables (cascade) so tests do not leak state into each
 * other. Order does not matter with `cascade: true`, but truncating the child
 * tables first keeps intent clear.
 *
 * @returns {Promise<void>}
 */
async function resetTables() {
  if (!models) {
    throw new Error('Test DB not available: models failed to load');
  }
  const { Expense, TravelPlan, User } = models;
  await Expense.destroy({ where: {}, truncate: true, cascade: true, force: true });
  await TravelPlan.destroy({ where: {}, truncate: true, cascade: true, force: true });
  await User.destroy({ where: {}, truncate: true, cascade: true, force: true });
}

/**
 * Close the Sequelize connection pool so the test process can exit cleanly.
 *
 * @returns {Promise<void>}
 */
async function closeTestDb() {
  if (models && models.sequelize) {
    await models.sequelize.close();
  }
}

module.exports = {
  connectTestDb,
  syncTestDb,
  resetTables,
  closeTestDb,
  get models() {
    return models;
  },
  get loadError() {
    return loadError;
  },
};
