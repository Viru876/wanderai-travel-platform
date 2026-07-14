/**
 * WanderAI — Weather Routes
 * Plan Smarter. Travel Better. Powered by AI.
 *
 * Exposes the weather lookup endpoint. The single route is protected by the
 * `auth` middleware so only authenticated users can query weather data, then
 * delegates to the thin `weatherController` which validates inputs and calls
 * the weather service.
 *
 *   GET /  -> auth -> weatherController.getWeather
 *
 * Mounted by the app bootstrap under `/api/weather`.
 *
 * Satisfies requirements: 6.1, 2.3
 */

'use strict';

const express = require('express');
const auth = require('../middleware/auth');
const weatherController = require('../controllers/weatherController');

const router = express.Router();

// Current weather + forecast for a city or lat/lon pair (authenticated).
router.get('/', auth, weatherController.getWeather);

module.exports = router;
