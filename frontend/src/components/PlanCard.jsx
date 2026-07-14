/**
 * WanderAI — PlanCard ("Golden Hour Travel" postcard redesign)
 *
 * A reusable travel-postcard / magazine card for a single travel plan, shared by
 * the Dashboard (the user's own plans) and the Community feed (public plans by
 * other travelers). It is intentionally presentational: it renders the plan and
 * delegates the "like" action to the parent via `onLike`, so data fetching and
 * mutations stay in hooks/pages rather than here.
 *
 * Postcard anatomy:
 *   - A tall cover (h-48) using the `.postcard` class (relative + overflow-hidden
 *     with a bottom-dark ::after gradient overlay). When the plan has no
 *     `coverImage`, the cover falls back to a DESTINATION-HASH gradient — a
 *     deterministic warm/cool travel-category gradient chosen from the
 *     destination string so the same place always gets the same "postcard stamp"
 *     look. A subtle Compass sits low-opacity behind it.
 *   - The destination + country is overlaid large, white and bold near the bottom
 *     of the cover (sitting on top of the ::after gradient), like a postcard
 *     caption.
 *   - The plan TITLE lives in the card body below as an <h3> heading, followed by
 *     compact meta chips (duration, travel style, budget), an optional author
 *     strip, and a decorative "Explore →" affordance.
 *   - A warm-orange Heart like button floats at the top-right of the cover.
 *
 * Framer Motion drives a subtle entrance and a warm-glow hover lift using
 * transform/opacity/shadow only (GPU-friendly), consistent with the design
 * system. The whole card links to `/plan/:id`.
 *
 * Props:
 *   - plan       {object}   The plan to render. Shape:
 *                           { id, title, destination, country, duration,
 *                             budgetType, travelStyle, coverImage, likes,
 *                             isPublic, author?, highlights? }
 *   - onLike     {Function} Optional. Called with `plan.id` when the like button
 *                           is pressed. When omitted, the like control renders as
 *                           a static, non-interactive count.
 *   - showAuthor {boolean}  When true and `plan.author` exists, show the author's
 *                           avatar and name (used by the Community feed).
 *                           Defaults to false.
 *
 * Author: Virendra Singh <shekhawatvirendrasingh876@gmail.com>
 * Plan Smarter. Travel Better. Powered by AI.
 */

import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Heart, MapPin, Clock, Compass, Wallet, ArrowRight } from 'lucide-react';

/** Human-friendly labels for the constrained enum fields. */
const TRAVEL_STYLE_LABELS = {
  adventure: 'Adventure',
  culture: 'Culture',
  relaxation: 'Relaxation',
  foodie: 'Foodie',
  family: 'Family',
  solo: 'Solo',
};

const BUDGET_TYPE_LABELS = {
  budget: 'Budget',
  moderate: 'Moderate',
  luxury: 'Luxury',
};

/**
 * Eight named travel-category gradients used as deterministic cover "stamps"
 * when a plan has no cover image. These are intentional imagery (tropical,
 * desert, arctic, mountain, beach, city, forest, sunset) rather than UI chrome.
 */
const DESTINATION_GRADIENTS = [
  'linear-gradient(135deg, #0d9488, #10b981)', // 0 tropical  teal  → emerald
  'linear-gradient(135deg, #fbbf24, #f97316)', // 1 desert    amber → orange
  'linear-gradient(135deg, #38bdf8, #0891b2)', // 2 arctic    blue  → cyan
  'linear-gradient(135deg, #475569, #4338ca)', // 3 mountain  slate → indigo
  'linear-gradient(135deg, #22d3ee, #3b82f6)', // 4 beach     cyan  → blue
  'linear-gradient(135deg, #6b7280, #334155)', // 5 city      gray  → slate
  'linear-gradient(135deg, #16a34a, #10b981)', // 6 forest    green → emerald
  'linear-gradient(135deg, #f97316, #f43f5e)', // 7 sunset    orange → pink
];

/**
 * Deterministically pick a travel-category gradient for a destination string.
 * Pure: the same destination always yields the same gradient, so cards feel
 * stable and "place-branded" across renders and pages.
 *
 * @param {string} destination
 * @returns {string} A CSS `linear-gradient(...)` value.
 */
export function gradientForDestination(destination) {
  const str = String(destination ?? '');
  let h = 0;
  for (let i = 0; i < str.length; i++) {
    h = (h * 31 + str.charCodeAt(i)) | 0;
  }
  const hash = Math.abs(h);
  return DESTINATION_GRADIENTS[hash % 8];
}

/**
 * A small labelled pill used for the plan meta row.
 * @param {{ icon: React.ComponentType, children: React.ReactNode }} props
 */
function MetaChip({ icon: Icon, children }) {
  return (
    <span
      className="inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-medium"
      style={{
        backgroundColor: 'rgba(255,255,255,0.05)',
        border: '1px solid var(--border-glass)',
        color: 'var(--text-muted)',
      }}
    >
      <Icon size={12} aria-hidden="true" />
      {children}
    </span>
  );
}

/**
 * Reusable travel-plan postcard.
 * @param {{ plan: object, onLike?: (id: string) => void, showAuthor?: boolean }} props
 * @returns {JSX.Element}
 */
