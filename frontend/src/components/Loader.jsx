/**
 * WanderAI — Loader
 *
 * A polished, lightweight loading indicator that matches the premium dark
 * design system. It renders a dual-ring spinner painted with the sunset orange→amber
 * accent gradient using pure CSS transforms (GPU-friendly), so it stays cheap to
 * animate even during heavy async work such as AI itinerary generation.
 *
 * Props:
 *   - label      {string}  Optional caption shown beneath the spinner.
 *   - fullScreen {boolean} When true, the loader fills the viewport and centers
 *                          itself over the void background (used by route guards
 *                          and lazy-loaded scenes). Defaults to false, in which
 *                          case it centers within its parent container.
 *
 * Author: Virendra Singh <shekhawatvirendrasingh876@gmail.com>
 * Plan Smarter. Travel Better. Powered by AI.
 */

/**
 * Full-area animated loading spinner.
 * @param {{ label?: string, fullScreen?: boolean }} props
 * @returns {JSX.Element}
 */
export default function Loader({ label, fullScreen = false }) {
  const wrapperClasses = fullScreen
    ? 'fixed inset-0 z-50 flex flex-col items-center justify-center gap-4'
    : 'flex w-full flex-col items-center justify-center gap-4 py-12';

  return (
    <div
      className={wrapperClasses}
      style={fullScreen ? { backgroundColor: 'var(--bg-void)' } : undefined}
      role="status"
      aria-live="polite"
      aria-busy="true"
    >
      {/* Dual-ring spinner: a soft track plus a gradient arc rotating on top. */}
      <div className="relative h-14 w-14">
        {/* Static faint track */}
        <div
          className="absolute inset-0 rounded-full"
          style={{ border: '3px solid rgba(255, 255, 255, 0.08)' }}
        />
        {/* Spinning gradient arc (conic gradient masked into a ring) */}
        <div
          className="absolute inset-0 rounded-full animate-spin"
          style={{
            background:
              'conic-gradient(from 0deg, var(--sunset-orange), var(--sunset-amber), transparent 70%)',
            WebkitMask:
              'radial-gradient(farthest-side, transparent calc(100% - 3px), #000 calc(100% - 3px))',
            mask: 'radial-gradient(farthest-side, transparent calc(100% - 3px), #000 calc(100% - 3px))',
          }}
        />
        {/* Inner glow pulse for depth */}
        <div
          className="absolute inset-3 rounded-full animate-pulse"
          style={{
            background:
              'radial-gradient(circle, rgba(249, 115, 22, 0.25), transparent 70%)',
          }}
        />
      </div>

      {label ? (
        <p className="text-sm font-medium" style={{ color: 'var(--text-muted)' }}>
          {label}
        </p>
      ) : (
        <span className="sr-only">Loading</span>
      )}
    </div>
  );
}
