/**
 * WanderAI — Landing (structural rebuild: "booking.com meets Apple")
 *
 * This is a full structural rebuild of the marketing landing page. The
 * previous version (dark glass-card grid, uniform icon+title+description
 * tiles, evenly-spaced sections) has been entirely replaced. Nothing here
 * reuses that layout — every section below has a different shape, rhythm,
 * and interaction model so the page reads as a premium, cinematic,
 * travel-specific experience rather than a generic SaaS template.
 *
 * Seven sections, in order, all inside a single <main>:
 *
 *   1. Hero            — full-viewport SPLIT layout. Left ~55% is big bold
 *                        copy + exactly two buttons (no cards, no stat pills,
 *                        no floating preview, no scroll indicator). Right
 *                        ~45% hosts the live `HeroScene` 3D canvas, themed by
 *                        the current time-of-day mode. The whole section sits
 *                        on an airplane-window gradient (deep night blue at
 *                        the top fading to a warm horizon orange at the
 *                        bottom) instead of a dark overlay + glass copy.
 *   2. Marquee         — a thin, dark, airport-departure-board style ticker:
 *                        an infinitely scrolling row of destination tags in
 *                        orange text, looping seamlessly via a duplicated
 *                        content track.
 *   3. Bento grid      — an intentionally ASYMMETRIC grid (one large hero
 *                        tile, several smaller tiles of varying shape) for
 *                        the product's core capabilities, replacing the old
 *                        uniform icon/title/description cards entirely.
 *   4. How it works     — a horizontally-scrollable timeline of giant numerals
 *                        with a curved dashed "flight path" SVG arcing behind
 *                        them, instead of a 3/4-column grid.
 *   5. Destinations     — a horizontally-scrollable row of tall postcard-style
 *                        cards, each tinted with a deterministic destination
 *                        gradient, instead of a static grid.
 *   6. Stats + reviews  — a dark band with animated count-up statistics and a
 *                        horizontally-scrollable row of traveler quotes.
 *   7. Final CTA        — a full-width section with an animated warm gradient
 *                        background and one single, large call to action.
 *
 * The global site Footer is rendered by the app layout, so it is intentionally
 * omitted here. All motion is transform/opacity driven for smooth, GPU-friendly
 * animation. Zero purple/indigo appears anywhere in this file.
 *
 * Author: Virendra Singh <shekhawatvirendrasingh876@gmail.com>
 * Plan Smarter. Travel Better. Powered by AI.
 * Requirements: 8.2, 9.1, 9.8, 12.5
 */

import { useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  Plane,
  CloudSun,
  Wallet,
  Users,
  UtensilsCrossed,
} from 'lucide-react';

import HeroScene, { SKY_THEMES, DEFAULT_THEME } from '../components/three/HeroScene.jsx';
import { gradientForDestination } from '../components/PlanCard.jsx';
import { DESTINATION_IMAGES } from '../utils/destinationImages.js';
import useAuth from '../hooks/useAuth.js';
import useTimeOfDay from '../hooks/useTimeOfDay.js';

// Shared framer-motion variants (transform/opacity only).
const fadeUp = {
  hidden: { opacity: 0, y: 24 },
  visible: { opacity: 1, y: 0 },
};

const stagger = {
  hidden: {},
  visible: { transition: { staggerChildren: 0.1 } },
};

/** Departure-board style destination tags for the marquee ticker. */
const MARQUEE_ITEMS = [
  '✈ PARIS',
  '🏯 TOKYO',
  '🌴 BALI',
  '🏔 MANALI',
  '🌊 GOA',
  '🕌 JAIPUR',
  '🏛 ROME',
  '🗽 NEW YORK',
  '🌸 KYOTO',
  '🏖 MALDIVES',
];

/** Fake day-by-day teaser rows for the bento "itinerary preview" cell. */
const ITINERARY_PREVIEW = [
  { day: 'Day 1', text: '🌅 Sunrise temple visit' },
  { day: 'Day 2', text: '🏄 Beach day' },
  { day: 'Day 3', text: '🌿 Nature trek' },
];

