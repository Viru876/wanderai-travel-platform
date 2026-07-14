/**
 * WanderAI — Plan Controller
 * Plan Smarter. Travel Better. Powered by AI.
 *
 * Thin HTTP controller for travel plans. Each handler validates the incoming
 * request, delegates persistence to the Sequelize models, and shapes the JSON
 * response. All business logic lives in the models/services; this layer only
 * performs validation, Sequelize calls, and response shaping.
 *
 * Ownership rules: mutating operations (update, delete, visibility toggle) are
 * permitted only for the plan's owner (req.user.id === plan.userId), otherwise a
 * 403 is produced. Private plans are only readable by their owner; the community
 * listing exposes public plans exclusively.
 *
 * Satisfies requirements: 4.1, 4.2, 4.3, 4.4, 4.5, 4.6, 4.7, 4.8,
 *   5.1, 5.2, 5.3, 5.4, 5.5, 5.6, 5.7, 5.8, 12.3, 10.1
 */

'use strict';

const { Op } = require('sequelize');
const asyncHandler = require('../utils/asyncHandler');
const ApiError = require('../utils/ApiError');
const { TravelPlan, User } = require('../models');

// Fields a client is allowed to supply when creating or updating a plan.
const WRITABLE_FIELDS = [
  'title',
  'destination',
  'country',
  'duration',
  'budget',
  'budgetType',
  'travelStyle',
  'companions',
  'startDate',
  'description',
  'coverImage',
  'isPublic',
  'aiGenerated',
  'itinerary',
  'packingList',
  'cuisines',
  'highlights',
];

// Standard author projection returned alongside plans in listings/details.
const AUTHOR_INCLUDE = {
  model: User,
  as: 'author',
  attributes: ['id', 'name', 'avatar'],
};

/**
 * Pick only the writable fields that are present on the source object.
 * @param {object} source - Request body.
 * @returns {object} Sanitized subset limited to WRITABLE_FIELDS.
 */
function pickWritableFields(source) {
  return WRITABLE_FIELDS.reduce((acc, key) => {
    if (source[key] !== undefined) {
      acc[key] = source[key];
    }
    return acc;
  }, {});
}

/**
 * POST /api/plans
 * Create a plan owned by the authenticated user.
 */
const createPlan = asyncHandler(async (req, res) => {
  const { title, destination, duration } = req.body;

  if (!title || !destination || duration === undefined || duration === null) {
    throw new ApiError(400, 'title, destination, and duration are required');
  }

  const plan = await TravelPlan.create({
    ...pickWritableFields(req.body),
    userId: req.user.id,
  });

  res.status(201).json({ success: true, data: plan });
});

/**
 * GET /api/plans
 * List every plan owned by the authenticated user, newest first.
 */
const getMyPlans = asyncHandler(async (req, res) => {
  const plans = await TravelPlan.findAll({
    where: { userId: req.user.id },
    order: [['createdAt', 'DESC']],
  });

  res.status(200).json({ success: true, data: plans });
});

/**
 * GET /api/plans/community
 * Public listing of published plans with optional filters, sorting, and
 * pagination. No authentication is required.
 */
const getCommunityPlans = asyncHandler(async (req, res) => {
  const { destination, travelStyle, budgetType, sort } = req.query;

  const where = { isPublic: true };
  if (destination) {
    where.destination = { [Op.iLike]: `%${destination}%` };
  }
  if (travelStyle) {
    where.travelStyle = travelStyle;
  }
  if (budgetType) {
    where.budgetType = budgetType;
  }

  const order =
    sort === 'popular'
      ? [['likes', 'DESC']]
      : [['createdAt', 'DESC']];

  const page = Math.max(1, parseInt(req.query.page, 10) || 1);
  const limit = Math.max(1, parseInt(req.query.limit, 10) || 12);
  const offset = (page - 1) * limit;

  const { rows, count } = await TravelPlan.findAndCountAll({
    where,
    order,
    limit,
    offset,
    include: [AUTHOR_INCLUDE],
  });

  res.status(200).json({
    success: true,
    data: rows,
    pagination: {
      page,
      limit,
      total: count,
      totalPages: Math.ceil(count / limit),
    },
  });
});

/**
 * GET /api/plans/:id
 * Fetch a single plan. Private plans are only visible to their owner.
 */
const getPlanById = asyncHandler(async (req, res) => {
  const plan = await TravelPlan.findByPk(req.params.id, {
    include: [AUTHOR_INCLUDE],
  });

  if (!plan) {
    throw new ApiError(404, 'Plan not found');
  }

  if (!plan.isPublic && (!req.user || plan.userId !== req.user.id)) {
    throw new ApiError(403, 'You do not have access to this plan');
  }

  res.status(200).json({ success: true, data: plan });
});

/**
 * PUT /api/plans/:id
 * Update a plan. Only the owner may mutate it.
 */
const updatePlan = asyncHandler(async (req, res) => {
  const plan = await TravelPlan.findByPk(req.params.id);

  if (!plan) {
    throw new ApiError(404, 'Plan not found');
  }

  if (plan.userId !== req.user.id) {
    throw new ApiError(403, 'You can only modify your own plans');
  }

  await plan.update(pickWritableFields(req.body));

  res.status(200).json({ success: true, data: plan });
});

/**
 * DELETE /api/plans/:id
 * Delete a plan (linked expenses cascade). Only the owner may delete it.
 */
const deletePlan = asyncHandler(async (req, res) => {
  const plan = await TravelPlan.findByPk(req.params.id);

  if (!plan) {
    throw new ApiError(404, 'Plan not found');
  }

  if (plan.userId !== req.user.id) {
    throw new ApiError(403, 'You can only delete your own plans');
  }

  await plan.destroy();

  res.status(200).json({ success: true, message: 'Plan deleted' });
});

/**
 * POST /api/plans/:id/like
 * Increment the like count on a public plan.
 */
const likePlan = asyncHandler(async (req, res) => {
  const plan = await TravelPlan.findByPk(req.params.id);

  if (!plan) {
    throw new ApiError(404, 'Plan not found');
  }

  if (!plan.isPublic) {
    throw new ApiError(403, 'Only public plans can be liked');
  }

  await plan.increment('likes');
  await plan.reload();

  res.status(200).json({ success: true, data: { likes: plan.likes } });
});

/**
 * PATCH /api/plans/:id/visibility
 * Toggle a plan between public and private. Only the owner may toggle it.
 */
const toggleVisibility = asyncHandler(async (req, res) => {
  const plan = await TravelPlan.findByPk(req.params.id);

  if (!plan) {
    throw new ApiError(404, 'Plan not found');
  }

  if (plan.userId !== req.user.id) {
    throw new ApiError(403, 'You can only change visibility of your own plans');
  }

  plan.isPublic = !plan.isPublic;
  await plan.save();

  res.status(200).json({ success: true, data: { isPublic: plan.isPublic } });
});

module.exports = {
  createPlan,
  getMyPlans,
  getCommunityPlans,
  getPlanById,
  updatePlan,
  deletePlan,
  likePlan,
  toggleVisibility,
};
