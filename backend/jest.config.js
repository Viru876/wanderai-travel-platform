/**
 * Jest configuration for the WanderAI backend test suite.
 *
 * Uses the Node test environment since the backend is a server-side
 * Node.js + Express application with no DOM dependencies.
 */
module.exports = {
  testEnvironment: 'node',
};
