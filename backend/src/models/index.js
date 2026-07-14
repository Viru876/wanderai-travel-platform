/**
 * WanderAI — Model Associations & Sync
 * Plan Smarter. Travel Better. Powered by AI.
 *
 * Central wiring point for the data layer. Imports the shared Sequelize instance
 * and every model, then declares the relationships between them in one place so
 * the individual model files stay free of cross-references. Cascading deletes are
 * configured so removing a user removes their plans, and removing a plan removes
 * its expenses, preserving referential integrity.
 *
 * A `syncDatabase` helper is exported so the application bootstrap can create or
 * reconcile the schema: it uses `{ alter: true }` outside of production to keep
 * local schemas in step with model changes, and a plain sync in production to
 * avoid destructive automatic alterations against live data.
 */

'use strict';

const sequelize = require('../config/database');
const User = require('./User');
const TravelPlan = require('./TravelPlan');
const Expense = require('./Expense');

// A user owns many travel plans; deleting the user cascades to their plans.
User.hasMany(TravelPlan, { foreignKey: 'userId', as: 'plans', onDelete: 'CASCADE' });
TravelPlan.belongsTo(User, { foreignKey: 'userId', as: 'author' });

// A travel plan owns many expenses; deleting the plan cascades to its expenses.
TravelPlan.hasMany(Expense, { foreignKey: 'planId', as: 'expenses', onDelete: 'CASCADE' });
Expense.belongsTo(TravelPlan, { foreignKey: 'planId', as: 'plan' });

// A user also has a direct link to every expense they recorded (cross-trip analytics).
User.hasMany(Expense, { foreignKey: 'userId', as: 'userExpenses' });
Expense.belongsTo(User, { foreignKey: 'userId', as: 'user' });

/**
 * Create or reconcile the database schema for all registered models.
 *
 * Outside production, `{ alter: true }` adjusts existing tables to match the
 * current model definitions, which is convenient during active development. In
 * production a plain sync runs instead, so the schema is never mutated
 * automatically against live data (use migrations for production changes).
 *
 * @returns {Promise<void>} Resolves once the sync completes.
 */
async function syncDatabase() {
  const isProduction = process.env.NODE_ENV === 'production';
  if (isProduction) {
    await sequelize.sync();
  } else {
    await sequelize.sync({ alter: true });
  }
}

module.exports = {
  sequelize,
  User,
  TravelPlan,
  Expense,
  syncDatabase,
};
