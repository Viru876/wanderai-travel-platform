/**
 * WanderAI — Expense page (cross-trip analytics)
 *
 * A financial command center that aggregates spending across every one of the
 * traveler's trips. On mount it loads the user's plans via
 * `usePlans().getMyPlans()`, then fetches the per-plan expense analytics for
 * each plan in parallel (`GET /expenses/plan/:id`) and folds them into a single
 * cross-trip view. A full-screen `Loader` covers the initial fetch and any
 * failure is surfaced with a toast.
 *
 * Once loaded the page presents:
 *   1. Summary stat cards — total spent across all trips, number of trips that
 *      actually have expenses, total budget vs. total spent (with an over/under
 *      badge), and the average spend per (expense-bearing) trip.
 *   2. A plan selector (chips): "All trips" aggregates everything; selecting a
 *      specific plan scopes the charts and byCategory breakdown to that plan.
 *   3. A reusable `<ExpenseChart>` for the current selection. For "All trips"
 *      the per-category maps are merged into one combined byCategory object.
 *   4. A per-trip breakdown list — each plan with its total spend and a small
 *      budget bar (spent / budget), with over-budget trips highlighted.
 *   5. A friendly empty state (with a CTA to create/open a plan) when the user
 *      has recorded no expenses on any trip yet.
 *
 * All network concerns live in `usePlans` and the shared Axios client; this page
 * is presentational glue. Requirements: 9.1 (frontend page set), 7.10 (visualize
 * expense analytics — category breakdown and budget tracking).
 *
 * Author: Virendra Singh <shekhawatvirendrasingh876@gmail.com>
 * Plan Smarter. Travel Better. Powered by AI.
 */

import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import toast from 'react-hot-toast';
import {
  Wallet,
  Plane,
  PiggyBank,
  TrendingUp,
  TrendingDown,
  Receipt,
  Plus,
} from 'lucide-react';

import usePlans from '../hooks/usePlans';
import api from '../api/axios';
import ExpenseChart from '../components/ExpenseChart';
import Loader from '../components/Loader';

/** Sentinel selection value representing the aggregate "all trips" view. */
const ALL = '__all__';

/** Coerce a possibly-decimal/string amount to a finite number. */
const toNumber = (value) => {
  const n = Number(value);
  return Number.isFinite(n) ? n : 0;
};