/** Mini fake bar-chart values for the bento "budget tracker" cell. */
const BUDGET_BARS = [40, 70, 55, 90, 35];

/** Food emoji grid for the bento "local cuisine" cell. */
const CUISINE_EMOJI = ['🍜', '🍕', '🌮', '🍣', '🥘', '🍛'];

/** Overlapping avatar-stack initials + gradients for the bento "community" cell. */
const AVATAR_STACK = [
  { initial: 'A', gradient: 'linear-gradient(135deg, var(--sunset-orange), var(--sunset-pink))' },
  { initial: 'P', gradient: 'linear-gradient(135deg, var(--sunset-amber), var(--sunset-orange))' },
  { initial: 'R', gradient: 'linear-gradient(135deg, var(--ocean-teal), var(--sunset-amber))' },
  { initial: 'K', gradient: 'linear-gradient(135deg, var(--sunset-pink), var(--ocean-teal))' },
  { initial: 'S', gradient: 'linear-gradient(135deg, var(--sunset-orange), var(--sunset-amber))' },
];

/** The four steps shown in the horizontally-scrolling "How it works" timeline. */
const STEPS = [
  {
    n: '01',
    title: 'Tell us your trip',
    description: 'Share your destination, dates, budget, and the style you love.',
  },
  {
    n: '02',
    title: 'AI builds your itinerary',
    description: 'Get a complete day-by-day plan with weather, food, and packing.',
  },
  {
    n: '03',
    title: 'Customize & track',
    description: 'Fine-tune every detail and log expenses as your trip unfolds.',
  },
  {
    n: '04',
    title: 'Share with the community',
    description: 'Publish your trip and inspire other travelers around the world.',
  },
];

/** Destinations shown in the horizontally-scrolling postcard row. */
const DESTINATIONS = [
  { name: 'Paris', days: 5 },
  { name: 'Tokyo', days: 7 },
  { name: 'Bali', days: 9 },
  { name: 'Manali', days: 6 },
  { name: 'Goa', days: 5 },
  { name: 'Jaipur', days: 4 },
  { name: 'Rome', days: 6 },
  { name: 'Kyoto', days: 6 },
];

/** Headline statistics animated as count-ups in the stats band. */
const STATS = [
  { target: 10000, suffix: '+', decimals: 0, label: 'Trips Planned' },
  { target: 50, suffix: '+', decimals: 0, label: 'Countries' },
  { target: 4.9, suffix: '★', decimals: 1, label: 'Average Rating' },
];

/** Fake traveler quotes for the horizontally-scrolling testimonial row. */
const TESTIMONIALS = [
  {
    name: 'Ananya',
    quote: 'WanderAI planned my Bali trip in minutes — better than any travel agent I have used.',
  },
  {
    name: 'Marcus',
    quote: 'The AI itinerary nailed my budget and even pointed me to food I never would have found.',
  },
  {
    name: 'Priya',
    quote: 'Sharing my trip with the community got me three new travel buddies for Japan.',
  },
];

/**
 * A single animated count-up statistic. Starts counting from 0 to `target`
 * over ~1.5s the first time it scrolls into view, driven by a plain
 * `requestAnimationFrame` loop triggered by framer-motion's `onViewportEnter`.
 * @param {{ target: number, suffix?: string, decimals?: number, label: string }} props
 */
