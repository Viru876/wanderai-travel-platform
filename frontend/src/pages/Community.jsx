/**
 * WanderAI — Community page ("Golden Hour Travel" redesign)
 *
 * The public community feed where travelers discover itineraries shared by
 * others. This is a VISUAL redesign only — every piece of data logic (debounced
 * destination search, travel-style / budget / sort filters, page reset, server
 * fetch, optimistic likes, and pagination) is preserved exactly as before.
 *
 * What changed visually:
 *   1. HERO BANNER — a ~200px cinematic sunset-gradient banner headlines the
 *      page with "🌍 Community Expeditions" and warm subcopy inviting travelers
 *      to browse public plans. The gradient drifts subtly via
 *      `.animate-sunset-shift`.
 *   2. PILL FILTER BAR — the plain <select> for travel style becomes a
 *      HORIZONTAL, SCROLLABLE ROW OF EMOJI PILLS (🌍 All · 🏔️ Adventure · 🏛️
 *      Culture · 🏖️ Relaxation · 🍜 Foodie · 👨‍👩‍👧 Family · 🧍 Solo) mapping onto
 *      the existing `travelStyle` values ("All" clears the filter). The active
 *      pill glows warm orange; inactive pills are subtle glass. The destination
 *      search input is restyled warm with a Search icon, the budget filter stays
 *      a warm styled <select>, and the recent/popular sort toggle is a pair of
 *      warm pills with Clock / Flame icons.
 *   3. MAGAZINE GRID — the results keep rendering the shared `<PlanCard
 *      showAuthor />` postcard in a responsive sm:2 / lg:3 grid with the same
 *      framer-motion staggered entrance. Pagination controls (Prev/Next +
 *      numbered pages + "Page X of Y") are restyled as warm pills, and the empty
 *      state is a friendly warm glass panel with a SearchX icon.
 *
 * Data flows through `usePlans().getCommunity({ destination, travelStyle,
 * budgetType, sort, page, limit })`, which returns `{ data, pagination }`.
 * Changing any filter resets the feed to page 1; the destination input is
 * debounced (~400ms). Liking is optimistic and rolls back + toasts on error.
 *
 * Requirements: 9.1 (frontend page set / community feed), 5.1–5.7 (public plan
 * discovery: listing, filtering, sorting, pagination, liking), 9.8 (Golden Hour
 * design).
 *
 * Author: Virendra Singh <shekhawatvirendrasingh876@gmail.com>
 * Plan Smarter. Travel Better. Powered by AI.
 */

