/**
 * WanderAI — App Shell & Routing
 *
 * Composes the application's persistent chrome (Navbar, Footer, and a single
 * app-root Toaster) around a routed <main> region. Routing uses react-router v6
 * <Routes>/<Route>; the surrounding <BrowserRouter> and <AuthProvider> live in
 * `main.jsx`, so this component only declares the route table and layout.
 *
 * Heavier pages are code-split with React.lazy + <Suspense> so the initial
 * bundle stays light (Req 12.5); the lightweight auth pages (Login/Register)
 * are loaded eagerly to keep sign-in snappy. Protected areas are wrapped in
 * <ProtectedRoute>, which shows a Loader while the session bootstraps and
 * redirects unauthenticated visitors to /login.
 *
 * Note on route aliases: some pages link to `/plans/:id` (plural) while the
 * canonical route is `/plan/:id` (singular). Both are registered so existing
 * links resolve without modifying the pages.
 *
 * Author: Virendra Singh <shekhawatvirendrasingh876@gmail.com>
 * Plan Smarter. Travel Better. Powered by AI.
 * Requirements: 9.1, 9.2, 9.7, 12.5
 */

import { Suspense, lazy } from 'react';
import { Routes, Route, Link } from 'react-router-dom';
import { Toaster } from 'react-hot-toast';

import Navbar from './components/Navbar';
import Footer from './components/Footer';
import Loader from './components/Loader';
import ProtectedRoute from './components/ProtectedRoute';

// Eager: small, on the critical sign-in path.
import Login from './pages/Login';
import Register from './pages/Register';

// Lazy: heavier route pages are code-split to keep the initial bundle light.
const Landing = lazy(() => import('./pages/Landing'));
const Community = lazy(() => import('./pages/Community'));
const Dashboard = lazy(() => import('./pages/Dashboard'));
const CreatePlan = lazy(() => import('./pages/CreatePlan'));
const PlanDetail = lazy(() => import('./pages/PlanDetail'));
const Profile = lazy(() => import('./pages/Profile'));
const Expense = lazy(() => import('./pages/Expense'));

/**
 * Inline 404 view shown for unmatched routes. Uses the design system classes
 * and offers a clear path back to the landing page.
 * @returns {JSX.Element}
 */
function NotFound() {
  return (
    <section className="section-container flex min-h-[60vh] flex-col items-center justify-center text-center">
      <p className="text-6xl font-extrabold gradient-text">404</p>
      <h1 className="mt-4 text-2xl font-bold text-white">Off the map</h1>
      <p className="mt-2 max-w-md text-sm text-slate-400">
        The page you are looking for does not exist or has been moved.
      </p>
      <Link to="/" className="btn-primary mt-6">
        Back to home
      </Link>
    </section>
  );
}

/**
 * Root application component: persistent chrome + routed content.
 * @returns {JSX.Element}
 */
export default function App() {
  return (
    <div className="flex min-h-screen flex-col" style={{ backgroundColor: 'var(--bg-void)' }}>
      <Navbar />

      <main className="flex-1">
        <Suspense fallback={<Loader fullScreen label="Loading…" />}>
          <Routes>
            {/* Public routes */}
            <Route path="/" element={<Landing />} />
            <Route path="/login" element={<Login />} />
            <Route path="/register" element={<Register />} />
            <Route path="/community" element={<Community />} />

            {/* Protected routes */}
            <Route
              path="/dashboard"
              element={
                <ProtectedRoute>
                  <Dashboard />
                </ProtectedRoute>
              }
            />
            <Route
              path="/create"
              element={
                <ProtectedRoute>
                  <CreatePlan />
                </ProtectedRoute>
              }
            />
            {/* Canonical singular route plus plural alias so all links resolve. */}
            <Route
              path="/plan/:id"
              element={
                <ProtectedRoute>
                  <PlanDetail />
                </ProtectedRoute>
              }
            />
            <Route
              path="/plans/:id"
              element={
                <ProtectedRoute>
                  <PlanDetail />
                </ProtectedRoute>
              }
            />
            <Route
              path="/profile"
              element={
                <ProtectedRoute>
                  <Profile />
                </ProtectedRoute>
              }
            />
            <Route
              path="/expenses"
              element={
                <ProtectedRoute>
                  <Expense />
                </ProtectedRoute>
              }
            />

            {/* Catch-all 404 */}
            <Route path="*" element={<NotFound />} />
          </Routes>
        </Suspense>
      </main>

      <Footer />

      {/* Single app-root toaster with a dark, glass-matched theme. */}
      <Toaster
        position="top-right"
        toastOptions={{
          duration: 4000,
          style: {
            background: 'var(--bg-surface)',
            color: 'var(--text-primary)',
            border: '1px solid var(--border-glass)',
            borderRadius: '12px',
            fontSize: '14px',
          },
          success: { iconTheme: { primary: 'var(--sunset-orange)', secondary: 'var(--bg-surface)' } },
          error: { iconTheme: { primary: '#ef4444', secondary: 'var(--bg-surface)' } },
        }}
      />
    </div>
  );
}
