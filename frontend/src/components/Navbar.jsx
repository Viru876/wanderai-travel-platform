/**
 * WanderAI — Navbar ("Golden Hour Travel" redesign)
 *
 * Warm, travel-magazine navigation bar — not a generic dark SaaS header.
 * Visually it is time-of-day aware: `useTimeOfDay()` supplies the active
 * `mode` (dawn/day/sunset/dusk/night), whose `navbarBg` tints the sticky
 * header and whose `accent`/`pillLabel` drive a small "theme pill" that lets
 * visitors manually cycle through moods (`cycleMode`). The brand mark is a
 * literal ✈️ emoji next to the orange→amber→pink `.gradient-text` wordmark.
 *
 * Navigation now reads Explore / Create Trip / Community (+ Dashboard for
 * authenticated travelers), each with an animated underline-on-hover instead
 * of a flat highlight. Between the nav links and the right-side controls,
 * the desktop bar carries a real Google-Flights-style destination SEARCH
 * BAR ("Where to next?"): submitting it navigates to `/community` with a
 * `?destination=` query param, which Community.jsx reads on mount to seed
 * its (already-existing) destination filter — so this genuinely filters the
 * community feed rather than just changing the URL. The same search bar is
 * repeated as a full-width row inside the mobile drawer.
 *
 * On small screens the hamburger opens a slide-in drawer from the right edge
 * (framer-motion `x: '100%' -> 0`) rather than a dropdown under the header —
 * the drawer carries the destination search, the theme pill, the nav links,
 * and the auth actions, with a translucent backdrop that closes it on click.
 *
 * Auth-aware behavior (`useAuth`) is unchanged: anonymous visitors see
 * Login + a Register call-to-action, authenticated travelers see an avatar
 * button (with a warm orange ring) opening a Profile/Logout menu.
 *
 * Author: Virendra Singh <shekhawatvirendrasingh876@gmail.com>
 * Plan Smarter. Travel Better. Powered by AI.
 * Requirements: 9.1, 9.8, 13.1, 13.2, 13.4
 */

import { useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import {
  Compass,
  Menu,
  X,
  LayoutDashboard,
  PlusCircle,
  Users,
  User,
  LogOut,
  Search,
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import useAuth from '../hooks/useAuth';
import useTimeOfDay from '../hooks/useTimeOfDay';

/**
 * Primary nav links shared by the desktop bar and the mobile drawer.
 * `authOnly` links (Dashboard) only render for signed-in travelers; the rest
 * stay visible for everyone (`/create` is still guarded by `ProtectedRoute`
 * at the routing layer).
 */
const NAV_ITEMS = [
  { to: '/', label: 'Explore', icon: Compass, authOnly: false },
  { to: '/create', label: 'Create Trip', icon: PlusCircle, authOnly: false },
  { to: '/community', label: 'Community', icon: Users, authOnly: false },
  { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard, authOnly: true },
];

/**
 * Compute the class list for a top-level NavLink, applying the warm sunset
 * accent when the route is active. `group` + `relative` set up the
 * animated underline span rendered alongside each link's label.
 * @param {{ isActive: boolean }} navState react-router NavLink render state.
 * @returns {string} the resolved class list.
 */
function navLinkClass({ isActive }) {
  const base =
    'group relative px-3 py-2 rounded-lg text-sm font-medium transition-colors duration-200';
  return isActive
    ? `${base} text-white bg-orange-500/15 ring-1 ring-orange-500/30`
    : `${base} text-slate-300 hover:text-white hover:bg-orange-500/10`;
}

/**
 * Small animated bar that scales in from the left on hover/focus, giving
 * links a proper underline animation instead of a flat background swap.
 * @returns {JSX.Element}
 */
function HoverUnderline() {
  return (
    <span
      aria-hidden="true"
      className="pointer-events-none absolute inset-x-3 -bottom-0.5 h-0.5 origin-left scale-x-0 bg-sunsetOrange transition-transform duration-200 ease-out group-hover:scale-x-100"
    />
  );
}

/**
 * Primary application navigation bar.
 * @returns {JSX.Element}
 */
export default function Navbar() {
  const { user, isAuthenticated, logout } = useAuth();
  const { mode, cycleMode } = useTimeOfDay();
  const navigate = useNavigate();

  const [mobileOpen, setMobileOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');

  /** Close every transient menu (used after navigation). */
  const closeAll = () => {
    setMobileOpen(false);
    setMenuOpen(false);
  };

  /** Sign the user out and return to the landing page. */
  const handleLogout = async () => {
    closeAll();
    try {
      await logout();
    } finally {
      navigate('/');
    }
  };

  /**
   * Build a submit handler for the destination search form. Navigates to the
   * community feed, seeding its destination filter via a `?destination=`
   * query param when the input isn't empty (Community.jsx reads this on
   * mount). `afterNavigate` lets the mobile drawer close itself post-submit.
   * @param {() => void} [afterNavigate] optional cleanup callback.
   * @returns {(event: import('react').FormEvent) => void} the submit handler.
   */
  const submitSearch = (afterNavigate) => (event) => {
    event.preventDefault();
    const trimmed = searchQuery.trim();
    navigate(trimmed ? `/community?destination=${encodeURIComponent(trimmed)}` : '/community');
    setSearchQuery('');
    afterNavigate?.();
  };

  const initial = (user?.name || user?.email || 'U').trim().charAt(0).toUpperCase();
  const visibleNavItems = NAV_ITEMS.filter((item) => !item.authOnly || isAuthenticated);

  /**
   * Time-of-day theme pill — visible in the header on every breakpoint
   * (mobile included) and repeated inside the slide-in drawer for parity.
   * Clicking it cycles to the next mode via `cycleMode`.
   */
  const themePill = (
    <button
      type="button"
      onClick={cycleMode}
      className="inline-flex items-center gap-1 whitespace-nowrap rounded-full border bg-white/5 px-3 py-1 text-xs font-semibold backdrop-blur-sm transition-transform hover:scale-105"
      style={{ borderColor: mode.accent, color: mode.accent }}
      aria-label="Current time of day theme, click to change"
      title="Click to change theme"
    >
      {mode.pillLabel}
    </button>
  );

  return (
    <header
      className="sticky top-0 z-50 backdrop-blur-xl"
      style={{ backgroundColor: mode.navbarBg, borderBottom: '1px solid rgba(249,115,22,0.2)' }}
    >
      <nav className="section-container flex h-16 items-center gap-3" aria-label="Primary">
        {/* Brand */}
        <Link
          to="/"
          onClick={closeAll}
          className="flex shrink-0 items-center gap-2"
          aria-label="WanderAI home"
        >
          <span className="text-xl leading-none" role="img" aria-label="airplane">
            ✈️
          </span>
          <span className="text-lg font-extrabold tracking-tight gradient-text">WanderAI</span>
        </Link>

        {/* Desktop navigation */}
        <div className="hidden shrink-0 items-center gap-1 md:flex">
          {visibleNavItems.map(({ to, label }) => (
            <NavLink key={to} to={to} className={navLinkClass} end={to === '/'}>
              {label}
              <HoverUnderline />
            </NavLink>
          ))}
        </div>

        {/* Center destination search (desktop). This wrapper stays flex-1 on
            every breakpoint so it keeps the same brand<->controls spacing on
            mobile that `justify-between` used to provide; only the form
            itself is desktop-only. */}
        <div className="flex flex-1 items-center justify-center px-1 sm:px-2">
          <form
            onSubmit={submitSearch()}
            role="search"
            aria-label="Search destinations"
            className="hidden w-full items-center justify-center md:flex"
          >
            <div className="relative w-64 lg:w-80">
              <Search
                size={16}
                aria-hidden="true"
                className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400"
              />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Where to next?"
                aria-label="Search destinations"
                autoComplete="off"
                className="w-full rounded-full border bg-white/5 py-2 pl-9 pr-4 text-sm text-white placeholder:text-slate-400 backdrop-blur-sm transition-colors duration-200 focus:outline-none focus:ring-2 focus:ring-orange-500"
                style={{ borderColor: 'rgba(249,115,22,0.25)' }}
              />
            </div>
          </form>
        </div>

        {/* Right side */}
        <div className="flex shrink-0 items-center gap-2">
          {themePill}

          <div className="hidden items-center gap-2 md:flex">
            {isAuthenticated ? (
              <div className="relative">
                <button
                  type="button"
                  onClick={() => setMenuOpen((open) => !open)}
                  className="flex h-9 w-9 items-center justify-center rounded-full bg-gradient-to-br from-orange-500 to-amber-500 text-sm font-semibold text-white ring-2 ring-orange-500/50 transition-transform hover:scale-105"
                  aria-haspopup="menu"
                  aria-expanded={menuOpen}
                  aria-label="Open user menu"
                >
                  {user?.avatar ? (
                    <img
                      src={user.avatar}
                      alt=""
                      className="h-9 w-9 rounded-full object-cover"
                    />
                  ) : (
                    initial
                  )}
                </button>

                <AnimatePresence>
                  {menuOpen && (
                    <motion.div
                      initial={{ opacity: 0, y: -8 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -8 }}
                      transition={{ duration: 0.15 }}
                      className="glass-card absolute right-0 mt-2 w-48 overflow-hidden p-1"
                      role="menu"
                      aria-label="User menu"
                    >
                      <NavLink
                        to="/profile"
                        onClick={closeAll}
                        className="flex items-center gap-2 rounded-lg px-3 py-2 text-sm text-slate-200 transition-colors hover:bg-orange-500/10 hover:text-white"
                        role="menuitem"
                      >
                        <User className="h-4 w-4" aria-hidden="true" />
                        Profile
                      </NavLink>
                      <button
                        type="button"
                        onClick={handleLogout}
                        className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-sm text-slate-200 transition-colors hover:bg-orange-500/10 hover:text-white"
                        role="menuitem"
                      >
                        <LogOut className="h-4 w-4" aria-hidden="true" />
                        Logout
                      </button>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            ) : (
              <div className="flex items-center gap-2">
                <NavLink to="/login" className={navLinkClass}>
                  Login
                  <HoverUnderline />
                </NavLink>
                <Link to="/register" className="btn-primary" onClick={closeAll}>
                  Register
                </Link>
              </div>
            )}
          </div>

          {/* Mobile toggle */}
          <button
            type="button"
            onClick={() => setMobileOpen((open) => !open)}
            className="inline-flex items-center justify-center rounded-lg p-2 text-slate-200 transition-colors hover:bg-orange-500/10 md:hidden"
            aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
            aria-expanded={mobileOpen}
            aria-controls="mobile-menu"
          >
            {mobileOpen ? (
              <X className="h-6 w-6" aria-hidden="true" />
            ) : (
              <Menu className="h-6 w-6" aria-hidden="true" />
            )}
          </button>
        </div>
      </nav>

      {/* Mobile slide-in drawer */}
      <AnimatePresence>
        {mobileOpen && (
          <>
            <motion.div
              key="drawer-backdrop"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.2 }}
              className="fixed inset-0 z-40 bg-black/60 md:hidden"
              onClick={closeAll}
              aria-hidden="true"
            />
            <motion.div
              key="drawer-panel"
              id="mobile-menu"
              initial={{ x: '100%' }}
              animate={{ x: 0 }}
              exit={{ x: '100%' }}
              transition={{ duration: 0.25, ease: 'easeOut' }}
              className="fixed right-0 top-0 z-50 h-full w-72 overflow-y-auto border-l border-orange-500/20 backdrop-blur-xl sm:w-80 md:hidden"
              style={{ backgroundColor: 'rgba(20,8,2,0.95)' }}
              role="dialog"
              aria-modal="true"
              aria-label="Mobile navigation"
            >
              <div className="flex items-center justify-between px-5 py-4">
                <span className="text-sm font-semibold uppercase tracking-wide text-slate-400">
                  Menu
                </span>
                <button
                  type="button"
                  onClick={closeAll}
                  className="inline-flex items-center justify-center rounded-lg p-2 text-slate-200 transition-colors hover:bg-orange-500/10"
                  aria-label="Close navigation menu"
                >
                  <X className="h-5 w-5" aria-hidden="true" />
                </button>
              </div>

              <div className="flex flex-col gap-1 px-5 pb-6">
                {/* Destination search — same behavior as the desktop bar */}
                <form
                  onSubmit={submitSearch(closeAll)}
                  role="search"
                  aria-label="Search destinations"
                  className="mb-4"
                >
                  <div className="relative">
                    <Search
                      size={16}
                      aria-hidden="true"
                      className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400"
                    />
                    <input
                      type="text"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder="Where to next?"
                      aria-label="Search destinations"
                      autoComplete="off"
                      className="w-full rounded-full border bg-white/5 py-2.5 pl-9 pr-4 text-sm text-white placeholder:text-slate-400 backdrop-blur-sm transition-colors duration-200 focus:outline-none focus:ring-2 focus:ring-orange-500"
                      style={{ borderColor: 'rgba(249,115,22,0.25)' }}
                    />
                  </div>
                </form>

                <div className="mb-3">{themePill}</div>

                {visibleNavItems.map(({ to, label, icon: Icon }) => (
                  <NavLink
                    key={to}
                    to={to}
                    onClick={closeAll}
                    className={navLinkClass}
                    end={to === '/'}
                  >
                    <span className="inline-flex items-center gap-2">
                      <Icon className="h-4 w-4" aria-hidden="true" />
                      {label}
                    </span>
                  </NavLink>
                ))}

                {isAuthenticated ? (
                  <>
                    <NavLink to="/profile" onClick={closeAll} className={navLinkClass}>
                      <span className="inline-flex items-center gap-2">
                        <User className="h-4 w-4" aria-hidden="true" />
                        Profile
                      </span>
                    </NavLink>
                    <button
                      type="button"
                      onClick={handleLogout}
                      className="mt-1 flex items-center gap-2 rounded-lg px-3 py-2 text-left text-sm font-medium text-slate-300 transition-colors hover:bg-orange-500/10 hover:text-white"
                    >
                      <LogOut className="h-4 w-4" aria-hidden="true" />
                      Logout
                    </button>
                  </>
                ) : (
                  <div className="mt-2 flex flex-col gap-2">
                    <NavLink to="/login" onClick={closeAll} className="btn-ghost w-full">
                      Login
                    </NavLink>
                    <Link to="/register" onClick={closeAll} className="btn-primary w-full">
                      Register
                    </Link>
                  </div>
                )}
              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>
    </header>
  );
}