function StatCounter({ target, suffix = '', decimals = 0, label }) {
  const [value, setValue] = useState(0);
  const startedRef = useRef(false);

  const startCount = () => {
    if (startedRef.current) return;
    startedRef.current = true;
    const duration = 1500;
    const startTime = performance.now();

    const tick = (now) => {
      const progress = Math.min((now - startTime) / duration, 1);
      setValue(target * progress);
      if (progress < 1) {
        requestAnimationFrame(tick);
      }
    };
    requestAnimationFrame(tick);
  };

  const display =
    decimals > 0
      ? value.toFixed(decimals)
      : Math.round(value).toLocaleString('en-US');

  return (
    <motion.div
      className="text-center"
      initial={{ opacity: 0, y: 20 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.5 }}
      onViewportEnter={startCount}
    >
      <p className="stat-counter text-4xl font-extrabold text-white sm:text-5xl">
        {display}
        {suffix}
      </p>
      <p className="mt-2 text-sm font-medium uppercase tracking-wider text-orange-200/70">
        {label}
      </p>
    </motion.div>
  );
}

/**
 * The WanderAI marketing landing page — structural rebuild.
 * @returns {JSX.Element}
 */
export default function Landing() {
  const { isAuthenticated } = useAuth();
  const { mode } = useTimeOfDay();

  // "Plan My Trip" goes straight to trip creation for signed-in visitors.
  // Anonymous visitors are sent to register first.
  const startPlanningTo = isAuthenticated ? '/create' : '/register';

  const skyTheme = SKY_THEMES[mode.id] ?? DEFAULT_THEME;

  return (
    <main className="relative w-full overflow-hidden">
      {/* ============================================================= */}
      {/* 1. HERO — split layout, no cards                              */}
      {/* ============================================================= */}
      <section
        aria-labelledby="hero-heading"
        className="relative flex min-h-[100svh] w-full flex-col overflow-hidden lg:flex-row"
        style={{
          background: 'linear-gradient(180deg, #0a1628 0%, #1e3a5f 45%, #7c2d12 100%)',
        }}
      >
        {/* Text content — left ~55% on desktop, full-width on mobile */}
        <motion.div
          className="relative z-10 flex w-full flex-col justify-center px-6 py-20 sm:px-10 lg:w-[55%] lg:px-16 lg:py-0"
          variants={stagger}
          initial="hidden"
          animate="visible"
        >
          <motion.h1
            id="hero-heading"
            variants={fadeUp}
            className="text-5xl font-black leading-[1.05] tracking-tight text-white sm:text-6xl lg:text-7xl"
          >
            <span className="block">Adventure is calling.</span>
            <span className="gradient-text block">Answer it with AI.</span>
          </motion.h1>

          <motion.p
            variants={fadeUp}
            className="mt-6 max-w-md text-base leading-relaxed text-slate-300 sm:text-lg"
          >
            Tell WanderAI where you dream of going. Get a complete day-by-day
            itinerary — weather, food, and budget included — in seconds.
          </motion.p>

          <motion.div
            variants={fadeUp}
            className="mt-10 flex flex-col gap-4 sm:flex-row sm:items-center"
          >
            <Link to={startPlanningTo} className="btn-primary px-6 py-3 text-base" aria-label="Plan my trip">
              Plan My Trip ✈
            </Link>
            <Link to="/community" className="btn-ghost px-6 py-3 text-base" aria-label="Explore the community">
              Explore Community 🌍
            </Link>
          </motion.div>
        </motion.div>

        {/* 3D scene — right ~45% on desktop, reduced height band on mobile */}
        <div className="relative h-[50vh] w-full lg:h-full lg:w-[45%]" aria-hidden="true">
          <HeroScene skyTheme={skyTheme} />
        </div>
      </section>

      {/* ============================================================= */}
      {/* 2. MARQUEE — departure-board ticker                            */}
      {/* ============================================================= */}
      <section className="w-full overflow-hidden bg-[#0a1628] py-4" aria-label="Popular destinations ticker">
        <div className="flex w-max animate-marquee gap-8">
          {[...MARQUEE_ITEMS, ...MARQUEE_ITEMS].map((item, i) => (
            <span
              key={`${item}-${i}`}
              className="inline-flex items-center gap-8 whitespace-nowrap text-sm font-semibold uppercase tracking-wide text-orange-400 sm:text-base"
            >
              <span>{item}</span>
              <span aria-hidden="true" className="text-orange-400/40">
                •
              </span>
            </span>
          ))}
        </div>
      </section>

      {/* ============================================================= */}
      {/* 3. BENTO GRID — asymmetric capability showcase                 */}
      {/* ============================================================= */}
      <section aria-labelledby="bento-heading" className="section-container py-20 sm:py-28">
        <motion.h2
          id="bento-heading"
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.4 }}
          className="text-3xl font-bold tracking-tight text-white sm:text-4xl"
        >
          Everything for your <span className="gradient-text">next trip</span>
        </motion.h2>

        {/* Row 1: large AI tile (2x2) + two stacked small tiles */}
        <div className="mt-10 grid grid-cols-1 gap-4 md:grid-cols-3 md:auto-rows-[200px]">
          <motion.div
            initial={{ opacity: 0, y: 24 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.3 }}
            className="bento-card flex flex-col justify-between p-8 text-white md:col-span-2 md:row-span-2"
            style={{ backgroundImage: 'linear-gradient(135deg, #f97316, #fbbf24)' }}
          >
            <motion.div
              className="inline-flex h-14 w-14 items-center justify-center rounded-2xl bg-black/15"
              animate={{ rotate: [0, 8, -8, 0] }}
              transition={{ repeat: Infinity, duration: 4, ease: 'easeInOut' }}
            >
              <Plane className="h-7 w-7 text-white" aria-hidden="true" />
            </motion.div>
            <div>
              <h3 className="text-2xl font-bold">AI Itinerary Generator</h3>
              <p className="mt-2 max-w-sm text-sm leading-relaxed text-white/85">
                Day-by-day plans crafted from your destination, dates, budget, and
                travel style — ready in seconds.
              </p>
              <Link
                to="/create"
                className="mt-5 inline-flex items-center gap-1 rounded-full bg-black/20 px-4 py-1.5 text-sm font-semibold text-white transition-transform hover:scale-105"
              >
                Try it →
              </Link>
            </div>
          </motion.div>

          <motion.div
            initial={{ opacity: 0, y: 24 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.3 }}
            transition={{ delay: 0.05 }}
            className="bento-card flex flex-col justify-between p-6"
            style={{ backgroundImage: 'linear-gradient(135deg, rgba(8,145,178,0.35), rgba(15,23,42,0.6))' }}
          >
            <CloudSun className="h-6 w-6 text-cyan-300" aria-hidden="true" />
            <div>
              <h3 className="text-sm font-semibold text-white">Live Weather</h3>
              <p className="mt-1 text-2xl font-bold text-white">Bali: 28°C ☀️</p>
            </div>
          </motion.div>

          <motion.div
            initial={{ opacity: 0, y: 24 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.3 }}
            transition={{ delay: 0.1 }}
            className="bento-card flex flex-col justify-between p-6"
          >
            <Wallet className="h-6 w-6 text-amber-300" aria-hidden="true" />
            <div>
              <h3 className="text-sm font-semibold text-white">Budget Tracker</h3>
              <div className="mt-3 flex h-16 items-end gap-1.5" aria-hidden="true">
                {BUDGET_BARS.map((h, i) => (
                  <div
                    key={i}
                    className="w-3 rounded-t bg-gradient-to-t from-orange-500 to-amber-400"
                    style={{ height: `${h}%` }}
                  />
                ))}
              </div>
            </div>
          </motion.div>
        </div>

        {/* Row 2: community, taller itinerary preview, local cuisine */}
        <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-3 md:items-start">
          <motion.div
            initial={{ opacity: 0, y: 24 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.3 }}
            className="bento-card p-6"
          >
            <Users className="h-6 w-6 text-orange-300" aria-hidden="true" />
            <div className="mt-3 flex">
              {AVATAR_STACK.map((a, i) => (
                <span
                  key={a.initial}
                  className={`flex h-9 w-9 items-center justify-center rounded-full text-xs font-bold text-white ring-2 ring-[#1c0a00] ${i === 0 ? '' : '-ml-3'}`}
                  style={{ backgroundImage: a.gradient }}
                  aria-hidden="true"
                >
                  {a.initial}
                </span>
              ))}
            </div>
            <h3 className="mt-4 text-sm font-semibold text-white">Community</h3>
            <p className="mt-1 text-sm leading-relaxed text-slate-400">
              Explore trips shared by travelers worldwide.
            </p>
            <Link to="/community" className="mt-3 inline-block text-sm font-semibold text-orange-400">
              Browse plans →
            </Link>
          </motion.div>

          <motion.div
            initial={{ opacity: 0, y: 24 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.3 }}
            transition={{ delay: 0.05 }}
            className="bento-card p-6 md:min-h-[300px]"
          >
            <h3 className="text-sm font-semibold text-white">Sample itinerary</h3>
            <ul className="mt-4 space-y-3">
              {ITINERARY_PREVIEW.map(({ day, text }) => (
                <li
                  key={day}
                  className="flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm"
                  style={{ backgroundColor: 'rgba(255,255,255,0.05)' }}
                >
                  <span className="badge-warm">{day}</span>
                  <span className="text-slate-300">{text}</span>
                </li>
              ))}
            </ul>
          </motion.div>

          <motion.div
            initial={{ opacity: 0, y: 24 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.3 }}
            transition={{ delay: 0.1 }}
            className="bento-card p-6"
          >
            <UtensilsCrossed className="h-6 w-6 text-rose-300" aria-hidden="true" />
            <h3 className="mt-3 text-sm font-semibold text-white">Local Cuisine</h3>
            <div className="mt-3 grid grid-cols-3 gap-2 text-2xl" aria-hidden="true">
              {CUISINE_EMOJI.map((emoji, i) => (
                <span key={i} className="flex h-10 w-10 items-center justify-center rounded-lg bg-white/5">
                  {emoji}
                </span>
              ))}
            </div>
            <p className="mt-3 text-sm text-slate-400">Taste the best of every destination.</p>
          </motion.div>
        </div>
      </section>

      {/* ============================================================= */}
      {/* 4. HOW IT WORKS — horizontal scroll timeline + flight path     */}
      {/* ============================================================= */}
      <section aria-labelledby="how-heading" className="section-container py-20 sm:py-28">
        <h2 id="how-heading" className="text-3xl font-bold tracking-tight text-white sm:text-4xl">
          How <span className="gradient-text">WanderAI</span> works
        </h2>

        <div className="relative mt-16">
          <svg
            viewBox="0 0 1200 200"
            preserveAspectRatio="none"
            className="pointer-events-none absolute inset-0 hidden h-full w-full sm:block"
            aria-hidden="true"
          >
            <path className="flight-path-line" d="M0,150 Q150,20 400,110 T800,60 T1200,130" />
          </svg>

          <div className="scroll-snap-x no-scrollbar relative flex gap-12 overflow-x-auto px-2 pb-4 md:gap-20">
            {STEPS.map((step, i) => (
              <motion.div
                key={step.n}
                initial={{ opacity: 0, y: 24 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.4 }}
                transition={{ delay: i * 0.08 }}
                className="scroll-snap-item flex min-w-[240px] shrink-0 flex-col"
              >
                <span className="gradient-text text-6xl font-black tabular-nums md:text-8xl">
                  {step.n}
                </span>
                <h3 className="mt-4 text-lg font-semibold text-white">{step.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-slate-400">{step.description}</p>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* ============================================================= */}
      {/* 5. POPULAR DESTINATIONS — horizontal scroll postcards          */}
      {/* ============================================================= */}
      <section aria-labelledby="destinations-heading" className="section-container py-20 sm:py-28">
        <h2 id="destinations-heading" className="text-3xl font-bold tracking-tight text-white sm:text-4xl">
          Popular <span className="gradient-text">destinations</span>
        </h2>

        <div className="scroll-snap-x no-scrollbar mt-10 flex gap-4 overflow-x-auto px-2 pb-4 md:gap-6">
          {DESTINATIONS.map((dest) => (
            <motion.div
              key={dest.name}
              whileHover={{ scale: 1.03 }}
              className="scroll-snap-item relative h-[300px] w-[200px] shrink-0 overflow-hidden rounded-2xl"
              style={{ backgroundImage: gradientForDestination(dest.name) }}
            >
              <img
                src={DESTINATION_IMAGES[dest.name]}
                alt={`${dest.name} skyline`}
                loading="lazy"
                className="absolute inset-0 h-full w-full object-cover"
                onError={(e) => {
                  e.currentTarget.style.display = 'none';
                }}
              />
              <div
                aria-hidden="true"
                className="absolute inset-0"
                style={{
                  background: 'linear-gradient(180deg, transparent 40%, rgba(10,6,2,0.85) 100%)',
                }}
              />
              <div className="absolute bottom-4 left-4 right-4">
                <p className="text-xl font-bold text-white drop-shadow">{dest.name}</p>
                <p className="mt-1 text-xs text-white/80">{dest.days} days recommended</p>
              </div>
            </motion.div>
          ))}
        </div>
      </section>

      {/* ============================================================= */}
      {/* 6. STATS + TESTIMONIALS                                        */}
      {/* ============================================================= */}
      <section aria-labelledby="stats-heading" className="w-full bg-[#0a1628] py-20 sm:py-28">
        <div className="section-container">
          <h2 id="stats-heading" className="sr-only">
            WanderAI by the numbers
          </h2>
          <div className="grid grid-cols-1 gap-8 sm:grid-cols-3">
            {STATS.map((stat) => (
              <StatCounter key={stat.label} {...stat} />
            ))}
          </div>

          <div className="scroll-snap-x no-scrollbar mt-16 flex gap-4 overflow-x-auto px-1 pb-2">
            {TESTIMONIALS.map((t) => (
              <div key={t.name} className="glass-card scroll-snap-item w-[280px] shrink-0 p-6">
                <span
                  className="flex h-10 w-10 items-center justify-center rounded-full text-sm font-bold text-white"
                  style={{ backgroundImage: 'linear-gradient(135deg, var(--sunset-orange), var(--sunset-pink))' }}
                  aria-hidden="true"
                >
                  {t.name.charAt(0)}
                </span>
                <p className="mt-4 text-sm font-semibold text-white">{t.name}</p>
                <p className="mt-2 text-sm leading-relaxed text-slate-400">“{t.quote}”</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ============================================================= */}
      {/* 7. FINAL CTA — animated gradient, single big action            */}
      {/* ============================================================= */}
      <section
        aria-labelledby="cta-heading"
        className="animate-sunset-shift relative w-full overflow-hidden py-24 sm:py-32"
        style={{
          backgroundImage:
            'linear-gradient(120deg, #0f172a 0%, #7c2d12 22%, #f97316 52%, #fbbf24 74%, #f43f5e 100%)',
        }}
      >
        <div className="section-container relative flex flex-col items-center text-center">
          <motion.h2
            id="cta-heading"
            initial={{ opacity: 0, y: 24 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.5 }}
            className="text-4xl font-black leading-tight text-white sm:text-5xl md:text-6xl"
          >
            Your Next Chapter Starts Here
          </motion.h2>
          <motion.div
            initial={{ opacity: 0, y: 24 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.5 }}
            transition={{ delay: 0.15 }}
            className="mt-10"
          >
            <Link to={startPlanningTo} className="btn-primary px-10 py-4 text-lg" aria-label="Plan my trip">
              Plan My Trip ✈
            </Link>
          </motion.div>
        </div>
      </section>
    </main>
  );
}
