/**
 * WanderAI — Application Bootstrap
 * Plan Smarter. Travel Better. Powered by AI.
 *
 * This is the composition root for the WanderAI backend. It builds the Express
 * application, wires the cross-cutting middleware chain (security headers, CORS
 * with credentials, body/cookie parsing, compression, request logging, and
 * rate limiting), mounts every feature route under `/api/*`, exposes a health
 * probe, and registers the central error handler as the final middleware.
 *
 * The `start()` routine connects to the database, reconciles the schema, prints
 * a developer-identity startup banner, and begins listening. The Express app is
 * exported directly so integration tests (supertest) can import it without ever
 * opening a socket; the listener only starts when this file is run directly.
 *
 * Developer: Virendra Singh (IEC2024015), IIIT Allahabad — GitHub: Viru876
 *
 * Satisfies requirements: 10.4, 11.3, 11.4, 12.1, 13.1, 13.2, 13.3
 */

'use strict';

// Load environment variables before anything else reads process.env.
require('dotenv').config();

const express = require('express');
const helmet = require('helmet');
const cors = require('cors');
const cookieParser = require('cookie-parser');
const compression = require('compression');
const morgan = require('morgan');

const { sequelize, syncDatabase } = require('./models');
const { generalLimiter } = require('./middleware/rateLimiter');
const errorHandler = require('./middleware/errorHandler');
const ApiError = require('./utils/ApiError');

const authRoutes = require('./routes/authRoutes');
const aiRoutes = require('./routes/aiRoutes');
const planRoutes = require('./routes/planRoutes');
const weatherRoutes = require('./routes/weatherRoutes');
const expenseRoutes = require('./routes/expenseRoutes');

const PORT = process.env.PORT || 5000;
const NODE_ENV = process.env.NODE_ENV || 'development';
const isProduction = NODE_ENV === 'production';

const app = express();

// Trust the reverse proxy so secure cookies and client IPs (for rate limiting)
// are resolved correctly when running behind a load balancer in production.
app.set('trust proxy', 1);

// --- Cross-cutting middleware (order matters) -------------------------------

// 1. Security headers.
app.use(helmet());

// 2. CORS restricted to the trusted frontend origin, with credentials enabled
//    so the httpOnly auth cookie flows on cross-origin requests.
app.use(
  cors({
    origin: process.env.CLIENT_ORIGIN || 'http://localhost:5173',
    credentials: true,
  })
);

// 3. Body parsers for JSON and URL-encoded payloads.
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// 4. Cookie parsing so auth middleware can read the wanderai_token cookie.
app.use(cookieParser());

// 5. Response compression.
app.use(compression());

// 6. Request logging — concise in development, combined (Apache-style) in prod.
app.use(morgan(isProduction ? 'combined' : 'dev'));

// --- Rate limiting ----------------------------------------------------------

// Protect the entire API surface from excessive traffic.
app.use('/api', generalLimiter);

// --- Health probe -----------------------------------------------------------

app.get('/api/health', (req, res) => {
  res.status(200).json({
    status: 'ok',
    service: 'WanderAI API',
    timestamp: new Date().toISOString(),
  });
});

// --- Feature routes ---------------------------------------------------------

app.use('/api/auth', authRoutes);
app.use('/api/ai', aiRoutes);
app.use('/api/plans', planRoutes);
app.use('/api/weather', weatherRoutes);
app.use('/api/expenses', expenseRoutes);

// --- 404 handler for unmatched routes ---------------------------------------

app.use((req, res, next) => {
  next(new ApiError(404, 'Route not found'));
});

// --- Central error handler (must be registered LAST) ------------------------

app.use(errorHandler);

/**
 * Print a nicely formatted, multi-line startup banner to the console.
 *
 * @param {number|string} port - The port the server is listening on.
 */
function printBanner(port) {
  const banner = [
    '',
    '============================================================',
    '   WanderAI  —  Plan Smarter. Travel Better. Powered by AI.',
    '============================================================',
    '   Developer : Virendra Singh (IEC2024015)',
    '   Institute : IIIT Allahabad',
    '   GitHub    : Viru876',
    '   Email     : shekhawatvirendrasingh876@gmail.com',
    '------------------------------------------------------------',
    `   Environment : ${NODE_ENV}`,
    `   Server URL  : http://localhost:${port}`,
    `   Health      : http://localhost:${port}/api/health`,
    '============================================================',
    '',
  ].join('\n');

  // eslint-disable-next-line no-console
  console.log(banner);
}

/**
 * Boot the server: verify the database connection, reconcile the schema, print
 * the startup banner, and begin listening. On any failure during startup, log
 * the error and exit with a non-zero status so process managers can react.
 *
 * @returns {Promise<void>}
 */
async function start() {
  try {
    await sequelize.authenticate();
    await syncDatabase();

    app.listen(PORT, () => {
      printBanner(PORT);
    });
  } catch (err) {
    // eslint-disable-next-line no-console
    console.error('Failed to start WanderAI server:', err);
    process.exit(1);
  }
}

// Only start listening when this module is run directly (e.g. `node src/index.js`).
// When imported by tests, the app is returned without opening a socket.
if (require.main === module) {
  start();
}

module.exports = app;
