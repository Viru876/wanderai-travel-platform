/**
 * WanderAI — ExpenseChart
 *
 * A reusable Recharts visualization for trip spending, shared by the PlanDetail
 * page (single-trip breakdown) and the Expense page (cross-trip analytics). It
 * renders two charts, each wrapped in a ResponsiveContainer so they fluidly fill
 * their parent:
 *   1. A donut PieChart of spend by category.
 *   2. A BarChart of spend over time, grouped by expense date.
 *
 * Category totals are derived from `analytics.byCategory` when the backend
 * supplies it (the Expense_Service returns per-category analytics); otherwise
 * they are computed client-side from the raw `expenses` array. The component
 * shows a headline total and a muted empty state when there is nothing to plot.
 *
 * "Golden Hour Travel" palette: pie slices are colored via an explicit
 * CATEGORY_COLORS map (accommodation/food/transport/activities/shopping/other)
 * so each category always renders the same warm travel color, rather than a
 * cyclical palette that shifts with array order.
 *
 * Props:
 *   - expenses  {Array}  Raw expense records: [{ category, amount, date, ... }].
 *                        Defaults to an empty array.
 *   - analytics {object} Optional precomputed analytics, e.g.
 *                        { byCategory: { food: 1200, transport: 800, ... },
 *                          total: 2000, currency: 'INR' }.
 *
 * Author: Virendra Singh <shekhawatvirendrasingh876@gmail.com>
 * Plan Smarter. Travel Better. Powered by AI.
 */

import { useMemo } from 'react';
import {
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  Legend,
  CartesianGrid,
} from 'recharts';

/** Explicit category -> warm travel color mapping (consistent regardless of order). */
const CATEGORY_COLORS = {
  accommodation: '#f97316', // orange
  food: '#fbbf24',          // amber
  transport: '#0891b2',     // teal
  activities: '#10b981',    // emerald
  shopping: '#f43f5e',      // rose
  other: '#94a3b8',         // gray
};

/** Fallback color for any unexpected/unknown category key. */
const FALLBACK_COLOR = '#94a3b8';

/** Coerce possibly-decimal/string amounts to a finite number. */
const toNumber = (value) => {
  const n = Number(value);
  return Number.isFinite(n) ? n : 0;
};

/**
 * Trip expense analytics charts (pie by category + bar over time).
 * @param {{ expenses?: Array<object>, analytics?: object }} props
 * @returns {JSX.Element}
 */
export default function ExpenseChart({ expenses = [], analytics }) {
  // Category totals: prefer server analytics, else derive from raw expenses.
  const categoryData = useMemo(() => {
    const source = analytics?.byCategory;
    const totals = {};

    if (source && typeof source === 'object') {
      for (const [category, amount] of Object.entries(source)) {
        totals[category] = toNumber(amount);
      }
    } else {
      for (const exp of expenses) {
        const key = exp?.category ?? 'other';
        totals[key] = (totals[key] ?? 0) + toNumber(exp?.amount);
      }
    }

    return Object.entries(totals)
      .filter(([, value]) => value > 0)
      .map(([name, value]) => ({ name, value }));
  }, [analytics, expenses]);

  // Time series: sum spend per calendar date, sorted chronologically.
  const timeData = useMemo(() => {
    const byDate = {};
    for (const exp of expenses) {
      const key = exp?.date ?? 'Undated';
      byDate[key] = (byDate[key] ?? 0) + toNumber(exp?.amount);
    }
    return Object.entries(byDate)
      .map(([date, amount]) => ({ date, amount }))
      .sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0));
  }, [expenses]);

  const total = useMemo(() => {
    if (analytics?.total != null) return toNumber(analytics.total);
    return categoryData.reduce((sum, item) => sum + item.value, 0);
  }, [analytics, categoryData]);

  const currency = analytics?.currency ?? 'INR';

  // Empty state — nothing to plot.
  if (categoryData.length === 0 && timeData.length === 0) {
    return (
      <div className="glass-card flex items-center justify-center p-8 text-center" role="status">
        <p className="text-sm" style={{ color: 'var(--text-muted)' }}>
          No expenses yet
        </p>
      </div>
    );
  }

  return (
    <div className="glass-card p-5">
      {/* Headline total */}
      <div className="mb-4 flex items-baseline justify-between">
        <h3 className="text-sm font-medium" style={{ color: 'var(--text-muted)' }}>
          Total spend
        </h3>
        <span className="text-xl font-bold gradient-text">
          {currency} {total.toLocaleString()}
        </span>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Pie: spend by category */}
        <div className="h-64 w-full">
          <p className="mb-2 text-xs font-semibold" style={{ color: 'var(--text-muted)' }}>
            By category
          </p>
          <ResponsiveContainer width="100%" height="90%">
            <PieChart>
              <Pie
                data={categoryData}
                dataKey="value"
                nameKey="name"
                cx="50%"
                cy="50%"
                innerRadius={45}
                outerRadius={80}
                paddingAngle={2}
              >
                {categoryData.map((entry) => (
                  <Cell key={entry.name} fill={CATEGORY_COLORS[entry.name] ?? FALLBACK_COLOR} />
                ))}
              </Pie>
              <Tooltip
                formatter={(value) => `${currency} ${toNumber(value).toLocaleString()}`}
                contentStyle={{
                  backgroundColor: 'var(--bg-surface)',
                  border: '1px solid var(--border-glass)',
                  borderRadius: '0.75rem',
                  color: 'var(--text-primary)',
                }}
              />
              <Legend
                wrapperStyle={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}
              />
            </PieChart>
          </ResponsiveContainer>
        </div>

        {/* Bar: spend over time */}
        <div className="h-64 w-full">
          <p className="mb-2 text-xs font-semibold" style={{ color: 'var(--text-muted)' }}>
            Over time
          </p>
          <ResponsiveContainer width="100%" height="90%">
            <BarChart data={timeData} margin={{ top: 8, right: 8, left: -16, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" />
              <XAxis
                dataKey="date"
                tick={{ fill: 'var(--text-muted)', fontSize: 11 }}
                stroke="var(--border-glass)"
              />
              <YAxis
                tick={{ fill: 'var(--text-muted)', fontSize: 11 }}
                stroke="var(--border-glass)"
              />
              <Tooltip
                cursor={{ fill: 'rgba(249,115,22,0.08)' }}
                formatter={(value) => `${currency} ${toNumber(value).toLocaleString()}`}
                contentStyle={{
                  backgroundColor: 'var(--bg-surface)',
                  border: '1px solid var(--border-glass)',
                  borderRadius: '0.75rem',
                  color: 'var(--text-primary)',
                }}
              />
              <Bar dataKey="amount" radius={[4, 4, 0, 0]} fill="var(--sunset-orange)" />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>
    </div>
  );
}
