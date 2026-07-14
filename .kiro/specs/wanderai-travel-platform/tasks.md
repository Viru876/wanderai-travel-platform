# Implementation Plan: WanderAI Travel Platform

## Overview

This plan builds WanderAI in strict, incremental, dependency-ordered steps. The backend is built first (bottom-up: config and shared utilities, then models, then middleware, then services, then thin controllers, then routes, then the app bootstrap that wires everything together), followed by the frontend (scaffolding and design system, then the API/auth layer, then shared and 3D components, then pages, then routing wiring). Each phase ends with a checkpoint that verifies imports, wiring, and a passing build. Every task references the specific requirement clauses from `requirements.md` it satisfies.

Property-based tests use `fast-check` and validate the universal correctness properties from the design. All test sub-tasks are marked optional with `*` and can be skipped for a faster MVP.

## Tasks

### Phase A — Backend Foundation

- [x] 1. Scaffold the backend project
  - [x] 1.1 Create `server/package.json`, folder structure, and `.env.example`
    - Create `server/package.json` with `"author": "Virendra Singh"`, `type` module or CommonJS as needed, and scripts (`start`, `dev` via nodemon, `test`)
    - Add dependencies: express, sequelize, pg, pg-hstore, bcryptjs, jsonwebtoken, @google/generative-ai, axios, helmet, cors, express-rate-limit, morgan, dotenv, compression, cookie-parser; dev deps: jest (or vitest), supertest, fast-check, nodemon
    - Create the `server/src/{config,models,middleware,controllers,routes,services,utils}` directory tree
    - Create `server/.env.example` documenting DATABASE_URL/DB creds, `JWT_SECRET`, `GEMINI_API_KEY`, `OPENWEATHER_API_KEY`, `CLIENT_ORIGIN`, `NODE_ENV`, `PORT` with no real values
    - _Requirements: 10.1, 11.6, 13.1_

  - [x] 1.2 Implement `config/database.js` (Sequelize instance + connection pool)
    - Configure a Sequelize instance from environment variables with a tuned connection pool (`max`, `min`, `idle`, `acquire`)
    - Export the instance for reuse by models and the bootstrap
    - _Requirements: 11.6, 12.2_

- [x] 2. Implement shared utilities (DRY foundation)
  - [x] 2.1 Implement `utils/ApiError.js`
    - Typed error class extending `Error` carrying a `statusCode` and message
    - _Requirements: 3.6, 3.7, 6.4, 6.5, 10.4_

  - [x] 2.2 Implement `utils/asyncHandler.js`
    - Wrap async route handlers to forward rejected promises to `next(err)`
    - _Requirements: 10.4_

  - [x] 2.3 Implement `utils/sendToken.js`
    - Sign a JWT identifying the user, set the `wanderai_token` httpOnly cookie with `sameSite: 'strict'`, 7-day `maxAge`, and `secure` only in production
    - Return a sanitized user (password excluded) in the JSON body
    - _Requirements: 2.1, 2.2, 1.10_

  - [x]* 2.4 Write unit tests for `sendToken`
    - Assert cookie flags (`httpOnly`, `sameSite`, `maxAge`), production-only `secure`, and password exclusion from the body
    - _Requirements: 2.1, 2.2, 1.10_

- [x] 3. Implement data models
  - [x] 3.1 Implement `models/User.js`
    - Define fields (id UUID, name, unique validated email, password, avatar, bio ≤200, totalTrips)
    - Add `beforeSave` hook hashing password with bcrypt 12 rounds only when changed
    - Add `comparePassword` instance method and `toJSON`/scope that excludes `password`
    - _Requirements: 1.1, 1.9, 1.10, 11.1, 11.2_

  - [x]* 3.2 Write property test for password confidentiality and comparison
    - **Property: Password confidentiality** — for arbitrary passwords, the stored value is a bcrypt hash (never plaintext) and serialized output never contains `password`
    - **Property: comparePassword correctness** — `comparePassword(plain)` returns true for the original and false for any different string
    - **Validates: Requirements 11.1, 11.2, 1.10**

  - [x] 3.3 Implement `models/TravelPlan.js`
    - Define all fields including ENUMs (budgetType, travelStyle, companions), JSON `itinerary`, string arrays (packingList, cuisines, highlights), decimals, and `totalExpenses`
    - Add indexes on `userId`, `isPublic`, and `likes`
    - _Requirements: 4.1, 4.9, 5.1, 12.2_

  - [x] 3.4 Implement `models/Expense.js`
    - Define fields with the category ENUM (accommodation, food, transport, activities, shopping, other), amount, currency default INR, description, date
    - Add indexes on the `planId` and `userId` foreign keys
    - _Requirements: 7.1, 7.2, 12.2_

  - [x] 3.5 Implement `models/index.js` associations
    - Wire User→TravelPlan (`onDelete: CASCADE`), TravelPlan→Expense (`onDelete: CASCADE`), User→Expense, with the aliases from the design
    - Export models and a sync helper
    - _Requirements: 4.8, 7.8_

