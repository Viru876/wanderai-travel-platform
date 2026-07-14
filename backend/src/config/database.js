/**
 * WanderAI — Database Configuration
 * Plan Smarter. Travel Better. Powered by AI.
 *
 * Creates and exports a single, shared Sequelize instance for the PostgreSQL
 * database. Connection details are read from environment variables, preferring a
 * single DATABASE_URL connection string when present and falling back to the
 * individual DB_* parameters otherwise. A tuned connection pool keeps the API
 * responsive under concurrent load, SQL logging is silenced in production, and
 * SSL is enabled automatically for hosted databases (detected via the
 * DATABASE_URL host) regardless of NODE_ENV, since providers like Neon.tech
 * require SSL even during local development.
 */

'use strict';

const { Sequelize } = require('sequelize');

const isProduction = process.env.NODE_ENV === 'production';

/**
 * Shared connection-pool tuning. Sized to serve many concurrent users while
 * avoiding exhaustion of the database's connection limit.
 * - max:     upper bound on simultaneous connections
 * - min:     warm connections kept ready to reduce cold-start latency
 * - idle:    ms a connection may sit unused before being released
 * - acquire: ms to wait for a free connection before throwing
 */
const pool = {
  max: Number(process.env.DB_POOL_MAX) || 20,
  min: Number(process.env.DB_POOL_MIN) || 2,
  idle: Number(process.env.DB_POOL_IDLE) || 10000,
  acquire: Number(process.env.DB_POOL_ACQUIRE) || 30000,
};

// Quiet in production; light console logging elsewhere for local debugging.
const logging = isProduction ? false : console.log;

/**
 * Determine whether SSL should be used for the database connection.
 *
 * Hosted Postgres providers (Neon.tech, Supabase, Render, Heroku, etc.)
 * require SSL on every connection, including from local machines during
 * development — SSL is NOT tied to NODE_ENV for these providers. Basing the
 * decision solely on `isProduction` (the previous behavior) breaks local
 * development against those hosts, since `DATABASE_URL` would be set but
 * NODE_ENV would be `development`.
 *
 * Resolution order:
 *   1. `DB_SSL=true`  -> force SSL on
 *   2. `DB_SSL=false` -> force SSL off
 *   3. otherwise, inspect the DATABASE_URL hostname: any host other than
 *      `localhost`/`127.0.0.1` is assumed to be a hosted provider and gets
 *      SSL enabled. Malformed URLs fall back to the old `isProduction` rule.
 */
function resolveSslDialectOptions() {
  const sslOverride = process.env.DB_SSL;
  if (sslOverride === 'true') {
    return { ssl: { require: true, rejectUnauthorized: false } };
  }
  if (sslOverride === 'false') {
    return {};
  }

  if (process.env.DATABASE_URL) {
    try {
      const { hostname } = new URL(process.env.DATABASE_URL);
      const isLocalHost = hostname === 'localhost' || hostname === '127.0.0.1';
      return isLocalHost ? {} : { ssl: { require: true, rejectUnauthorized: false } };
    } catch (err) {
      // Malformed DATABASE_URL — fall back to the previous isProduction rule
      // rather than throwing during config load.
      return isProduction ? { ssl: { require: true, rejectUnauthorized: false } } : {};
    }
  }

  return isProduction ? { ssl: { require: true, rejectUnauthorized: false } } : {};
}

const dialectOptions = resolveSslDialectOptions();

const commonOptions = {
  dialect: 'postgres',
  logging,
  pool,
  dialectOptions,
  define: {
    // Applied to every model unless overridden.
    underscored: false,
    timestamps: true,
  },
};

// Prefer the single connection string when provided; fall back to discrete params.
const sequelize = process.env.DATABASE_URL
  ? new Sequelize(process.env.DATABASE_URL, commonOptions)
  : new Sequelize(
      process.env.DB_NAME || 'wanderai',
      process.env.DB_USER || 'postgres',
      process.env.DB_PASSWORD || '',
      {
        ...commonOptions,
        host: process.env.DB_HOST || 'localhost',
        port: Number(process.env.DB_PORT) || 5432,
      }
    );

module.exports = sequelize;
