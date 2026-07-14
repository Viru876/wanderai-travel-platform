/**
 * WanderAI — PlanDetail page ("Golden Hour Travel" cinematic redesign)
 *
 * The full, tabbed view of a single travel plan. On mount it fetches the plan
 * via `usePlans().getPlan(id)` into local state, showing a full-screen loader
 * while the request is in flight. Access errors are handled gracefully: a 404
 * (plan not found) toasts and routes back to the dashboard, while a 403 (a
 * private plan the viewer does not own) toasts and routes to the community feed.
 *
 * ── Cinematic banner header ────────────────────────────────────────────────
 * The header is now a full-width, ~380px cinematic banner. When the plan has a
 * `coverImage` it fills the banner; otherwise a deterministic destination-hash
 * gradient (reused from PlanCard's exported `gradientForDestination`) paints a
 * "postcard stamp" backdrop. A dark bottom scrim keeps the overlaid text
 * legible. The banner surfaces the destination + country (with a gradient-text
 * accent), the plan title in large white type, floating meta badges (duration,
 * travel style, budget type, companions, start date) along the bottom edge, and
 * the like / visibility / delete actions as glassy controls in the top-right.
 *
 * ── Time-of-day itinerary theming ──────────────────────────────────────────
 * Each itinerary day renders its three time slots with distinct golden-hour
 * treatments — Morning (amber, 🌅), Afternoon (cyan, ☀️) and Evening (sunset
 * orange, 🌆) — each with its own tinted gradient and colored left border, plus
 * a "Stay" row for accommodation and a daily-budget chip. Hovering or focusing a
 * slot records the "previewed" time of day in state, which drives a subtle,
 * smoothly transitioning ambient wash behind the itinerary panel (cool-blue for
 * morning, warm-neutral for afternoon, warm-orange for evening; none by default).
 *
 * The page is organized as an accessible, keyboard-navigable tab set (six tabs):
 *   1. Itinerary — overview, highlights and best-time-to-visit, then day-by-day
 *      cards with time-of-day slot theming drawn from `plan.itinerary.itinerary`.
 *   2. Weather   — lazily fetched from `/weather` the first time the tab opens,
 *      rendered through `WeatherWidget`, degrading gracefully when unavailable.
 *   3. Expenses  — lazily fetched from `/expenses/plan/:id`, rendered through
 *      `ExpenseChart`, with an owner-only add form, per-row delete, and a budget
 *      vs. total indicator sourced from the analytics payload.
 *   4. Packing   — grouped checklists from `plan.itinerary.packingList`.
 *   5. Cuisine   — local dishes from `plan.itinerary.cuisine` as warm chips.
 *   6. Tips      — travel tips and emergency contacts.
 *
 * Owner-only affordances (visibility toggle, delete, expense add/delete) appear
 * only when `plan.userId === user?.id`. Every tab guards against missing
 * itinerary sub-fields with sensible empty states, and Framer Motion animates
 * the transition between panels using transform/opacity only. This is a visual
 * redesign only — all data flow, API calls and accessibility semantics are
 * preserved from the previous implementation.
 *
 * Requirements: 9.1 (frontend page set / PlanDetail), 6.1 (weather for the
 * destination), 7.3 (plan expenses with per-category analytics), 9.8 (Golden
 * Hour Travel visual identity).
 *
 * Author: Virendra Singh <shekhawatvirendrasingh876@gmail.com>
 * Plan Smarter. Travel Better. Powered by AI.
 */

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import toast from 'react-hot-toast';
import {
  ArrowLeft,
  Calendar,
  Clock,
  Users,
  Wallet,
  Compass,
  Heart,
  Eye,
  EyeOff,
  Trash2,
  MapPin,
  BedDouble,
  Coins,
  CloudSun,
  Receipt,
  Backpack,
  UtensilsCrossed,
  Lightbulb,
  Phone,
  Plus,
  Star,
  CheckCircle2,
} from 'lucide-react';

import usePlans from '../hooks/usePlans';
import useAuth from '../hooks/useAuth';
import api from '../api/axios';
import Loader from '../components/Loader';
import WeatherWidget from '../components/WeatherWidget';
import ExpenseChart from '../components/ExpenseChart';
import { gradientForDestination } from '../components/PlanCard';

/** The tab definitions, in display order. */
const TABS = [
  { id: 'itinerary', label: 'Itinerary', icon: Compass },
  { id: 'weather', label: 'Weather', icon: CloudSun },
  { id: 'expenses', label: 'Expenses', icon: Receipt },
  { id: 'packing', label: 'Packing', icon: Backpack },
  { id: 'cuisine', label: 'Cuisine', icon: UtensilsCrossed },
  { id: 'tips', label: 'Tips', icon: Lightbulb },
];

/** Expense categories accepted by the backend Expense_Service. */
const EXPENSE_CATEGORIES = [
  'accommodation',
  'food',
  'transport',
  'activities',
  'shopping',
  'other',
];

/** Human-friendly labels for the packing-list groups. */
const PACKING_GROUPS = [
  { key: 'essentials', label: 'Essentials' },
  { key: 'clothing', label: 'Clothing' },
  { key: 'electronics', label: 'Electronics' },
  { key: 'documents', label: 'Documents' },
];

