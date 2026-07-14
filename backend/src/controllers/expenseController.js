/**
 * expenseController
 *
 * A thin HTTP boundary for expense tracking and per-plan analytics. Its handlers
 * validate input, enforce plan/expense ownership (and public-plan read access),
 * delegate persistence to the Sequelize models, and shape responses. The only
 * shared piece of logic is a small helper that recomputes and persists a plan's
 * denormalized `totalExpenses` from the sum of its linked expense amounts, kept
 * here because it is a trivial aggregation rather than a domain service concern.
 *
 * Satisfies requirements: 7.1, 7.2, 7.3, 7.4, 7.5, 7.6, 7.7, 7.8, 7.9, 10.1
 */

'use strict';

const asyncHandler = require('../utils/asyncHandler');
const ApiError = require('../utils/ApiError');
const { Expense, TravelPlan } = require('../models');

// The fixed set of expense categories, mirrored from the Expense model ENUM.
const CATEGORIES = [
  'accommodation',
  'food',
  'transport',
  'activities',
  'shopping',
  'other',
];

/**
 * Recompute a plan's total spend from its expenses and persist it.
 *
 * Uses a SQL SUM over the plan's expense amounts. Sequelize returns DECIMAL
 * columns as strings, so the aggregate is coerced to a Number (defaulting to 0
 * when the plan has no expenses). The resulting value is written back to the
 * plan's denormalized `totalExpenses` field.
 *
 * @param {string} planId - The plan whose total should be recomputed.
 * @returns {Promise<number>} The freshly computed total.
 */
async function recomputePlanTotal(planId) {
  const sum = await Expense.sum('amount', { where: { planId } });
  const total = Number(sum) || 0;
  await TravelPlan.update({ totalExpenses: total }, { where: { id: planId } });
  return total;
}

/**
 * POST /api/expenses
 *
 * Add an expense to a plan owned by the authenticated user. Requires `planId`,
 * `category`, and `amount`. Verifies the plan exists (404) and is owned by the
 * requester (403) before creating the expense, then refreshes the plan total.
 *
 * @throws {ApiError} 400 missing fields, 404 unknown plan, 403 non-owner.
 */
const addExpense = asyncHandler(async (req, res) => {
  const { planId, category, amount, currency, description, date } = req.body || {};

  if (!planId || !category || amount === undefined || amount === null) {
    throw new ApiError(400, 'planId, category, and amount are required');
  }

  const plan = await TravelPlan.findByPk(planId);
  if (!plan) {
    throw new ApiError(404, 'Plan not found');
  }
  if (plan.userId !== req.user.id) {
    throw new ApiError(403, 'You do not have permission to modify this plan');
  }

  const expense = await Expense.create({
    planId,
    userId: req.user.id,
    category,
    amount,
    currency,
    description,
    date,
  });

  await recomputePlanTotal(planId);

  res.status(201).json({ success: true, data: expense });
});

/**
 * GET /api/expenses/plan/:planId
 *
 * List a plan's expenses with per-category analytics. Readable by the plan
 * owner or when the plan is public (403 otherwise). Analytics include the
 * total, a per-category breakdown across all six categories, and — only when
 * the plan has a positive budget — a budget/remaining/overBudget comparison.
 * When no budget is set, `overBudget` is false and no budget figures are added.
 *
 * @throws {ApiError} 404 unknown plan, 403 when neither owner nor public.
 */
const getPlanExpenses = asyncHandler(async (req, res) => {
  const { planId } = req.params;

  const plan = await TravelPlan.findByPk(planId);
  if (!plan) {
    throw new ApiError(404, 'Plan not found');
  }

  const isOwner = plan.userId === req.user.id;
  if (!isOwner && !plan.isPublic) {
    throw new ApiError(403, 'You do not have permission to view these expenses');
  }

  const expenses = await Expense.findAll({
    where: { planId },
    order: [['date', 'ASC']],
  });

  // Seed every category at 0 so the breakdown is always complete.
  const byCategory = CATEGORIES.reduce((acc, cat) => {
    acc[cat] = 0;
    return acc;
  }, {});

  let total = 0;
  for (const expense of expenses) {
    const value = Number(expense.amount) || 0;
    total += value;
    if (Object.prototype.hasOwnProperty.call(byCategory, expense.category)) {
      byCategory[expense.category] += value;
    }
  }

  const analytics = { total, byCategory };

  const budget = Number(plan.budget) || 0;
  if (budget > 0) {
    analytics.budget = budget;
    analytics.remaining = budget - total;
    analytics.overBudget = total > budget;
  } else {
    // No budget set: never flag an over-budget condition.
    analytics.overBudget = false;
  }

  res.status(200).json({ success: true, data: { expenses, analytics } });
});

/**
 * PUT /api/expenses/:id
 *
 * Update an expense owned by the authenticated user. Verifies the expense
 * exists (404) and is owned by the requester (403), applies the provided
 * fields, then refreshes the owning plan's total.
 *
 * @throws {ApiError} 404 unknown expense, 403 non-owner.
 */
const updateExpense = asyncHandler(async (req, res) => {
  const expense = await Expense.findByPk(req.params.id);
  if (!expense) {
    throw new ApiError(404, 'Expense not found');
  }
  if (expense.userId !== req.user.id) {
    throw new ApiError(403, 'You do not have permission to modify this expense');
  }

  const { category, amount, currency, description, date } = req.body || {};
  const updates = {};
  if (category !== undefined) updates.category = category;
  if (amount !== undefined) updates.amount = amount;
  if (currency !== undefined) updates.currency = currency;
  if (description !== undefined) updates.description = description;
  if (date !== undefined) updates.date = date;

  await expense.update(updates);
  await recomputePlanTotal(expense.planId);

  res.status(200).json({ success: true, data: expense });
});

/**
 * DELETE /api/expenses/:id
 *
 * Delete an expense owned by the authenticated user. Verifies the expense
 * exists (404) and is owned by the requester (403), removes it, then refreshes
 * the owning plan's total.
 *
 * @throws {ApiError} 404 unknown expense, 403 non-owner.
 */
const deleteExpense = asyncHandler(async (req, res) => {
  const expense = await Expense.findByPk(req.params.id);
  if (!expense) {
    throw new ApiError(404, 'Expense not found');
  }
  if (expense.userId !== req.user.id) {
    throw new ApiError(403, 'You do not have permission to delete this expense');
  }

  const { planId } = expense;
  await expense.destroy();
  await recomputePlanTotal(planId);

  res.status(200).json({ success: true, message: 'Expense deleted' });
});

module.exports = {
  addExpense,
  getPlanExpenses,
  updateExpense,
  deleteExpense,
};
