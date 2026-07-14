# Requirements Document

## Introduction

WanderAI is a production-ready, full-stack AI travel planning platform under the tagline "Plan Smarter. Travel Better. Powered by AI." It generates complete day-by-day travel itineraries with Google Gemini (`gemini-1.5-flash`), enriches them with real-time weather from OpenWeather, tracks trip expenses with visual analytics, and lets travelers share plans within a public community. The frontend is a React 18 + Vite single-page application with an interactive 3D globe landing experience; the backend is a layered Node.js + Express API backed by PostgreSQL via Sequelize.

These requirements are derived from the approved design document. They capture the intended behavior of authentication, AI itinerary generation, plan management, the community feed, weather integration, expense tracking, the 3D landing experience, the frontend page set, the non-functional architecture and security posture, and the developer identity branding. Each requirement traces to the architecture, data models, API surface, correctness properties, and security considerations already defined in `design.md`.

## Glossary

- **WanderAI_System**: The complete WanderAI platform, comprising the React frontend and the Express/PostgreSQL backend.
- **Auth_Service**: The backend authentication component (auth routes, `authController`, `auth` middleware, and `sendToken` utility) responsible for registration, login, logout, session verification, and profile updates.
- **Auth_Middleware**: The Express middleware that verifies the `wanderai_token` cookie and attaches `req.user`.
- **Gemini_Service**: The backend service (`geminiService`) that owns all AI concerns: prompt construction, Gemini invocation, response parsing, schema validation, and error translation.
- **Weather_Service**: The backend service (`weatherService`) that isolates OpenWeather access and normalizes weather responses.
- **Plan_Service**: The backend plan component (plan routes, `planController`, and the `TravelPlan` model) responsible for plan CRUD, ownership enforcement, community browsing, liking, and visibility toggling.
- **Expense_Service**: The backend expense component (expense routes, `expenseController`, and the `Expense` model) responsible for expense CRUD and analytics.
- **Error_Handler**: The central Express error-handling middleware that translates errors into JSON responses.
- **Rate_Limiter**: The Express rate-limiting middleware providing `generalLimiter` and `authLimiter`.
- **Frontend_App**: The React 18 + Vite single-page application, including pages, components, `AuthContext`, and the shared Axios client.
- **Protected_Route**: The frontend component that gates access to authenticated routes based on `AuthContext` session state.
- **Globe_Scene**: The React Three Fiber 3D landing experience (`HeroScene` + `GlobeScene`).
- **wanderai_token**: The httpOnly JWT cookie used for stateless session authentication.
- **Travel_Plan**: A persisted itinerary record owned by a user, represented by the `TravelPlan` model.
- **Expense**: A persisted spending record linked to a plan and a user, represented by the `Expense` model.
- **Itinerary_Object**: The structured JSON object returned by Gemini conforming to the design's itinerary schema.
- **Owner**: The user whose `id` equals a resource's `userId`.
- **Developer_Identity**: The attribution to Virendra Singh (Enrollment IEC2024015, IIIT Allahabad), contact shekhawatvirendrasingh876@gmail.com, GitHub Viru876, and the tagline "Plan Smarter. Travel Better. Powered by AI."

## Requirements

### Requirement 1: User Authentication and Account Management

**User Story:** As a traveler, I want to register, log in, log out, and manage my profile, so that I have a secure personal account for my travel plans.

#### Acceptance Criteria

1. WHEN a registration request is received with a name, a unique valid email, and a password, THE Auth_Service SHALL create a new user, set the `wanderai_token` httpOnly cookie, and return the created user without the password field.
2. IF a registration request is received with an email that already exists, THEN THE Auth_Service SHALL return a 409 status with a message indicating the resource already exists, and SHALL NOT return any success status code.
3. IF a registration or login request is received with an email that fails email-format validation, THEN THE Auth_Service SHALL return a 400 status with a validation message.
4. WHEN a login request is received with an email and a password matching the stored bcrypt hash, THE Auth_Service SHALL set the `wanderai_token` httpOnly cookie and return the authenticated user without the password field.
5. IF a login request is received with credentials that do not match a stored user, THEN THE Auth_Service SHALL return a 401 status with a generic authentication-failure message.
6. WHEN a logout request is received, THE Auth_Service SHALL clear the `wanderai_token` cookie regardless of whether the requester is authenticated.
7. WHEN a `GET /api/auth/me` request is received with a valid `wanderai_token`, THE Auth_Service SHALL return the current authenticated user without the password field.
8. WHEN a profile update request is received from an authenticated user, THE Auth_Service SHALL update the user's name, bio, and avatar and return the updated user without the password field.
9. IF a profile update request includes a bio longer than 200 characters, THEN THE Auth_Service SHALL reject the update with a 400 status.
10. THE Auth_Service SHALL exclude the password field from every response body.