- [x] 4. Implement cross-cutting middleware
  - [x] 4.1 Implement `middleware/auth.js`
    - Read `wanderai_token` from cookies, verify the JWT, resolve and attach `req.user` (password excluded); on missing/invalid token respond 401 without attaching a user
    - _Requirements: 2.3, 2.4_

  - [x] 4.2 Implement `middleware/errorHandler.js`
    - Central error exit point translating Sequelize unique (409) and validation (400) errors, `JsonWebTokenError` (401 invalid) and `TokenExpiredError` (401 session expired); hide stack traces in production
    - _Requirements: 2.5, 2.6, 10.4, 10.5, 11.7_

  - [x] 4.3 Implement `middleware/rateLimiter.js`
    - Export `generalLimiter` (100 / 15 min) and `authLimiter` (10 / 15 min)
    - _Requirements: 11.4, 11.5_

- [x] 5. Implement the service layer (business logic)
  - [x] 5.1 Implement `services/geminiService.js`
    - `buildPrompt(params)` producing the strict-JSON schema prompt; `parseResponse(raw)` stripping fences and safely parsing (throw `ApiError(502)` on unparseable); `validateShape` ensuring all required keys/arrays and N-day itinerary
    - `generateItinerary(params)` translating SDK/network failures to `ApiError(503)` and never returning partial objects
    - _Requirements: 3.1, 3.2, 3.3, 3.4, 3.5, 3.6, 3.7, 10.2, 10.3_

  - [x]* 5.2 Write unit tests for `geminiService` parsing
    - Test `parseResponse` against fenced/dirty/valid/invalid payloads and `validateShape` rejection of missing keys
    - _Requirements: 3.2, 3.6_

  - [x]* 5.3 Write property test for the itinerary parser
    - **Property: AI schema conformance** — for arbitrary raw model output, `generateItinerary`/`parseResponse` either returns a schema-valid Itinerary_Object or throws a typed `ApiError`; it never returns a partial object
    - **Validates: Requirements 3.6**

  - [x] 5.4 Implement `services/weatherService.js`
    - `getWeather({city,country,lat,lon})` calling OpenWeather, normalizing to the compact shape (location, temp, feelsLike, condition, description, icon, humidity, windSpeed); throw `ApiError(404)` on unknown location and `ApiError(503)` on other failures; reject when neither city nor lat/lon provided (400)
    - _Requirements: 6.1, 6.2, 6.3, 6.4, 6.5, 6.6, 10.3_

  - [x]* 5.5 Write unit tests for `weatherService` normalization
    - Mock OpenWeather responses; assert normalized shape, 404 mapping, 503 mapping, and 400 on missing inputs
    - _Requirements: 6.3, 6.4, 6.5, 6.6_

