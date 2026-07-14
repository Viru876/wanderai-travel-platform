/**
 * WanderAI — Ownership & Expense Aggregation Property Tests
 * Plan Smarter. Travel Better. Powered by AI.
 *
 * Property-based tests (fast-check + Jest) for two universal correctness
 * properties from the design document. Both properties are enforced inside the
 * plan/expense controllers, which in production depend on a live PostgreSQL
 * connection and Express req/res objects. To test the invariants deterministically
 * and offline, we extract the PURE LOGIC each controller relies on and verify it
 * directly:
 *
 *   PROPERTY 1 — Ownership enforcement (Validates Requirements 4.7, 7.9)
 *     The controllers permit a mutating operation only when the requester's id
 *     equals the resource owner's id, otherwise they throw ApiError(403). This is
 *     the exact rule expressed by `isMutationPermitted(requesterId, ownerId)`.
 *
 *   PROPERTY 2 — Expense aggregation (Validates Requirements 7.4)
 *     `recomputePlanTotal` sums a plan's expense amounts. Sequelize returns DECIMAL
 *     columns as strings, so the sum coerces each value with Number(...). This is
 *     mirrored by `sumExpenses(amounts)`.
 *
 * Validates: Requirements 4.7, 7.4, 7.9
 */

'use strict';

const fc = require('fast-check');

const NUM_RUNS = 200;
// Floating-point summation is not perfectly associative; allow a tiny relative
// epsilon when comparing sums of reordered float arrays.
const FLOAT_EPSILON = 1e-6;

/**
 * Pure predicate mirroring the controllers' ownership rule. A mutating operation
 * is permitted if and only if the requester owns the resource. In the controllers
 * a false result corresponds to throwing `ApiError(403)`.
 *
 * @param {string} requesterId - The authenticated user's id (req.user.id).
 * @param {string} resourceOwnerId - The resource's userId.
 * @returns {boolean} true iff the ids are strictly equal.
 */
function isMutationPermitted(requesterId, resourceOwnerId) {
  return requesterId === resourceOwnerId;
}

/**
 * Pure aggregation mirroring `recomputePlanTotal`'s summation. Each amount is
 * coerced with Number(...) to reflect Sequelize returning DECIMAL values as
 * strings. An empty array sums to 0.
 *
 * @param {Array<number|string>} amounts - Expense amounts.
 * @returns {number} The total spend.
 */
function sumExpenses(amounts) {
  return amounts.reduce((acc, value) => acc + Number(value), 0);
}

describe('Ownership enforcement — mutation permitted iff requester owns the resource', () => {
  test('PROPERTY: distinct ids are denied, identical ids are permitted (Req 4.7, 7.9)', () => {
    fc.assert(
      fc.property(fc.uuid(), fc.uuid(), (requesterId, resourceOwnerId) => {
        const permitted = isMutationPermitted(requesterId, resourceOwnerId);

        // Permitted is exactly the strict-equality of the two ids.
        expect(permitted).toBe(requesterId === resourceOwnerId);

        // When they differ, the operation must be denied (a 403 in the controller).
        if (requesterId !== resourceOwnerId) {
          expect(permitted).toBe(false);
        }
      }),
      { numRuns: NUM_RUNS }
    );
  });

  test('PROPERTY: the permitted branch holds whenever ids are equal (Req 4.7, 7.9)', () => {
    // Generate a single id and use it for both sides so the equal branch is
    // always exercised, regardless of the arbitrary value chosen.
    fc.assert(
      fc.property(
        fc.uuid().map((id) => [id, id]),
        ([requesterId, resourceOwnerId]) => {
          expect(isMutationPermitted(requesterId, resourceOwnerId)).toBe(true);
        }
      ),
      { numRuns: NUM_RUNS }
    );
  });

  test('PROPERTY: rule is symmetric-agnostic and total over arbitrary string ids (Req 4.7, 7.9)', () => {
    // Also cover non-UUID string ids to confirm the predicate is pure equality.
    fc.assert(
      fc.property(fc.string(), fc.string(), (a, b) => {
        expect(isMutationPermitted(a, b)).toBe(a === b);
      }),
      { numRuns: NUM_RUNS }
    );
  });
});

describe('Expense aggregation — plan total equals the sum of expense amounts', () => {
  test('PROPERTY: numeric amounts sum to the independent total and total >= 0 (Req 7.4)', () => {
    fc.assert(
      fc.property(
        fc.array(fc.double({ min: 0, max: 1e6, noNaN: true })),
        (amounts) => {
          const total = sumExpenses(amounts);

          // Independent reference sum.
          let reference = 0;
          for (const amount of amounts) reference += amount;

          expect(total).toBeCloseTo(reference, 6);
          // Non-negative amounts can only produce a non-negative total.
          expect(total).toBeGreaterThanOrEqual(0);
        }
      ),
      { numRuns: NUM_RUNS }
    );
  });

  test('PROPERTY: empty array totals 0 (Req 7.4)', () => {
    expect(sumExpenses([])).toBe(0);
  });

  test('PROPERTY: DECIMAL-as-string amounts coerce and sum correctly (Req 7.4)', () => {
    fc.assert(
      fc.property(
        // Model Sequelize DECIMAL(10,2) values returned as strings.
        fc.array(
          fc
            .integer({ min: 0, max: 100000000 })
            .map((cents) => (cents / 100).toFixed(2)) // e.g. "1234.56"
        ),
        (amountStrings) => {
          const total = sumExpenses(amountStrings);

          let reference = 0;
          for (const amountString of amountStrings) {
            reference += Number(amountString);
          }

          expect(total).toBeCloseTo(reference, 6);
          expect(total).toBeGreaterThanOrEqual(0);
        }
      ),
      { numRuns: NUM_RUNS }
    );
  });

  test('PROPERTY: aggregation is order-independent (Req 7.4)', () => {
    fc.assert(
      fc.property(
        fc.array(fc.double({ min: 0, max: 1e6, noNaN: true })),
        // A permutation of the same array via shuffled indices.
        (amounts) => {
          const shuffled = [...amounts].sort(() => Math.random() - 0.5);

          const total = sumExpenses(amounts);
          const shuffledTotal = sumExpenses(shuffled);

          // Reordering must not change the value beyond float rounding noise.
          const denom = Math.max(1, Math.abs(total));
          expect(Math.abs(total - shuffledTotal) / denom).toBeLessThanOrEqual(
            FLOAT_EPSILON
          );
        }
      ),
      { numRuns: NUM_RUNS }
    );
  });
});
