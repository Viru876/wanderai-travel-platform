/**
 * WanderAI — Dashboard page ("Golden Hour Travel" redesign)
 *
 * The authenticated traveler's home base, reimagined as a warm, cinematic
 * travel-journal. This is a VISUAL redesign only — all behavior and data flow
 * are preserved. On mount it loads the current user's saved plans via
 * `usePlans().getMyPlans()` into local state, shows a full-screen loader while
 * in flight, and toasts on failure.
 *
 * What changed visually:
 *   1. TIME-OF-DAY GREETING — the header now reads the "Golden Hour" theme via
 *      `useTimeOfDay()` and greets the traveler with a time-appropriate line
 *      ("Good morning/afternoon/evening, {name}. Where are you wandering
 *      next?"), the name rendered in warm amber. `mode.message` rides along as
 *      a subtitle so the copy drifts with the real clock.
 *   2. PASSPORT-STAMP STATS — the summary row is now a set of circular,
 *      dashed-border "stamp" cards (`.stamp-card`), each tinted a different
 *      warm accent (orange, amber, teal, rose) so its dashed ring + number pick
 *      up the color via `currentColor`. Each stamp "presses in" with
 *      `.animate-stamp-appear` and a framer-motion staggered entrance.
 *   3. POSTCARD GRID — the plans grid keeps rendering `<PlanCard>` per plan in
 *      a responsive layout with the same per-card quick-action overlay
 *      (visibility toggle + delete), restyled with warm-dark translucent
 *      buttons and orange-tinted borders. All onClick handlers, `busyId`
 *      disabling, and aria-labels are unchanged.
 *
 * Behavior preserved: mount-time load with an `active` cleanup guard, derived
 * stats (totalPlans, publicPlans, totalSpend, totalTrips), `handleDelete`
 * (confirm → deletePlan → prune → toast) and `handleToggleVisibility`
 * (toggleVisibility → reflect server `isPublic` → toast), the empty state, and
 * transform/opacity-only framer-motion entrances.
 *
 * Requirements: 9.1 (frontend page set / dashboard), 4.3 (list the user's own
 * plans whose userId equals the requesting user's id), 9.8 (Golden Hour design).
 *
 * Author: Virendra Singh <shekhawatvirendrasingh876@gmail.com>
 * Plan Smarter. Travel Better. Powered by AI.
 */

import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import toast from 'react-hot-toast';
import {
  Plus,
  Map,
  Plane,
  Globe2,
  Wallet,
  Trash2,
  Eye,
  EyeOff,
  Compass,
} from 'lucide-react';

import usePlans from '../hooks/usePlans';
import useAuth from '../hooks/useAuth';
import useTimeOfDay from '../hooks/useTimeOfDay';
import PlanCard from '../components/PlanCard';
import Loader from '../components/Loader';

/** Format a number as a compact INR currency string. */
const formatCurrency = (value) => {
  const amount = Number(value) || 0;
  try {
    return new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency: 'INR',
      maximumFractionDigits: 0,
    }).format(amount);
  } catch {
    return `₹${Math.round(amount).toLocaleString('en-IN')}`;
  }
};

/**
 * Map a time-of-day mode id to a warm, human greeting. Dawn wakes the traveler
 * up; day/afternoon; everything from golden hour onward says "evening".
 */
const GREETING_BY_MODE = {
  dawn: 'Good morning',
  day: 'Good afternoon',
  sunset: 'Good evening',
  dusk: 'Good evening',
  night: 'Good evening',
};

/** Framer Motion variants for the staggered entrance of grids/rows. */
const containerVariants = {
  hidden: { opacity: 0 },
  visible: {
    opacity: 1,
    transition: { staggerChildren: 0.08, delayChildren: 0.05 },
  },
};

const itemVariants = {
  hidden: { opacity: 0, y: 16 },
  visible: { opacity: 1, y: 0, transition: { duration: 0.35, ease: 'easeOut' } },
};

/**
 * A single passport-stamp stat. The `.stamp-card` class draws a circular,
 * dashed ring using `currentColor`, so passing an accent `color` tints both the
 * ring and the number. Framer drives the row stagger on the outer wrapper while
 * `.animate-stamp-appear` presses the stamp in on the inner element (kept on
 * separate elements so their transforms never fight).
 *
 * @param {{ icon: React.ComponentType, label: string, value: React.ReactNode, color: string }} props
 */