- [x] 6. Implement thin controllers
  - [x] 6.1 Implement `controllers/authController.js`
    - `register` (unique validated email, 409 on duplicate, 400 on invalid email/bio), `login` (401 generic on mismatch), `logout` (always clears cookie), `me`, `updateProfile` (name/bio/avatar, exclude password) delegating to models and `sendToken`
    - _Requirements: 1.1, 1.2, 1.3, 1.4, 1.5, 1.6, 1.7, 1.8, 1.9, 1.10, 10.1_

  - [x] 6.2 Implement `controllers/aiController.js`
    - Validate request shape, delegate to `geminiService.generateItinerary`, respond 200 with data; no business logic
    - _Requirements: 3.8, 10.1_

  - [x] 6.3 Implement `controllers/planController.js`
    - Create (require title/destination/duration → 400 otherwise), list own plans, get single (owner or public else 403), update/delete with ownership enforcement (403 on non-owner), delete cascades expenses, community listing (public only, optional destination/travelStyle/budgetType filters, sort recent|popular, limit/offset pagination with total page count and min limit 1), like, visibility toggle
    - _Requirements: 4.1, 4.2, 4.3, 4.4, 4.5, 4.6, 4.7, 4.8, 5.1, 5.2, 5.3, 5.4, 5.5, 5.6, 5.7, 5.8, 12.3, 10.1_

  - [x] 6.4 Implement `controllers/weatherController.js`
    - Validate presence of city or lat/lon, delegate to `weatherService.getWeather`, respond with normalized data; no business logic
    - _Requirements: 6.1, 6.2, 6.6, 10.1_

  - [x] 6.5 Implement `controllers/expenseController.js`
    - Add expense (linked to plan+user), list plan expenses with per-category analytics and plan total (sum of amounts), over/under-budget flag when budget set and none when no budget, update/delete with ownership (403 non-owner) updating plan total
    - _Requirements: 7.1, 7.2, 7.3, 7.4, 7.5, 7.6, 7.7, 7.8, 7.9, 10.1_

  - [x]* 6.6 Write property tests for ownership and expense aggregation
    - **Property: Ownership enforcement** — for arbitrary `req.user.id` and resource `userId`, mutating operations are permitted iff they are equal, otherwise a 403 is produced
    - **Property: Expense aggregation** — for arbitrary arrays of expense amounts, the computed plan total equals their sum
    - **Validates: Requirements 4.7, 7.4, 7.9**

- [x] 7. Implement routes
  - [x] 7.1 Implement `routes/authRoutes.js`
    - Mount register/login (with `authLimiter`), logout, me, profile with `auth` on protected routes
    - _Requirements: 1.1, 1.4, 1.6, 1.7, 1.8, 11.5_

  - [x] 7.2 Implement `routes/aiRoutes.js`
    - `POST /generate` protected by `auth`
    - _Requirements: 3.1, 2.3_

  - [x] 7.3 Implement `routes/planRoutes.js`
    - Mount plan CRUD, `/community` (public), `/:id/like`, `/:id/visibility` with `auth` on protected routes
    - _Requirements: 4.1, 4.3, 4.4, 4.6, 5.1, 5.7, 5.8_

  - [x] 7.4 Implement `routes/weatherRoutes.js`
    - `GET /` protected by `auth`
    - _Requirements: 6.1, 2.3_

  - [x] 7.5 Implement `routes/expenseRoutes.js`
    - Mount add, `GET /plan/:planId`, update, delete with `auth`
    - _Requirements: 7.1, 7.3, 7.8, 7.9_

- [x] 8. Implement app bootstrap `src/index.js`
  - Apply helmet, `cors` with trusted origin and `credentials: true`, compression, morgan, cookie-parser, and `generalLimiter` on `/api`
  - Mount all route modules under `/api/*`, add `GET /api/health`, register the central `errorHandler` last
  - Print the WanderAI startup banner with the Developer_Identity, connect to the database, sync models, and listen
  - _Requirements: 8 (none), 10.4, 11.3, 11.4, 12.1, 13.1, 13.2, 13.3_

- [x]* 9. Backend integration tests (supertest)
  - [x]* 9.1 Auth flow integration test
    - register → me → logout; assert cookie set/cleared, password never returned, 409 on duplicate, 401 on bad credentials
    - _Requirements: 1.1, 1.2, 1.4, 1.5, 1.7, 1.10_

  - [x]* 9.2 Plan CRUD + ownership integration test
    - Create/list/get/update/delete; assert 403 on non-owner access/mutation and cascade delete of expenses
    - _Requirements: 4.1, 4.3, 4.4, 4.5, 4.7, 4.8_

  - [x]* 9.3 Community filter/sort/pagination integration test
    - Assert public-only results, filter subsets, popular/recent ordering, 12-per-page default with total pages, and page/limit slicing
    - _Requirements: 5.1, 5.2, 5.3, 5.4, 5.5, 5.6, 12.3_

  - [x]* 9.4 Expense analytics integration test
    - Assert per-category analytics, plan total equals sum, over/under-budget flags, no over-budget when no budget, and ownership on mutations
    - _Requirements: 7.3, 7.4, 7.5, 7.6, 7.7, 7.9_

