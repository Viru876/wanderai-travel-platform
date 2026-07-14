/**
 * WanderAI — User Model
 * Plan Smarter. Travel Better. Powered by AI.
 *
 * Defines the Sequelize `User` model for account management. Passwords are
 * always stored as bcrypt hashes (12 salt rounds) and never persisted or
 * serialized in plaintext: a `beforeSave` hook hashes the password whenever it
 * changes, `comparePassword` is the single credential-verification path, and a
 * `toJSON` override guarantees the `password` field never leaves the server in
 * any response body.
 *
 * `password` is nullable to support Google-only accounts (OAuth sign-in via
 * `googleId`), which have no password to verify. `comparePassword` returns
 * `false` for such accounts instead of calling bcrypt, so the password login
 * form can never authenticate into a Google-only account.
 */

'use strict';

const { DataTypes } = require('sequelize');
const bcrypt = require('bcryptjs');
const sequelize = require('../config/database');

/** Cost factor for bcrypt hashing. Higher is slower and more resistant to brute force. */
const SALT_ROUNDS = 12;

const User = sequelize.define(
  'User',
  {
    id: {
      type: DataTypes.UUID,
      defaultValue: DataTypes.UUIDV4,
      primaryKey: true,
    },
    name: {
      type: DataTypes.STRING,
      allowNull: false,
      validate: { notEmpty: true },
    },
    email: {
      type: DataTypes.STRING,
      allowNull: false,
      unique: true,
      validate: { isEmail: true },
    },
    // Stores a bcrypt hash only (12 rounds); the raw password is never
    // persisted. Nullable because Google-only accounts have no password.
    password: {
      type: DataTypes.STRING,
      allowNull: true,
    },
    // Google account id ("sub" claim from the verified ID token). Present
    // only for accounts that have signed in with Google at least once.
    googleId: {
      type: DataTypes.STRING,
      allowNull: true,
      unique: true,
    },
    avatar: {
      type: DataTypes.STRING,
      allowNull: true,
    },
    bio: {
      type: DataTypes.STRING(200),
      allowNull: true,
      validate: { len: [0, 200] },
    },
    totalTrips: {
      type: DataTypes.INTEGER,
      defaultValue: 0,
    },
  },
  {
    timestamps: true,
  }
);

/**
 * Hash the password with bcrypt before persisting, but only when the password
 * field has actually changed AND a password is actually present. This covers
 * both creation and updates while avoiding re-hashing an already-hashed value
 * on unrelated saves, and avoids hashing `null`/`undefined` for Google-only
 * accounts that have no password.
 */
User.beforeSave(async (user) => {
  if (user.changed('password') && user.password) {
    user.password = await bcrypt.hash(user.password, SALT_ROUNDS);
  }
});

/**
 * The only path used to verify credentials. Compares a plaintext candidate
 * against the stored bcrypt hash. Google-only accounts have no password hash
 * stored, so they always fail this check (returning `false` immediately
 * rather than calling bcrypt) — they can only authenticate via Google.
 * @param {string} plain - The plaintext password to verify.
 * @returns {Promise<boolean>} true when the candidate matches the stored hash.
 */
User.prototype.comparePassword = function comparePassword(plain) {
  if (!this.password) {
    return false;
  }
  return bcrypt.compare(plain, this.password);
};

/**
 * Serialize the user without ever exposing the password hash. Operates on a
 * copy of the model's values so the in-memory instance is left untouched.
 * @returns {object} Plain object of user values with `password` removed.
 */
User.prototype.toJSON = function toJSON() {
  const values = { ...this.get() };
  delete values.password;
  return values;
};

module.exports = User;