function StampCard({ icon: Icon, label, value, color }) {
  return (
    <motion.div variants={itemVariants}>
      <div
        className="stamp-card animate-stamp-appear aspect-square"
        style={{ color }}
      >
        <Icon size={20} aria-hidden="true" />
        <p className="mt-1 text-2xl font-extrabold leading-none sm:text-3xl">
          {value}
        </p>
        <p
          className="mt-1.5 text-[0.7rem] font-medium uppercase tracking-wide"
          style={{ color: 'var(--text-secondary)' }}
        >
          {label}
        </p>
      </div>
    </motion.div>
  );
}

/**
 * Authenticated dashboard page.
 * @returns {JSX.Element}
 */
export default function Dashboard() {
  const { user } = useAuth();
  const { getMyPlans, deletePlan, toggleVisibility } = usePlans();
  const { mode } = useTimeOfDay();

  const [plans, setPlans] = useState([]);
  const [loading, setLoading] = useState(true);
  // Track ids with an in-flight mutation so we can disable their controls.
  const [busyId, setBusyId] = useState(null);

  // Load the current user's plans once on mount.
  useEffect(() => {
    let active = true;

    (async () => {
      setLoading(true);
      try {
        const list = await getMyPlans();
        if (active) setPlans(Array.isArray(list) ? list : []);
      } catch {
        if (active) {
          toast.error('We could not load your plans. Please try again.');
          setPlans([]);
        }
      } finally {
        if (active) setLoading(false);
      }
    })();

    return () => {
      active = false;
    };
  }, [getMyPlans]);

  // Derived stats for the summary row.
  const stats = useMemo(() => {
    const totalPlans = plans.length;
    const publicPlans = plans.filter((p) => p?.isPublic).length;
    const totalSpend = plans.reduce(
      (sum, p) => sum + (Number(p?.totalExpenses) || Number(p?.budget) || 0),
      0,
    );
    const totalTrips = Number.isFinite(user?.totalTrips) ? user.totalTrips : totalPlans;

    return { totalPlans, publicPlans, totalSpend, totalTrips };
  }, [plans, user]);

  /** Delete an owned plan after confirmation, then prune it from local state. */
  const handleDelete = useCallback(
    async (id) => {
      const target = plans.find((p) => p.id === id);
      const name = target?.title ? `"${target.title}"` : 'this plan';
      // eslint-disable-next-line no-alert
      if (!window.confirm(`Delete ${name}? This also removes its expenses and cannot be undone.`)) {
        return;
      }

      setBusyId(id);
      try {
        await deletePlan(id);
        setPlans((prev) => prev.filter((p) => p.id !== id));
        toast.success('Plan deleted.');
      } catch {
        toast.error('Could not delete the plan. Please try again.');
      } finally {
        setBusyId(null);
      }
    },
    [plans, deletePlan],
  );

  /** Toggle a plan's public/private visibility, then reflect it locally. */
  const handleToggleVisibility = useCallback(
    async (id) => {
      const current = plans.find((p) => p.id === id);
      setBusyId(id);
      try {
        const updated = await toggleVisibility(id);
        // Prefer the server's authoritative value; fall back to a local flip.
        const nextPublic =
          typeof updated?.isPublic === 'boolean' ? updated.isPublic : !current?.isPublic;
        setPlans((prev) =>
          prev.map((p) => (p.id === id ? { ...p, isPublic: nextPublic } : p)),
        );
        toast.success(nextPublic ? 'Plan is now public.' : 'Plan is now private.');
      } catch {
        toast.error('Could not update visibility. Please try again.');
      } finally {
        setBusyId(null);
      }
    },
    [toggleVisibility, plans],
  );

  if (loading) {
    return <Loader fullScreen label="Loading your travel plans…" />;
  }

  const firstName = (user?.name ?? 'Traveler').split(' ')[0];
  const greeting = GREETING_BY_MODE[mode?.id] ?? 'Welcome back';

  return (
    <main className="section-container py-10">
      {/* Time-of-day greeting header */}
      <header className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-3xl font-extrabold sm:text-4xl" style={{ color: 'var(--text-primary)' }}>
            {greeting},{' '}
            <span style={{ color: 'var(--sunset-amber)' }}>{firstName}</span>.
            <br className="hidden sm:block" />
            <span style={{ color: 'var(--text-primary)' }}> Where are you wandering next?</span>
          </h1>
          <p className="mt-2 text-sm" style={{ color: 'var(--text-warm)' }}>
            {mode?.message ?? 'Here is everything you have planned so far.'}
          </p>
        </div>

        <Link to="/create" className="btn-primary self-start sm:self-auto" aria-label="Create a new travel plan">
          <Plus size={18} aria-hidden="true" />
          Create New Plan
        </Link>
      </header>

      {/* Passport-stamp stats */}
      <motion.section
        variants={containerVariants}
        initial="hidden"
        animate="visible"
        className="mt-10 grid grid-cols-2 gap-4 sm:grid-cols-4 sm:gap-6"
        aria-label="Your travel stats"
      >
        <StampCard icon={Map} label="Total plans" value={stats.totalPlans} color="#f97316" />
        <StampCard icon={Plane} label="Total trips" value={stats.totalTrips} color="#fbbf24" />
        <StampCard icon={Globe2} label="Public plans" value={stats.publicPlans} color="#0891b2" />
        <StampCard
          icon={Wallet}
          label="Estimated spend"
          value={formatCurrency(stats.totalSpend)}
          color="#f43f5e"
        />
      </motion.section>

      {/* Section heading */}
      <div className="mt-12 flex items-center gap-3">
        <h2 className="text-2xl font-bold sm:text-3xl">
          <span className="gradient-text">Your Journeys</span>
        </h2>
        <span
          className="h-px flex-1"
          style={{ backgroundImage: 'linear-gradient(90deg, var(--sunset-orange), transparent)' }}
          aria-hidden="true"
        />
      </div>

      {/* Plans grid or empty state */}
      {plans.length === 0 ? (
        <motion.section
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4, ease: 'easeOut' }}
          className="glass-card mt-6 flex flex-col items-center gap-4 px-6 py-16 text-center"
        >
          <span
            className="flex h-16 w-16 items-center justify-center rounded-2xl"
            style={{
              backgroundImage:
                'linear-gradient(135deg, var(--sunset-orange), var(--sunset-amber))',
            }}
            aria-hidden="true"
          >
            <Compass size={30} color="#0f172a" />
          </span>
          <h3 className="text-xl font-semibold" style={{ color: 'var(--text-primary)' }}>
            No plans yet
          </h3>
          <p className="max-w-md text-sm" style={{ color: 'var(--text-warm)' }}>
            Your next adventure starts here. Let WanderAI craft a complete day-by-day
            itinerary from just a few details.
          </p>
          <Link to="/create" className="btn-primary mt-2" aria-label="Create your first travel plan">
            <Plus size={18} aria-hidden="true" />
            Create your first plan
          </Link>
        </motion.section>
      ) : (
        <motion.section
          variants={containerVariants}
          initial="hidden"
          animate="visible"
          className="mt-6 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3"
          aria-label="Your travel plans"
        >
          {plans.map((plan) => (
            <motion.div key={plan.id} variants={itemVariants} className="relative">
              <PlanCard plan={plan} />

              {/* Quick actions overlay — kept out of the card's own link */}
              <div className="absolute left-3 top-3 z-10 flex gap-2">
                <button
                  type="button"
                  onClick={() => handleToggleVisibility(plan.id)}
                  disabled={busyId === plan.id}
                  aria-label={plan.isPublic ? 'Make plan private' : 'Make plan public'}
                  title={plan.isPublic ? 'Make private' : 'Make public'}
                  className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-[rgba(249,115,22,0.35)] bg-[rgba(15,10,0,0.55)] backdrop-blur-md transition-all hover:enabled:scale-110 hover:enabled:border-[rgba(249,115,22,0.7)] disabled:cursor-not-allowed disabled:opacity-60"
                  style={{ color: 'var(--text-primary)' }}
                >
                  {plan.isPublic ? (
                    <Eye size={15} aria-hidden="true" />
                  ) : (
                    <EyeOff size={15} aria-hidden="true" />
                  )}
                </button>

                <button
                  type="button"
                  onClick={() => handleDelete(plan.id)}
                  disabled={busyId === plan.id}
                  aria-label="Delete plan"
                  title="Delete plan"
                  className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-[rgba(249,115,22,0.35)] bg-[rgba(15,10,0,0.55)] backdrop-blur-md transition-all hover:enabled:scale-110 hover:enabled:border-[rgba(249,115,22,0.7)] disabled:cursor-not-allowed disabled:opacity-60"
                  style={{ color: 'var(--sunset-pink)' }}
                >
                  <Trash2 size={15} aria-hidden="true" />
                </button>
              </div>
            </motion.div>
          ))}
        </motion.section>
      )}
    </main>
  );
}
