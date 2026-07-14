/**
 * WanderAI — Expense Routes
 * Plan Smarter. Travel Better. Powered by AI.
 *
 * Wires expense tracking endpoints to their controller handlers. Every route is
 * protected by the authentication middleware, so a valid session cookie is
 * required before any handler runs.
 *
 * Routes:
 *   POST   /                -> addExpense       (create an expense)
 *   GET    /plan/:planId    -> getPlanExpenses  (list a plan's expenses + analytics)
 *   PUT    /:id             -> updateExpense    (update an expense)
 *   DELETE /:id             -> deleteExpense    (delete an expense)
 *
 * Satisfies requirements: 7.1, 7.3, 7.8, 7.9
 */

'use strict';

const express = require('express');
const auth = require('../middleware/auth');
const {
  addExpense,
  getPlanExpenses,
  updateExpense,
  deleteExpense,
} = require('../controllers/expenseController');

const router = express.Router();

router.post('/', auth, addExpense);
router.get('/plan/:planId', auth, getPlanExpenses);
router.put('/:id', auth, updateExpense);
router.delete('/:id', auth, deleteExpense);

module.exports = router;
