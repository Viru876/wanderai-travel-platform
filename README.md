# WanderAI

> **Plan Smarter. Travel Better. Powered by AI.**

WanderAI is a full-stack travel planning platform that turns a few trip
preferences into a complete, day-by-day itinerary using Google Gemini. It layers
real-time weather, budget-aware expense tracking with analytics, a community feed
of shared plans, packing lists, local cuisine suggestions, and an interactive 3D
globe landing experience into a single cohesive product.

---

## Live Demo

- **App:** [https://wanderai-frontend-qmoz.onrender.com](https://wanderai-frontend-qmoz.onrender.com)
- **Backend health check:** [https://wanderai-backend-yvjn.onrender.com/api/health](https://wanderai-backend-yvjn.onrender.com/api/health)

> The backend is hosted on Render's free tier, so if it's been idle the first
> request may take 30-60 seconds to wake up. Please be patient on first load.

**Demo login** (no registration required):

- Email: `maya@demo.wanderai`
- Password: `Demo1234!`

---

## Developer

**Virendra Singh** · Enrollment **IEC2024015** · **IIIT Allahabad**

- Email: [shekhawatvirendrasingh876@gmail.com](mailto:shekhawatvirendrasingh876@gmail.com)
- GitHub: [https://github.com/Viru876](https://github.com/Viru876)

---

## Overview

WanderAI helps travelers move from an idea to a ready-to-use plan in minutes.
Sign up, describe where and how you want to travel, and the platform generates a
structured itinerary tailored to your budget, travel style, and companions. From
there you can check the forecast, log and analyze expenses, share your plan with
the community, and keep a running list of what to pack and what to eat.

## Features

- **AI itineraries** — day-by-day plans generated via Google Gemini
  (`gemini-3.5-flash`, configurable via the optional `GEMINI_MODEL` env var
  which defaults to that model in code) with strict JSON validation, tuned to
  budget, travel style, duration, and companions.
- **Real-time weather** — current conditions for any destination through the
  OpenWeather API, normalized to a compact widget-friendly shape.
- **Expense tracking + analytics** — per-category breakdowns, plan totals, and
  over/under-budget flags visualized with charts.
- **Community sharing** — browse public plans with filters (destination, travel
  style, budget), sorting (recent / popular), and pagination.
- **Saved plans** — create, update, and manage your own trips from a personal
  dashboard.
- **Google Sign-In** — one-click OAuth authentication alongside traditional
  email/password, verified server-side via `google-auth-library`.
- **Packing lists** — AI-suggested items to bring for each trip.
- **Local cuisine** — recommended dishes and food highlights per destination.
- **Interactive 3D globe** — a React Three Fiber landing scene with an orbiting,
  auto-rotating globe and particle starfield.

## Tech Stack

**Frontend**

- React 18 + Vite
- TailwindCSS
- Framer Motion
- React Three Fiber / Three.js (`@react-three/fiber`, `@react-three/drei`)
- React Router v6
- Axios
- Recharts
- React Hook Form
- React Hot Toast
- Lucide (icons)

**Backend**

- Node.js + Express
- PostgreSQL + Sequelize
- JWT + bcryptjs (auth via an httpOnly cookie named `wanderai_token`)
- `@google/generative-ai`
- helmet, cors, express-rate-limit
- morgan, compression, cookie-parser

## Project Structure

```
project_3_kiro/
├── .gitignore
├── README.md
├── backend/                 # Node.js + Express API
│   ├── .env.example
│   ├── jest.config.js
│   ├── package.json
│   ├── src/
│   │   ├── config/          # Sequelize instance + DB connection pool
│   │   ├── controllers/     # Thin request handlers (auth, ai, plan, weather, expense)
│   │   ├── middleware/       # auth, errorHandler, rateLimiter
│   │   ├── models/          # User, TravelPlan, Expense + associations
│   │   ├── routes/          # /auth, /ai, /plans, /weather, /expenses
│   │   ├── services/        # geminiService, weatherService (business logic)
│   │   ├── utils/           # ApiError, asyncHandler, sendToken
│   │   └── index.js         # App bootstrap and server entry point
│   └── tests/               # Jest unit, property-based, and integration tests
└── frontend/                # React 18 + Vite SPA
    ├── .env.example
    ├── index.html
    ├── package.json
    └── src/
        ├── api/             # Axios instance
        ├── components/      # Shared UI + three/ (3D scenes)
        ├── context/         # AuthContext
        ├── hooks/           # useAuth, usePlans
        └── pages/           # Landing, Login, Register, Dashboard, etc.
```

## Prerequisites

- **Node.js** >= 18
- **PostgreSQL** (a running instance and a database)
- A **Google Gemini** API key
- An **OpenWeather** API key

## Setup & Run

### Backend

```bash
cd backend
npm install

# Create your environment file and fill in real values
cp .env.example .env
# Set DATABASE_URL (or the individual DB_* vars), JWT_SECRET,
# GEMINI_API_KEY, OPENWEATHER_API_KEY, and CLIENT_ORIGIN

# Start in watch mode (nodemon)
npm run dev
# ...or start normally
npm start
```

The API runs on **http://localhost:5000**. A health check is available at
**`GET /api/health`**.

### Frontend

```bash
cd frontend
npm install

# Create your environment file
cp .env.example .env
# Ensure VITE_API_URL=http://localhost:5000/api

# Start the Vite dev server
npm run dev
# ...or build for production
npm run build
```

The dev server runs on **http://localhost:5173**.

## Docker

WanderAI ships with a production-friendly Docker setup that runs the database,
API, and SPA together. nginx serves the built frontend and reverse-proxies
`/api` to the backend, so the browser talks to a single same-origin host and the
httpOnly `wanderai_token` cookie works without CORS complications.

### Prerequisites

- **Docker** (Engine 20.10+)
- **Docker Compose** (the `docker compose` plugin, v2)

### Configure

From the project root, copy the compose environment template and fill in your
values:

```bash
cp .env.example .env
# Set JWT_SECRET, GEMINI_API_KEY, and OPENWEATHER_API_KEY.
# POSTGRES_USER / POSTGRES_PASSWORD / POSTGRES_DB default to wanderai.
```

Your real `.env` is git-ignored — only `.env.example` is committed, so no
secrets are stored in the repository or baked into the images.

### Build & run

```bash
docker compose up --build
```

This builds all images and starts three services:

| Service    | Image             | Purpose                                   |
| ---------- | ----------------- | ----------------------------------------- |
| `db`       | `postgres:16-alpine` | PostgreSQL, data persisted in a volume |
| `backend`  | built from `./backend`  | Node.js + Express API on port 5000  |
| `frontend` | built from `./frontend` | nginx serving the SPA + `/api` proxy |

Once it's up:

- App: **http://localhost:8080**
- API health: **http://localhost:8080/api/health**

Stop the stack with `Ctrl+C`, or run it detached with `docker compose up --build -d`
and stop it later with `docker compose down`.

### Data persistence

PostgreSQL data lives in the named volume **`pgdata`**, so it survives
`docker compose down` and container rebuilds. To wipe the database and start
fresh, remove the volume with `docker compose down -v`.

### Seed demo data (inside the container)

With the stack running, populate the community page with sample public plans:

```bash
docker compose exec backend npm run seed
```

## Demo data

To populate the community page with sample public plans locally (without Docker):

```bash
cd backend
npm run seed
```

This creates a few demo accounts and public travel plans so the community feed
isn't empty. It's safe to re-run — it won't duplicate the seed data.

## Environment Variables

### Backend (`backend/.env`)

| Variable              | Description                                                        | Example                                          |
| --------------------- | ------------------------------------------------------------------ | ------------------------------------------------ |
| `NODE_ENV`            | Runtime environment: `development` \| `production` \| `test`       | `development`                                    |
| `PORT`                | Port the Express server listens on                                 | `5000`                                           |
| `DATABASE_URL`        | PostgreSQL connection string (preferred)                           | `postgres://user:pass@localhost:5432/wanderai`   |
| `DB_HOST`             | DB host (used when `DATABASE_URL` is unset)                        | `localhost`                                      |
| `DB_PORT`             | DB port                                                            | `5432`                                           |
| `DB_NAME`             | Database name                                                      | `wanderai`                                       |
| `DB_USER`             | Database user                                                      | `postgres`                                       |
| `DB_PASSWORD`         | Database password                                                  | `your_db_password`                               |
| `JWT_SECRET`          | Secret used to sign the `wanderai_token` JWT                       | `a_long_random_secret`                           |
| `GEMINI_API_KEY`      | Google Gemini (`gemini-3.5-flash`, configurable via optional `GEMINI_MODEL` env var, which defaults to that model in code) API key | `your_gemini_api_key`      |
| `OPENWEATHER_API_KEY` | OpenWeather API key                                                | `your_openweather_api_key`                       |
| `CLIENT_ORIGIN`       | Trusted frontend origin allowed to send credentialed requests      | `http://localhost:5173`                          |
| `GOOGLE_CLIENT_ID`    | Google OAuth Client ID for Google Sign-In verification (optional; feature is skipped server-side if unset) | `your_google_oauth_client_id` |

### Frontend (`frontend/.env`)

| Variable                | Description                                                                                 | Example                       |
| ------------------------ | -------------------------------------------------------------------------------------------- | ------------------------------ |
| `VITE_API_URL`          | Base URL of the WanderAI backend                                                             | `http://localhost:5000/api`   |
| `VITE_GOOGLE_CLIENT_ID` | Google OAuth Client ID for the Google Sign-In button (optional; button is hidden if unset)   | `your_google_oauth_client_id` |

## API Overview

All endpoints are mounted under `/api`. Protected routes require the
`wanderai_token` httpOnly cookie set at login/registration.

| Group                  | Endpoints (methods)                                                                                       | Auth        |
| ---------------------- | --------------------------------------------------------------------------------------------------------- | ----------- |
| `/api/auth`            | `POST /register`, `POST /login`, `POST /logout`, `GET /me`, `PUT /profile`                                | Mixed*      |
| `/api/auth/google`     | `POST /` — Google Sign-In, accepts a verified Google ID token                                             | Public**    |
| `/api/ai/generate`     | `POST /` — generate an itinerary via Gemini                                                               | Required    |
| `/api/plans`           | `POST /`, `GET /`, `GET /:id`, `PUT /:id`, `DELETE /:id`, `POST /:id/like`, `PATCH /:id/visibility`        | Required    |
| `/api/plans/community` | `GET /` — public plans with filters, sort (recent \| popular), and pagination                             | Public      |
| `/api/weather`         | `GET /` — normalized current weather by city or lat/lon                                                   | Required    |
| `/api/expenses`        | `POST /`, `GET /plan/:planId` (with analytics), `PUT /:id`, `DELETE /:id`                                  | Required    |

\* `register`/`login`/`logout` are public (registration and login are rate
limited); `me` and `profile` require authentication.

\*\* `auth/google` is public but rate-limited the same as `login`/`register`.

## Testing

### Backend

```bash
cd backend
npm test
```

The backend uses **Jest** and covers:

- **Unit tests** — services and utilities (e.g., `geminiService`, `weatherService`, `sendToken`).
- **Property-based tests** — universal correctness properties using **fast-check**
  (password confidentiality, itinerary schema conformance, ownership enforcement,
  expense aggregation).
- **Integration tests** — full request/response flows with supertest. These
  gracefully **skip** when no PostgreSQL test database is available. To enable
  them, set `TEST_DATABASE_URL` (or `DATABASE_URL`) to a reachable Postgres
  instance before running the tests.

### Frontend

```bash
cd frontend
npm test
```

The frontend uses **Vitest** for component and render tests.

## Scripts

### Backend

| Script          | Description                          |
| --------------- | ------------------------------------ |
| `npm start`     | Run the server with Node             |
| `npm run dev`   | Run the server with nodemon (watch)  |
| `npm test`      | Run the Jest test suite              |

### Frontend

| Script            | Description                       |
| ----------------- | --------------------------------- |
| `npm run dev`     | Start the Vite dev server         |
| `npm run build`   | Build for production              |
| `npm run preview` | Preview the production build      |
| `npm test`        | Run the Vitest test suite         |

## Deployment

WanderAI is deployed with the backend running as a Dockerized Web Service on
Render, the frontend as a Render Static Site, and PostgreSQL hosted on
[Neon.tech](https://neon.tech). The platform was built end-to-end using a
spec-driven development workflow (requirements → design → tasks), with full
test coverage — Jest and fast-check property-based tests on the backend, and
Vitest on the frontend.

## License

MIT © 2025 Virendra Singh

Permission is hereby granted, free of charge, to any person obtaining a copy of
this software and associated documentation files, to deal in the software
without restriction, including the rights to use, copy, modify, merge, publish,
and distribute it, subject to the inclusion of the above copyright notice.
