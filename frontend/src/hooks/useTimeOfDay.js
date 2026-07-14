/**
 * WanderAI — useTimeOfDay hook
 *
 * Convenience accessor for the "Golden Hour Travel" time-of-day theme. It
 * reads `TimeOfDayContext` and returns the theme value ({ mode, cycleMode,
 * setModeById, modes }). It throws a clear error when used outside a
 * `<TimeOfDayProvider>` so misconfiguration surfaces immediately during
 * development instead of failing silently with an undefined context.
 *
 * Author: Virendra Singh <shekhawatvirendrasingh876@gmail.com>
 * Plan Smarter. Travel Better. Powered by AI.
 */

import { useContext } from 'react';
import { TimeOfDayContext } from '../context/TimeOfDayContext';

/**
 * Access the current time-of-day theme context.
 * @returns {{
 *   mode: { id: string, label: string, emoji: string, pillLabel: string, message: string, className: string, accent: string, navbarBg: string },
 *   cycleMode: () => void,
 *   setModeById: (id: string) => void,
 *   modes: Array<object>,
 * }}
 * @throws {Error} when called outside of a <TimeOfDayProvider>.
 */
export default function useTimeOfDay() {
  const context = useContext(TimeOfDayContext);

  if (context === null || context === undefined) {
    throw new Error(
      'useTimeOfDay must be used within a <TimeOfDayProvider>. Wrap your app in TimeOfDayProvider.'
    );
  }

  return context;
}