/** Format a number as a compact INR currency string. */
const formatCurrency = (value) => {
  const amount = toNumber(value);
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

/** Framer Motion variants for staggered entrance of stat/breakdown rows. */
const containerVariants = {
  hidden: { opacity: 0 },
  visible: { opacity: 1, transition: { staggerChildren: 0.06, delayChildren: 0.05 } },
};

const itemVariants = {
  hidden: { opacity: 0, y: 16 },
  visible: { opacity: 1, y: 0, transition: { duration: 0.35, ease: 'easeOut' } },
};

/**
 * A single stat tile in the summary row.
 * @param {{ icon: React.ComponentType, label: string, value: React.ReactNode, hint?: React.ReactNode }} props
 */
function StatCard({ icon: Icon, label, value, hint }) {
  return (
    <motion.div variants={itemVariants} className="glass-card flex items-center gap-4 p-5">
      <span
        className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl"
        style={{
          backgroundImage: 'linear-gradient(135deg, var(--accent-orange), var(--accent-pink))',
        }}
        aria-hidden="true"
      >
        <Icon size={22} color="#ffffff" />
      </span>
      <div className="min-w-0">
        <p className="truncate text-2xl font-bold" style={{ color: 'var(--text-primary)' }}>
          {value}
        </p>
        <p className="truncate text-sm" style={{ color: 'var(--text-muted)' }}>
          {label}
        </p>
        {hint ? <div className="mt-1">{hint}</div> : null}
      </div>
    </motion.div>
  );
}

/**
 * Cross-trip expense analytics page.
 * @returns {JSX.Element}
 */
export default function Expense() {
  const { getMyPlans } = usePlans();

  // Per-plan records: { plan, expenses, analytics } once analytics are fetched.
  const [trips, setTrips] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selectedId, setSelectedId] = useState(ALL);

  // Load plans, then fetch each plan's expense analytics in parallel.
  useEffect(() => {
    let active = true;

    (async () => {
      setLoading(true);
      try {
        const plans = await getMyPlans();
        const list = Array.isArray(plans) ? plans : [];

        const results = await Promise.all(
          list.map(async (plan) => {
            try {
              const res = await api.get(`/expenses/plan/${plan.id}`);
              const data = res?.data?.data ?? res?.data ?? {};
              return {
                plan,
                expenses: Array.isArray(data.expenses) ? data.expenses : [],
                analytics: data.analytics ?? null,
              };
            } catch {
              // A single failing plan should not sink the whole view.
              return { plan, expenses: [], analytics: null };
            }
          }),
        );

        if (active) setTrips(results);
      } catch {
        if (active) {
          toast.error('We could not load your expense analytics. Please try again.');
          setTrips([]);
        }
      } finally {
        if (active) setLoading(false);
      }
    })();

    return () => {
      active = false;
    };
  }, [getMyPlans]);

  /** The trip total spent, preferring server analytics.total, else summing. */
  const tripTotal = (trip) => {
    if (trip?.analytics?.total != null) return toNumber(trip.analytics.total);
    return (trip?.expenses ?? []).reduce((sum, e) => sum + toNumber(e?.amount), 0);
  };

  /** The trip budget, preferring analytics.budget, else the plan's budget. */
  const tripBudget = (trip) => {
    if (trip?.analytics?.budget != null) return toNumber(trip.analytics.budget);
    return toNumber(trip?.plan?.budget);
  };

  // Aggregate stats across all trips.
  const stats = useMemo(() => {
    const totalSpent = trips.reduce((sum, t) => sum + tripTotal(t), 0);
    const totalBudget = trips.reduce((sum, t) => sum + tripBudget(t), 0);
    const tripsWithExpenses = trips.filter((t) => tripTotal(t) > 0).length;
    const avgPerTrip = tripsWithExpenses > 0 ? totalSpent / tripsWithExpenses : 0;
    const remaining = totalBudget - totalSpent;

    return { totalSpent, totalBudget, tripsWithExpenses, avgPerTrip, remaining };
  }, [trips]);

  // Combined analytics + expenses for the active selection (all vs. one trip).
  const selection = useMemo(() => {
    if (selectedId !== ALL) {
      const trip = trips.find((t) => String(t.plan.id) === String(selectedId));
      if (!trip) return { expenses: [], analytics: { byCategory: {}, total: 0 } };
      const byCategory = trip.analytics?.byCategory ?? {};
      return {
        expenses: trip.expenses,
        analytics: { byCategory, total: tripTotal(trip) },
      };
    }

    // "All trips": merge byCategory maps and concatenate raw expenses.
    const mergedCategory = {};
    let allExpenses = [];
    for (const trip of trips) {
      const byCategory = trip.analytics?.byCategory ?? {};
      for (const [category, amount] of Object.entries(byCategory)) {
        mergedCategory[category] = (mergedCategory[category] ?? 0) + toNumber(amount);
      }
      allExpenses = allExpenses.concat(trip.expenses ?? []);
    }

    // Fall back to deriving categories from raw expenses if no analytics exist.
    if (Object.keys(mergedCategory).length === 0) {
      for (const exp of allExpenses) {
        const key = exp?.category ?? 'other';
        mergedCategory[key] = (mergedCategory[key] ?? 0) + toNumber(exp?.amount);
      }
    }

    return {
      expenses: allExpenses,
      analytics: { byCategory: mergedCategory, total: stats.totalSpent },
    };
  }, [selectedId, trips, stats.totalSpent]);

  if (loading) {
    return <Loader fullScreen label="Crunching your travel spending…" />;
  }

  const hasAnyExpense = stats.totalSpent > 0 || trips.some((t) => (t.expenses ?? []).length > 0);
  const overBudget = stats.totalBudget > 0 && stats.remaining < 0;

  return (
    <main className="section-container py-10">
      {/* Header */}
      <header className="flex flex-col gap-2">
        <h1 className="text-3xl font-extrabold sm:text-4xl" style={{ color: 'var(--text-primary)' }}>
          Expense <span className="gradient-text">Analytics</span>
        </h1>
        <p className="text-sm" style={{ color: 'var(--text-muted)' }}>
          A cross-trip view of where your travel budget goes.
        </p>
      </header>

      {!hasAnyExpense ? (
        // Empty state -------------------------------------------------------
        <motion.section
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4, ease: 'easeOut' }}
          className="glass-card mt-10 flex flex-col items-center gap-4 px-6 py-16 text-center"
        >
          <span
            className="flex h-16 w-16 items-center justify-center rounded-2xl"
            style={{
              backgroundImage: 'linear-gradient(135deg, var(--accent-orange), var(--accent-pink))',
            }}
            aria-hidden="true"
          >
            <Receipt size={30} color="#ffffff" />
          </span>
          <h2 className="text-xl font-semibold" style={{ color: 'var(--text-primary)' }}>
            No expenses yet
          </h2>
          <p className="max-w-md text-sm" style={{ color: 'var(--text-muted)' }}>
            Start tracking spending on any of your trips and your category
            breakdown and budget insights will appear here.
          </p>
          <Link
            to={trips.length > 0 ? `/plans/${trips[0].plan.id}` : '/create'}
            className="btn-primary mt-2"
            aria-label={trips.length > 0 ? 'Open a plan to add expenses' : 'Create your first plan'}
          >
            <Plus size={18} aria-hidden="true" />
            {trips.length > 0 ? 'Add expenses to a trip' : 'Create your first plan'}
          </Link>
        </motion.section>
      ) : (
        <>
          {/* Summary stats -------------------------------------------------- */}
          <motion.section
            variants={containerVariants}
            initial="hidden"
            animate="visible"
            className="mt-8 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4"
            aria-label="Cross-trip expense summary"
          >
            <StatCard
              icon={Wallet}
              label="Total spent (all trips)"
              value={formatCurrency(stats.totalSpent)}
            />
            <StatCard
              icon={Plane}
              label="Trips with expenses"
              value={stats.tripsWithExpenses}
            />
            <StatCard
              icon={PiggyBank}
              label="Total budget"
              value={formatCurrency(stats.totalBudget)}
              hint={
                stats.totalBudget > 0 ? (
                  <span
                    className="inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-semibold"
                    style={{
                      backgroundColor: overBudget
                        ? 'rgba(239,68,68,0.15)'
                        : 'rgba(34,197,94,0.15)',
                      color: overBudget ? '#ef4444' : '#22c55e',
                    }}
                  >
                    {overBudget ? (
                      <TrendingUp size={12} aria-hidden="true" />
                    ) : (
                      <TrendingDown size={12} aria-hidden="true" />
                    )}
                    {overBudget
                      ? `${formatCurrency(Math.abs(stats.remaining))} over`
                      : `${formatCurrency(stats.remaining)} left`}
                  </span>
                ) : null
              }
            />
            <StatCard
              icon={TrendingUp}
              label="Average per trip"
              value={formatCurrency(stats.avgPerTrip)}
            />
          </motion.section>

          {/* Plan selector (chips) ----------------------------------------- */}
          <section className="mt-8" aria-label="Filter analytics by trip">
            <div className="flex flex-wrap gap-2" role="group" aria-label="Trip filter">
              <button
                type="button"
                onClick={() => setSelectedId(ALL)}
                aria-pressed={selectedId === ALL}
                className="rounded-full px-4 py-1.5 text-sm font-medium transition-colors"
                style={{
                  backgroundImage:
                    selectedId === ALL
                      ? 'linear-gradient(135deg, var(--accent-orange), var(--accent-pink))'
                      : 'none',
                  backgroundColor: selectedId === ALL ? undefined : 'rgba(255,255,255,0.04)',
                  border: '1px solid var(--border-glass)',
                  color: selectedId === ALL ? '#ffffff' : 'var(--text-muted)',
                }}
              >
                All trips
              </button>

              {trips.map((trip) => {
                const active = String(selectedId) === String(trip.plan.id);
                return (
                  <button
                    key={trip.plan.id}
                    type="button"
                    onClick={() => setSelectedId(trip.plan.id)}
                    aria-pressed={active}
                    title={trip.plan.destination}
                    className="max-w-[16rem] truncate rounded-full px-4 py-1.5 text-sm font-medium transition-colors"
                    style={{
                      backgroundImage: active
                        ? 'linear-gradient(135deg, var(--accent-orange), var(--accent-pink))'
                        : 'none',
                      backgroundColor: active ? undefined : 'rgba(255,255,255,0.04)',
                      border: '1px solid var(--border-glass)',
                      color: active ? '#ffffff' : 'var(--text-muted)',
                    }}
                  >
                    {trip.plan.title || trip.plan.destination || 'Untitled trip'}
                  </button>
                );
              })}
            </div>
          </section>

          {/* Charts for the current selection ------------------------------ */}
          <section className="mt-6" aria-label="Expense charts">
            <ExpenseChart expenses={selection.expenses} analytics={selection.analytics} />
          </section>

          {/* Per-trip breakdown -------------------------------------------- */}
          <section className="mt-8" aria-label="Per-trip spending breakdown">
            <h2 className="mb-4 text-lg font-semibold" style={{ color: 'var(--text-primary)' }}>
              By trip
            </h2>
            <motion.ul
              variants={containerVariants}
              initial="hidden"
              animate="visible"
              className="flex flex-col gap-3"
            >
              {trips.map((trip) => {
                const spent = tripTotal(trip);
                const budget = tripBudget(trip);
                const over = budget > 0 && spent > budget;
                const percent = budget > 0 ? Math.min((spent / budget) * 100, 100) : 0;

                return (
                  <motion.li
                    key={trip.plan.id}
                    variants={itemVariants}
                    className="glass-card p-4"
                  >
                    <div className="flex flex-wrap items-baseline justify-between gap-2">
                      <div className="min-w-0">
                        <Link
                          to={`/plans/${trip.plan.id}`}
                          className="truncate font-medium hover:underline"
                          style={{ color: 'var(--text-primary)' }}
                        >
                          {trip.plan.title || trip.plan.destination || 'Untitled trip'}
                        </Link>
                        {trip.plan.destination ? (
                          <p className="truncate text-xs" style={{ color: 'var(--text-muted)' }}>
                            {trip.plan.destination}
                          </p>
                        ) : null}
                      </div>
                      <div className="text-right">
                        <span className="text-sm font-bold" style={{ color: 'var(--text-primary)' }}>
                          {formatCurrency(spent)}
                        </span>
                        {budget > 0 ? (
                          <span className="text-xs" style={{ color: 'var(--text-muted)' }}>
                            {' '}
                            / {formatCurrency(budget)}
                          </span>
                        ) : null}
                      </div>
                    </div>

                    {/* Budget bar (only when a budget is set) */}
                    {budget > 0 ? (
                      <div
                        className="mt-3 h-2 w-full overflow-hidden rounded-full"
                        style={{ backgroundColor: 'rgba(255,255,255,0.08)' }}
                        role="progressbar"
                        aria-valuemin={0}
                        aria-valuemax={100}
                        aria-valuenow={Math.round(percent)}
                        aria-label={`${trip.plan.title || 'Trip'} budget used`}
                      >
                        <div
                          className="h-full rounded-full transition-all duration-500"
                          style={{
                            width: `${percent}%`,
                            backgroundColor: over ? '#ef4444' : 'var(--accent-pink)',
                          }}
                        />
                      </div>
                    ) : (
                      <p className="mt-2 text-xs italic" style={{ color: 'var(--text-muted)' }}>
                        No budget set
                      </p>
                    )}

                    {over ? (
                      <p className="mt-2 inline-flex items-center gap-1 text-xs font-semibold text-red-400">
                        <TrendingUp size={12} aria-hidden="true" />
                        Over budget by {formatCurrency(spent - budget)}
                      </p>
                    ) : null}
                  </motion.li>
                );
              })}
            </motion.ul>
          </section>
        </>
      )}
    </main>
  );
}
