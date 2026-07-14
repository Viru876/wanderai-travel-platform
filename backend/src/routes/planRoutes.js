/**
 * WanderAI — Plan Routes
 * Plan Smarter. Travel Better. Powered by AI.
 *
 * Wires HTTP verbs/paths to the thin plan controller handlers. The public
 * community listing is registered BEFORE the parameterized `/:id` routes so the
 * literal `/community` path is matched first and never shadowed by `/:id`.
 *
 * Route map:
 *   GET    /community        -> getCommunityPlans   (PUBLIC — no auth)
 *   POST   /                 -> auth, createPlan
 *   GET    /                 -> auth, getMyPlans
 *   GET    /:id              -> auth, getPlanById
 *   PUT    /:id              -> auth, updatePlan
 *   DELETE /:id              -> auth, deletePlan
 *   POST   /:id/like         -> auth, likePlan
 *   PUT    /:id/visibility   -> auth, toggleVisibility
 *
 * Satisfies requirements: 4.1, 4.3, 4.4, 4.6, 5.1, 5.7, 5.8
 */

'use strict';

const express = require('express');
const auth = require('../middleware/auth');
const {
  createPlan,
  getMyPlans,
  getCommunityPlans,
  getPlanById,
  updatePlan,
  deletePlan,
  likePlan,
  toggleVisibility,
} = require('../controllers/planController');

const router = express.Router();

// Public: community listing must be declared before `/:id` to avoid shadowing.
router.get('/community', getCommunityPlans);

// Owner-scoped collection routes.
router.post('/', auth, createPlan);
router.get('/', auth, getMyPlans);

// Parameterized single-plan routes.
router.get('/:id', auth, getPlanById);
router.put('/:id', auth, updatePlan);
router.delete('/:id', auth, deletePlan);
router.post('/:id/like', auth, likePlan);
router.put('/:id/visibility', auth, toggleVisibility);

module.exports = router;
