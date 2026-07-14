/**
 * WanderAI — Auth Routes
 * Plan Smarter. Travel Better. Powered by AI.
 *
 * Wires authentication and profile HTTP endpoints to their thin controllers.
 * Public credential endpoints (register, login) are guarded by `authLimiter`
 * to blunt brute-force and credential-stuffing attacks, while the session,
 * identity, and profile endpoints are protected by the `auth` middleware so
 * only an authenticated user can reach them.
 *
 * Mounted by the app bootstrap under `/api/auth`. The `/google` endpoint is a
 * public credential endpoint like register/login (a verified Google ID token
 * stands in for a password) so it shares the same `authLimiter`.
 *
 * Satisfies requirements: 1.1, 1.4, 1.6, 1.7, 1.8, 11.5
 */

'use strict';

const express = require('express');

const authController = require('../controllers/authController');
const auth = require('../middleware/auth');
const { authLimiter } = require('../middleware/rateLimiter');

const router = express.Router();

// Public credential endpoints — rate limited to resist brute-force attacks.
router.post('/register', authLimiter, authController.register);
router.post('/login', authLimiter, authController.login);
router.post('/google', authLimiter, authController.googleAuth);

// Protected endpoints — require a valid session cookie.
router.post('/logout', auth, authController.logout);
router.get('/me', auth, authController.me);
router.put('/profile', auth, authController.updateProfile);

module.exports = router;