export default function PlanCard({ plan, onLike, showAuthor = false }) {
  if (!plan) return null;

  const {
    id,
    title,
    destination,
    country,
    duration,
    budgetType,
    travelStyle,
    coverImage,
    likes = 0,
    author,
    highlights,
  } = plan;

  const locationLabel = [destination, country].filter(Boolean).join(', ');
  const styleLabel = TRAVEL_STYLE_LABELS[travelStyle] ?? travelStyle;
  const budgetLabel = BUDGET_TYPE_LABELS[budgetType] ?? budgetType;
  const coverGradient = gradientForDestination(destination);

  /** Fire the parent handler without navigating to the plan detail route. */
  const handleLike = (event) => {
    event.preventDefault();
    event.stopPropagation();
    if (onLike) onLike(id);
  };

  return (
    <motion.article
      initial={{ opacity: 0, y: 20 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.2 }}
      whileHover={{ y: -6, boxShadow: '0 10px 40px rgba(249,115,22,0.35)' }}
      transition={{ duration: 0.35, ease: 'easeOut' }}
      className="glass-card group overflow-hidden ring-1 ring-orange-500/20 hover:ring-orange-500/50"
    >
      <Link
        to={`/plan/${id}`}
        className="flex h-full flex-col rounded-2xl focus:outline-none focus-visible:ring-2 focus-visible:ring-orange-500"
        aria-label={`View travel plan: ${title}${locationLabel ? ` in ${locationLabel}` : ''}`}
      >
        {/* Tall cover — photo or destination-hash gradient postcard stamp */}
        <div className="postcard h-48 w-full">
          {coverImage ? (
            <img
              src={coverImage}
              alt={`Cover for ${title}`}
              loading="lazy"
              className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
            />
          ) : (
            <div
              className="flex h-full w-full items-center justify-center"
              style={{ backgroundImage: coverGradient }}
              aria-hidden="true"
            >
              <Compass size={48} color="rgba(255,255,255,0.22)" />
            </div>
          )}

          {/* Postcard caption: destination + country, large + white near bottom */}
          <div className="absolute bottom-3 left-4 right-4 z-10 flex items-center gap-1.5">
            <MapPin size={16} className="shrink-0 text-white/90 drop-shadow" aria-hidden="true" />
            <span className="truncate text-xl font-bold text-white drop-shadow">
              {locationLabel || 'Destination'}
            </span>
          </div>

          {/* Warm-orange like control floats over the cover for quick access */}
          <button
            type="button"
            onClick={handleLike}
            disabled={!onLike}
            aria-label={onLike ? `Like ${title}` : `${likes} likes`}
            className="absolute right-3 top-3 z-10 inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-semibold backdrop-blur-md transition-transform hover:enabled:scale-105 disabled:cursor-default"
            style={{
              backgroundColor: 'rgba(15,10,0,0.55)',
              border: '1px solid var(--border-glass)',
              color: 'var(--text-primary)',
            }}
          >
            <Heart
              size={14}
              color="var(--sunset-orange)"
              fill="var(--sunset-orange)"
              aria-hidden="true"
            />
            {likes}
          </button>
        </div>

        {/* Body */}
        <div className="flex flex-1 flex-col gap-3 p-4">
          <h3 className="line-clamp-2 text-lg font-semibold" style={{ color: 'var(--text-primary)' }}>
            {title}
          </h3>

          {/* Optional highlight preview */}
          {Array.isArray(highlights) && highlights.length > 0 && (
            <p className="line-clamp-2 text-sm" style={{ color: 'var(--text-muted)' }}>
              {highlights.slice(0, 2).join(' · ')}
            </p>
          )}

          {/* Meta chips */}
          <div className="flex flex-wrap gap-2">
            {Number.isFinite(duration) && (
              <MetaChip icon={Clock}>
                {duration} {duration === 1 ? 'day' : 'days'}
              </MetaChip>
            )}
            {styleLabel && <MetaChip icon={Compass}>{styleLabel}</MetaChip>}
            {budgetLabel && <MetaChip icon={Wallet}>{budgetLabel}</MetaChip>}
          </div>

          {/* Optional author strip for the community feed */}
          {showAuthor && author && (
            <div
              className="mt-1 flex items-center gap-2 border-t pt-3"
              style={{ borderColor: 'var(--border-glass)' }}
            >
              {author.avatar ? (
                <img
                  src={author.avatar}
                  alt=""
                  loading="lazy"
                  className="h-6 w-6 rounded-full object-cover"
                />
              ) : (
                <span
                  className="flex h-6 w-6 items-center justify-center rounded-full text-[10px] font-bold text-white"
                  style={{
                    backgroundImage:
                      'linear-gradient(135deg, var(--sunset-orange), var(--sunset-pink))',
                  }}
                  aria-hidden="true"
                >
                  {(author.name ?? '?').charAt(0).toUpperCase()}
                </span>
              )}
              <span className="truncate text-xs" style={{ color: 'var(--text-muted)' }}>
                {author.name ?? 'Anonymous traveler'}
              </span>
            </div>
          )}

          {/* Decorative "Explore" affordance — the whole card is the Link */}
          <span
            className="mt-auto inline-flex items-center gap-1 pt-2 text-sm font-semibold"
            style={{ color: 'var(--sunset-orange)' }}
          >
            Explore <ArrowRight size={14} aria-hidden="true" />
          </span>
        </div>
      </Link>
    </motion.article>
  );
}
