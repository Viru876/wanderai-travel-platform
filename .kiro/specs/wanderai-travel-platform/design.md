# Design Document: WanderAI Travel Platform

> **Project:** WanderAI — "Plan Smarter. Travel Better. Powered by AI."
> **Developer:** Virendra Singh (Enrollment IEC2024015), IIIT Allahabad
> **Contact:** shekhawatvirendrasingh876@gmail.com · GitHub: https://github.com/Viru876

## Overview

WanderAI is a production-ready, full-stack AI travel planning platform. It generates complete, day-by-day travel itineraries with Google Gemini (`gemini-1.5-flash`), enriches them with real-time weather (OpenWeather), tracks trip expenses with visual analytics, and lets travelers share plans within a public community. The frontend is a React 18 + Vite single-page application featuring an interactive 3D globe landing experience built with React Three Fiber; the backend is a layered Node.js + Express API backed by PostgreSQL via Sequelize.

The system is designed as an enterprise-grade, layered application. The guiding principle is a strict separation of concerns: HTTP controllers stay thin and only orchestrate request/response flow, while all business logic lives in a dedicated service layer. External integrations (Gemini, OpenWeather) are isolated behind service abstractions so they can be swapped, mocked, or rate-limited independently of the routes that use them. Cross-cutting concerns — authentication, error handling, rate limiting, security headers — are implemented as composable Express middleware.

The design targets scale from day one: stateless JWT authentication over httpOnly cookies, connection-pooled database access, response compression, indexed queries with pagination for community browsing, and a component-driven frontend with lazy-loaded heavy 3D assets. Every architectural decision below is justified against SOLID principles and the goal of serving thousands of concurrent users.

## Architecture

### Layered / Enterprise Architecture

WanderAI follows a classic layered architecture on the backend. Each layer depends only on the layer directly beneath it, and dependencies point inward toward the domain.

```mermaid
graph TD
    subgraph Client["Frontend — React SPA"]
        UI[Pages & Components]
        Ctx[AuthContext + Hooks]
        AX[Axios API Client]
    end

    subgraph Edge["Express Edge / Middleware"]
        HELMET[helmet]
        CORS[cors]
        RL[express-rate-limit]
        CP[cookie-parser]
        COMP[compression]
        MORGAN[morgan]
    end

    subgraph API["Route Layer"]
        R1[auth routes]
        R2[plan routes]
        R3[ai routes]
        R4[weather routes]
        R5[expense routes]
    end

    subgraph CTRL["Controller Layer — thin"]
        C1[authController]
        C2[planController]
        C3[aiController]
        C4[weatherController]
        C5[expenseController]
    end

    subgraph SVC["Service Layer — business logic"]
        S1[geminiService]
        S2[weatherService]
    end

    subgraph DATA["Data Layer — Sequelize ORM"]
        M1[User]
        M2[TravelPlan]
        M3[Expense]
    end

    EXT1[(Google Gemini API)]
    EXT2[(OpenWeather API)]
    DB[(PostgreSQL)]

    AX --> Edge --> API --> CTRL
    C3 --> S1 --> EXT1
    C4 --> S2 --> EXT2
    C1 --> DATA
    C2 --> DATA
    C5 --> DATA
    DATA --> DB
    UI --> Ctx --> AX
```

### SOLID Rationale

- **Single Responsibility.** Controllers only translate HTTP to service calls and shape responses. Services own domain rules (prompt construction, JSON parsing, weather normalization). Models own persistence and validation. Middleware owns cross-cutting concerns. No file mixes these responsibilities.
- **Open/Closed.** New AI providers or weather sources can be added by introducing a new service that satisfies the same method contract; controllers do not change. New routes are added without touching existing ones.
- **Liskov Substitution.** Service abstractions expose stable method signatures (e.g. `generateItinerary(params)`), so a mock or alternate implementation can substitute the real one in tests without breaking callers.
- **Interface Segregation.** Each service exposes a small, focused surface (Gemini service does generation only; weather service does forecasts only) rather than one god-object.
- **Dependency Inversion.** Controllers depend on service modules (abstractions), not on the SDK/HTTP details of Gemini or OpenWeather. The external SDK lives entirely inside the service.

### Service-Layer Separation

