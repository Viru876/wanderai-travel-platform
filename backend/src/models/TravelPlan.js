/**
 * WanderAI — TravelPlan Model
 * Plan Smarter. Travel Better. Powered by AI.
 *
 * Defines the TravelPlan Sequelize model: a persisted, day-by-day itinerary
 * record owned by a user. Stores trip metadata (destination, duration, budget,
 * style), the AI-generated itinerary JSON, and denormalized fields that power
 * the dashboard and public community feed (isPublic, likes, totalExpenses).
 *
 * Indexes on userId, isPublic, and likes support fast dashboard lookups and
 * community sorting/filtering. Associations are intentionally NOT declared here
 * — they are wired centrally in models/index.js.
 */

'use strict';

const { DataTypes } = require('sequelize');
const sequelize = require('../config/database');

const TravelPlan = sequelize.define(
  'TravelPlan',
  {
    id: {
      type: DataTypes.UUID,
      defaultValue: DataTypes.UUIDV4,
      primaryKey: true,
    },
    title: {
      type: DataTypes.STRING,
      allowNull: false,
    },
    destination: {
      type: DataTypes.STRING,
      allowNull: false,
    },
    country: {
      type: DataTypes.STRING,
    },
    // Trip length in days.
    duration: {
      type: DataTypes.INTEGER,
      allowNull: false,
    },
    budget: {
      type: DataTypes.DECIMAL(10, 2),
    },
    budgetType: {
      type: DataTypes.ENUM('budget', 'moderate', 'luxury'),
    },
    travelStyle: {
      type: DataTypes.ENUM(
        'adventure',
        'culture',
        'relaxation',
        'foodie',
        'family',
        'solo'
      ),
    },
    companions: {
      type: DataTypes.ENUM('solo', 'couple', 'family', 'friends'),
    },
    startDate: {
      type: DataTypes.DATEONLY,
    },
    description: {
      type: DataTypes.TEXT,
    },
    coverImage: {
      type: DataTypes.STRING,
    },
    isPublic: {
      type: DataTypes.BOOLEAN,
      defaultValue: false,
    },
    aiGenerated: {
      type: DataTypes.BOOLEAN,
      defaultValue: true,
    },
    likes: {
      type: DataTypes.INTEGER,
      defaultValue: 0,
    },
    // FK -> User. Association declared in models/index.js.
    userId: {
      type: DataTypes.UUID,
      allowNull: false,
    },
    // Day-by-day AI-generated itinerary structure.
    itinerary: {
      type: DataTypes.JSON,
    },
    packingList: {
      type: DataTypes.ARRAY(DataTypes.STRING),
    },
    cuisines: {
      type: DataTypes.ARRAY(DataTypes.STRING),
    },
    highlights: {
      type: DataTypes.ARRAY(DataTypes.STRING),
    },
    // Denormalized running total of linked expenses.
    totalExpenses: {
      type: DataTypes.DECIMAL(10, 2),
      defaultValue: 0,
    },
  },
  {
    timestamps: true,
    indexes: [
      { fields: ['userId'] },
      { fields: ['isPublic'] },
      { fields: ['likes'] },
    ],
  }
);

module.exports = TravelPlan;