/**
 * Golden-hour time-of-day slot themes for the itinerary. Each slot gets a
 * distinct tinted gradient, a colored 4px left border, an emoji glyph and a
 * colored label — Morning (amber), Afternoon (cyan), Evening (sunset orange).
 */
const SLOT_THEMES = {
  morning: {
    emoji: '🌅',
    label: 'Morning',
    color: '#fbbf24',
    borderLeft: '4px solid #fbbf24',
    background: 'linear-gradient(135deg, rgba(124,58,237,0.12), rgba(251,191,36,0.12))',
  },
  afternoon: {
    emoji: '☀️',
    label: 'Afternoon',
    color: '#06b6d4',
    borderLeft: '4px solid #06b6d4',
    background: 'linear-gradient(135deg, rgba(8,145,178,0.12), rgba(6,182,212,0.12))',
  },
  evening: {
    emoji: '🌆',
    label: 'Evening',
    color: '#f97316',
    borderLeft: '4px solid #f97316',
    background: 'linear-gradient(135deg, rgba(249,115,22,0.12), rgba(244,63,94,0.12))',
  },
};

/**
 * Subtle ambient washes painted behind the itinerary panel while a time slot is
 * previewed (hover/focus): cool-blue for morning, warm-neutral for afternoon,
 * and warm-orange for evening. `null` renders no wash.
 */
const AMBIENT_WASH = {
  morning: 'radial-gradient(1100px 420px at 50% 0%, rgba(56,189,248,0.10), transparent 72%)',
  afternoon: 'radial-gradient(1100px 420px at 50% 0%, rgba(251,191,36,0.08), transparent 72%)',
  evening: 'radial-gradient(1100px 420px at 50% 0%, rgba(249,115,22,0.13), transparent 72%)',
};

/** Format a number as a compact INR currency string. */
const formatCurrency = (value, currency = 'INR') => {
  const amount = Number(value) || 0;
  try {
    return new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency,
      maximumFractionDigits: 0,
    }).format(amount);
  } catch {
    return `${currency} ${Math.round(amount).toLocaleString()}`;
  }
};

/** Today's date as an `YYYY-MM-DD` string for date input defaults. */
const todayISO = () => new Date().toISOString().slice(0, 10);

/** Framer Motion variants shared by animated tab panels. */
const panelVariants = {
  hidden: { opacity: 0, y: 12 },
  visible: { opacity: 1, y: 0, transition: { duration: 0.28, ease: 'easeOut' } },
  exit: { opacity: 0, y: -8, transition: { duration: 0.18, ease: 'easeIn' } },
};

/** A small labelled meta chip shown floating over the banner header. */
function MetaChip({ icon: Icon, children }) {
  if (children == null || children === '') return null;
  return (
    <span
      className="inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-medium capitalize backdrop-blur-md"
      style={{
        backgroundColor: 'rgba(15,10,0,0.55)',
        border: '1px solid var(--border-glass)',
        color: 'var(--text-primary)',
      }}
    >
      <Icon size={14} aria-hidden="true" color="var(--sunset-amber)" />
      {children}
    </span>
  );
}

/** A muted empty-state block used when a section has no data. */
function EmptyState({ icon: Icon, message }) {
  return (
    <div className="glass-card flex flex-col items-center justify-center gap-2 p-8 text-center" role="status">
      {Icon ? <Icon size={26} color="var(--text-muted)" aria-hidden="true" /> : null}
      <p className="text-sm" style={{ color: 'var(--text-muted)' }}>
        {message}
      </p>
    </div>
  );
}

/**
 * The tabbed detail view for a single travel plan.
 * @returns {JSX.Element}
 */