The service layer is the heart of the "thin controller" mandate. A controller for AI generation, for example, does nothing but validate the request shape, delegate to `geminiService.generateItinerary()`, and return the result. All prompt engineering, response parsing, retry logic, and error translation live inside the service. This keeps controllers trivially testable and allows the AI logic to evolve independently.

### Request Lifecycle

```mermaid
sequenceDiagram
    participant U as User (Browser)
    participant M as Express Middleware
    participant R as Router
    participant C as Controller
    participant S as Service / Model
    participant E as External API / DB

    U->>M: HTTP request (+ httpOnly cookie)
    M->>M: helmet, cors, rate-limit, cookie-parser, compression, morgan
    M->>R: forward if allowed
    R->>C: matched route handler
    C->>C: validate input
    C->>S: delegate business logic
    S->>E: query DB / call Gemini or OpenWeather
    E-->>S: data
    S-->>C: domain result
    C-->>U: JSON response
    Note over M,C: errors bubble to central errorHandler
```

## Tech Stack

**Frontend**
- React 18 + Vite (JavaScript) — fast dev server, optimized production build
- TailwindCSS — utility-first styling with the WanderAI design tokens
- Framer Motion — page transitions and micro-interactions
- React Three Fiber + Three.js + @react-three/drei — 3D globe landing scene
- React Router DOM v6 — client routing with protected routes
- Axios — HTTP client with a shared instance (`withCredentials`)
- React Hot Toast — notifications
- Lucide React — icon set
- Recharts — expense analytics charts
- React Hook Form — form state and validation

**Backend**
- Node.js + Express.js — HTTP server and routing
- PostgreSQL + Sequelize ORM — relational persistence
- JWT + bcryptjs — auth (httpOnly cookie `wanderai_token`, bcrypt 12 rounds)
- @google/generative-ai — Gemini `gemini-1.5-flash`
- OpenWeather API — real-time weather/forecast
- helmet, cors, express-rate-limit — security & abuse protection
- morgan — request logging
- dotenv — environment configuration
- compression — gzip responses
- cookie-parser — parse the auth cookie

## Project Structure

```text
wanderai/
├── server/
│   ├── src/
│   │   ├── config/
│   │   │   └── database.js            # Sequelize instance + pool config
│   │   ├── models/
│   │   │   ├── User.js
│   │   │   ├── TravelPlan.js
│   │   │   ├── Expense.js
│   │   │   └── index.js               # associations + sync
│   │   ├── middleware/
│   │   │   ├── auth.js                # JWT verify from cookie
│   │   │   ├── errorHandler.js        # central error translation
│   │   │   └── rateLimiter.js         # generalLimiter, authLimiter
│   │   ├── controllers/
│   │   │   ├── authController.js
│   │   │   ├── planController.js
│   │   │   ├── aiController.js
│   │   │   ├── weatherController.js
│   │   │   └── expenseController.js
│   │   ├── routes/
│   │   │   ├── authRoutes.js
│   │   │   ├── planRoutes.js
│   │   │   ├── aiRoutes.js
│   │   │   ├── weatherRoutes.js
│   │   │   └── expenseRoutes.js
│   │   ├── services/
│   │   │   ├── geminiService.js       # prompt build + JSON parse
│   │   │   └── weatherService.js
│   │   ├── utils/
│   │   │   ├── ApiError.js            # typed error class
│   │   │   ├── asyncHandler.js        # async try/catch wrapper
│   │   │   └── sendToken.js           # sign JWT + set cookie
│   │   └── index.js                   # app bootstrap + startup banner
│   ├── .env.example
│   └── package.json                   # author: Virendra Singh
└── client/
    ├── src/
    │   ├── api/axios.js
    │   ├── context/AuthContext.jsx
    │   ├── hooks/
    │   │   ├── useAuth.js
    │   │   └── usePlans.js
    │   ├── components/
    │   │   ├── Navbar.jsx
    │   │   ├── Footer.jsx             # developer identity
    │   │   ├── Loader.jsx
    │   │   ├── ProtectedRoute.jsx
    │   │   ├── PlanCard.jsx
    │   │   ├── ExpenseChart.jsx
    │   │   ├── WeatherWidget.jsx
    │   │   └── three/
    │   │       ├── HeroScene.jsx
    │   │       └── GlobeScene.jsx
    │   ├── pages/
    │   │   ├── Landing.jsx
    │   │   ├── Login.jsx
    │   │   ├── Register.jsx
    │   │   ├── Dashboard.jsx
    │   │   ├── CreatePlan.jsx
    │   │   ├── PlanDetail.jsx
    │   │   ├── Community.jsx
    │   │   ├── Expense.jsx
    │   │   └── Profile.jsx
    │   ├── App.jsx
    │   ├── main.jsx
    │   └── index.css                  # Tailwind + design tokens
    ├── index.html                     # meta author: Virendra Singh
    └── package.json                   # author: Virendra Singh
```

