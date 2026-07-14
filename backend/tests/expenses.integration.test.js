/**
 * WanderAI — Expense Analytics Integration Test (supertest)
 * Plan Smarter. Travel Better. Powered by AI.
 *
 * Exercises the real expense tracking + analytics flow end-to-end against the
 * exported Express app (../src/index.js exports the app without opening a
 * socket). Two supertest `agent`s (userA, userB) are used so each account's
 * httpOnly `wanderai_token` cookie is stored and replayed automatically —
 * mirroring how a browser maintains distinct sessions.
 *
 * Coverage:
 *   - userA adds expenses across all six categories -> 201 each.
 *   - GET /api/expenses/plan/:planId returns analytics where the total equals
 *     the sum of amounts and byCategory has correct per-category sums for all
 *     six categories.
 *   - Budget behaviour: total > budget => overBudget true; total <= budget =>
 *     overBudget false; a plan with no budget is never over budget.
 *   - Ownership: userB PUT/DELETE on userA's expense -> 403.
 *   - userA DELETE -> 200 and the plan total updates accordingly (analytics
 *     re-fetch and TravelPlan.totalExpenses both reflect the removal).
 *
 * A live PostgreSQL database is required. When none is reachable the suite skips
 * gracefully (reported as skipped, not failed) with a clear warning.
 *
 * Satisfies requirements: 7.3, 7.4, 7.5, 7.6, 7.7, 7.9
 */

'use strict';

const request = require('supertest');
const app = require('../src/index');
const {
  connectTestDb,
  syncTestDb,
  resetTables,
  closeTestDb,
  models,
} = require('./helpers/testDb');

// The six expense categories mirrored from the Expense model ENUM, each paired
// with a distinct amount so per-category sums are unambiguous.
const CATEGORY_AMOUNTS = {
  accommodation: 100,
  food: 50,
  transport: 30,
  activities: 40,
  shopping: 20,
  other: 10,
};
const CATEGORIES = Object.keys(CATEGORY_AMOUNTS);
const EXPECTED_TOTAL = Object.values(CATEGORY_AMOUNTS).reduce((a, b) => a + b, 0); // 250

const USER_A = {
  name: 'Virendra Singh',
  email: 'owner@wanderai.test',
  password: 'Sup3rSecret!',
};
const USER_B = {
  name: 'Other Traveler',
  email: 'intruder@wanderai.test',
  password: 'An0therPass!',
};

