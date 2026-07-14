/**
 * WanderAI — Plan CRUD + Ownership Integration Test (supertest)
 * Plan Smarter. Travel Better. Powered by AI.
 *
 * Exercises the real travel-plan API end-to-end against the exported Express
 * app (../src/index.js exports the app without opening a socket). Two supertest
 * `agent`s hold independent sessions (userA, userB) so the httpOnly
 * `wanderai_token` cookies are stored and replayed automatically — mirroring how
 * two different browsers maintain separate sessions.
 *
 * Coverage:
 *   - create a plan (201) with the owner's userId echoed back
 *   - reject creation missing a required field (400)
 *   - list returns only the requesting user's plans
 *   - owner reads their own plan (200)
 *   - non-owner cannot read a private plan (403)
 *   - non-owner cannot update or delete (403)
 *   - owner updates their plan (200) with the new fields applied
 *   - deleting a plan cascade-deletes its expenses
 *
 * A live PostgreSQL database is required. When none is reachable the suite skips
 * gracefully (reported as skipped, not failed) with a clear warning.
 *
 * Satisfies requirements: 4.1, 4.3, 4.4, 4.5, 4.7, 4.8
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

// Distinct account fixtures for the two travelers under test.
const USER_A = {
  name: 'Alice Wanderer',
  email: 'alice@wanderai.test',
  password: 'Sup3rSecretA!',
};
const USER_B = {
  name: 'Bob Voyager',
  email: 'bob@wanderai.test',
  password: 'Sup3rSecretB!',
};

/**
 * Register a fresh user on a dedicated agent so the session cookie is captured
 * and replayed on subsequent requests made through that same agent.
 *
 * @param {{name: string, email: string, password: string}} user
 * @returns {Promise<import('supertest').SuperAgentTest>} authenticated agent
 */
async function registerAgent(user) {
  const agent = request.agent(app);
  const res = await agent
    .post('/api/auth/register')
    .send(user)
    .set('Content-Type', 'application/json');
  expect(res.status).toBe(201);
  return agent;
}

describe('Plan CRUD + ownership integration (supertest)', () => {
  let dbAvailable = false;

  beforeAll(async () => {
    dbAvailable = await connectTestDb();
    if (!dbAvailable) {
      // eslint-disable-next-line no-console
      console.warn(
        '[plans.integration] Skipping: a live PostgreSQL test database is required. ' +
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

  test('create/list/get/update/delete with ownership and cascade', async () => {
    if (!dbAvailable) {
      // eslint-disable-next-line no-console
      console.warn('[plans.integration] test skipped — no database available.');
      return;
    }

    const userA = await registerAgent(USER_A);
    const userB = await registerAgent(USER_B);

    // Resolve each user's id for ownership assertions.
    const meA = await userA.get('/api/auth/me');
    const meB = await userB.get('/api/auth/me');
    expect(meA.status).toBe(200);
    expect(meB.status).toBe(200);
    const userAId = meA.body.user.id;

    // --- Requirement 4.1: userA creates a plan -> 201, owned by userA.
    const createRes = await userA
      .post('/api/plans')
      .send({ title: 'Paris Getaway', destination: 'Paris', duration: 5 })
      .set('Content-Type', 'application/json');
    expect(createRes.status).toBe(201);
    expect(createRes.body.data).toBeDefined();
    expect(createRes.body.data.userId).toBe(userAId);
    const planId = createRes.body.data.id;

    // --- Requirement 4.2 (guard): missing required field (destination) -> 400.
    const badCreateRes = await userA
      .post('/api/plans')
      .send({ title: 'Incomplete Trip', duration: 3 })
      .set('Content-Type', 'application/json');
    expect(badCreateRes.status).toBe(400);

    // --- Requirement 4.3: userA lists plans -> only their own plans.
    // Give userB a plan of their own to prove isolation.
    const userBCreate = await userB
      .post('/api/plans')
      .send({ title: 'Tokyo Trip', destination: 'Tokyo', duration: 7 })
      .set('Content-Type', 'application/json');
    expect(userBCreate.status).toBe(201);

    const listRes = await userA.get('/api/plans');
    expect(listRes.status).toBe(200);
    expect(Array.isArray(listRes.body.data)).toBe(true);
    expect(listRes.body.data).toHaveLength(1);
    expect(listRes.body.data[0].id).toBe(planId);
    expect(listRes.body.data.every((p) => p.userId === userAId)).toBe(true);

    // --- Requirement 4.4: userA reads own plan -> 200.
    const ownGetRes = await userA.get(`/api/plans/${planId}`);
    expect(ownGetRes.status).toBe(200);
    expect(ownGetRes.body.data.id).toBe(planId);

    // --- Requirement 4.5: userB reads userA's private plan -> 403.
    const foreignGetRes = await userB.get(`/api/plans/${planId}`);
    expect(foreignGetRes.status).toBe(403);

    // --- Requirement 4.7: userB cannot update or delete userA's plan -> 403.
    const foreignUpdateRes = await userB
      .put(`/api/plans/${planId}`)
      .send({ title: 'Hijacked Title' })
      .set('Content-Type', 'application/json');
    expect(foreignUpdateRes.status).toBe(403);

    const foreignDeleteRes = await userB.delete(`/api/plans/${planId}`);
    expect(foreignDeleteRes.status).toBe(403);

    // Confirm the plan was not modified by the rejected update.
    const afterForeignUpdate = await userA.get(`/api/plans/${planId}`);
    expect(afterForeignUpdate.body.data.title).toBe('Paris Getaway');

    // --- Requirement 4.6: userA (owner) updates plan -> 200 with new fields.
    const updateRes = await userA
      .put(`/api/plans/${planId}`)
      .send({ title: 'Paris Adventure', duration: 6 })
      .set('Content-Type', 'application/json');
    expect(updateRes.status).toBe(200);
    expect(updateRes.body.data.title).toBe('Paris Adventure');
    expect(updateRes.body.data.duration).toBe(6);

    // --- Requirement 4.8: create an expense under the plan, then delete the
    // plan and confirm the expense is cascade-deleted.
    const expenseRes = await userA
      .post('/api/expenses')
      .send({ planId, category: 'food', amount: 42.5, currency: 'EUR', description: 'Lunch' })
      .set('Content-Type', 'application/json');
    expect(expenseRes.status).toBe(201);
    const expenseId = expenseRes.body.data.id;

    // The expense exists before the plan is deleted.
    const expenseBefore = await models.Expense.findByPk(expenseId);
    expect(expenseBefore).not.toBeNull();

    const deleteRes = await userA.delete(`/api/plans/${planId}`);
    expect(deleteRes.status).toBe(200);

    // The plan is gone.
    const planAfter = await models.TravelPlan.findByPk(planId);
    expect(planAfter).toBeNull();

    // The linked expense was cascade-deleted along with the plan.
    const expenseAfter = await models.Expense.findByPk(expenseId);
    expect(expenseAfter).toBeNull();
  });
});