import { useCallback, useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { motion } from 'framer-motion';
import toast from 'react-hot-toast';
import {
  Search,
  ChevronLeft,
  ChevronRight,
  Clock,
  Flame,
  SearchX,
} from 'lucide-react';

import usePlans from '../hooks/usePlans';
import PlanCard from '../components/PlanCard';
import Loader from '../components/Loader';

/** Number of plans requested per page. */
const PAGE_LIMIT = 12;

/** How long to wait after the last keystroke before refetching, in ms. */
const SEARCH_DEBOUNCE_MS = 400;

/**
 * Selectable travel styles (mirrors the PlanCard / backend enum). Each option
 * carries an emoji so it can render as a quick-filter pill; `all` clears the
 * filter.
 */
const TRAVEL_STYLE_OPTIONS = [
  { value: 'all', label: 'All', emoji: '🌍' },
  { value: 'adventure', label: 'Adventure', emoji: '🏔️' },
  { value: 'culture', label: 'Culture', emoji: '🏛️' },
  { value: 'relaxation', label: 'Relaxation', emoji: '🏖️' },
  { value: 'foodie', label: 'Foodie', emoji: '🍜' },
  { value: 'family', label: 'Family', emoji: '👨‍👩‍👧' },
  { value: 'solo', label: 'Solo', emoji: '🧍' },
];

/** Selectable budget types (mirrors the backend enum). */
const BUDGET_TYPE_OPTIONS = [
  { value: 'all', label: 'All budgets' },
  { value: 'budget', label: 'Budget' },
  { value: 'moderate', label: 'Moderate' },
  { value: 'luxury', label: 'Luxury' },
];

/** Shared warm-pill visual language for filters, sort, and pagination. */
const PILL_BASE =
  'inline-flex shrink-0 items-center justify-center gap-1.5 rounded-full border px-4 py-2 text-sm font-medium transition-transform duration-200 hover:enabled:-translate-y-0.5 focus:outline-none focus-visible:ring-2 focus-visible:ring-orange-500 disabled:cursor-not-allowed disabled:opacity-50';

/** Inline style for an active (selected) warm pill — orange glow. */
const ACTIVE_PILL_STYLE = {
  backgroundImage: 'linear-gradient(135deg, var(--sunset-orange), var(--sunset-amber))',
  color: '#0f172a',
  borderColor: 'transparent',
  boxShadow: '0 4px 18px rgba(249, 115, 22, 0.5)',
};

/** Inline style for an inactive warm pill — subtle glass. */
const INACTIVE_PILL_STYLE = {
  backgroundColor: 'rgba(255, 255, 255, 0.05)',
  color: 'var(--text-secondary)',
  borderColor: 'var(--border-glass)',
};

/** Framer Motion variants for the staggered entrance of the results grid. */
const gridVariants = {
  hidden: { opacity: 0 },
  visible: {
    opacity: 1,
    transition: { staggerChildren: 0.05, delayChildren: 0.04 },
  },
};

const itemVariants = {
  hidden: { opacity: 0, y: 16 },
  visible: { opacity: 1, y: 0, transition: { duration: 0.35, ease: 'easeOut' } },
};

/**
 * Public community feed page.
 * @returns {JSX.Element}
 */
export default function Community() {
  const { getCommunity, likePlan } = usePlans();

  // Read-only, one-time seed from the URL (e.g. `/community?destination=Bali`
  // or `/community?style=adventure`), so a navbar search bar can deep-link
  // into this page. This is intentionally NOT synced back to the URL as
  // filters change — it only seeds initial state.
  const [searchParams] = useSearchParams();

  // Filter/sort state. `search` is the raw text input; `destination` is the
  // debounced value that actually drives the fetch.
  const [search, setSearch] = useState(() => searchParams.get('destination') || '');
  const [destination, setDestination] = useState('');
  const [travelStyle, setTravelStyle] = useState(() => {
    const styleParam = searchParams.get('style');
    return TRAVEL_STYLE_OPTIONS.some((opt) => opt.value === styleParam) ? styleParam : 'all';
  });
  const [budgetType, setBudgetType] = useState('all');
  const [sort, setSort] = useState('recent'); // 'recent' | 'popular'

  // Paging + results.
  const [page, setPage] = useState(1);
  const [plans, setPlans] = useState([]);
  const [pagination, setPagination] = useState(null);
  const [loading, setLoading] = useState(true);
  // Distinguish the very first load (full loader) from subsequent refetches
  // (subtle inline loading state) so the controls never disappear mid-browse.
  const [initialLoad, setInitialLoad] = useState(true);

  // Debounce the destination search input. Typing updates `search` immediately
  // for a responsive field, but only settles into `destination` after a pause.
  useEffect(() => {
    const handle = setTimeout(() => {
      setDestination(search.trim());
    }, SEARCH_DEBOUNCE_MS);

    return () => clearTimeout(handle);
  }, [search]);

  // Any change to a filter must reset back to the first page so pagination and
  // the (new) result set stay in sync.
  useEffect(() => {
    setPage(1);
  }, [destination, travelStyle, budgetType, sort]);

  // Fetch community plans whenever the effective filters or the page change.
  useEffect(() => {
    let active = true;

    (async () => {
      setLoading(true);
      try {
        const { data, pagination: meta } = await getCommunity({
          destination: destination || undefined,
          travelStyle: travelStyle === 'all' ? undefined : travelStyle,
          budgetType: budgetType === 'all' ? undefined : budgetType,
          sort,
          page,
          limit: PAGE_LIMIT,
        });
        if (!active) return;
        setPlans(Array.isArray(data) ? data : []);
        setPagination(meta);
      } catch {
        if (!active) return;
        toast.error('We could not load community plans. Please try again.');
        setPlans([]);
        setPagination(null);
      } finally {
        if (active) {
          setLoading(false);
          setInitialLoad(false);
        }
      }
    })();

    return () => {
      active = false;
    };
  }, [getCommunity, destination, travelStyle, budgetType, sort, page]);

  /**
   * Like a public plan and optimistically bump its like count in local state.
   * On failure we roll the count back and toast the error.
   */
  const handleLike = useCallback(
    async (id) => {
      setPlans((prev) =>
        prev.map((p) => (p.id === id ? { ...p, likes: (Number(p.likes) || 0) + 1 } : p)),
      );
      try {
        await likePlan(id);
      } catch {
        setPlans((prev) =>
          prev.map((p) =>
            p.id === id ? { ...p, likes: Math.max(0, (Number(p.likes) || 1) - 1) } : p,
          ),
        );
        toast.error('Could not like this plan. Please try again.');
      }
    },
    [likePlan],
  );

  const totalPages = Math.max(1, Number(pagination?.totalPages) || 1);
  const canPrev = page > 1;
  const canNext = page < totalPages;

  const goPrev = useCallback(() => {
    setPage((p) => Math.max(1, p - 1));
  }, []);

  const goNext = useCallback(() => {
    setPage((p) => p + 1);
  }, []);

  // Numbered page buttons around the current page (kept compact).
  const pageNumbers = useMemo(() => {
    const windowSize = 5;
    let start = Math.max(1, page - Math.floor(windowSize / 2));
    const end = Math.min(totalPages, start + windowSize - 1);
    start = Math.max(1, end - windowSize + 1);

    const nums = [];
    for (let n = start; n <= end; n += 1) nums.push(n);
    return nums;
  }, [page, totalPages]);

  // A `sort` toggle rendered as a warm pill shared by the two sort modes.
  const SortButton = ({ value, icon: Icon, children }) => {
    const active = sort === value;
    return (
      <button
        type="button"
        onClick={() => setSort(value)}
        aria-pressed={active}
        className={PILL_BASE}
        style={active ? ACTIVE_PILL_STYLE : INACTIVE_PILL_STYLE}
      >
        <Icon size={16} aria-hidden="true" />
        {children}
      </button>
    );
  };

  if (initialLoad && loading) {
    return <Loader fullScreen label="Loading community plans…" />;
  }

  return (
    <main className="section-container py-10">
      {/* Hero banner — cinematic sunset gradient headline */}
      <motion.section
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ duration: 0.5, ease: 'easeOut' }}
        className="animate-sunset-shift relative flex min-h-[200px] flex-col items-start justify-center overflow-hidden rounded-3xl px-6 py-10 sm:px-10"
        style={{
          backgroundImage:
            'linear-gradient(120deg, #2d1200 0%, #7c2d12 22%, #f97316 52%, #fbbf24 74%, #f43f5e 100%)',
        }}
      >
        {/* Bottom-darkening scrim keeps the copy readable over the bright gradient */}
        <div
          className="pointer-events-none absolute inset-0"
          style={{
            background:
              'linear-gradient(180deg, rgba(15, 10, 4, 0.15) 0%, rgba(15, 10, 4, 0.55) 100%)',
          }}
          aria-hidden="true"
        />
        <div className="relative z-10 flex flex-col gap-3">
          <motion.h1
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, ease: 'easeOut', delay: 0.05 }}
            className="text-3xl font-extrabold text-white drop-shadow-lg sm:text-5xl"
          >
            🌍 Community Expeditions
          </motion.h1>
          <p className="max-w-2xl text-sm font-medium sm:text-base" style={{ color: 'var(--text-warm)' }}>
            Chase the golden hour through itineraries shared by fellow explorers.
            Filter by destination, style, and budget — then like the public plans
            that light up your next adventure.
          </p>
        </div>
      </motion.section>

      {/* Filter / sort controls */}
      <motion.section
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4, ease: 'easeOut', delay: 0.05 }}
        className="glass-card mt-8 flex flex-col gap-5 p-4 sm:p-5"
        aria-label="Filter and sort community plans"
      >
        {/* Destination search (debounced) */}
        <div className="flex flex-col gap-1.5">
          <label htmlFor="community-destination" className="text-xs font-medium" style={{ color: 'var(--text-muted)' }}>
            Destination
          </label>
          <div className="relative">
            <Search
              size={16}
              aria-hidden="true"
              className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2"
              style={{ color: 'var(--sunset-orange)' }}
            />
            <input
              id="community-destination"
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by destination…"
              className="input-field pl-9"
              autoComplete="off"
            />
          </div>
        </div>

        {/* Travel style — horizontal scrollable pill row */}
        <div className="flex flex-col gap-2">
          <span id="community-style-label" className="text-xs font-medium" style={{ color: 'var(--text-muted)' }}>
            Travel style
          </span>
          <div
            role="group"
            aria-labelledby="community-style-label"
            className="-mx-1 flex flex-nowrap gap-2 overflow-x-auto px-1 pb-1"
          >
            {TRAVEL_STYLE_OPTIONS.map((opt) => {
              const active = travelStyle === opt.value;
              return (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => setTravelStyle(opt.value)}
                  aria-pressed={active}
                  className={PILL_BASE}
                  style={active ? ACTIVE_PILL_STYLE : INACTIVE_PILL_STYLE}
                >
                  <span aria-hidden="true">{opt.emoji}</span>
                  {opt.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Budget filter + sort toggle */}
        <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          {/* Budget type select */}
          <div className="flex flex-col gap-1.5 sm:max-w-xs sm:flex-1">
            <label htmlFor="community-budget" className="text-xs font-medium" style={{ color: 'var(--text-muted)' }}>
              Budget
            </label>
            <select
              id="community-budget"
              value={budgetType}
              onChange={(e) => setBudgetType(e.target.value)}
              className="input-field"
            >
              {BUDGET_TYPE_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>

          {/* Sort toggle */}
          <div className="flex flex-col gap-1.5">
            <span id="community-sort-label" className="text-xs font-medium" style={{ color: 'var(--text-muted)' }}>
              Sort by
            </span>
            <div className="flex items-center gap-2" role="group" aria-labelledby="community-sort-label">
              <SortButton value="recent" icon={Clock}>
                Recent
              </SortButton>
              <SortButton value="popular" icon={Flame}>
                Popular
              </SortButton>
            </div>
          </div>
        </div>
      </motion.section>

      {/* Results: grid, empty state, or inline refetch loader */}
      {loading ? (
        <div aria-busy="true">
          <Loader label="Updating results…" />
        </div>
      ) : plans.length === 0 ? (
        <motion.section
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4, ease: 'easeOut' }}
          className="glass-card mt-10 flex flex-col items-center gap-4 px-6 py-16 text-center"
        >
          <span
            className="flex h-16 w-16 items-center justify-center rounded-2xl"
            style={{
              backgroundImage:
                'linear-gradient(135deg, var(--sunset-orange), var(--sunset-pink))',
            }}
            aria-hidden="true"
          >
            <SearchX size={30} color="#ffffff" />
          </span>
          <h2 className="text-xl font-semibold" style={{ color: 'var(--text-primary)' }}>
            No plans match your filters
          </h2>
          <p className="max-w-md text-sm" style={{ color: 'var(--text-muted)' }}>
            Try widening your search — clear the destination, or switch back to
            “🌍 All” styles and “All budgets” to see more of what the community is
            sharing.
          </p>
        </motion.section>
      ) : (
        <>
          <motion.section
            key={`${destination}-${travelStyle}-${budgetType}-${sort}-${page}`}
            variants={gridVariants}
            initial="hidden"
            animate="visible"
            className="mt-10 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3"
            aria-label="Community travel plans"
          >
            {plans.map((plan) => (
              <motion.div key={plan.id} variants={itemVariants}>
                <PlanCard plan={plan} onLike={handleLike} showAuthor />
              </motion.div>
            ))}
          </motion.section>

          {/* Pagination */}
          {totalPages > 1 && (
            <nav
              className="mt-10 flex flex-col items-center justify-center gap-4 sm:flex-row"
              aria-label="Community feed pagination"
            >
              <button
                type="button"
                onClick={goPrev}
                disabled={!canPrev}
                aria-label="Previous page"
                className={PILL_BASE}
                style={INACTIVE_PILL_STYLE}
              >
                <ChevronLeft size={16} aria-hidden="true" />
                Prev
              </button>

              {/* Numbered pages */}
              <div className="flex items-center gap-1.5">
                {pageNumbers.map((n) => {
                  const isCurrent = n === page;
                  return (
                    <button
                      key={n}
                      type="button"
                      onClick={() => setPage(n)}
                      aria-label={`Go to page ${n}`}
                      aria-current={isCurrent ? 'page' : undefined}
                      className={PILL_BASE}
                      style={isCurrent ? ACTIVE_PILL_STYLE : INACTIVE_PILL_STYLE}
                    >
                      {n}
                    </button>
                  );
                })}
              </div>

              <button
                type="button"
                onClick={goNext}
                disabled={!canNext}
                aria-label="Next page"
                className={PILL_BASE}
                style={INACTIVE_PILL_STYLE}
              >
                Next
                <ChevronRight size={16} aria-hidden="true" />
              </button>

              <p className="text-sm" style={{ color: 'var(--text-muted)' }} aria-live="polite">
                Page {page} of {totalPages}
              </p>
            </nav>
          )}
        </>
      )}
    </main>
  );
}
