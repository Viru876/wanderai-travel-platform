/**
 * WanderAI — AI Routes
 * Plan Smarter. Travel Better. Powered by AI.
 *
 * Mounts the AI itinerary generation endpoint. All routes here are protected
 * by the `auth` middleware, which verifies the `wanderai_token` httpOnly
 * cookie and attaches `req.user` before the request reaches the controller.
 *
 * Routes:
 *   POST /generate -> auth, aiController.generate
 *
 * Satisfies requirements: 3.1, 2.3
 */

'use strict';

const express = require('express');
const auth = require('../middleware/auth');
const aiController = require('../controllers/aiController');

const router = express.Router();

// Generate a full day-by-day itinerary via Gemini from trip parameters.
router.post('/generate', auth, aiController.generate);

module.exports = router;