## Data Models

### Entity Relationship

```mermaid
erDiagram
    USER ||--o{ TRAVELPLAN : "has many"
    TRAVELPLAN ||--o{ EXPENSE : "has many"
    USER ||--o{ EXPENSE : "has many"

    USER {
        uuid id PK
        string name
        string email UK
        string password
        string avatar
        string bio
        int totalTrips
    }
    TRAVELPLAN {
        uuid id PK
        string title
        string destination
        string country
        int duration
        decimal budget
        enum budgetType
        enum travelStyle
        enum companions
        date startDate
        text description
        string coverImage
        bool isPublic
        bool aiGenerated
        int likes
        uuid userId FK
        json itinerary
        array packingList
        array cuisines
        array highlights
        decimal totalExpenses
    }
    EXPENSE {
        uuid id PK
        uuid planId FK
        uuid userId FK
        enum category
        decimal amount
        string currency
        string description
        date date
    }
```

### Model: User

```javascript
// models/User.js
const User = sequelize.define('User', {
  id:         { type: DataTypes.UUID, defaultValue: DataTypes.UUIDV4, primaryKey: true },
  name:       { type: DataTypes.STRING, allowNull: false, validate: { notEmpty: true } },
  email:      { type: DataTypes.STRING, allowNull: false, unique: true, validate: { isEmail: true } },
  password:   { type: DataTypes.STRING, allowNull: false }, // bcrypt hash, 12 rounds
  avatar:     { type: DataTypes.STRING, allowNull: true },
  bio:        { type: DataTypes.STRING(200), allowNull: true, validate: { len: [0, 200] } },
  totalTrips: { type: DataTypes.INTEGER, defaultValue: 0 },
}, { timestamps: true });

// Hash before create/update
User.beforeSave(async (user) => {
  if (user.changed('password')) {
    user.password = await bcrypt.hash(user.password, 12);
  }
});

// Instance method — never leaks the hash
User.prototype.comparePassword = function (plain) {
  return bcrypt.compare(plain, this.password);
};
```

**Validation rules**
- `email` must be unique and pass `isEmail`.
- `password` is always stored hashed (bcrypt, 12 rounds); the raw value never persists.
- `bio` is capped at 200 characters.
- `password` is excluded from all serialized responses via a `toJSON` override / attribute scoping.

### Model: TravelPlan

```javascript
// models/TravelPlan.js
const TravelPlan = sequelize.define('TravelPlan', {
  id:            { type: DataTypes.UUID, defaultValue: DataTypes.UUIDV4, primaryKey: true },
  title:         { type: DataTypes.STRING, allowNull: false },
  destination:   { type: DataTypes.STRING, allowNull: false },
  country:       { type: DataTypes.STRING },
  duration:      { type: DataTypes.INTEGER, allowNull: false }, // days
  budget:        { type: DataTypes.DECIMAL(10, 2) },
  budgetType:    { type: DataTypes.ENUM('budget', 'moderate', 'luxury') },
  travelStyle:   { type: DataTypes.ENUM('adventure', 'culture', 'relaxation', 'foodie', 'family', 'solo') },
  companions:    { type: DataTypes.ENUM('solo', 'couple', 'family', 'friends') },
  startDate:     { type: DataTypes.DATEONLY },
  description:   { type: DataTypes.TEXT },
  coverImage:    { type: DataTypes.STRING },
  isPublic:      { type: DataTypes.BOOLEAN, defaultValue: false },
  aiGenerated:   { type: DataTypes.BOOLEAN, defaultValue: true },
  likes:         { type: DataTypes.INTEGER, defaultValue: 0 },
  userId:        { type: DataTypes.UUID, allowNull: false }, // FK -> User
  itinerary:     { type: DataTypes.JSON },      // day-by-day structure
  packingList:   { type: DataTypes.ARRAY(DataTypes.STRING) },
  cuisines:      { type: DataTypes.ARRAY(DataTypes.STRING) },
  highlights:    { type: DataTypes.ARRAY(DataTypes.STRING) },
  totalExpenses: { type: DataTypes.DECIMAL(10, 2), defaultValue: 0 },
}, {
  timestamps: true,
  indexes: [
    { fields: ['userId'] },
    { fields: ['isPublic'] },
    { fields: ['likes'] },
  ],
});
```