### Requirement 2: Session Authentication and Access Control

**User Story:** As a traveler, I want my session managed securely through an httpOnly cookie, so that my account cannot be hijacked and only I can access protected features.

#### Acceptance Criteria

1. WHEN the Auth_Service issues a session token, THE Auth_Service SHALL sign a JWT identifying the user, store it in the `wanderai_token` cookie with `httpOnly` set, `sameSite` set to strict, and a 7-day expiry.
2. WHILE the application runs in production, THE Auth_Service SHALL set the `secure` attribute on the `wanderai_token` cookie.
3. WHEN a request to a protected route is received with a valid, non-expired `wanderai_token`, THE Auth_Middleware SHALL attach the resolved user to `req.user` and allow the request to proceed.
4. IF a request to a protected route is received without a valid `wanderai_token`, THEN THE Auth_Middleware SHALL return a 401 status and SHALL NOT attach a user to `req.user`.
5. IF a request presents an expired `wanderai_token`, THEN THE Error_Handler SHALL return a 401 status with a session-expired message.
6. IF a request presents a malformed or invalid `wanderai_token`, THEN THE Error_Handler SHALL return a 401 status with an invalid-token message.

### Requirement 3: AI Itinerary Generation

**User Story:** As a traveler, I want to generate a complete day-by-day itinerary from my trip parameters, so that I receive a ready-to-use travel plan without manual research.

#### Acceptance Criteria

1. WHEN an authenticated user submits a generation request containing destination, country, duration, budget, budgetType, travelStyle, companions, and interests, THE Gemini_Service SHALL construct a structured prompt and request a JSON itinerary from the Gemini `gemini-1.5-flash` model.
2. WHEN Gemini returns a parseable response, THE Gemini_Service SHALL return an Itinerary_Object containing overview, highlights, bestTimeToVisit, localLanguage, currency, itinerary, cuisine, packingList, budgetBreakdown, travelTips, and emergencyContacts.
3. THE Gemini_Service SHALL return an Itinerary_Object in which each itinerary day includes a day number, title, theme, morning activity, afternoon activity, evening activity, accommodation, and estimatedDailyBudget.
4. THE Gemini_Service SHALL return an Itinerary_Object whose packingList contains essentials, clothing, electronics, and documents lists, and whose budgetBreakdown contains accommodation, food, transport, activities, and misc amounts.
5. WHEN a generation request specifies a duration of N days, THE Gemini_Service SHALL produce an itinerary containing N day entries.
6. IF the Gemini response cannot be parsed into the required JSON structure, THEN THE Gemini_Service SHALL throw a typed error with a 502 status and SHALL NOT return a partial Itinerary_Object.
7. IF the Gemini SDK or network call fails, THEN THE Gemini_Service SHALL throw a typed error with a 503 status.
8. WHEN the Gemini_Service returns a successful result, THE aiController SHALL respond with a 200 status and the Itinerary_Object in the response data, without performing business logic itself.

### Requirement 4: Travel Plan Management

**User Story:** As a traveler, I want to save, list, view, update, and delete my travel plans, so that I can manage my trips over time.

#### Acceptance Criteria

1. WHEN an authenticated user submits a plan creation request with at least a title, destination, and duration, THE Plan_Service SHALL persist a new Travel_Plan owned by that user and return it.
2. IF a plan creation request omits the title, destination, or duration, THEN THE Plan_Service SHALL reject the request with a 400 status.
3. WHEN an authenticated user requests their plan list, THE Plan_Service SHALL return the Travel_Plans whose `userId` equals the requesting user's id.
4. WHEN an authenticated user requests a single plan by id, THE Plan_Service SHALL return that plan if the user is the Owner or if the plan is public.
5. IF a user requests a single plan that is neither owned by the user nor public, THEN THE Plan_Service SHALL deny access with a 403 status.
6. WHEN an Owner submits an update to their plan, THE Plan_Service SHALL apply the changes and return the updated plan.
7. IF a user attempts to update or delete a Travel_Plan they do not own, THEN THE Plan_Service SHALL return a 403 status and SHALL NOT modify the plan.
8. WHEN an Owner deletes a Travel_Plan, THE Plan_Service SHALL delete the plan and cascade-delete all Expenses linked to that plan.
9. WHERE plan constraint validation applies, THE Plan_Service SHALL restrict budgetType, travelStyle, and companions to their defined enum values.

### Requirement 5: Community Plans

**User Story:** As a traveler, I want to browse, filter, sort, and like public travel plans, so that I can discover inspiration from other travelers.

#### Acceptance Criteria

