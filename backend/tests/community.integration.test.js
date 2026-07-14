/**
 * WanderAI — Community Listing Integration Test (supertest)
 * Plan Smarter. Travel Better. Powered by AI.
 *
 * Exercises the PUBLIC community feed end-to-end against the exported Express
 * app (../src/index.js exports the app without opening a socket). The
 * `GET /api/plans/community` endpoint requires no authentication, so these
 * tests hit it directly with `request(app)` while seeding data through the real
 * Sequelize models (a user is registered via the real auth endpoint to obtain a
 * genuine owner id).
 *
 * Coverage:
 *   - Visibility: only `isPublic: true` plans are ever returned; private plans
 *     never leak into the feed.
 *   - Filtering: `?destination=<substr>` (case-insensitive substring),
 *     `?travelStyle=<x>` (exact), `?budgetType=<x>` (exact), and supplying a
 *     subset of filters constrains only by the supplied fields.
 *   - Sorting: `?sort=popular` orders by likes DESC; `?sort=recent` and the
 *     default order by createdAt DESC.
 *   - Pagination: with >12 public plans and no page/limit, at most 12 are
 *     returned and `pagination.totalPages` reflects the count;
 *     `?page=2&limit=5` returns the correct slice; the response always includes
 *     `pagination { page, limit, total, totalPages }`.
 *
 * A live PostgreSQL database is required. When none is reachable the suite skips
 * gracefully (reported as skipped, not failed) with a clear warning.
 *
 * Satisfies requirements: 5.1, 5.2, 5.3, 5.4, 5.5, 5.6, 12.3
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

// Owner account used to satisfy the TravelPlan.userId foreign key.
const OWNER = {
  name: 'Virendra Singh',
  email: 'community-owner@wanderai.test',
  password: 'Sup3rSecret!',
};

describe('Community listing integration (supertest)', () => {
  let dbAvailable = false;
  let ownerId = null;

  beforeAll(async () => {
    dbAvailable = await connectTestDb();
    if (!dbAvailable) {
      // eslint-disable-next-line no-console
      console.warn(
        '[community.integration] Skipping: a live PostgreSQL test database is required. ' +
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
    if (!dbAvailable) {
      return;
    }
    await resetTables();
    // Register a fresh owner each test (resetTables truncates users too).
    const res = await request(app)
      .post('/api/auth/register')
      .send(OWNER)
      .set('Content-Type', 'application/json');
    ownerId = res.body.user.id;
  });

  /**
   * Seed a TravelPlan directly through the model so any field (isPublic, likes,
   * createdAt, filter attributes) can be set precisely. When `createdAt` is
   * supplied it is applied via a silent update so ordering is deterministic
   * without bumping updatedAt.
   *
   * @param {object} [overrides] - Field overrides for the plan.
   * @returns {Promise<object>} The created plan instance.
   */
  async function seedPlan(overrides = {}) {
    const { createdAt, ...rest } = overrides;
    const plan = await models.TravelPlan.create({
      title: 'Trip',
      destination: 'Somewhere',
      duration: 3,
      isPublic: true,
      likes: 0,
      userId: ownerId,
      ...rest,
    });
    if (createdAt) {
      await models.TravelPlan.update(
        { createdAt },
        { where: { id: plan.id }, silent: true }
      );
    }
    return plan;
  }

  /** Skip-guard helper: logs and returns true when the DB is unavailable. */
  function skipIfNoDb(label) {
    if (!dbAvailable) {
      // eslint-disable-next-line no-console
      console.warn(`[community.integration] ${label} skipped — no database available.`);
      return true;
    }
    return false;
  }

  // --- Requirement 5.1 & 12.3: only public plans appear in the community feed.
  test('returns only public plans; private plans never appear', async () => {
    if (skipIfNoDb('public-only')) return;

    const pub1 = await seedPlan({ title: 'Public One', isPublic: true });
    const pub2 = await seedPlan({ title: 'Public Two', isPublic: true });
    const priv1 = await seedPlan({ title: 'Private One', isPublic: false });
    const priv2 = await seedPlan({ title: 'Private Two', isPublic: false });

    const res = await request(app).get('/api/plans/community');

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(Array.isArray(res.body.data)).toBe(true);

    const returnedIds = res.body.data.map((p) => p.id);
    expect(returnedIds).toContain(pub1.id);
    expect(returnedIds).toContain(pub2.id);
    expect(returnedIds).not.toContain(priv1.id);
    expect(returnedIds).not.toContain(priv2.id);

    // Every returned plan must be public.
    expect(res.body.data.every((p) => p.isPublic === true)).toBe(true);
    expect(res.body.pagination.total).toBe(2);
  });

  // --- Requirement 5.2: case-insensitive destination substring filter.
  test('filters by destination substring (case-insensitive)', async () => {
    if (skipIfNoDb('destination-filter')) return;

    const paris = await seedPlan({ title: 'Paris', destination: 'Paris, France' });
    const parana = await seedPlan({ title: 'Parana', destination: 'Parana Delta' });
    const tokyo = await seedPlan({ title: 'Tokyo', destination: 'Tokyo, Japan' });

    const res = await request(app).get('/api/plans/community').query({ destination: 'par' });

    expect(res.status).toBe(200);
    const ids = res.body.data.map((p) => p.id);
    expect(ids).toContain(paris.id);
    expect(ids).toContain(parana.id);
    expect(ids).not.toContain(tokyo.id);
    expect(res.body.data).toHaveLength(2);
  });

  // --- Requirement 5.3 & 5.4: exact travelStyle and budgetType filters.
  test('filters by travelStyle (exact) and budgetType (exact)', async () => {
    if (skipIfNoDb('style-budget-filter')) return;

    const adventureLux = await seedPlan({
      title: 'Adventure Luxury',
      travelStyle: 'adventure',
      budgetType: 'luxury',
    });
    const cultureBudget = await seedPlan({
      title: 'Culture Budget',
      travelStyle: 'culture',
      budgetType: 'budget',
    });
    const adventureBudget = await seedPlan({
      title: 'Adventure Budget',
      travelStyle: 'adventure',
      budgetType: 'budget',
    });

    // travelStyle only.
    const styleRes = await request(app)
      .get('/api/plans/community')
      .query({ travelStyle: 'adventure' });
    expect(styleRes.status).toBe(200);
    const styleIds = styleRes.body.data.map((p) => p.id);
    expect(styleIds).toContain(adventureLux.id);
    expect(styleIds).toContain(adventureBudget.id);
    expect(styleIds).not.toContain(cultureBudget.id);
    expect(styleRes.body.data).toHaveLength(2);

    // budgetType only.
    const budgetRes = await request(app)
      .get('/api/plans/community')
      .query({ budgetType: 'budget' });
    expect(budgetRes.status).toBe(200);
    const budgetIds = budgetRes.body.data.map((p) => p.id);
    expect(budgetIds).toContain(cultureBudget.id);
    expect(budgetIds).toContain(adventureBudget.id);
    expect(budgetIds).not.toContain(adventureLux.id);
    expect(budgetRes.body.data).toHaveLength(2);
  });

  // --- Requirement 5.2/5.3/5.4: supplying a subset filters only by those fields.
  test('combined filters constrain by every supplied field (subset filtering)', async () => {
    if (skipIfNoDb('combined-filter')) return;

    const match = await seedPlan({
      title: 'Match',
      destination: 'Bali, Indonesia',
      travelStyle: 'relaxation',
      budgetType: 'moderate',
    });
    // Same style but different budget — excluded by budgetType.
    const wrongBudget = await seedPlan({
      title: 'Wrong Budget',
      destination: 'Bali, Indonesia',
      travelStyle: 'relaxation',
      budgetType: 'luxury',
    });
    // Same budget but different style — excluded by travelStyle.
    const wrongStyle = await seedPlan({
      title: 'Wrong Style',
      destination: 'Bali, Indonesia',
      travelStyle: 'adventure',
      budgetType: 'moderate',
    });

    const res = await request(app)
      .get('/api/plans/community')
      .query({ travelStyle: 'relaxation', budgetType: 'moderate' });

    expect(res.status).toBe(200);
    const ids = res.body.data.map((p) => p.id);
    expect(ids).toContain(match.id);
    expect(ids).not.toContain(wrongBudget.id);
    expect(ids).not.toContain(wrongStyle.id);
    expect(res.body.data).toHaveLength(1);
  });

  // --- Requirement 5.5: sort=popular orders by likes DESC.
  test('sort=popular orders by likes descending', async () => {
    if (skipIfNoDb('sort-popular')) return;

    await seedPlan({ title: 'Low', likes: 1 });
    await seedPlan({ title: 'High', likes: 10 });
    await seedPlan({ title: 'Mid', likes: 5 });

    const res = await request(app)
      .get('/api/plans/community')
      .query({ sort: 'popular' });

    expect(res.status).toBe(200);
    const likes = res.body.data.map((p) => p.likes);
    expect(likes).toEqual([10, 5, 1]);
    // Confirm monotonically non-increasing.
    for (let i = 1; i < likes.length; i += 1) {
      expect(likes[i]).toBeLessThanOrEqual(likes[i - 1]);
    }
  });

  // --- Requirement 5.6: sort=recent / default orders by createdAt DESC.
  test('sort=recent and default order by createdAt descending', async () => {
    if (skipIfNoDb('sort-recent')) return;

    const oldest = await seedPlan({
      title: 'Oldest',
      createdAt: new Date('2023-01-01T00:00:00Z'),
    });
    const middle = await seedPlan({
      title: 'Middle',
      createdAt: new Date('2023-06-01T00:00:00Z'),
    });
    const newest = await seedPlan({
      title: 'Newest',
      createdAt: new Date('2023-12-01T00:00:00Z'),
    });

    const expectedOrder = [newest.id, middle.id, oldest.id];

    const recentRes = await request(app)
      .get('/api/plans/community')
      .query({ sort: 'recent' });
    expect(recentRes.status).toBe(200);
    expect(recentRes.body.data.map((p) => p.id)).toEqual(expectedOrder);

    const defaultRes = await request(app).get('/api/plans/community');
    expect(defaultRes.status).toBe(200);
    expect(defaultRes.body.data.map((p) => p.id)).toEqual(expectedOrder);
  });

  // --- Requirement 5.6 & 12.3: default 12-per-page + page/limit slicing.
  test('paginates with a 12-per-page default and correct page/limit slicing', async () => {
    if (skipIfNoDb('pagination')) return;

    // Seed 13 public plans with strictly increasing createdAt so the default
    // createdAt-DESC order is fully deterministic. Plan i (0..12) is created at
    // an increasing time, so i=12 is newest.
    const base = new Date('2024-01-01T00:00:00Z').getTime();
    const created = [];
    for (let i = 0; i < 13; i += 1) {
      // eslint-disable-next-line no-await-in-loop
      const plan = await seedPlan({
        title: `Pag-${i}`,
        createdAt: new Date(base + i * 60 * 1000),
      });
      created.push(plan);
    }

    // Descending-by-createdAt id order (newest first): index 12 -> index 0.
    const descIds = created.map((p) => p.id).reverse();

    // Default: at most 12 returned, totalPages reflects 13 plans (ceil(13/12)=2).
    const defaultRes = await request(app).get('/api/plans/community');
    expect(defaultRes.status).toBe(200);
    expect(defaultRes.body.data).toHaveLength(12);
    expect(defaultRes.body.pagination).toMatchObject({
      page: 1,
      limit: 12,
      total: 13,
      totalPages: 2,
    });
    expect(defaultRes.body.data.map((p) => p.id)).toEqual(descIds.slice(0, 12));

    // page=2&limit=5 -> offset 5, the third-through-seventh newest plans.
    const pageRes = await request(app)
      .get('/api/plans/community')
      .query({ page: 2, limit: 5 });
    expect(pageRes.status).toBe(200);
    expect(pageRes.body.data).toHaveLength(5);
    expect(pageRes.body.pagination).toMatchObject({
      page: 2,
      limit: 5,
      total: 13,
      totalPages: 3, // ceil(13/5)
    });
    expect(pageRes.body.data.map((p) => p.id)).toEqual(descIds.slice(5, 10));
  });

  // --- Requirement 5.6: response always includes the pagination envelope.
  test('response always includes the pagination envelope', async () => {
    if (skipIfNoDb('pagination-envelope')) return;

    await seedPlan({ title: 'Solo Public' });

    const res = await request(app).get('/api/plans/community');
    expect(res.status).toBe(200);
    expect(res.body).toHaveProperty('pagination');
    expect(res.body.pagination).toHaveProperty('page');
    expect(res.body.pagination).toHaveProperty('limit');
    expect(res.body.pagination).toHaveProperty('total');
    expect(res.body.pagination).toHaveProperty('totalPages');
  });
});
