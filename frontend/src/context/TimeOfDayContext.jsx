/**
 * WanderAI — Time of Day Context ("Golden Hour Travel" theming)
 *
 * Drives the app's cinematic, time-aware color theme. Five modes map to
 * real-world hour ranges (dawn, day, sunset, dusk, night); each mode carries
 * a CSS class (`.tod-*`, defined in `index.css`) that paints the page
 * background, an accent color and navbar background usable inline by
 * components, an emoji + label for a mode-switcher pill/button, and a
 * greeting message surfaced on the landing/dashboard experience.
 *
 * On mount, `TimeOfDayProvider` resolves the current mode from the visitor's
 * local clock via the pure, independently-testable `resolveModeFromHour`
 * function. It re-derives the mode from the clock every 5 minutes so the
 * theme keeps drifting with real time — unless the visitor has manually
 * cycled the mode (`cycleMode`), in which case their choice sticks for the
 * rest of the session. The resolved mode's class name is applied to
 * `document.body` so the `.tod-*` background rules in `index.css` take
 * effect on the real DOM.
 *
 * Exposed value: { mode, cycleMode, setModeById, modes }.
 *
 * Author: Virendra Singh <shekhawatvirendrasingh876@gmail.com>
 * Plan Smarter. Travel Better. Powered by AI.
 */

import { createContext, useCallback, useEffect, useState } from 'react';

/** Dawn — 5am to 11am. The sky breaks from night indigo into morning orange. */
const DAWN = {
  id: 'dawn',
  label: 'Dawn Mode',
  emoji: '🌅',
  pillLabel: '🌅 Dawn Mode',
  message: '🌅 Good morning, explorer',
  className: 'tod-dawn',
  accent: '#ff8f00',
  navbarBg: 'rgba(15,23,41,0.9)',
};

/** Day — 11am to 4pm. Bright, confident blue skies. */
const DAY = {
  id: 'day',
  label: 'Day Mode',
  emoji: '☀️',
  pillLabel: '☀️ Day Mode',
  message: '☀️ Ready for your next adventure?',
  className: 'tod-day',
  accent: '#fbbf24',
  navbarBg: 'rgba(13,71,161,0.9)',
};

/** Sunset — 4pm to 7pm. Golden hour: the most cinematic look. */
const SUNSET = {
  id: 'sunset',
  label: 'Sunset Mode',
  emoji: '🌇',
  pillLabel: '🌇 Sunset Mode',
  message: '🌅 Golden hour. Perfect time to plan.',
  className: 'tod-sunset',
  accent: '#f97316',
  navbarBg: 'rgba(26,10,0,0.9)',
};

/** Dusk — 7pm to 10pm. Deep violet twilight settling in. */
const DUSK = {
  id: 'dusk',
  label: 'Dusk Mode',
  emoji: '🌆',
  pillLabel: '🌆 Dusk Mode',
  message: '🌆 Evening wanderlust',
  className: 'tod-dusk',
  accent: '#c084fc',
  navbarBg: 'rgba(15,10,30,0.9)',
};

/** Night — 10pm to 5am. Near-black void punctuated by starlight indigo. */
const NIGHT = {
  id: 'night',
  label: 'Night Mode',
  emoji: '🌙',
  pillLabel: '🌙 Night Mode',
  message: '🌙 Dreaming of faraway places',
  className: 'tod-night',
  accent: '#818cf8',
  navbarBg: 'rgba(2,2,8,0.95)',
};

/**
 * Ordered, cyclical list of every mode (dawn → day → sunset → dusk → night →
 * dawn …). `cycleMode` advances through this array modulo its length.
 */
export const MODES = [DAWN, DAY, SUNSET, DUSK, NIGHT];

/** How often (ms) the provider re-derives the mode from the live clock. */
const AUTO_REFRESH_INTERVAL_MS = 5 * 60 * 1000;

/**
 * Pure resolver: map a 0-23 hour to its time-of-day mode. Exported standalone
 * so it can be unit tested without mocking `Date`.
 *
 * Ranges:
 *   5-10   → dawn
 *   11-15  → day
 *   16-18  → sunset
 *   19-21  → dusk
 *   22-23, 0-4 → night
 *
 * @param {number} hour - hour of day, 0-23.
 * @returns {typeof DAWN} the matching mode object.
 */
export function resolveModeFromHour(hour) {
  if (hour >= 5 && hour <= 10) return DAWN;
  if (hour >= 11 && hour <= 15) return DAY;
  if (hour >= 16 && hour <= 18) return SUNSET;
  if (hour >= 19 && hour <= 21) return DUSK;
  return NIGHT; // 22-23 or 0-4
}

/**
 * React context holding the current time-of-day theme. Consumers should read
 * it via the `useTimeOfDay` hook rather than importing this directly.
 */
export const TimeOfDayContext = createContext(null);

/**
 * TimeOfDayProvider — wraps the application and keeps `document.body` (and
 * therefore the whole page background) themed to the current time of day,
 * while letting the visitor manually cycle through modes.
 *
 * @param {{ children: React.ReactNode }} props
 */
export function TimeOfDayProvider({ children }) {
  const [mode, setMode] = useState(() => resolveModeFromHour(new Date().getHours()));
  const [manualOverride, setManualOverride] = useState(false);

  // Every AUTO_REFRESH_INTERVAL_MS, re-derive the mode from the live clock —
  // but only until the visitor manually picks a mode for this session.
  useEffect(() => {
    if (manualOverride) return undefined;

    const interval = setInterval(() => {
      setMode(resolveModeFromHour(new Date().getHours()));
    }, AUTO_REFRESH_INTERVAL_MS);

    return () => clearInterval(interval);
  }, [manualOverride]);

  // Keep document.body in sync with the active mode's CSS class so the
  // `.tod-*` background rules in index.css take effect on the real DOM.
  useEffect(() => {
    if (typeof document === 'undefined') return undefined;

    const body = document.body;
    const allClassNames = MODES.map((m) => m.className);
    body.classList.remove(...allClassNames);
    body.classList.add(mode.className);

    return () => {
      body.classList.remove(mode.className);
    };
  }, [mode]);

  /**
   * Advance to the next mode in the cyclical `MODES` order (wrapping around)
   * and lock in manual control for the rest of the session.
   */
  const cycleMode = useCallback(() => {
    setMode((current) => {
      const currentIndex = MODES.findIndex((m) => m.id === current.id);
      const nextIndex = (currentIndex + 1) % MODES.length;
      return MODES[nextIndex];
    });
    setManualOverride(true);
  }, []);

  /**
   * Directly select a mode by id (e.g. from a menu of theme options).
   * @param {string} id - one of 'dawn' | 'day' | 'sunset' | 'dusk' | 'night'.
   */
  const setModeById = useCallback((id) => {
    const found = MODES.find((m) => m.id === id);
    if (!found) return;
    setMode(found);
    setManualOverride(true);
  }, []);

  const value = {
    mode,
    cycleMode,
    setModeById,
    modes: MODES,
  };

  return <TimeOfDayContext.Provider value={value}>{children}</TimeOfDayContext.Provider>;
}

export default TimeOfDayContext;