1. WHEN a request to the community endpoint is received, THE Plan_Service SHALL return only Travel_Plans whose `isPublic` value is true.
2. WHERE a subset of destination, travelStyle, or budgetType filters is supplied in the community query, THE Plan_Service SHALL filter only by the supplied criteria and ignore unsupplied filters.
3. WHEN the community sort parameter is `popular`, THE Plan_Service SHALL order results by likes in descending order.
4. WHEN the community sort parameter is `recent`, THE Plan_Service SHALL order results by creation time in descending order.
5. WHEN a community request omits pagination parameters, THE Plan_Service SHALL return at most 12 plans per page and include the total page count.
6. WHEN a community request specifies page and limit parameters, THE Plan_Service SHALL return the corresponding page slice using limit and offset.
7. WHEN an authenticated user likes a public plan, THE Plan_Service SHALL update that plan's like count.
8. WHEN an Owner toggles a plan's visibility, THE Plan_Service SHALL set the plan's `isPublic` value to the opposite of its current value.

### Requirement 6: Real-Time Weather Integration

**User Story:** As a traveler, I want to see current weather and a forecast for my destination, so that I can prepare for conditions during my trip.

#### Acceptance Criteria

1. WHEN an authenticated user requests weather with a city (and optional country), THE Weather_Service SHALL retrieve current weather and a 5-day forecast for that location from OpenWeather.
2. WHEN an authenticated user requests weather with latitude and longitude, THE Weather_Service SHALL automatically treat the request as a coordinate request and retrieve weather for those coordinates.
3. WHEN OpenWeather returns weather data, THE Weather_Service SHALL return a normalized object containing location, temperature, feels-like temperature, condition, description, icon, humidity, and wind speed.
4. IF OpenWeather reports the location as not found, THEN THE Weather_Service SHALL throw a typed error with a 404 status.
5. IF the OpenWeather request fails for reasons other than an unknown location, THEN THE Weather_Service SHALL throw a typed error with a 503 status.
6. IF the weather request supplies neither a city nor a latitude/longitude pair, THEN THE Weather_Service SHALL reject the request with a 400 status.

### Requirement 7: Expense Tracking and Analytics

**User Story:** As a traveler, I want to record and analyze my trip expenses by category, so that I can track spending against my budget across trips.

#### Acceptance Criteria

1. WHEN an authenticated user adds an expense to a plan with a category, amount, and currency, THE Expense_Service SHALL persist an Expense linked to that plan and user.
2. WHERE expense category validation applies, THE Expense_Service SHALL restrict the category to accommodation, food, transport, activities, shopping, or other.
3. WHEN an authenticated user requests the expenses for a plan, THE Expense_Service SHALL return that plan's expenses together with per-category analytics.
4. WHEN expenses for a plan are aggregated, THE Expense_Service SHALL compute a plan total equal to the sum of the plan's expense amounts.
5. IF a plan has a budget set and its total expenses exceed that budget, THEN THE Expense_Service SHALL indicate an over-budget condition in the analytics response.
6. WHILE a plan has a budget set and its total expenses remain at or below that budget, THE Expense_Service SHALL indicate an under-budget condition in the analytics response.
7. IF a plan has no budget set, THEN THE Expense_Service SHALL NOT indicate an over-budget condition.
8. WHEN an Owner deletes an expense, THE Expense_Service SHALL remove that expense and update the affected plan total.
9. IF a user attempts to update or delete an Expense they do not own, THEN THE Expense_Service SHALL return a 403 status and SHALL NOT modify the expense.
10. WHEN a user requests cross-trip analytics, THE Frontend_App SHALL render category and time-series charts summarizing expenses across the user's plans.

### Requirement 8: 3D Interactive Landing Experience

**User Story:** As a visitor, I want an engaging interactive 3D globe on the landing page, so that I get an immediate sense of the platform's premium travel focus.

#### Acceptance Criteria

1. WHEN the landing page loads, THE Globe_Scene SHALL render a rotating globe with orbiting location pins and a particle-field starfield backdrop.
2. WHILE the Globe_Scene is mounting, THE Frontend_App SHALL display a loader fallback via code-split lazy loading of the 3D modules.
3. WHILE the browser tab is hidden, THE Globe_Scene SHALL pause its entire render loop and auto-rotation together so they resume in sync when the tab becomes visible.
4. WHERE the viewport is a small (mobile) screen, THE Globe_Scene SHALL reduce particle count and disable zoom controls to maintain smooth performance.
5. THE Globe_Scene SHALL cap the device pixel ratio at a maximum of 2 to protect high-DPI devices.

### Requirement 9: Frontend Pages, Routing, and UX

**User Story:** As a user, I want a complete, responsive, and polished set of application pages with clear feedback, so that I can navigate and use the platform confidently.

#### Acceptance Criteria