- [x] 10. Backend checkpoint
  - Verify all backend imports resolve, routes mount, models sync, and the server boots; ensure the build/lint and all backend tests pass, ask the user if questions arise.

### Phase B — Frontend

- [x] 11. Scaffold the frontend project
  - Create `client/package.json` with `"author": "Virendra Singh"` and dependencies (react, react-dom, react-router-dom, axios, tailwindcss, framer-motion, three, @react-three/fiber, @react-three/drei, react-hot-toast, lucide-react, recharts, react-hook-form; build: vite, @vitejs/plugin-react)
  - Create `vite.config.js`, `tailwind.config.js` with the WanderAI design tokens, `postcss.config.js`, `client/.env.example` (`VITE_API_URL`), and `index.html` with the meta author tag crediting Virendra Singh
  - _Requirements: 9.1, 11.6, 13.1, 13.3_

- [x] 12. Implement `src/index.css` design system
  - Define CSS tokens (bg-void, bg-surface, accents, text, border-glass), import Inter, add glass-card / gradient-text / primary-button utilities and keyframe animations
  - _Requirements: 9.8_

- [x] 13. Implement the API and auth layer
  - [x] 13.1 Implement `api/axios.js`
    - Shared instance with `withCredentials: true` and a 401 response interceptor
    - _Requirements: 9.4, 11.3_

  - [x] 13.2 Implement `context/AuthContext.jsx` and `hooks/useAuth.js`
    - Bootstrap session via `GET /api/auth/me` on mount; expose `user`, `loading`, `login`, `register`, `logout`, `updateProfile`
    - _Requirements: 9.4, 2.3_

  - [x] 13.3 Implement `hooks/usePlans.js`
    - Centralize plan CRUD and community fetching (filters, sort, pagination)
    - _Requirements: 4.1, 4.3, 5.2, 5.3, 5.5, 5.6_

- [x] 14. Implement shared components
  - [x] 14.1 Implement `Loader.jsx` and `ProtectedRoute.jsx`
    - `ProtectedRoute` shows `Loader` while loading and redirects unauthenticated users to `/login`
    - _Requirements: 9.2, 9.3_

  - [x] 14.2 Implement `Navbar.jsx` and `Footer.jsx`
    - `Footer` displays the Developer_Identity and the tagline; no references to prior projects
    - _Requirements: 9.1, 13.1, 13.2, 13.4_

  - [x] 14.3 Implement `PlanCard.jsx`, `WeatherWidget.jsx`, and `ExpenseChart.jsx`
    - `PlanCard` reusable for Dashboard/Community; `WeatherWidget` consumes the normalized weather object; `ExpenseChart` wraps Recharts (pie by category + bar over time)
    - _Requirements: 6.3, 7.10, 9.8_

  - [x]* 14.4 Write render tests for `ProtectedRoute`, `AuthContext`, `PlanCard`, `WeatherWidget`
    - Assert `ProtectedRoute` redirect when unauthenticated, `AuthContext` session bootstrap, and component rendering
    - _Requirements: 9.2, 9.3, 9.4_

- [x] 15. Implement 3D scene components
  - [x] 15.1 Implement `three/GlobeScene.jsx`
    - MiniGlobe: sphere with atmosphere, instanced orbiting pins, `Points` starfield, OrbitControls with autoRotate/damping
    - _Requirements: 8.1_

  - [x] 15.2 Implement `three/HeroScene.jsx`
    - Compose the globe + orbiting instanced pins + particle field; cap `dpr` at 2, pause the render loop and auto-rotation together when the tab is hidden, and reduce particle count / disable zoom on mobile
    - _Requirements: 8.1, 8.3, 8.4, 8.5_