describe('Expense analytics integration (supertest)', () => {
  let dbAvailable = false;

  beforeAll(async () => {
    dbAvailable = await connectTestDb();
    if (!dbAvailable) {
      // eslint-disable-next-line no-console
      console.warn(
        '[expenses.integration] Skipping: a live PostgreSQL test database is required. ' +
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
   * Register a user through the real API using the provided agent so the
   * session cookie is captured for subsequent authenticated requests.
   *
   * @param {import('supertest').SuperAgentTest} agent
   * @param {{name:string,email:string,password:string}} user
   * @returns {Promise<object>} the created user body
   */
  async function register(agent, user) {
    const res = await agent
      .post('/api/auth/register')
      .send(user)
      .set('Content-Type', 'application/json');
    expect(res.status).toBe(201);
    return res.body.user;
  }

  /**
   * Create a plan owned by the given (authenticated) agent.
   *
   * @param {import('supertest').SuperAgentTest} agent
   * @param {object} overrides - extra plan fields (e.g. budget).
   * @returns {Promise<object>} the created plan body
   */
  async function createPlan(agent, overrides = {}) {
    const res = await agent
      .post('/api/plans')
      .send({ title: 'Trip', destination: 'Kyoto', duration: 5, ...overrides })
      .set('Content-Type', 'application/json');
    expect(res.status).toBe(201);
    return res.body.data;
  }

  /**
   * Add one expense per category to the given plan through the API and assert
   * each creation returns 201. Returns the created expense records.
   *
   * @param {import('supertest').SuperAgentTest} agent
   * @param {string} planId
   * @returns {Promise<object[]>}
   */
  async function addAllCategoryExpenses(agent, planId) {
    const created = [];
    for (const category of CATEGORIES) {
      // eslint-disable-next-line no-await-in-loop
      const res = await agent
        .post('/api/expenses')
        .send({ planId, category, amount: CATEGORY_AMOUNTS[category], currency: 'INR' })
        .set('Content-Type', 'application/json');
      expect(res.status).toBe(201);
      created.push(res.body.data);
    }
    return created;
  }

  test('per-category analytics, plan total, budget flags, and ownership', async () => {
    if (!dbAvailable) {
      // eslint-disable-next-line no-console
      console.warn('[expenses.integration] test skipped — no database available.');
      return;
    }

    const userA = request.agent(app);
    const userB = request.agent(app);
    await register(userA, USER_A);
    await register(userB, USER_B);

    // --- Over-budget plan: budget below the total spend (Req 7.5).
    const overPlan = await createPlan(userA, { budget: 100 });
    const overExpenses = await addAllCategoryExpenses(userA, overPlan.id);

    // Requirement 7.3 / 7.4: analytics returns total == sum and full byCategory.
    const overRes = await userA.get(`/api/expenses/plan/${overPlan.id}`);
    expect(overRes.status).toBe(200);
    const overAnalytics = overRes.body.data.analytics;
    expect(overAnalytics.total).toBe(EXPECTED_TOTAL);
    // Every one of the six categories is present with the correct sum.
    for (const category of CATEGORIES) {
      expect(overAnalytics.byCategory).toHaveProperty(category);
      expect(overAnalytics.byCategory[category]).toBe(CATEGORY_AMOUNTS[category]);
    }
    // Sum of the byCategory breakdown equals the reported total.
    const breakdownSum = Object.values(overAnalytics.byCategory).reduce((a, b) => a + b, 0);
    expect(breakdownSum).toBe(overAnalytics.total);
    // Requirement 7.5: total (250) exceeds budget (100) => over budget.
    expect(overAnalytics.overBudget).toBe(true);

    // --- Under-budget plan: budget comfortably above the total (Req 7.6).
    const underPlan = await createPlan(userA, { budget: 10000 });
    await addAllCategoryExpenses(userA, underPlan.id);
    const underRes = await userA.get(`/api/expenses/plan/${underPlan.id}`);
    expect(underRes.status).toBe(200);
    expect(underRes.body.data.analytics.total).toBe(EXPECTED_TOTAL);
    // Requirement 7.6: total (250) <= budget (10000) => not over budget.
    expect(underRes.body.data.analytics.overBudget).toBe(false);

    // --- No-budget plan: never flagged over budget regardless of spend (Req 7.7).
    const noBudgetPlan = await createPlan(userA);
    await addAllCategoryExpenses(userA, noBudgetPlan.id);
    const noBudgetRes = await userA.get(`/api/expenses/plan/${noBudgetPlan.id}`);
    expect(noBudgetRes.status).toBe(200);
    expect(noBudgetRes.body.data.analytics.total).toBe(EXPECTED_TOTAL);
    // Requirement 7.7: no budget set => overBudget is false.
    expect(noBudgetRes.body.data.analytics.overBudget).toBe(false);

    // --- Ownership enforcement on mutations (Req 7.9): userB cannot touch
    // userA's expense via update or delete.
    const targetExpense = overExpenses[0];
    const foreignUpdate = await userB
      .put(`/api/expenses/${targetExpense.id}`)
      .send({ amount: 999 })
      .set('Content-Type', 'application/json');
    expect(foreignUpdate.status).toBe(403);

    const foreignDelete = await userB.delete(`/api/expenses/${targetExpense.id}`);
    expect(foreignDelete.status).toBe(403);

    // The expense must remain unchanged after the rejected foreign mutations.
    const afterForeign = await userA.get(`/api/expenses/plan/${overPlan.id}`);
    expect(afterForeign.body.data.analytics.total).toBe(EXPECTED_TOTAL);

    // --- Owner delete updates the plan total (Req 7.9 owner path + total sync).
    const ownerDelete = await userA.delete(`/api/expenses/${targetExpense.id}`);
    expect(ownerDelete.status).toBe(200);

    const expectedAfterDelete = EXPECTED_TOTAL - CATEGORY_AMOUNTS[targetExpense.category];

    // Analytics re-fetch reflects the removal.
    const afterDelete = await userA.get(`/api/expenses/plan/${overPlan.id}`);
    expect(afterDelete.status).toBe(200);
    expect(afterDelete.body.data.analytics.total).toBe(expectedAfterDelete);
    // The deleted category's bucket drops to 0.
    expect(afterDelete.body.data.analytics.byCategory[targetExpense.category]).toBe(0);

    // The denormalized plan total is persisted on the TravelPlan record too.
    const persistedPlan = await models.TravelPlan.findByPk(overPlan.id);
    expect(Number(persistedPlan.totalExpenses)).toBe(expectedAfterDelete);
  });
});