1. THE Frontend_App SHALL provide the Landing, Login, Register, Dashboard, CreatePlan, PlanDetail, Community, Expense, and Profile pages.
2. WHEN an unauthenticated user navigates to a Protected_Route, THE Protected_Route SHALL redirect the user to the login page.
3. WHILE the session state is still loading, THE Protected_Route SHALL display a loader instead of the guarded content.
4. WHEN the Frontend_App mounts, THE AuthContext SHALL bootstrap the session by requesting the current user with the credentials cookie attached automatically.
5. WHILE an asynchronous operation such as AI generation is in progress, THE Frontend_App SHALL display a loading state.
6. IF a user submits a form with invalid input, THEN THE Frontend_App SHALL display validation feedback and SHALL NOT submit the request.
7. WHEN a backend request succeeds or fails, THE Frontend_App SHALL surface the outcome through a toast notification without rendering raw server internals.
8. THE Frontend_App SHALL apply the premium dark design system tokens and remain responsive across mobile and desktop viewports.

### Requirement 10: Enterprise Architecture and Layer Separation

**User Story:** As a maintainer, I want a strict layered architecture with thin controllers and a dedicated service layer, so that the system stays maintainable, testable, and extensible.

#### Acceptance Criteria

1. THE WanderAI_System SHALL keep HTTP controllers limited to input validation, service delegation, and response shaping, with no business logic.
2. THE WanderAI_System SHALL place all AI prompt construction, response parsing, and error translation inside the Gemini_Service rather than in any controller.
3. THE WanderAI_System SHALL isolate every external integration (Gemini and OpenWeather) behind a service abstraction with a stable method contract.
4. WHEN an error occurs in any controller wrapped by the async handler, THE WanderAI_System SHALL forward the error to the central Error_Handler as the single error exit point.
5. WHERE a Sequelize unique-constraint or validation error occurs, THE Error_Handler SHALL translate it into a 409 or 400 response respectively.

### Requirement 11: Security and Abuse Protection

**User Story:** As a platform owner, I want strong security controls, so that user data and the service are protected from common attacks.

#### Acceptance Criteria

1. WHEN a user password is stored, THE Auth_Service SHALL store only a bcrypt hash generated with 12 salt rounds and SHALL NOT store or log the raw password.
2. WHEN credentials are verified, THE Auth_Service SHALL verify them only through the `comparePassword` method against the stored hash.
3. WHEN requests reach the API, THE WanderAI_System SHALL apply helmet security headers and a CORS policy restricted to the trusted frontend origin with credentials enabled.
4. WHILE requests are served under `/api`, THE Rate_Limiter SHALL enforce a general limit of 100 requests per 15 minutes per client.
5. WHEN requests target any endpoint that performs an authentication operation, including register and login, THE Rate_Limiter SHALL enforce an auth limit of 10 requests per 15 minutes per client.
6. THE WanderAI_System SHALL read all secrets, including the Gemini key, OpenWeather key, JWT secret, and database credentials, from environment variables.
7. WHILE the application runs in production, THE Error_Handler SHALL exclude stack traces and internal error details from response bodies.

### Requirement 12: Performance and Scale

**User Story:** As a platform owner, I want the system optimized for many concurrent users, so that it stays responsive under load.

#### Acceptance Criteria

1. THE WanderAI_System SHALL serve API responses through gzip compression.
2. THE WanderAI_System SHALL maintain database indexes on the plan `userId`, `isPublic`, and `likes` fields and on the expense foreign keys to support dashboard and community queries.
3. WHEN community plans are listed, THE Plan_Service SHALL paginate results with limit and offset, enforcing a minimum limit of 1, rather than returning the full result set.
4. WHEN a plan is generated and generation fully succeeds, THE WanderAI_System SHALL persist the resulting itinerary so that re-viewing the plan does not re-invoke Gemini, and SHALL NOT persist partial results when generation fails or is interrupted.
5. THE Frontend_App SHALL code-split heavy 3D and route-level assets via lazy loading so the initial route stays lightweight.

### Requirement 13: Developer Identity and Branding

**User Story:** As the project author, I want consistent WanderAI branding and my identity credited throughout the project, so that authorship is clear and no prior-project references remain.

#### Acceptance Criteria

1. THE WanderAI_System SHALL display the Developer_Identity and the tagline "Plan Smarter. Travel Better. Powered by AI." in the README, the Footer component, the Express server startup banner, the author fields of both package.json files, and the index.html meta author tag.
2. THE WanderAI_System SHALL credit Virendra Singh, enrollment IEC2024015, IIIT Allahabad, contact shekhawatvirendrasingh876@gmail.com, and GitHub Viru876 in the developer identity surfaces.
3. THE WanderAI_System SHALL populate the developer identity in all specified surfaces (README, Footer, Express startup banner, both package.json author fields, and the index.html meta author tag) simultaneously.
4. THE WanderAI_System SHALL NOT contain any reference to Travel Rogue, krishkumarpatel, or Krish Patel anywhere in the codebase.