- [x] 16. Implement pages
  - [x] 16.1 Implement `pages/Landing.jsx`
    - All five sections plus footer; lazy-load the 3D `HeroScene` with a `Loader` fallback
    - _Requirements: 8.2, 9.1, 12.5_

  - [x] 16.2 Implement `pages/Login.jsx` and `pages/Register.jsx`
    - React Hook Form validation, password-strength meter on Register, toast feedback; block submit on invalid input
    - _Requirements: 9.1, 9.6, 9.7_

  - [x] 16.3 Implement `pages/Dashboard.jsx`
    - Stats summary plus a grid of `PlanCard`s from the user's plans
    - _Requirements: 9.1, 4.3_

  - [x] 16.4 Implement `pages/CreatePlan.jsx`
    - Multi-step form; call AI generate with a multi-step loading screen; persist the resulting plan
    - _Requirements: 9.1, 9.5, 3.1, 12.4_

  - [x] 16.5 Implement `pages/PlanDetail.jsx`
    - All six tabs (itinerary, weather, expenses, packing, cuisine, tips) using `WeatherWidget` and `ExpenseChart`
    - _Requirements: 9.1, 6.1, 7.3_

  - [x] 16.6 Implement `pages/Community.jsx`
    - Filters, sort, pagination, and like via `usePlans`
    - _Requirements: 9.1, 5.1, 5.2, 5.3, 5.4, 5.5, 5.6, 5.7_

  - [x] 16.7 Implement `pages/Expense.jsx` and `pages/Profile.jsx`
    - Cross-trip analytics charts on Expense; profile view/update on Profile
    - _Requirements: 9.1, 7.10, 1.8_

- [x] 17. Wire routing and app shell
  - Implement `App.jsx` with the router, `ProtectedRoute`-wrapped routes, `Navbar`, `Footer`, and `Toaster`; route-level lazy loading of heavy pages
  - Implement `main.jsx` mounting the app inside `AuthContext`
  - _Requirements: 9.1, 9.2, 9.7, 12.5_

- [x] 18. Frontend checkpoint
  - Verify all frontend imports resolve, routing renders, protected routes redirect, and the Vite build passes; ensure frontend tests pass, ask the user if questions arise.

### Phase C — Config & Docs

- [x] 19. Add root config and documentation
  - Create the root `.gitignore` (node_modules, `.env`, build outputs)
  - Create `README.md` with the full Developer_Identity, tagline, features, tech stack, and setup instructions; confirm no references to Travel Rogue, krishkumarpatel, or Krish Patel exist anywhere
  - _Requirements: 13.1, 13.2, 13.3, 13.4_

## Notes

- Tasks marked with `*` are optional (unit, property, and integration tests) and can be skipped for a faster MVP.
- Each task references specific requirement clauses for traceability.
- Property-based tests use `fast-check` and validate the universal correctness properties from the design; unit tests cover specific examples and edge cases.
- Checkpoints (tasks 10 and 18) enforce incremental validation and a passing build after each phase, per the request to verify imports, routing, APIs, models, UI, and builds.
- The backend is fully built and wired (through task 10) before the frontend begins, matching the requested build order.

## Task Dependency Graph

```json
{
  "waves": [
    { "id": 0, "tasks": ["1.1"] },
    { "id": 1, "tasks": ["1.2", "2.1", "2.2"] },
    { "id": 2, "tasks": ["2.3", "3.1", "3.3", "3.4"] },
    { "id": 3, "tasks": ["2.4", "3.2", "3.5", "4.1", "4.2", "4.3", "5.1", "5.4"] },
    { "id": 4, "tasks": ["5.2", "5.3", "5.5", "6.1", "6.2", "6.3", "6.4", "6.5"] },
    { "id": 5, "tasks": ["6.6", "7.1", "7.2", "7.3", "7.4", "7.5"] },
    { "id": 6, "tasks": ["8"] },
    { "id": 7, "tasks": ["9.1", "9.2", "9.3", "9.4"] },
    { "id": 8, "tasks": ["11"] },
    { "id": 9, "tasks": ["12", "13.1"] },
    { "id": 10, "tasks": ["13.2", "13.3", "15.1"] },
    { "id": 11, "tasks": ["14.1", "14.2", "14.3", "15.2"] },
    { "id": 12, "tasks": ["14.4", "16.1", "16.2", "16.3", "16.4", "16.5", "16.6", "16.7"] },
    { "id": 13, "tasks": ["17"] },
    { "id": 14, "tasks": ["19"] }
  ]
}
```