**Validation rules**
- `title`, `destination`, `duration` required.
- ENUM fields constrained to the listed values at the DB level.
- Indexes on `userId`, `isPublic`, and `likes` support fast dashboard queries and community sorting/filtering.

### Model: Expense

```javascript
// models/Expense.js
const Expense = sequelize.define('Expense', {
  id:          { type: DataTypes.UUID, defaultValue: DataTypes.UUIDV4, primaryKey: true },
  planId:      { type: DataTypes.UUID, allowNull: false }, // FK -> TravelPlan
  userId:      { type: DataTypes.UUID, allowNull: false }, // FK -> User
  category:    { type: DataTypes.ENUM('accommodation', 'food', 'transport', 'activities', 'shopping', 'other'), allowNull: false },
  amount:      { type: DataTypes.DECIMAL(10, 2), allowNull: false },
  currency:    { type: DataTypes.STRING, defaultValue: 'INR' },
  description: { type: DataTypes.STRING },
  date:        { type: DataTypes.DATEONLY },
}, {
  timestamps: true,
  indexes: [{ fields: ['planId'] }, { fields: ['userId'] }],
});
```

### Associations

```javascript
// models/index.js
User.hasMany(TravelPlan,   { foreignKey: 'userId', as: 'plans', onDelete: 'CASCADE' });
TravelPlan.belongsTo(User, { foreignKey: 'userId', as: 'author' });

TravelPlan.hasMany(Expense, { foreignKey: 'planId', as: 'expenses', onDelete: 'CASCADE' });
Expense.belongsTo(TravelPlan, { foreignKey: 'planId', as: 'plan' });

User.hasMany(Expense,   { foreignKey: 'userId', as: 'userExpenses' });
Expense.belongsTo(User, { foreignKey: 'userId', as: 'user' });
```

## API Surface

Base path: `/api`. All authenticated routes require a valid `wanderai_token` httpOnly cookie, verified by the `auth` middleware which attaches `req.user`.

### Auth — `/api/auth`

| Method | Path              | Auth | Description                                  |
|--------|-------------------|------|----------------------------------------------|
| POST   | `/register`       | No   | Create account, set cookie, return user      |
| POST   | `/login`          | No   | Verify credentials, set cookie, return user  |
| POST   | `/logout`         | Yes  | Clear the `wanderai_token` cookie            |
| GET    | `/me`             | Yes  | Return the current authenticated user        |
| PUT    | `/profile`        | Yes  | Update name, bio, avatar                     |

`authLimiter` (10 requests / 15 min) is applied to `/register` and `/login`.

### Plans — `/api/plans`

| Method | Path                 | Auth | Description                                          |
|--------|----------------------|------|------------------------------------------------------|
| POST   | `/`                  | Yes  | Create/save a travel plan                            |
| GET    | `/`                  | Yes  | List current user's plans (dashboard)                |
| GET    | `/community`         | No   | List public plans (filters, sort, pagination)        |
| GET    | `/:id`               | Yes* | Get single plan (owner, or public)                   |
| PUT    | `/:id`               | Yes  | Update owned plan                                    |
| DELETE | `/:id`               | Yes  | Delete owned plan (cascades expenses)                |
| POST   | `/:id/like`          | Yes  | Toggle/increment like on a public plan               |
| PUT    | `/:id/visibility`    | Yes  | Toggle `isPublic`                                    |

`/community` query params: `?destination=&travelStyle=&budgetType=&sort=recent|popular&page=1&limit=12`.

### AI — `/api/ai`

| Method | Path          | Auth | Description                                            |
|--------|---------------|------|--------------------------------------------------------|
| POST   | `/generate`   | Yes  | Generate a full itinerary via Gemini from trip params  |

### Weather — `/api/weather`

| Method | Path          | Auth | Description                                       |
|--------|---------------|------|---------------------------------------------------|
| GET    | `/`           | Yes  | Current weather + forecast for a destination      |

