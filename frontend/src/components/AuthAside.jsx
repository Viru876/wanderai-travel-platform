/**
 * WanderAI — AuthAside (shared auth inspirational panel)
 *
 * The left-hand "inspirational" column of the split-screen auth pages
 * (Login / Register) in the "Golden Hour Travel" redesign. It is purely
 * decorative and carries no form logic, so both auth pages import it and
 * render it inside their `hidden lg:flex` column.
 *
 * It shows:
 *   - A large ROTATING TRAVEL QUOTE that cycles every 5 seconds. Transitions
 *     are animated with framer-motion's <AnimatePresence> (fade + slide). The
 *     quote region uses aria-live="polite" so it is announced gently without
 *     stealing focus.
 *   - A 3x2 MOSAIC of 6 warm/cool destination gradient tiles, each labelled
 *     with a travel emoji. Gradients are rendered inline so the panel always
 *     paints regardless of external image availability.
 *
 * Author: Virendra Singh <shekhawatvirendrasingh876@gmail.com>
 * Plan Smarter. Travel Better. Powered by AI.
 */

import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Compass } from 'lucide-react';

// Rotating inspirational travel quotes.
const QUOTES = [
  {
    text: 'The world is a book, and those who do not travel read only one page.',
    author: 'St. Augustine',
  },
  {
    text: 'Travel is the only thing you buy that makes you richer.',
    author: 'Anonymous',
  },
  {
    text: 'Adventure is worthwhile in itself.',
    author: 'Amelia Earhart',
  },
  {
    text: 'To travel is to live.',
    author: 'Hans Christian Andersen',
  },
];

// Six destination "photo" tiles rendered as gradients + emoji so they always
// paint without depending on external image hosts.
const MOSAIC = [
  { emoji: '🗼', label: 'Cities', gradient: 'linear-gradient(135deg, #14b8a6, #10b981)' },
  { emoji: '🏝️', label: 'Islands', gradient: 'linear-gradient(135deg, #fbbf24, #f97316)' },
  { emoji: '🏔️', label: 'Mountains', gradient: 'linear-gradient(135deg, #3b82f6, #06b6d4)' },
  { emoji: '🌊', label: 'Coasts', gradient: 'linear-gradient(135deg, #06b6d4, #3b82f6)' },
  { emoji: '🏛️', label: 'Heritage', gradient: 'linear-gradient(135deg, #22c55e, #10b981)' },
  { emoji: '🌅', label: 'Sunsets', gradient: 'linear-gradient(135deg, #f97316, #f43f5e)' },
];

/**
 * AuthAside — decorative inspirational column for the auth split-screen layout.
 * @returns {JSX.Element}
 */
export default function AuthAside() {
  const [index, setIndex] = useState(0);

  // Cycle the quote every 5 seconds.
  useEffect(() => {
    const id = setInterval(() => {
      setIndex((current) => (current + 1) % QUOTES.length);
    }, 5000);
    return () => clearInterval(id);
  }, []);

  const quote = QUOTES[index];

  return (
    <div className="relative flex w-full flex-col justify-center px-10 py-12 xl:px-16">
      {/* Brand mark */}
      <div className="mb-10 flex items-center gap-2">
        <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-golden text-slate-900 shadow-lg">
          <Compass className="h-5 w-5" aria-hidden="true" />
        </span>
        <span className="text-lg font-bold tracking-tight text-white">WanderAI</span>
      </div>

      {/* Rotating travel quote */}
      <div className="min-h-[9rem]" aria-live="polite">
        <AnimatePresence mode="wait">
          <motion.blockquote
            key={index}
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -16 }}
            transition={{ duration: 0.5, ease: 'easeOut' }}
          >
            <p className="font-serif text-3xl font-bold leading-snug text-white xl:text-4xl">
              &ldquo;{quote.text}&rdquo;
            </p>
            <footer className="mt-4 text-base font-medium" style={{ color: 'var(--text-warm)' }}>
              — {quote.author}
            </footer>
          </motion.blockquote>
        </AnimatePresence>
      </div>

      {/* Destination mosaic */}
      <div className="mt-12 grid max-w-md grid-cols-3 gap-3" aria-hidden="true">
        {MOSAIC.map((tile) => (
          <div
            key={tile.label}
            className="group relative flex aspect-square flex-col items-center justify-center overflow-hidden rounded-2xl shadow-md ring-1 ring-white/10 transition-transform duration-300 hover:scale-[1.04]"
            style={{ backgroundImage: tile.gradient }}
          >
            <span className="text-3xl drop-shadow">{tile.emoji}</span>
            <span className="mt-1 text-[0.65rem] font-semibold uppercase tracking-wide text-white/90">
              {tile.label}
            </span>
          </div>
        ))}
      </div>

      <p className="mt-10 max-w-md text-sm" style={{ color: 'var(--text-secondary)' }}>
        Plan smarter. Travel better. Powered by AI.
      </p>
    </div>
  );
}
