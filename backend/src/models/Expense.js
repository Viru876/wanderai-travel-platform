/**
 * WanderAI — Expense Model
 * Plan Smarter. Travel Better. Powered by AI.
 *
 * Represents a single spending entry attached to a travel plan and the user who
 * recorded it. Expenses are grouped by category and denominated in a currency
 * (defaulting to INR) so the platform can produce per-category analytics and a
 * running plan total. Associations to TravelPlan and User are defined centrally
 * in models/index.js, not here.
 */

'use strict';

const { DataTypes } = require('sequelize');
const sequelize = require('../config/database');

const Expense = sequelize.define(
  'Expense',
  {
    id: {
      type: DataTypes.UUID,
      defaultValue: DataTypes.UUIDV4,
      primaryKey: true,
    },
    planId: {
      // Foreign key -> TravelPlan (association wired in models/index.js).
      type: DataTypes.UUID,
      allowNull: false,
    },
    userId: {
      // Foreign key -> User (association wired in models/index.js).
      type: DataTypes.UUID,
      allowNull: false,
    },
    category: {
      type: DataTypes.ENUM(
        'accommodation',
        'food',
        'transport',
        'activities',
        'shopping',
        'other'
      ),
      allowNull: false,
    },
    amount: {
      type: DataTypes.DECIMAL(10, 2),
      allowNull: false,
    },
    currency: {
      type: DataTypes.STRING,
      defaultValue: 'INR',
    },
    description: {
      type: DataTypes.STRING,
    },
    date: {
      type: DataTypes.DATEONLY,
    },
  },
  {
    timestamps: true,
    indexes: [{ fields: ['planId'] }, { fields: ['userId'] }],
  }
);

module.exports = Expense;