Query: `?city=&country=` (or `?lat=&lon=`).

### Expenses — `/api/expenses`

| Method | Path              | Auth | Description                                       |
|--------|-------------------|------|---------------------------------------------------|
| POST   | `/`               | Yes  | Add an expense to a plan                          |
| GET    | `/plan/:planId`   | Yes  | List expenses for a plan (+ category analytics)   |
| PUT    | `/:id`            | Yes  | Update an owned expense                           |
| DELETE | `/:id`            | Yes  | Delete an owned expense                           |

`generalLimiter` (100 requests / 15 min) applies globally to `/api`.

## Backend Service Design

### Gemini Service

The Gemini service is the single owner of all AI concerns. It builds a strongly-structured prompt from the user's trip parameters, requests JSON output, defensively parses the model response, and returns a validated, typed itinerary object. It never throws raw SDK errors to the controller — it translates failures into a typed `ApiError`.

```javascript
// services/geminiService.js
const { GoogleGenerativeAI } = require('@google/generative-ai');
const ApiError = require('../utils/ApiError');

const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY);
const model = genAI.getGenerativeModel({ model: 'gemini-1.5-flash' });

function buildPrompt(params) {
  const { destination, duration, budgetType, travelStyle, companions, startDate } = params;
  return `You are an expert travel planner. Create a detailed ${duration}-day itinerary for
${destination}. Traveler profile: budget=${budgetType}, style=${travelStyle},
companions=${companions}, startDate=${startDate}.