export default function PlanDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const { getPlan, deletePlan, toggleVisibility, likePlan } = usePlans();

  const [plan, setPlan] = useState(null);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState('itinerary');
  const [busy, setBusy] = useState(false);

  // Currently "previewed" time of day (morning/afternoon/evening/null), set on
  // slot hover/focus — drives the subtle ambient wash behind the itinerary.
  const [previewTOD, setPreviewTOD] = useState(null);

  // Refs to each tab button for roving-focus keyboard navigation.
  const tabRefs = useRef({});

  // Weather (lazy): fetched the first time the Weather tab opens.
  const [weather, setWeather] = useState(null);
  const [weatherLoading, setWeatherLoading] = useState(false);
  const [weatherLoaded, setWeatherLoaded] = useState(false);

  // Expenses (lazy): fetched the first time the Expenses tab opens.
  const [expenses, setExpenses] = useState([]);
  const [analytics, setAnalytics] = useState(null);
  const [expensesLoading, setExpensesLoading] = useState(false);
  const [expensesLoaded, setExpensesLoaded] = useState(false);
  const [expenseForm, setExpenseForm] = useState({
    category: 'food',
    amount: '',
    currency: 'INR',
    description: '',
    date: todayISO(),
  });
  const [addingExpense, setAddingExpense] = useState(false);

  const isOwner = Boolean(plan && user && plan.userId === user.id);

  // ---- Load the plan on mount / id change ----------------------------------
  useEffect(() => {
    let active = true;

    (async () => {
      setLoading(true);
      try {
        const data = await getPlan(id);
        if (active) setPlan(data ?? null);
      } catch (err) {
        if (!active) return;
        const status = err?.response?.status;
        if (status === 404) {
          toast.error('That plan could not be found.');
          navigate('/dashboard', { replace: true });
        } else if (status === 403) {
          toast.error('This plan is private.');
          navigate('/community', { replace: true });
        } else {
          toast.error('We could not load this plan. Please try again.');
          navigate('/dashboard', { replace: true });
        }
      } finally {
        if (active) setLoading(false);
      }
    })();

    return () => {
      active = false;
    };
  }, [id, getPlan, navigate]);

  // ---- Lazy weather fetch ---------------------------------------------------
  const loadWeather = useCallback(async () => {
    if (weatherLoaded || weatherLoading || !plan?.destination) return;
    setWeatherLoading(true);
    try {
      const res = await api.get('/weather', {
        params: { city: plan.destination, country: plan.country || undefined },
      });
      const data = res?.data?.data ?? res?.data ?? null;
      setWeather(data);
    } catch {
      // Leave `weather` null; WeatherWidget renders an "unavailable" state.
      setWeather(null);
    } finally {
      setWeatherLoaded(true);
      setWeatherLoading(false);
    }
  }, [plan, weatherLoaded, weatherLoading]);

  // ---- Lazy expenses fetch --------------------------------------------------
  const loadExpenses = useCallback(async () => {
    if (!plan?.id) return;
    setExpensesLoading(true);
    try {
      const res = await api.get(`/expenses/plan/${plan.id}`);
      const payload = res?.data?.data ?? res?.data ?? {};
      setExpenses(Array.isArray(payload.expenses) ? payload.expenses : []);
      setAnalytics(payload.analytics ?? null);
    } catch {
      toast.error('We could not load expenses for this plan.');
      setExpenses([]);
      setAnalytics(null);
    } finally {
      setExpensesLoaded(true);
      setExpensesLoading(false);
    }
  }, [plan]);

  // Trigger lazy loads when their tab first becomes active.
  useEffect(() => {
    if (activeTab === 'weather' && !weatherLoaded) loadWeather();
    if (activeTab === 'expenses' && !expensesLoaded) loadExpenses();
  }, [activeTab, weatherLoaded, expensesLoaded, loadWeather, loadExpenses]);

  // ---- Header actions -------------------------------------------------------
  const handleLike = useCallback(async () => {
    if (!plan) return;
    setBusy(true);
    try {
      const updated = await likePlan(plan.id);
      const nextLikes =
        typeof updated?.likes === 'number' ? updated.likes : (Number(plan.likes) || 0) + 1;
      setPlan((prev) => (prev ? { ...prev, likes: nextLikes } : prev));
    } catch {
      toast.error('Could not like this plan. Please try again.');
    } finally {
      setBusy(false);
    }
  }, [plan, likePlan]);

  const handleToggleVisibility = useCallback(async () => {
    if (!plan) return;
    setBusy(true);
    try {
      const updated = await toggleVisibility(plan.id);
      const nextPublic =
        typeof updated?.isPublic === 'boolean' ? updated.isPublic : !plan.isPublic;
      setPlan((prev) => (prev ? { ...prev, isPublic: nextPublic } : prev));
      toast.success(nextPublic ? 'Plan is now public.' : 'Plan is now private.');
    } catch {
      toast.error('Could not update visibility. Please try again.');
    } finally {
      setBusy(false);
    }
  }, [plan, toggleVisibility]);

  const handleDelete = useCallback(async () => {
    if (!plan) return;
    const name = plan.title ? `"${plan.title}"` : 'this plan';
    // eslint-disable-next-line no-alert
    if (!window.confirm(`Delete ${name}? This also removes its expenses and cannot be undone.`)) {
      return;
    }
    setBusy(true);
    try {
      await deletePlan(plan.id);
      toast.success('Plan deleted.');
      navigate('/dashboard', { replace: true });
    } catch {
      toast.error('Could not delete the plan. Please try again.');
      setBusy(false);
    }
  }, [plan, deletePlan, navigate]);

  // ---- Expense mutations ----------------------------------------------------
  const handleAddExpense = useCallback(
    async (event) => {
      event.preventDefault();
      const amount = Number(expenseForm.amount);
      if (!Number.isFinite(amount) || amount <= 0) {
        toast.error('Enter a valid expense amount.');
        return;
      }
      setAddingExpense(true);
      try {
        await api.post('/expenses', {
          planId: plan.id,
          category: expenseForm.category,
          amount,
          currency: expenseForm.currency || 'INR',
          description: expenseForm.description,
          date: expenseForm.date,
        });
        toast.success('Expense added.');
        setExpenseForm((prev) => ({ ...prev, amount: '', description: '' }));
        // Refresh the list + analytics from the server.
        setExpensesLoaded(false);
        await loadExpenses();
      } catch {
        toast.error('Could not add the expense. Please try again.');
      } finally {
        setAddingExpense(false);
      }
    },
    [expenseForm, plan, loadExpenses],
  );

  const handleDeleteExpense = useCallback(
    async (expenseId) => {
      setBusy(true);
      try {
        await api.delete(`/expenses/${expenseId}`);
        toast.success('Expense removed.');
        setExpensesLoaded(false);
        await loadExpenses();
      } catch {
        toast.error('Could not remove the expense. Please try again.');
      } finally {
        setBusy(false);
      }
    },
    [loadExpenses],
  );

  // ---- Keyboard navigation for the tablist ---------------------------------
  const onTabKeyDown = useCallback(
    (event, index) => {
      const count = TABS.length;
      let nextIndex = null;
      switch (event.key) {
        case 'ArrowRight':
        case 'ArrowDown':
          nextIndex = (index + 1) % count;
          break;
        case 'ArrowLeft':
        case 'ArrowUp':
          nextIndex = (index - 1 + count) % count;
          break;
        case 'Home':
          nextIndex = 0;
          break;
        case 'End':
          nextIndex = count - 1;
          break;
        default:
          return;
      }
      event.preventDefault();
      const nextTab = TABS[nextIndex];
      setActiveTab(nextTab.id);
      tabRefs.current[nextTab.id]?.focus();
    },
    [],
  );

  // ---- Derived itinerary sub-fields (guarded) ------------------------------
  const itin = plan?.itinerary ?? {};
  const days = Array.isArray(itin.itinerary) ? itin.itinerary : [];
  const highlights = Array.isArray(itin.highlights)
    ? itin.highlights
    : Array.isArray(plan?.highlights)
      ? plan.highlights
      : [];
  const cuisine = Array.isArray(itin.cuisine)
    ? itin.cuisine
    : Array.isArray(plan?.cuisines)
      ? plan.cuisines
      : [];
  const packingList = itin.packingList && typeof itin.packingList === 'object' ? itin.packingList : {};
  const travelTips = Array.isArray(itin.travelTips) ? itin.travelTips : [];
  const emergencyContacts = Array.isArray(itin.emergencyContacts) ? itin.emergencyContacts : [];

  // Budget vs. total spend indicator from analytics.
  const budgetStatus = useMemo(() => {
    const budget = Number(plan?.budget);
    const total = analytics?.total != null ? Number(analytics.total) : Number(plan?.totalExpenses) || 0;
    const hasBudget = Number.isFinite(budget) && budget > 0;
    const over = typeof analytics?.overBudget === 'boolean' ? analytics.overBudget : hasBudget && total > budget;
    return { budget, total, hasBudget, over };
  }, [plan, analytics]);

  if (loading) {
    return <Loader fullScreen label="Loading plan…" />;
  }

  if (!plan) return null;

  const currency = analytics?.currency || itin.currency || 'INR';
  const locationLabel = [plan.destination, plan.country].filter(Boolean).join(', ') || 'Unknown destination';
  // Destination-hash gradient fallback (also the base layer behind any cover image).
  const bannerGradient = gradientForDestination(plan.destination);

  return (
    <main className="section-container py-8">
      {/* Back link */}
      <Link
        to="/dashboard"
        className="btn-ghost mb-6 inline-flex items-center gap-2 text-sm"
        aria-label="Back to dashboard"
      >
        <ArrowLeft size={16} aria-hidden="true" />
        Back
      </Link>

      {/* ---- Cinematic banner header ---------------------------------------- */}
      <header
        className="relative overflow-hidden rounded-3xl"
        style={{ border: '1px solid var(--border-glass)' }}
      >
        <div className="relative w-full" style={{ height: 'clamp(320px, 42vw, 400px)' }}>
          {/* Destination-hash gradient base (always present as the fallback) */}
          <div
            className="absolute inset-0"
            style={{ backgroundImage: bannerGradient }}
            aria-hidden="true"
          />

          {/* Optional cover image layered over the gradient */}
          {plan.coverImage ? (
            <img
              src={plan.coverImage}
              alt={`${plan.destination ?? 'Destination'} cover`}
              className="absolute inset-0 h-full w-full object-cover"
              onError={(e) => {
                e.currentTarget.style.display = 'none';
              }}
            />
          ) : null}

          {/* Dark bottom scrim for legible text over imagery/gradient */}
          <div
            className="absolute inset-x-0 bottom-0 h-3/4"
            style={{ backgroundImage: 'linear-gradient(to top, rgba(2,2,8,0.94), rgba(2,2,8,0.35) 45%, transparent)' }}
            aria-hidden="true"
          />

          {/* Floating actions (top-right) — like for any viewer, owner controls too */}
          <div className="absolute right-4 top-4 z-10 flex flex-wrap items-center justify-end gap-2">
            <button
              type="button"
              onClick={handleLike}
              disabled={busy}
              className="inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-sm font-semibold backdrop-blur-md transition-transform hover:enabled:scale-105 disabled:cursor-not-allowed disabled:opacity-60"
              style={{
                backgroundColor: 'rgba(15,10,0,0.55)',
                border: '1px solid var(--border-glass)',
                color: 'var(--text-primary)',
              }}
              aria-label="Like this plan"
            >
              <Heart size={16} aria-hidden="true" color="var(--sunset-orange)" fill="var(--sunset-orange)" />
              <span>{Number(plan.likes) || 0}</span>
            </button>

            {isOwner && (
              <>
                <button
                  type="button"
                  onClick={handleToggleVisibility}
                  disabled={busy}
                  className="inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-sm font-semibold backdrop-blur-md transition-transform hover:enabled:scale-105 disabled:cursor-not-allowed disabled:opacity-60"
                  style={{
                    backgroundColor: 'rgba(15,10,0,0.55)',
                    border: '1px solid var(--border-glass)',
                    color: 'var(--text-primary)',
                  }}
                  aria-label={plan.isPublic ? 'Make plan private' : 'Make plan public'}
                >
                  {plan.isPublic ? (
                    <>
                      <Eye size={16} aria-hidden="true" color="var(--sunset-amber)" />
                      Public
                    </>
                  ) : (
                    <>
                      <EyeOff size={16} aria-hidden="true" color="var(--text-muted)" />
                      Private
                    </>
                  )}
                </button>

                <button
                  type="button"
                  onClick={handleDelete}
                  disabled={busy}
                  className="inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-sm font-semibold backdrop-blur-md transition-transform hover:enabled:scale-105 disabled:cursor-not-allowed disabled:opacity-60"
                  style={{
                    backgroundColor: 'rgba(15,10,0,0.55)',
                    border: '1px solid var(--border-glass)',
                    color: 'var(--sunset-pink)',
                  }}
                  aria-label="Delete plan"
                >
                  <Trash2 size={16} aria-hidden="true" />
                  Delete
                </button>
              </>
            )}
          </div>

          {/* Banner content (bottom): destination, title, floating meta badges */}
          <div className="absolute inset-x-0 bottom-0 flex flex-col gap-3 p-5 sm:p-7">
            <p
              className="inline-flex items-center gap-1.5 text-sm font-medium"
              style={{ color: 'var(--text-warm)' }}
            >
              <MapPin size={15} aria-hidden="true" color="var(--sunset-amber)" />
              <span>{plan.destination || 'Unknown destination'}</span>
              {plan.country ? (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="gradient-text font-semibold">{plan.country}</span>
                </>
              ) : null}
            </p>

            <h1
              className="text-3xl font-extrabold leading-tight drop-shadow-lg sm:text-4xl"
              style={{ color: '#ffffff' }}
            >
              {plan.title ?? 'Untitled plan'}
            </h1>

            <div className="flex flex-wrap items-center gap-2">
              <MetaChip icon={Clock}>{plan.duration ? `${plan.duration} days` : null}</MetaChip>
              <MetaChip icon={Compass}>{plan.travelStyle}</MetaChip>
              <MetaChip icon={Wallet}>{plan.budgetType}</MetaChip>
              <MetaChip icon={Users}>{plan.companions}</MetaChip>
              <MetaChip icon={Calendar}>{plan.startDate}</MetaChip>
            </div>
          </div>
        </div>
      </header>

      {/* ---- Tabs ------------------------------------------------------------ */}
      <div
        role="tablist"
        aria-label="Plan sections"
        className="mt-8 flex flex-wrap gap-2 border-b pb-2"
        style={{ borderColor: 'var(--border-glass)' }}
      >
        {TABS.map((tab, index) => {
          const selected = activeTab === tab.id;
          const Icon = tab.icon;
          return (
            <button
              key={tab.id}
              ref={(el) => {
                tabRefs.current[tab.id] = el;
              }}
              role="tab"
              id={`tab-${tab.id}`}
              aria-selected={selected}
              aria-controls={`panel-${tab.id}`}
              tabIndex={selected ? 0 : -1}
              onClick={() => setActiveTab(tab.id)}
              onKeyDown={(e) => onTabKeyDown(e, index)}
              className="inline-flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-medium transition-colors"
              style={
                selected
                  ? {
                      backgroundImage:
                        'linear-gradient(135deg, var(--sunset-orange), var(--sunset-amber))',
                      color: '#0f172a',
                    }
                  : { color: 'var(--text-muted)' }
              }
            >
              <Icon size={16} aria-hidden="true" />
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* ---- Tab panels ------------------------------------------------------ */}
      <div className="mt-6">
        <AnimatePresence mode="wait">
          {/* ---------------- Itinerary ---------------- */}
          {activeTab === 'itinerary' && (
            <motion.section
              key="itinerary"
              id="panel-itinerary"
              role="tabpanel"
              aria-labelledby="tab-itinerary"
              tabIndex={0}
              variants={panelVariants}
              initial="hidden"
              animate="visible"
              exit="exit"
              className="relative"
            >
              {/* Ambient time-of-day wash — driven by the previewed slot */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 rounded-3xl"
                style={{
                  backgroundImage: previewTOD ? AMBIENT_WASH[previewTOD] : 'none',
                  opacity: previewTOD ? 1 : 0,
                  transition: 'background-image 0.7s ease, opacity 0.7s ease',
                  zIndex: 0,
                }}
              />

              <div className="relative z-10 flex flex-col gap-5">
                {(itin.overview || highlights.length > 0 || itin.bestTimeToVisit) && (
                  <div className="glass-card p-5">
                    {itin.overview && (
                      <p className="text-sm leading-relaxed" style={{ color: 'var(--text-primary)' }}>
                        {itin.overview}
                      </p>
                    )}

                    {highlights.length > 0 && (
                      <div className="mt-4">
                        <h3 className="mb-2 text-xs font-semibold uppercase tracking-wide" style={{ color: 'var(--text-muted)' }}>
                          Highlights
                        </h3>
                        <div className="flex flex-wrap gap-2">
                          {highlights.map((h, i) => (
                            <span
                              key={`${h}-${i}`}
                              className="inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs"
                              style={{
                                backgroundColor: 'rgba(249,115,22,0.12)',
                                border: '1px solid var(--border-glass)',
                                color: 'var(--text-primary)',
                              }}
                            >
                              <Star size={12} aria-hidden="true" color="var(--sunset-amber)" />
                              {h}
                            </span>
                          ))}
                        </div>
                      </div>
                    )}

                    {itin.bestTimeToVisit && (
                      <p className="mt-4 text-sm" style={{ color: 'var(--text-muted)' }}>
                        <span className="font-semibold" style={{ color: 'var(--text-primary)' }}>
                          Best time to visit:{' '}
                        </span>
                        {itin.bestTimeToVisit}
                      </p>
                    )}
                  </div>
                )}

                {days.length === 0 ? (
                  <EmptyState icon={Compass} message="No day-by-day itinerary is available for this plan yet." />
                ) : (
                  days.map((day, index) => (
                    <article key={day?.day ?? index} className="glass-card p-5">
                      <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
                        <h3 className="text-lg font-bold" style={{ color: 'var(--text-primary)' }}>
                          <span className="gradient-text">Day {day?.day ?? index + 1}</span>
                          {day?.title ? ` · ${day.title}` : ''}
                        </h3>
                        {day?.estimatedDailyBudget != null && (
                          <span
                            className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium"
                            style={{
                              backgroundColor: 'rgba(251,191,36,0.14)',
                              border: '1px solid var(--border-glass)',
                              color: 'var(--sunset-amber)',
                            }}
                          >
                            <Coins size={13} aria-hidden="true" color="var(--sunset-amber)" />
                            {formatCurrency(day.estimatedDailyBudget, currency)}/day
                          </span>
                        )}
                      </div>

                      {day?.theme && (
                        <p className="mb-3 text-xs font-medium uppercase tracking-wide" style={{ color: 'var(--sunset-orange)' }}>
                          {day.theme}
                        </p>
                      )}

                      <div className="flex flex-col gap-2.5">
                        {day?.morning && (
                          <TimeSlot variant="morning" text={day.morning} onPreview={setPreviewTOD} />
                        )}
                        {day?.afternoon && (
                          <TimeSlot variant="afternoon" text={day.afternoon} onPreview={setPreviewTOD} />
                        )}
                        {day?.evening && (
                          <TimeSlot variant="evening" text={day.evening} onPreview={setPreviewTOD} />
                        )}
                        {day?.accommodation && <StayRow text={day.accommodation} />}
                      </div>
                    </article>
                  ))
                )}
              </div>
            </motion.section>
          )}

          {/* ---------------- Weather ---------------- */}
          {activeTab === 'weather' && (
            <motion.section
              key="weather"
              id="panel-weather"
              role="tabpanel"
              aria-labelledby="tab-weather"
              tabIndex={0}
              variants={panelVariants}
              initial="hidden"
              animate="visible"
              exit="exit"
            >
              {weatherLoading ? (
                <Loader label="Fetching current weather…" />
              ) : (
                <div className="max-w-md">
                  <WeatherWidget weather={weather} />
                </div>
              )}
            </motion.section>
          )}

          {/* ---------------- Expenses ---------------- */}
          {activeTab === 'expenses' && (
            <motion.section
              key="expenses"
              id="panel-expenses"
              role="tabpanel"
              aria-labelledby="tab-expenses"
              tabIndex={0}
              variants={panelVariants}
              initial="hidden"
              animate="visible"
              exit="exit"
              className="flex flex-col gap-5"
            >
              {expensesLoading ? (
                <Loader label="Loading expenses…" />
              ) : (
                <>
                  {/* Budget vs. total indicator */}
                  {budgetStatus.hasBudget && (
                    <div
                      className="glass-card flex flex-wrap items-center justify-between gap-3 p-5"
                      role="status"
                    >
                      <div>
                        <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
                          Budget {formatCurrency(budgetStatus.budget, currency)} · Spent{' '}
                          {formatCurrency(budgetStatus.total, currency)}
                        </p>
                        <p
                          className="mt-0.5 text-lg font-bold"
                          style={{ color: budgetStatus.over ? '#f43f5e' : '#10b981' }}
                        >
                          {budgetStatus.over
                            ? `Over budget by ${formatCurrency(budgetStatus.total - budgetStatus.budget, currency)}`
                            : `Under budget by ${formatCurrency(budgetStatus.budget - budgetStatus.total, currency)}`}
                        </p>
                      </div>
                    </div>
                  )}

                  {/* Charts */}
                  <ExpenseChart expenses={expenses} analytics={analytics} />

                  {/* Owner-only add form */}
                  {isOwner && (
                    <form
                      onSubmit={handleAddExpense}
                      className="glass-card flex flex-col gap-4 p-5"
                      aria-label="Add an expense"
                    >
                      <h3 className="text-sm font-semibold" style={{ color: 'var(--text-primary)' }}>
                        Add expense
                      </h3>
                      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
                        <label className="flex flex-col gap-1 text-xs" style={{ color: 'var(--text-muted)' }}>
                          Category
                          <select
                            className="input-field capitalize"
                            value={expenseForm.category}
                            onChange={(e) =>
                              setExpenseForm((prev) => ({ ...prev, category: e.target.value }))
                            }
                          >
                            {EXPENSE_CATEGORIES.map((cat) => (
                              <option key={cat} value={cat}>
                                {cat}
                              </option>
                            ))}
                          </select>
                        </label>

                        <label className="flex flex-col gap-1 text-xs" style={{ color: 'var(--text-muted)' }}>
                          Amount
                          <input
                            type="number"
                            min="0"
                            step="0.01"
                            required
                            className="input-field"
                            value={expenseForm.amount}
                            onChange={(e) =>
                              setExpenseForm((prev) => ({ ...prev, amount: e.target.value }))
                            }
                            placeholder="0.00"
                          />
                        </label>

                        <label className="flex flex-col gap-1 text-xs" style={{ color: 'var(--text-muted)' }}>
                          Currency
                          <input
                            type="text"
                            className="input-field uppercase"
                            value={expenseForm.currency}
                            onChange={(e) =>
                              setExpenseForm((prev) => ({ ...prev, currency: e.target.value }))
                            }
                            placeholder="INR"
                          />
                        </label>

                        <label className="flex flex-col gap-1 text-xs" style={{ color: 'var(--text-muted)' }}>
                          Description
                          <input
                            type="text"
                            className="input-field"
                            value={expenseForm.description}
                            onChange={(e) =>
                              setExpenseForm((prev) => ({ ...prev, description: e.target.value }))
                            }
                            placeholder="e.g. Dinner"
                          />
                        </label>

                        <label className="flex flex-col gap-1 text-xs" style={{ color: 'var(--text-muted)' }}>
                          Date
                          <input
                            type="date"
                            className="input-field"
                            value={expenseForm.date}
                            onChange={(e) =>
                              setExpenseForm((prev) => ({ ...prev, date: e.target.value }))
                            }
                          />
                        </label>
                      </div>

                      <button
                        type="submit"
                        disabled={addingExpense}
                        className="btn-primary self-start disabled:cursor-not-allowed disabled:opacity-60"
                      >
                        <Plus size={16} aria-hidden="true" />
                        {addingExpense ? 'Adding…' : 'Add expense'}
                      </button>
                    </form>
                  )}

                  {/* Expense list */}
                  {expenses.length === 0 ? (
                    <EmptyState icon={Receipt} message="No expenses recorded for this plan yet." />
                  ) : (
                    <ul className="flex flex-col gap-2" aria-label="Recorded expenses">
                      {expenses.map((exp) => (
                        <li
                          key={exp.id}
                          className="glass-card flex items-center justify-between gap-3 p-4"
                        >
                          <div className="min-w-0">
                            <p className="truncate text-sm font-medium capitalize" style={{ color: 'var(--text-primary)' }}>
                              {exp.category}
                              {exp.description ? ` · ${exp.description}` : ''}
                            </p>
                            <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
                              {exp.date ?? '—'}
                            </p>
                          </div>
                          <div className="flex items-center gap-3">
                            <span className="text-sm font-semibold" style={{ color: 'var(--text-primary)' }}>
                              {formatCurrency(exp.amount, exp.currency || currency)}
                            </span>
                            {isOwner && (
                              <button
                                type="button"
                                onClick={() => handleDeleteExpense(exp.id)}
                                disabled={busy}
                                aria-label="Delete expense"
                                className="inline-flex h-8 w-8 items-center justify-center rounded-full transition-transform hover:enabled:scale-110 disabled:cursor-not-allowed disabled:opacity-60"
                                style={{
                                  border: '1px solid var(--border-glass)',
                                  color: 'var(--sunset-pink)',
                                }}
                              >
                                <Trash2 size={14} aria-hidden="true" />
                              </button>
                            )}
                          </div>
                        </li>
                      ))}
                    </ul>
                  )}
                </>
              )}
            </motion.section>
          )}

          {/* ---------------- Packing ---------------- */}
          {activeTab === 'packing' && (
            <motion.section
              key="packing"
              id="panel-packing"
              role="tabpanel"
              aria-labelledby="tab-packing"
              tabIndex={0}
              variants={panelVariants}
              initial="hidden"
              animate="visible"
              exit="exit"
            >
              {PACKING_GROUPS.every((g) => !Array.isArray(packingList[g.key]) || packingList[g.key].length === 0) ? (
                <EmptyState icon={Backpack} message="No packing list is available for this plan yet." />
              ) : (
                <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
                  {PACKING_GROUPS.map((group) => {
                    const items = Array.isArray(packingList[group.key]) ? packingList[group.key] : [];
                    if (items.length === 0) return null;
                    return (
                      <div key={group.key} className="glass-card p-5">
                        <h3 className="mb-3 text-sm font-semibold" style={{ color: 'var(--text-primary)' }}>
                          {group.label}
                        </h3>
                        <ul className="flex flex-col gap-2">
                          {items.map((item, i) => (
                            <li
                              key={`${item}-${i}`}
                              className="flex items-center gap-2 text-sm"
                              style={{ color: 'var(--text-muted)' }}
                            >
                              <CheckCircle2 size={15} aria-hidden="true" color="#10b981" />
                              {item}
                            </li>
                          ))}
                        </ul>
                      </div>
                    );
                  })}
                </div>
              )}
            </motion.section>
          )}

          {/* ---------------- Cuisine ---------------- */}
          {activeTab === 'cuisine' && (
            <motion.section
              key="cuisine"
              id="panel-cuisine"
              role="tabpanel"
              aria-labelledby="tab-cuisine"
              tabIndex={0}
              variants={panelVariants}
              initial="hidden"
              animate="visible"
              exit="exit"
            >
              {cuisine.length === 0 ? (
                <EmptyState icon={UtensilsCrossed} message="No local cuisine suggestions are available yet." />
              ) : (
                <div className="flex flex-wrap gap-3">
                  {cuisine.map((dish, i) => (
                    <div
                      key={`${dish}-${i}`}
                      className="flex items-center gap-2 rounded-full px-4 py-2.5"
                      style={{
                        backgroundColor: 'rgba(251,191,36,0.12)',
                        border: '1px solid var(--border-glass)',
                      }}
                    >
                      <UtensilsCrossed size={16} aria-hidden="true" color="var(--sunset-amber)" />
                      <span className="text-sm" style={{ color: 'var(--text-primary)' }}>
                        {dish}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </motion.section>
          )}

          {/* ---------------- Tips ---------------- */}
          {activeTab === 'tips' && (
            <motion.section
              key="tips"
              id="panel-tips"
              role="tabpanel"
              aria-labelledby="tab-tips"
              tabIndex={0}
              variants={panelVariants}
              initial="hidden"
              animate="visible"
              exit="exit"
              className="flex flex-col gap-5"
            >
              {travelTips.length === 0 && emergencyContacts.length === 0 ? (
                <EmptyState icon={Lightbulb} message="No travel tips or emergency contacts are available yet." />
              ) : (
                <>
                  {travelTips.length > 0 && (
                    <div className="glass-card p-5">
                      <h3 className="mb-3 flex items-center gap-2 text-sm font-semibold" style={{ color: 'var(--text-primary)' }}>
                        <span aria-hidden="true">💡</span>
                        Travel tips
                      </h3>
                      <ul className="flex flex-col gap-2">
                        {travelTips.map((tip, i) => (
                          <li
                            key={`${tip}-${i}`}
                            className="flex items-start gap-2 text-sm"
                            style={{ color: 'var(--text-muted)' }}
                          >
                            <span className="mt-0.5 shrink-0 leading-none" aria-hidden="true">💡</span>
                            {tip}
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}

                  {emergencyContacts.length > 0 && (
                    <div className="glass-card p-5">
                      <h3 className="mb-3 text-sm font-semibold" style={{ color: 'var(--text-primary)' }}>
                        Emergency contacts
                      </h3>
                      <ul className="flex flex-col gap-2">
                        {emergencyContacts.map((contact, i) => (
                          <li
                            key={`${contact}-${i}`}
                            className="flex items-start gap-2 text-sm"
                            style={{ color: 'var(--text-muted)' }}
                          >
                            <Phone size={15} aria-hidden="true" color="var(--ocean-teal)" className="mt-0.5 shrink-0" />
                            {contact}
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                </>
              )}
            </motion.section>
          )}
        </AnimatePresence>
      </div>
    </main>
  );
}

/**
 * A single time-of-day slot within an itinerary day card. Each slot carries a
 * distinct golden-hour treatment (tinted gradient, colored left border, emoji
 * and colored label) and reports its time of day to the parent on hover/focus so
 * the ambient page wash can shift accordingly.
 *
 * @param {{ variant: 'morning'|'afternoon'|'evening', text: string, onPreview: (tod: string|null) => void }} props
 */
function TimeSlot({ variant, text, onPreview }) {
  const theme = SLOT_THEMES[variant];
  const clear = () => onPreview?.(null);
  const set = () => onPreview?.(variant);

  return (
    <div
      className="flex items-start gap-3 rounded-xl p-3 outline-none transition-transform focus-visible:ring-2 focus-visible:ring-orange-500 hover:translate-x-0.5"
      style={{ background: theme.background, borderLeft: theme.borderLeft }}
      tabIndex={0}
      onMouseEnter={set}
      onMouseLeave={clear}
      onFocus={set}
      onBlur={clear}
    >
      <span className="mt-0.5 shrink-0 text-lg leading-none" aria-hidden="true">
        {theme.emoji}
      </span>
      <div className="min-w-0">
        <p className="text-xs font-semibold" style={{ color: theme.color }}>
          {theme.label}
        </p>
        <p className="text-sm" style={{ color: 'var(--text-primary)' }}>
          {text}
        </p>
      </div>
    </div>
  );
}

/**
 * The accommodation ("Stay") row shown beneath a day's time slots. Styled with a
 * warm neutral treatment distinct from the time-of-day slots.
 *
 * @param {{ text: string }} props
 */
function StayRow({ text }) {
  return (
    <div
      className="flex items-start gap-3 rounded-xl p-3"
      style={{
        background: 'linear-gradient(135deg, rgba(249,115,22,0.10), rgba(251,191,36,0.08))',
        borderLeft: '4px solid var(--sunset-orange)',
      }}
    >
      <span
        className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg"
        style={{ backgroundColor: 'rgba(249,115,22,0.16)' }}
        aria-hidden="true"
      >
        <BedDouble size={15} color="var(--sunset-orange)" />
      </span>
      <div className="min-w-0">
        <p className="text-xs font-semibold" style={{ color: 'var(--sunset-orange)' }}>
          Stay
        </p>
        <p className="text-sm" style={{ color: 'var(--text-primary)' }}>
          {text}
        </p>
      </div>
    </div>
  );
}