Respond with STRICT JSON only (no markdown, no prose) matching EXACTLY this schema:
{
  "overview": string,
  "highlights": string[],
  "bestTimeToVisit": string,
  "localLanguage": string,
  "currency": string,
  "itinerary": [
    { "day": number, "title": string, "theme": string,
      "morning": string, "afternoon": string, "evening": string,
      "accommodation": string, "estimatedDailyBudget": number }
  ],
  "cuisine": string[],
  "packingList": { "essentials": string[], "clothing": string[],
                   "electronics": string[], "documents": string[] },
  "budgetBreakdown": { "accommodation": number, "food": number,
                       "transport": number, "activities": number, "misc": number },
  "travelTips": string[],
  "emergencyContacts": string[]
}`;
}

// Strip code fences / stray text, then JSON.parse safely.
function parseResponse(raw) {
  const cleaned = raw.replace(/```json/gi, '').replace(/```/g, '').trim();
  const start = cleaned.indexOf('{');
  const end = cleaned.lastIndexOf('}');
  if (start === -1 || end === -1) {
    throw new ApiError(502, 'AI returned an unparseable response');
  }
  try {
    return JSON.parse(cleaned.slice(start, end + 1));
  } catch {
    throw new ApiError(502, 'AI response was not valid JSON');
  }
}

async function generateItinerary(params) {
  try {
    const result = await model.generateContent(buildPrompt(params));
    const text = result.response.text();
    const data = parseResponse(text);
    validateShape(data); // ensures required keys/arrays exist
    return data;
  } catch (err) {
    if (err instanceof ApiError) throw err;
    throw new ApiError(503, 'AI service is temporarily unavailable');
  }
}

module.exports = { generateItinerary };
```

**Function specification — `generateItinerary(params)`**
- **Preconditions:** `params` includes non-empty `destination` and a positive integer `duration`; `budgetType`, `travelStyle`, `companions` are valid enum values.
- **Postconditions:** returns an object conforming to the itinerary schema, with `itinerary.length === duration` (best-effort) and all required arrays present; on any failure, throws a typed `ApiError` with an appropriate 5xx status. No partial/corrupt objects are returned.
- **Error handling:** SDK/network errors → 503; unparseable output → 502.

### Weather Service

Isolates OpenWeather. It normalizes the provider's response into a compact shape the frontend widget consumes, and caches nothing sensitive.

```javascript
// services/weatherService.js
const axios = require('axios');
const ApiError = require('../utils/ApiError');

const BASE = 'https://api.openweathermap.org/data/2.5';

async function getWeather({ city, country, lat, lon }) {
  const q = lat && lon ? { lat, lon } : { q: `${city}${country ? ',' + country : ''}` };
  try {
    const { data } = await axios.get(`${BASE}/weather`, {
      params: { ...q, appid: process.env.OPENWEATHER_API_KEY, units: 'metric' },
    });
    return {
      location: data.name,
      temp: Math.round(data.main.temp),
      feelsLike: Math.round(data.main.feels_like),
      condition: data.weather?.[0]?.main,
      description: data.weather?.[0]?.description,
      icon: data.weather?.[0]?.icon,
      humidity: data.main.humidity,
      windSpeed: data.wind?.speed,
    };
  } catch (err) {
    if (err.response?.status === 404) throw new ApiError(404, 'Location not found');
    throw new ApiError(503, 'Weather service is temporarily unavailable');
  }
}

module.exports = { getWeather };
```

**Function specification — `getWeather(params)`**
- **Preconditions:** either (`city`) or (`lat` and `lon`) provided.
- **Postconditions:** returns a normalized weather object; throws `ApiError(404)` for unknown locations and `ApiError(503)` for provider failures.

### Shared Utilities (DRY)

```javascript
// utils/asyncHandler.js — removes repeated try/catch in every controller
module.exports = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);

// utils/ApiError.js — one typed error shape across the app
class ApiError extends Error {
  constructor(statusCode, message) { super(message); this.statusCode = statusCode; }
}
module.exports = ApiError;

// utils/sendToken.js — one place that signs the JWT and sets the cookie
module.exports = (user, statusCode, res) => {
  const token = jwt.sign({ id: user.id }, process.env.JWT_SECRET, { expiresIn: '7d' });
  res.status(statusCode)
     .cookie('wanderai_token', token, {
        httpOnly: true,
        secure: process.env.NODE_ENV === 'production',
        sameSite: 'strict',
        maxAge: 7 * 24 * 60 * 60 * 1000,
     })
     .json({ success: true, user: sanitize(user) });
};
```

### Thin Controller Example

```javascript
// controllers/aiController.js — no business logic, pure delegation
const asyncHandler = require('../utils/asyncHandler');
const geminiService = require('../services/geminiService');

exports.generate = asyncHandler(async (req, res) => {
  const itinerary = await geminiService.generateItinerary(req.body);
  res.status(200).json({ success: true, data: itinerary });
});
```

## Frontend Architecture

### Routing & Protection

```mermaid
graph LR
    Landing["/ Landing (3D globe)"]
    Login["/login"]
    Register["/register"]
    Dash["/dashboard *"]
    Create["/create *"]
    Detail["/plan/:id *"]
    Community["/community"]
    Expense["/plan/:id/expenses *"]
    Profile["/profile *"]

    Landing --> Login --> Dash
    Register --> Dash
    Dash --> Create --> Detail --> Expense
    Dash --> Community
    Dash --> Profile
```

Routes marked `*` are wrapped in `ProtectedRoute`, which reads auth state from `AuthContext` and redirects unauthenticated users to `/login`.

```javascript
// components/ProtectedRoute.jsx
export default function ProtectedRoute({ children }) {
  const { user, loading } = useAuth();
  if (loading) return <Loader />;
  return user ? children : <Navigate to="/login" replace />;
}
```

### Auth Context

`AuthContext` is the single source of truth for the session. On mount it calls `GET /api/auth/me` (the cookie is sent automatically because the shared Axios instance uses `withCredentials: true`). It exposes `user`, `loading`, `login`, `register`, `logout`, and `updateProfile`.

```javascript
// api/axios.js
import axios from 'axios';
const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL ?? '/api',
  withCredentials: true, // send httpOnly wanderai_token cookie
});
export default api;
```

### Component Hierarchy

```mermaid
graph TD
    App --> Navbar
    App --> Routes
    App --> Footer
    Routes --> Landing
    Landing --> HeroScene
    HeroScene --> GlobeScene
    Routes --> Dashboard --> PlanCard
    Routes --> PlanDetail --> WeatherWidget
    PlanDetail --> ExpenseChart
    Routes --> Community --> PlanCard
    Routes --> Expense --> ExpenseChart
```

- **usePlans** hook centralizes plan CRUD + community fetching (filters, sort, pagination) so pages stay declarative.
- **PlanCard** is a reusable presentation component shared by Dashboard and Community.
- **ExpenseChart** wraps Recharts (pie by category + bar over time) and is reused on PlanDetail and the Expense page.
- **WeatherWidget** consumes the normalized weather object from `/api/weather`.

### 3D Scene Design

The landing hero renders an interactive globe using React Three Fiber. Heavy 3D modules are code-split with `React.lazy` + `Suspense` so the initial route stays light; a `Loader` fallback shows while the WebGL scene mounts.

```javascript
// components/three/GlobeScene.jsx (shape)
// - <Canvas> with dpr clamped for perf
// - Sphere with a night-earth texture + subtle emissive atmosphere
// - Orbiting "pins" (instanced meshes) marking sample destinations
// - Particle field (points) as a starfield backdrop
// - OrbitControls with autoRotate, damping, disabled zoom on mobile
// - useFrame drives gentle rotation; pointer parallax on desktop
```

Design decisions:
- **InstancedMesh** for orbiting pins and **Points** for the particle field keep draw calls low.
- `dpr={[1, 2]}` caps pixel ratio to protect high-DPI devices.
- The scene pauses `autoRotate`/`useFrame` work when the tab is hidden (visibility API) to save battery/CPU.
- On small screens the particle count and controls are reduced for smooth 60fps.

## Design System

Premium dark travel theme. Tokens live in `index.css` and Tailwind config.

```css
:root {
  --bg-void:        #020208;
  --bg-surface:     #0a0a14;
  --accent-indigo:  #6366f1;
  --accent-violet:  #8b5cf6;
  --accent-amber:   #f59e0b;
  --text-primary:   #f8fafc;
  --text-muted:     #94a3b8;
  --border-glass:   rgba(255,255,255,0.08);
}
```

- **Typography:** Inter across the app.
- **Glass cards:** translucent surface + `backdrop-filter: blur(...)` + hairline `--border-glass` border.
- **Gradient text:** indigo→violet clipped to text for headings.
- **Primary buttons:** indigo→violet gradient, hover lift (`translateY(-2px)`) + soft glow shadow.
- **Motion:** Framer Motion for route transitions, card entrance stagger, and button interactions.

Developer identity surfaces in: `Footer.jsx`, `index.html` meta author tag, both `package.json` author fields, the README, and the Express startup banner (printed in `server/src/index.js`) — all crediting Virendra Singh / WanderAI / Viru876. No references to Travel Rogue, krishkumarpatel, or Krish Patel appear anywhere.

## Correctness Properties

- **Auth integrity:** For all requests to protected routes, `req.user` is populated only when a valid, non-expired `wanderai_token` is present; otherwise a 401 is returned. Passwords are never returned in any response body.
- **Password confidentiality:** For all users, the stored `password` is a bcrypt hash (never plaintext), and `comparePassword` is the only path used to verify credentials.
- **Ownership enforcement:** For all mutating plan/expense operations, the resource's `userId` must equal `req.user.id`, otherwise a 403 is returned.
- **AI schema conformance:** For all successful `generateItinerary` calls, the returned object contains every required top-level key and array field; malformed model output never propagates to the client as a 2xx.
- **Community visibility:** For all `/community` results, every returned plan has `isPublic === true`.
- **Expense aggregation:** For any plan, `totalExpenses` equals the sum of its expenses' `amount` values in the plan currency at read/aggregate time.
- **Cascade integrity:** Deleting a plan deletes its expenses; deleting a user deletes their plans (and transitively expenses).

## Error Handling

A central `errorHandler` middleware is the single exit point for all errors. Controllers wrapped in `asyncHandler` forward errors via `next(err)`; services throw typed `ApiError`s.

```javascript
// middleware/errorHandler.js
module.exports = (err, req, res, next) => {
  let statusCode = err.statusCode || 500;
  let message = err.message || 'Internal server error';

  if (err.name === 'SequelizeUniqueConstraintError') { statusCode = 409; message = 'Resource already exists'; }
  if (err.name === 'SequelizeValidationError')       { statusCode = 400; message = err.errors.map(e => e.message).join(', '); }
  if (err.name === 'JsonWebTokenError')              { statusCode = 401; message = 'Invalid token'; }
  if (err.name === 'TokenExpiredError')              { statusCode = 401; message = 'Session expired'; }

  if (process.env.NODE_ENV !== 'production') console.error(err);
  res.status(statusCode).json({ success: false, message });
};
```

| Scenario | Condition | Response | Recovery |
|----------|-----------|----------|----------|
| Invalid credentials | Login password mismatch | 401 + generic message | User retries; authLimiter throttles brute force |
| Duplicate email | Unique constraint on register | 409 | Prompt to log in |
| AI unparseable output | Gemini returns non-JSON | 502 | Client shows retry CTA; params preserved |
| AI provider down | SDK/network failure | 503 | Retry with backoff; graceful UI message |
| Weather location unknown | OpenWeather 404 | 404 | Widget shows "weather unavailable" |
| Expired session | JWT expired | 401 | AuthContext logs out, redirects to login |
| Unauthorized mutation | userId mismatch | 403 | UI hides controls for non-owners |

The frontend surfaces all errors through React Hot Toast with friendly copy, and never renders raw server internals.

## Testing Strategy

- **Unit tests (services & utils):** `geminiService.parseResponse` against fenced/dirty payloads; `weatherService.getWeather` normalization; `comparePassword`; `sendToken` cookie flags. External SDKs/HTTP are mocked so tests are deterministic and offline.
- **Property-based testing:** using **fast-check**. Properties: parser never returns a partially-formed itinerary (either a schema-valid object or a thrown `ApiError`); expense aggregation equals the sum of arbitrary expense arrays; ownership check rejects any `userId` not equal to the resource owner.
- **Integration tests (API):** supertest against an in-memory/ephemeral Postgres (or test schema) covering auth flow (register→me→logout), plan CRUD with ownership, community filtering/sorting/pagination, and expense analytics.
- **Frontend:** React Testing Library for `ProtectedRoute` redirect behavior, `AuthContext` session bootstrap, `PlanCard`/`WeatherWidget` rendering. The 3D scene is smoke-tested for mount/unmount without asserting WebGL internals.

## Performance Considerations

- **DB:** Sequelize connection pool tuned (`max`, `idle`, `acquire`); indexes on `userId`, `isPublic`, `likes`, and expense FKs; community endpoint uses `LIMIT/OFFSET` pagination with `count` for total pages.
- **Payloads:** `compression` (gzip) on all responses; list endpoints return trimmed fields (no full itinerary JSON in card lists).
- **AI latency:** generation is a single request; the UI shows an optimistic multi-step loader; results are persisted so re-viewing a plan never re-hits Gemini.
- **Frontend:** route-level and 3D-scene code splitting via `React.lazy`; Vite production build with tree-shaking; images lazy-loaded; Framer Motion animations use transform/opacity only (GPU-friendly).
- **3D:** capped `dpr`, instanced meshes, reduced particle counts on mobile, and paused render loop when the tab is hidden.

## Security Considerations

- **Auth transport:** JWT stored in an **httpOnly** cookie `wanderai_token` (`secure` in production, `sameSite: 'strict'`), which mitigates XSS token theft and CSRF via same-site policy.
- **Password storage:** bcrypt with 12 salt rounds; raw passwords never logged or returned.
- **Rate limiting:** `generalLimiter` (100 / 15 min) globally; `authLimiter` (10 / 15 min) on register/login to blunt brute-force and credential stuffing.
- **Headers:** `helmet` sets sane security headers (HSTS, no-sniff, frameguard, etc.).
- **CORS:** `cors` configured with an explicit allowed origin and `credentials: true` so cookies flow only to the trusted frontend.
- **Input validation:** Sequelize model validators + controller-level checks; ENUM constraints prevent invalid categorical data; React Hook Form validates on the client as a first line of defense.
- **Secrets:** all keys (`GEMINI_API_KEY`, `OPENWEATHER_API_KEY`, `JWT_SECRET`, DB credentials) come from environment variables via `dotenv`; `.env.example` documents them without real values.
- **Least exposure:** central error handler hides stack traces and internal messages in production.

## Dependencies

**Backend:** express, sequelize, pg, pg-hstore, bcryptjs, jsonwebtoken, @google/generative-ai, axios, helmet, cors, express-rate-limit, morgan, dotenv, compression, cookie-parser. Dev: jest/vitest, supertest, fast-check, nodemon.

**Frontend:** react, react-dom, react-router-dom, axios, tailwindcss, framer-motion, three, @react-three/fiber, @react-three/drei, react-hot-toast, lucide-react, recharts, react-hook-form. Build: vite, @vitejs/plugin-react.

**External services:** Google Gemini (`gemini-1.5-flash`), OpenWeather API, PostgreSQL.
