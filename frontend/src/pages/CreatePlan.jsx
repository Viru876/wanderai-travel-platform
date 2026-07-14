/**
 * WanderAI — CreatePlan page  ·  "Golden Hour Travel" redesign
 *
 * A four-step wizard reimagined as a premium travel BOOKING flow. The wizard
 * turns a handful of trip details into a complete, AI-generated itinerary the
 * traveler can review and save — now dressed in the warm, cinematic golden-hour
 * visual identity (no indigo / violet anywhere).
 *
 *   STEP 1 — "Where does your story begin?": a large, centered destination
 *            input with a warm animated underline, popular-destination quick
 *            pills, and a VISUAL duration stepper (−/+ around a big "N Days"
 *            readout with a "nights away from home" caption). Country + start
 *            date round out the basics.
 *   STEP 2 — "How do you like to travel?": budget as selectable luggage-tag
 *            cards (Backpacker / Comfortable / Luxury), travel style + companion
 *            card groups, and an evocative "What makes your heart sing?"
 *            interests TAG INPUT (type + Enter → removable pills, plus suggested
 *            chips). Budget amount stays a warm numeric field.
 *   STEP 3 — Generate: calls `usePlans().generateItinerary(params)`. While the
 *            request is in flight a full-bleed animated SUNSET loading screen
 *            takes over — an airplane flies across a dashed flight path, warm
 *            status messages rotate every ~2s, and an orange progress bar fills.
 *   STEP 4 — Preview & save: renders the returned itinerary in warm cards with
 *            amber-morning / cyan-afternoon / orange-evening time slots that
 *            mirror PlanDetail, then persists it via `createPlan` and routes to
 *            the new plan's detail page.
 *
 * BEHAVIOR is unchanged: per-step validation still guards "Next", `buildParams`
 * and the save payload keep the exact same shape, requests still flow through
 * `usePlans`, and errors surface via `toast(err.response?.data?.message)`.
 * Buttons stay disabled while generating or saving.
 *
 * Requirements: 9.1 (frontend page set), 9.5 (multi-step create flow with an
 * AI loading experience), 9.8 (Golden Hour visual identity), 3.1 (AI itinerary
 * generation), 12.4 (responsive, accessible UI with clear loading feedback).
 *
 * Author: Virendra Singh <shekhawatvirendrasingh876@gmail.com>
 * Plan Smarter. Travel Better. Powered by AI.
 */

import { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import toast from 'react-hot-toast';
import {
  ArrowLeft,
  ArrowRight,
  Calendar,
  Check,
  Compass,
  Globe2,
  Loader2,
  MapPin,
  Minus,
  Plane,
  Plus,
  Save,
  Sparkles,
  Sun,
  Sunrise,
  Sunset,
  Users,
  Utensils,
  Wallet,
  X,
} from 'lucide-react';

import usePlans from '../hooks/usePlans';
import { DESTINATION_IMAGES } from '../utils/destinationImages.js';

/** Wizard step identifiers, in order. */
const STEPS = [
  { id: 1, label: 'Trip basics' },
  { id: 2, label: 'Preferences' },
  { id: 3, label: 'Generate' },
  { id: 4, label: 'Review & save' },
];

/** Popular destinations shown as one-tap quick-select pills on step 1. */
const POPULAR_DESTINATIONS = [
  { emoji: '🗼', name: 'Paris' },
  { emoji: '🏯', name: 'Tokyo' },
  { emoji: '🌴', name: 'Bali' },
  { emoji: '🏔️', name: 'Manali' },
  { emoji: '🌊', name: 'Goa' },
];

/** Budget "luggage tag" cards. Values mirror the backend ENUM exactly. */
const BUDGET_TYPES = [
  { value: 'budget', label: 'Backpacker', emoji: '🎒', hint: 'Smart & thrifty' },
  { value: 'moderate', label: 'Comfortable', emoji: '🏨', hint: 'Balanced comfort' },
  { value: 'luxury', label: 'Luxury', emoji: '👑', hint: 'Premium all the way' },
];

/** Travel-style cards. Values mirror the backend ENUM exactly. */
const TRAVEL_STYLES = [
  { value: 'adventure', label: 'Adventure', emoji: '🧗' },
  { value: 'culture', label: 'Culture', emoji: '🏛️' },
  { value: 'relaxation', label: 'Relaxation', emoji: '🌅' },
  { value: 'foodie', label: 'Foodie', emoji: '🍜' },
  { value: 'family', label: 'Family', emoji: '👨‍👩‍👧' },
  { value: 'solo', label: 'Solo', emoji: '🧳' },
];

/** Companion cards. Values mirror the backend ENUM exactly. */
const COMPANIONS = [
  { value: 'solo', label: 'Solo', emoji: '🧍' },
  { value: 'couple', label: 'Couple', emoji: '💑' },
  { value: 'family', label: 'Family', emoji: '👨‍👩‍👧‍👦' },
  { value: 'friends', label: 'Friends', emoji: '🧑‍🤝‍🧑' },
];

/** Suggested interest chips the traveler can add with one click. */
const SUGGESTED_INTERESTS = [
  '🏖️ Beaches',
  '🏛️ Museums',
  '🍜 Street food',
  '🥾 Hiking',
  '🌃 Nightlife',
  '📸 Photography',
  '🛍️ Shopping',
  '⛩️ Temples',
];

/** Time-of-day accents shared with PlanDetail (amber / cyan / orange). */
const MORNING_ACCENT = '#fbbf24';
const AFTERNOON_ACCENT = '#0891b2';
const EVENING_ACCENT = '#f97316';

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

/** Split the comma-separated `interests` string into trimmed, non-empty tags. */
const splitInterests = (value) =>
  String(value || '')
    .split(',')
    .map((t) => t.trim())
    .filter(Boolean);

/** Framer Motion variants for step transitions (transform/opacity only). */
const stepVariants = {
  enter: { opacity: 0, x: 24 },
  center: { opacity: 1, x: 0 },
  exit: { opacity: 0, x: -24 },
};

/** A labeled text/number/date input used across the wizard. */
function Field({ id, label, error, hint, icon: Icon, required, children }) {
  return (
    <div>
      <label htmlFor={id} className="mb-1.5 block text-sm font-medium" style={{ color: 'var(--text-primary)' }}>
        {label}
        {required && <span aria-hidden="true" style={{ color: 'var(--sunset-amber)' }}> *</span>}
      </label>
      <div className="relative">
        {Icon && (
          <Icon
            className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2"
            style={{ color: 'var(--text-secondary)' }}
            aria-hidden="true"
          />
        )}
        {children}
      </div>
      {hint && !error && (
        <p className="mt-1.5 text-xs" style={{ color: 'var(--text-secondary)' }}>
          {hint}
        </p>
      )}
      {error && (
        <p id={`${id}-error`} role="alert" className="mt-1.5 text-sm text-red-400">
          {error}
        </p>
      )}
    </div>
  );
}

/** A titled panel used to group sections of the itinerary preview. */
function PreviewSection({ title, icon: Icon, children }) {
  return (
    <section className="glass-card p-5 sm:p-6">
      <h3 className="mb-3 flex items-center gap-2 text-lg font-semibold" style={{ color: 'var(--text-primary)' }}>
        {Icon && <Icon size={18} aria-hidden="true" style={{ color: 'var(--sunset-amber)' }} />}
        {title}
      </h3>
      {children}
    </section>
  );
}

/** A selectable card used for budget / travel-style / companion choices. */
function ChoiceCard({ selected, emoji, label, hint, onSelect, ariaLabel }) {
  return (
    <button
      type="button"
      onClick={onSelect}
      aria-pressed={selected}
      aria-label={ariaLabel || label}
      className="group flex flex-col items-center justify-center gap-1 rounded-2xl px-4 py-4 text-center transition-transform hover:-translate-y-0.5"
      style={{
        backgroundColor: selected ? 'rgba(249,115,22,0.16)' : 'rgba(28,10,0,0.55)',
        border: selected ? '1px solid var(--sunset-orange)' : '1px solid var(--border-glass)',
        boxShadow: selected ? '0 8px 24px rgba(249,115,22,0.28)' : 'none',
      }}
    >
      <span className="text-2xl" aria-hidden="true">{emoji}</span>
      <span className="text-sm font-semibold" style={{ color: 'var(--text-primary)' }}>
        {label}
      </span>
      {hint && (
        <span className="text-xs" style={{ color: 'var(--text-secondary)' }}>
          {hint}
        </span>
      )}
    </button>
  );
}

/**
 * CreatePlan — AI itinerary creation wizard (Golden Hour booking flow).
 * @returns {JSX.Element}
 */
export default function CreatePlan() {
  const navigate = useNavigate();
  const { generateItinerary, createPlan } = usePlans();

  const [step, setStep] = useState(1);

  // Controlled form state for the two input steps.
  const [form, setForm] = useState({
    destination: '',
    country: '',
    duration: '',
    startDate: '',
    budget: '',
    budgetType: 'moderate',
    travelStyle: 'adventure',
    companions: 'solo',
    interests: '',
  });
  const [errors, setErrors] = useState({});

  // Local UI-only state.
  const [destFocused, setDestFocused] = useState(false);
  const [interestDraft, setInterestDraft] = useState('');

  // Generation + save state.
  const [generating, setGenerating] = useState(false);
  const [saving, setSaving] = useState(false);
  const [itinerary, setItinerary] = useState(null);

  // Preview-step editable fields.
  const [title, setTitle] = useState('');
  const [isPublic, setIsPublic] = useState(false);

  /** Update a single field and clear its pending error. */
  const setField = useCallback((name, value) => {
    setForm((prev) => ({ ...prev, [name]: value }));
    setErrors((prev) => (prev[name] ? { ...prev, [name]: undefined } : prev));
  }, []);

  // ---- Duration stepper -----------------------------------------------------
  const durationNum = Number(form.duration) || 0;
  const nights = Math.max(0, durationNum - 1);

  /** Increment / decrement the duration, clamped to the 1–30 valid range. */
  const stepDuration = useCallback(
    (delta) => {
      const current = Number(form.duration);
      const base = Number.isFinite(current) && current > 0 ? current : 0;
      const next = Math.min(30, Math.max(1, base + delta));
      setField('duration', String(next));
    },
    [form.duration, setField],
  );

  // ---- Interest tags --------------------------------------------------------
  const interestTags = useMemo(() => splitInterests(form.interests), [form.interests]);

  /** Add one or more comma-separated interests, de-duplicated (case-insensitive). */
  const addInterest = useCallback(
    (raw) => {
      const parts = splitInterests(raw);
      if (parts.length === 0) {
        setInterestDraft('');
        return;
      }
      const existing = splitInterests(form.interests);
      const merged = [...existing];
      parts.forEach((p) => {
        if (!merged.some((t) => t.toLowerCase() === p.toLowerCase())) merged.push(p);
      });
      setField('interests', merged.join(', '));
      setInterestDraft('');
    },
    [form.interests, setField],
  );

  /** Remove a single interest tag. */
  const removeInterest = useCallback(
    (tag) => {
      const remaining = splitInterests(form.interests).filter((t) => t !== tag);
      setField('interests', remaining.join(', '));
    },
    [form.interests, setField],
  );

  /** Handle Enter / comma to commit the current interest draft. */
  const onInterestKeyDown = useCallback(
    (event) => {
      if (event.key === 'Enter' || event.key === ',') {
        event.preventDefault();
        addInterest(interestDraft);
      } else if (event.key === 'Backspace' && interestDraft === '' && interestTags.length > 0) {
        removeInterest(interestTags[interestTags.length - 1]);
      }
    },
    [addInterest, removeInterest, interestDraft, interestTags],
  );

  /** Validate the fields belonging to a given step; returns an errors map. */
  const validateStep = useCallback(
    (target) => {
      const next = {};
      if (target === 1) {
        if (!form.destination.trim()) {
          next.destination = 'Destination is required';
        }
        const duration = Number(form.duration);
        if (!form.duration.toString().trim()) {
          next.duration = 'Duration is required';
        } else if (!Number.isInteger(duration) || duration < 1 || duration > 30) {
          next.duration = 'Enter a whole number of days between 1 and 30';
        }
      }
      if (target === 2) {
        if (form.budget !== '' && Number(form.budget) < 0) {
          next.budget = 'Budget cannot be negative';
        }
      }
      return next;
    },
    [form],
  );

  /** Advance to the next step if the current one validates. */
  const goNext = useCallback(() => {
    const stepErrors = validateStep(step);
    if (Object.keys(stepErrors).length > 0) {
      setErrors(stepErrors);
      toast.error('Please fix the highlighted fields before continuing.');
      return;
    }
    setErrors({});
    setStep((s) => Math.min(s + 1, STEPS.length));
  }, [step, validateStep]);

  /** Step back one step (never below 1). */
  const goBack = useCallback(() => {
    setErrors({});
    setStep((s) => Math.max(s - 1, 1));
  }, []);

  /** Build the request payload sent to the AI generate endpoint. */
  const buildParams = useCallback(
    () => ({
      destination: form.destination.trim(),
      country: form.country.trim(),
      duration: Number(form.duration),
      budget: form.budget === '' ? undefined : Number(form.budget),
      budgetType: form.budgetType,
      travelStyle: form.travelStyle,
      companions: form.companions,
      startDate: form.startDate || undefined,
      interests: form.interests.trim(),
    }),
    [form],
  );

  /** Call the AI service, then advance to the preview step on success. */
  const handleGenerate = useCallback(async () => {
    // Re-validate both input steps defensively before spending a request.
    const combined = { ...validateStep(1), ...validateStep(2) };
    if (Object.keys(combined).length > 0) {
      setErrors(combined);
      toast.error('Some trip details are missing. Please review the earlier steps.');
      setStep(1);
      return;
    }

    setGenerating(true);
    try {
      const result = await generateItinerary(buildParams());
      setItinerary(result);
      setTitle(`${Number(form.duration)}-day trip to ${form.destination.trim()}`);
      setStep(4);
      toast.success('Your itinerary is ready!');
    } catch (err) {
      toast.error(err.response?.data?.message || 'We could not generate your itinerary. Please try again.');
    } finally {
      setGenerating(false);
    }
  }, [buildParams, generateItinerary, form.duration, form.destination, validateStep]);

  /** Persist the generated itinerary as a new plan, then route to it. */
  const handleSave = useCallback(async () => {
    if (!itinerary) return;
    if (!title.trim()) {
      toast.error('Please give your plan a title.');
      return;
    }

    setSaving(true);
    try {
      const params = buildParams();
      const payload = {
        title: title.trim(),
        destination: params.destination,
        country: params.country,
        duration: params.duration,
        startDate: params.startDate,
        budget: params.budget,
        budgetType: params.budgetType,
        travelStyle: params.travelStyle,
        companions: params.companions,
        description: itinerary.overview,
        itinerary: itinerary.itinerary,
        packingList: itinerary.packingList,
        cuisines: itinerary.cuisine,
        highlights: itinerary.highlights,
        aiGenerated: true,
        isPublic,
      };

      const saved = await createPlan(payload);
      toast.success('Plan saved!');
      navigate(`/plan/${saved.id}`);
    } catch (err) {
      toast.error(err.response?.data?.message || 'We could not save your plan. Please try again.');
    } finally {
      setSaving(false);
    }
  }, [buildParams, createPlan, isPublic, itinerary, navigate, title]);

  const busy = generating || saving;

  return (
    <main className="section-container py-10">
      <header className="mb-8">
        <h1 className="text-3xl font-extrabold sm:text-4xl" style={{ color: 'var(--text-primary)' }}>
          Plan your <span className="gradient-text">next adventure</span>
        </h1>
        <p className="mt-1 text-sm" style={{ color: 'var(--text-secondary)' }}>
          Share a few details and let WanderAI craft a complete day-by-day itinerary.
        </p>
      </header>

      {/* Progress indicator — warm golden-hour step trail */}
      <ol className="mb-8 flex items-center gap-2 sm:gap-4" aria-label="Progress">
        {STEPS.map((s, index) => {
          const state = step > s.id ? 'done' : step === s.id ? 'active' : 'todo';
          return (
            <li key={s.id} className="flex flex-1 items-center gap-2 sm:gap-4">
              <div className="flex items-center gap-2">
                <span
                  aria-current={state === 'active' ? 'step' : undefined}
                  className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-sm font-semibold transition-all"
                  style={{
                    color: state === 'todo' ? 'var(--text-secondary)' : '#0f172a',
                    backgroundImage:
                      state === 'todo'
                        ? 'none'
                        : 'linear-gradient(135deg, var(--sunset-orange), var(--sunset-amber))',
                    backgroundColor: state === 'todo' ? 'rgba(255,255,255,0.06)' : undefined,
                    border: state === 'active' ? '2px solid var(--sunset-amber)' : '1px solid var(--border-glass)',
                    boxShadow: state === 'active' ? '0 0 0 3px rgba(249,115,22,0.25)' : 'none',
                  }}
                >
                  {state === 'done' ? <Check size={16} aria-hidden="true" /> : s.id}
                </span>
                <span
                  className="hidden text-sm font-medium sm:inline"
                  style={{ color: state === 'active' ? 'var(--text-primary)' : 'var(--text-secondary)' }}
                >
                  {s.label}
                </span>
              </div>
              {index < STEPS.length - 1 && (
                <span
                  className="h-0.5 flex-1 rounded-full"
                  style={{
                    backgroundImage:
                      step > s.id ? 'linear-gradient(90deg, var(--sunset-orange), var(--sunset-amber))' : 'none',
                    backgroundColor: step > s.id ? undefined : 'var(--border-glass)',
                  }}
                  aria-hidden="true"
                />
              )}
            </li>
          );
        })}
      </ol>

      <AnimatePresence mode="wait">
        {/* STEP 1 — Trip basics ------------------------------------------- */}
        {step === 1 && (
          <motion.section
            key="step-1"
            variants={stepVariants}
            initial="enter"
            animate="center"
            exit="exit"
            transition={{ duration: 0.3, ease: 'easeOut' }}
            className="glass-card p-6 sm:p-10"
            aria-label="Trip basics"
          >
            <div className="mx-auto max-w-2xl text-center">
              <h2 className="text-2xl font-extrabold sm:text-3xl" style={{ color: 'var(--text-primary)' }}>
                <span aria-hidden="true">✈ </span>
                Where does your <span className="gradient-text">story begin?</span>
              </h2>
              <p className="mt-2 text-sm" style={{ color: 'var(--text-secondary)' }}>
                Pick a dream destination — we'll take it from there.
              </p>

              {/* Prominent destination input with animated warm underline */}
              <div className="relative mx-auto mt-8 max-w-xl">
                <label htmlFor="destination" className="sr-only">
                  Destination
                </label>
                <input
                  id="destination"
                  type="text"
                  className="w-full border-b-2 bg-transparent pb-2 text-center text-2xl font-bold outline-none transition-colors sm:text-3xl"
                  placeholder="Paris, Tokyo, Goa, Bali..."
                  value={form.destination}
                  onChange={(e) => setField('destination', e.target.value)}
                  onFocus={() => setDestFocused(true)}
                  onBlur={() => setDestFocused(false)}
                  aria-invalid={errors.destination ? 'true' : 'false'}
                  aria-describedby={errors.destination ? 'destination-error' : undefined}
                  style={{
                    color: 'var(--text-primary)',
                    borderColor: destFocused ? 'var(--sunset-orange)' : 'var(--border-glass)',
                  }}
                />
                <motion.span
                  className="absolute -bottom-0.5 left-1/2 h-0.5 -translate-x-1/2 rounded-full"
                  style={{ backgroundImage: 'linear-gradient(90deg, var(--sunset-orange), var(--sunset-amber))' }}
                  initial={false}
                  animate={{ width: destFocused ? '100%' : '0%' }}
                  transition={{ duration: 0.3, ease: 'easeOut' }}
                  aria-hidden="true"
                />
              </div>
              {errors.destination && (
                <p id="destination-error" role="alert" className="mt-2 text-sm text-red-400">
                  {errors.destination}
                </p>
              )}

              {/* Popular destination quick-select pills */}
              <div className="mt-6">
                <p className="mb-3 text-xs font-semibold uppercase tracking-wide" style={{ color: 'var(--text-secondary)' }}>
                  Popular destinations
                </p>
                <div className="flex flex-wrap justify-center gap-2">
                  {POPULAR_DESTINATIONS.map((d) => {
                    const active = form.destination.trim().toLowerCase() === d.name.toLowerCase();
                    return (
                      <button
                        key={d.name}
                        type="button"
                        onClick={() => setField('destination', d.name)}
                        aria-pressed={active}
                        className="inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-sm font-medium transition-transform hover:-translate-y-0.5"
                        style={{
                          backgroundColor: active ? 'rgba(249,115,22,0.18)' : 'rgba(28,10,0,0.55)',
                          border: active ? '1px solid var(--sunset-orange)' : '1px solid var(--border-glass)',
                          color: 'var(--text-primary)',
                        }}
                      >
                        <img
                          src={DESTINATION_IMAGES[d.name]}
                          alt=""
                          loading="lazy"
                          aria-hidden="true"
                          className="h-8 w-8 rounded-full object-cover"
                          onError={(e) => {
                            e.currentTarget.style.display = 'none';
                          }}
                        />
                        <span aria-hidden="true">{d.emoji}</span>
                        {d.name}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Visual duration stepper */}
            <div className="mx-auto mt-10 max-w-xl">
              <p className="mb-3 text-center text-sm font-medium" style={{ color: 'var(--text-primary)' }}>
                How many days?
                <span aria-hidden="true" style={{ color: 'var(--sunset-amber)' }}> *</span>
              </p>
              <div className="flex items-center justify-center gap-6">
                <button
                  type="button"
                  onClick={() => stepDuration(-1)}
                  disabled={durationNum <= 1}
                  aria-label="Decrease duration by one day"
                  className="flex h-12 w-12 items-center justify-center rounded-full transition-transform hover:enabled:-translate-y-0.5 disabled:cursor-not-allowed disabled:opacity-40"
                  style={{ border: '1px solid var(--border-glass)', color: 'var(--sunset-orange)', backgroundColor: 'rgba(28,10,0,0.55)' }}
                >
                  <Minus size={22} aria-hidden="true" />
                </button>

                <div className="flex min-w-[8rem] flex-col items-center">
                  <div className="flex items-baseline gap-2">
                    <input
                      id="duration"
                      type="number"
                      min={1}
                      max={30}
                      step={1}
                      inputMode="numeric"
                      className="w-20 bg-transparent text-center text-5xl font-extrabold leading-none outline-none"
                      placeholder="—"
                      value={form.duration}
                      onChange={(e) => setField('duration', e.target.value)}
                      aria-invalid={errors.duration ? 'true' : 'false'}
                      aria-describedby={errors.duration ? 'duration-error' : undefined}
                      aria-label="Duration in days"
                      style={{ color: 'var(--text-primary)' }}
                    />
                    <span className="text-lg font-semibold" style={{ color: 'var(--text-secondary)' }}>
                      {durationNum === 1 ? 'Day' : 'Days'}
                    </span>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => stepDuration(1)}
                  disabled={durationNum >= 30}
                  aria-label="Increase duration by one day"
                  className="flex h-12 w-12 items-center justify-center rounded-full transition-transform hover:enabled:-translate-y-0.5 disabled:cursor-not-allowed disabled:opacity-40"
                  style={{ border: '1px solid var(--border-glass)', color: 'var(--sunset-orange)', backgroundColor: 'rgba(28,10,0,0.55)' }}
                >
                  <Plus size={22} aria-hidden="true" />
                </button>
              </div>
              <p className="mt-3 text-center text-sm" style={{ color: 'var(--text-warm)' }}>
                {durationNum > 0
                  ? `That's ${nights} ${nights === 1 ? 'night' : 'nights'} away from home 🌙`
                  : 'Pick a length between 1 and 30 days.'}
              </p>
              {errors.duration && (
                <p id="duration-error" role="alert" className="mt-2 text-center text-sm text-red-400">
                  {errors.duration}
                </p>
              )}
            </div>

            {/* Country + start date */}
            <div className="mx-auto mt-10 grid max-w-2xl grid-cols-1 gap-5 sm:grid-cols-2">
              <Field id="country" label="Country" icon={Globe2}>
                <input
                  id="country"
                  type="text"
                  className="input-field pl-10"
                  placeholder="e.g. France"
                  value={form.country}
                  onChange={(e) => setField('country', e.target.value)}
                />
              </Field>

              <Field id="startDate" label="Start date" icon={Calendar}>
                <input
                  id="startDate"
                  type="date"
                  className="input-field pl-10"
                  value={form.startDate}
                  onChange={(e) => setField('startDate', e.target.value)}
                />
              </Field>
            </div>
          </motion.section>
        )}

        {/* STEP 2 — Preferences ------------------------------------------- */}
        {step === 2 && (
          <motion.section
            key="step-2"
            variants={stepVariants}
            initial="enter"
            animate="center"
            exit="exit"
            transition={{ duration: 0.3, ease: 'easeOut' }}
            className="glass-card p-6 sm:p-8"
            aria-label="Preferences"
          >
            <div className="mb-6 text-center">
              <h2 className="text-2xl font-extrabold sm:text-3xl" style={{ color: 'var(--text-primary)' }}>
                <span aria-hidden="true">🎒 </span>
                How do you like to <span className="gradient-text">travel?</span>
              </h2>
              <p className="mt-2 text-sm" style={{ color: 'var(--text-secondary)' }}>
                Set the vibe and we'll match the plan to it.
              </p>
            </div>

            {/* Budget style — luggage-tag cards */}
            <fieldset>
              <legend className="mb-3 text-sm font-semibold" style={{ color: 'var(--text-primary)' }}>
                Budget style
              </legend>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                {BUDGET_TYPES.map((o) => (
                  <ChoiceCard
                    key={o.value}
                    selected={form.budgetType === o.value}
                    emoji={o.emoji}
                    label={o.label}
                    hint={o.hint}
                    onSelect={() => setField('budgetType', o.value)}
                    ariaLabel={`Budget style: ${o.label}`}
                  />
                ))}
              </div>
            </fieldset>

            {/* Budget amount + travel style */}
            <div className="mt-6 grid grid-cols-1 gap-6 sm:grid-cols-2">
              <Field
                id="budget"
                label="Budget (INR)"
                icon={Wallet}
                error={errors.budget}
                hint="Optional total budget."
              >
                <input
                  id="budget"
                  type="number"
                  min={0}
                  step={100}
                  className="input-field pl-10"
                  placeholder="e.g. 50000"
                  value={form.budget}
                  onChange={(e) => setField('budget', e.target.value)}
                  aria-invalid={errors.budget ? 'true' : 'false'}
                  aria-describedby={errors.budget ? 'budget-error' : undefined}
                />
              </Field>

              <div>
                <p className="mb-1.5 text-sm font-medium" style={{ color: 'var(--text-primary)' }}>
                  Companions
                </p>
                <div className="grid grid-cols-2 gap-2">
                  {COMPANIONS.map((o) => (
                    <ChoiceCard
                      key={o.value}
                      selected={form.companions === o.value}
                      emoji={o.emoji}
                      label={o.label}
                      onSelect={() => setField('companions', o.value)}
                      ariaLabel={`Companions: ${o.label}`}
                    />
                  ))}
                </div>
              </div>
            </div>

            {/* Travel style cards */}
            <fieldset className="mt-6">
              <legend className="mb-3 text-sm font-semibold" style={{ color: 'var(--text-primary)' }}>
                Travel style
              </legend>
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                {TRAVEL_STYLES.map((o) => (
                  <ChoiceCard
                    key={o.value}
                    selected={form.travelStyle === o.value}
                    emoji={o.emoji}
                    label={o.label}
                    onSelect={() => setField('travelStyle', o.value)}
                    ariaLabel={`Travel style: ${o.label}`}
                  />
                ))}
              </div>
            </fieldset>

            {/* Interests — evocative heading + tag input */}
            <div className="mt-8">
              <h3 className="text-xl font-bold" style={{ color: 'var(--text-primary)' }}>
                <span aria-hidden="true">🌟 </span>
                What makes your <span className="gradient-text">heart sing?</span>
              </h3>
              <p className="mt-1 text-sm" style={{ color: 'var(--text-secondary)' }}>
                Add a few interests — type and press Enter, or tap a suggestion.
              </p>

              <div
                className="mt-3 flex flex-wrap items-center gap-2 rounded-xl p-3"
                style={{ backgroundColor: 'rgba(28,10,0,0.7)', border: '1px solid var(--border-glass)' }}
              >
                {interestTags.map((tag) => (
                  <span
                    key={tag}
                    className="inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-sm font-medium"
                    style={{
                      backgroundColor: 'rgba(249,115,22,0.16)',
                      border: '1px solid var(--sunset-orange)',
                      color: 'var(--text-primary)',
                    }}
                  >
                    {tag}
                    <button
                      type="button"
                      onClick={() => removeInterest(tag)}
                      aria-label={`Remove ${tag}`}
                      className="inline-flex h-4 w-4 items-center justify-center rounded-full transition-colors hover:bg-black/20"
                      style={{ color: 'var(--sunset-amber)' }}
                    >
                      <X size={12} aria-hidden="true" />
                    </button>
                  </span>
                ))}
                <input
                  id="interests"
                  type="text"
                  className="min-w-[8rem] flex-1 bg-transparent px-1 py-1 text-sm outline-none"
                  placeholder={interestTags.length === 0 ? 'e.g. temples, street food, hiking' : 'Add another…'}
                  value={interestDraft}
                  onChange={(e) => setInterestDraft(e.target.value)}
                  onKeyDown={onInterestKeyDown}
                  onBlur={() => addInterest(interestDraft)}
                  aria-label="Add an interest"
                  style={{ color: 'var(--text-primary)' }}
                />
              </div>

              {/* Suggested interest chips */}
              <div className="mt-3 flex flex-wrap gap-2">
                {SUGGESTED_INTERESTS.map((s) => {
                  const already = interestTags.some((t) => t.toLowerCase() === s.toLowerCase());
                  return (
                    <button
                      key={s}
                      type="button"
                      onClick={() => addInterest(s)}
                      disabled={already}
                      className="inline-flex items-center gap-1 rounded-full px-3 py-1 text-xs font-medium transition-transform hover:enabled:-translate-y-0.5 disabled:opacity-40"
                      style={{
                        backgroundColor: 'rgba(251,191,36,0.12)',
                        border: '1px solid var(--border-glass)',
                        color: 'var(--text-warm)',
                      }}
                    >
                      <Plus size={12} aria-hidden="true" />
                      {s}
                    </button>
                  );
                })}
              </div>
            </div>
          </motion.section>
        )}

        {/* STEP 3 — Generate ---------------------------------------------- */}
        {step === 3 && (
          <motion.section
            key="step-3"
            variants={stepVariants}
            initial="enter"
            animate="center"
            exit="exit"
            transition={{ duration: 0.3, ease: 'easeOut' }}
            className="glass-card p-6 sm:p-10"
            aria-label="Generate itinerary"
          >
            <div className="flex flex-col items-center gap-5 text-center">
              <span
                className="flex h-16 w-16 items-center justify-center rounded-2xl"
                style={{ backgroundImage: 'linear-gradient(135deg, var(--sunset-orange), var(--sunset-amber))' }}
                aria-hidden="true"
              >
                <Sparkles size={30} color="#0f172a" />
              </span>
              <h2 className="text-2xl font-extrabold sm:text-3xl" style={{ color: 'var(--text-primary)' }}>
                Ready to plan <span className="gradient-text">{form.destination.trim() || 'your trip'}</span>?
              </h2>
              <p className="max-w-md text-sm" style={{ color: 'var(--text-secondary)' }}>
                We'll craft a {Number(form.duration) || ''}-day {form.travelStyle} itinerary tailored to you.
                This usually takes a few seconds.
              </p>
              <button
                type="button"
                onClick={handleGenerate}
                className="btn-primary"
                disabled={busy}
                aria-busy={generating}
              >
                <Sparkles size={18} aria-hidden="true" />
                Generate Itinerary
              </button>
            </div>
          </motion.section>
        )}

        {/* STEP 4 — Preview & save ---------------------------------------- */}
        {step === 4 && itinerary && (
          <motion.section
            key="step-4"
            variants={stepVariants}
            initial="enter"
            animate="center"
            exit="exit"
            transition={{ duration: 0.3, ease: 'easeOut' }}
            className="space-y-6"
            aria-label="Review and save"
          >
            <ItineraryPreview itinerary={itinerary} />

            {/* Save controls */}
            <section className="glass-card p-5 sm:p-6">
              <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 sm:items-end">
                <Field id="title" label="Plan title" required>
                  <input
                    id="title"
                    type="text"
                    className="input-field"
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder="Name your plan"
                  />
                </Field>

                <label
                  htmlFor="isPublic"
                  className="flex cursor-pointer items-center gap-3 rounded-xl px-3 py-2.5"
                  style={{ backgroundColor: 'rgba(28,10,0,0.55)', border: '1px solid var(--border-glass)' }}
                >
                  <input
                    id="isPublic"
                    type="checkbox"
                    className="h-5 w-5 rounded accent-orange-500"
                    checked={isPublic}
                    onChange={(e) => setIsPublic(e.target.checked)}
                  />
                  <span className="text-sm" style={{ color: 'var(--text-primary)' }}>
                    Make this plan public in the community
                  </span>
                </label>
              </div>
            </section>
          </motion.section>
        )}
      </AnimatePresence>

      {/* Wizard navigation */}
      <div className="mt-8 flex items-center justify-between gap-4">
        <button
          type="button"
          onClick={goBack}
          className="btn-ghost"
          disabled={step === 1 || busy}
          aria-label="Go to previous step"
        >
          <ArrowLeft size={18} aria-hidden="true" />
          Back
        </button>

        {step < 3 && (
          <button type="button" onClick={goNext} className="btn-primary" aria-label="Go to next step">
            Next
            <ArrowRight size={18} aria-hidden="true" />
          </button>
        )}

        {step === 3 && (
          <button type="button" onClick={handleGenerate} className="btn-primary" disabled={busy} aria-busy={generating}>
            <Sparkles size={18} aria-hidden="true" />
            Generate Itinerary
          </button>
        )}

        {step === 4 && (
          <button type="button" onClick={handleSave} className="btn-primary" disabled={busy} aria-busy={saving}>
            {saving ? (
              <>
                <Loader2 size={18} className="animate-spin" aria-hidden="true" />
                Saving…
              </>
            ) : (
              <>
                <Save size={18} aria-hidden="true" />
                Save Plan
              </>
            )}
          </button>
        )}
      </div>

      {/* Full-bleed AI loading experience (only while generating) */}
      <AnimatePresence>
        {generating && <AiLoadingScreen destination={form.destination} />}
      </AnimatePresence>
    </main>
  );
}

/**
 * Full-bleed, cinematic loading screen shown while the AI works. An airplane
 * flies across a dashed flight path over an animated sunset gradient while warm
 * status messages rotate and an orange progress bar fills.
 * @param {{ destination: string }} props
 * @returns {JSX.Element}
 */
function AiLoadingScreen({ destination }) {
  const place = destination?.trim() || 'your destination';

  const messages = useMemo(
    () => [
      `🌍 Exploring hidden gems in ${place}…`,
      '🗺️ Crafting your perfect route…',
      '🍜 Discovering local cuisine picks…',
      '☀️ Checking the best times to visit…',
      '✨ Your adventure is almost ready…',
    ],
    [place],
  );

  const [index, setIndex] = useState(0);
  const [progress, setProgress] = useState(10);

  // Rotate the status messages roughly every two seconds.
  useEffect(() => {
    const timer = setInterval(() => {
      setIndex((i) => (i + 1) % messages.length);
    }, 2000);
    return () => clearInterval(timer);
  }, [messages.length]);

  // Ease the progress bar toward (but never quite reaching) completion.
  useEffect(() => {
    const timer = setInterval(() => {
      setProgress((p) => (p >= 95 ? 95 : Math.min(95, p + Math.random() * 10 + 3)));
    }, 650);
    return () => clearInterval(timer);
  }, []);

  return (
    <motion.div
      className="animate-sunset-shift fixed inset-0 z-50 flex flex-col items-center justify-center overflow-hidden px-6"
      style={{
        backgroundImage:
          'linear-gradient(120deg, #0f172a 0%, #7c2d12 22%, #f97316 45%, #fb923c 60%, #f43f5e 80%, #0f172a 100%)',
      }}
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.4 }}
      role="status"
      aria-live="polite"
      aria-label="Generating your itinerary"
    >
      {/* Airplane + dashed flight path */}
      <div className="relative mb-12 h-24 w-full">
        <div
          className="absolute left-0 right-0 top-1/2 -translate-y-1/2 border-t-2 border-dashed"
          style={{ borderColor: 'rgba(255,255,255,0.45)' }}
          aria-hidden="true"
        />
        <div className="animate-plane-fly absolute left-0 top-1/2 -translate-y-1/2" aria-hidden="true">
          <span
            className="flex h-14 w-14 items-center justify-center rounded-full"
            style={{
              backgroundColor: 'rgba(255,255,255,0.2)',
              backdropFilter: 'blur(4px)',
              WebkitBackdropFilter: 'blur(4px)',
            }}
          >
            <Plane size={30} color="#ffffff" />
          </span>
        </div>
      </div>

      <h2 className="text-center text-2xl font-extrabold text-white drop-shadow sm:text-3xl">
        Planning your journey to {place}
      </h2>

      <div className="mt-4 h-8">
        <AnimatePresence mode="wait">
          <motion.p
            key={index}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            transition={{ duration: 0.4 }}
            className="text-center text-base font-medium text-white/95"
          >
            {messages[index]}
          </motion.p>
        </AnimatePresence>
      </div>

      {/* Orange progress bar */}
      <div
        className="mt-8 h-2.5 w-full max-w-md overflow-hidden rounded-full"
        style={{ backgroundColor: 'rgba(255,255,255,0.22)' }}
        role="progressbar"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={Math.round(progress)}
      >
        <motion.div
          className="h-full rounded-full"
          style={{ backgroundImage: 'linear-gradient(90deg, var(--sunset-orange), var(--sunset-amber))' }}
          animate={{ width: `${progress}%` }}
          transition={{ ease: 'easeOut', duration: 0.6 }}
        />
      </div>

      <p className="mt-8 text-sm font-medium text-white/85">Powered by ✨ Google Gemini AI</p>
    </motion.div>
  );
}

/**
 * Renders the full generated itinerary object for review.
 * @param {{ itinerary: object }} props
 * @returns {JSX.Element}
 */
function ItineraryPreview({ itinerary }) {
  const {
    overview,
    highlights,
    bestTimeToVisit,
    localLanguage,
    currency,
    itinerary: days,
    cuisine,
    packingList,
    budgetBreakdown,
    travelTips,
    emergencyContacts,
  } = itinerary;

  const packingGroups = useMemo(
    () =>
      [
        ['Essentials', packingList?.essentials],
        ['Clothing', packingList?.clothing],
        ['Electronics', packingList?.electronics],
        ['Documents', packingList?.documents],
      ].filter(([, items]) => Array.isArray(items) && items.length > 0),
    [packingList],
  );

  const budgetEntries = useMemo(
    () => (budgetBreakdown && typeof budgetBreakdown === 'object' ? Object.entries(budgetBreakdown) : []),
    [budgetBreakdown],
  );

  return (
    <div className="space-y-6">
      {/* Overview + quick facts */}
      {(overview || bestTimeToVisit || localLanguage || currency) && (
        <PreviewSection title="Overview" icon={Compass}>
          {overview && (
            <p className="text-sm leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
              {overview}
            </p>
          )}
          <div className="mt-4 flex flex-wrap gap-2">
            {bestTimeToVisit && <Chip label={`Best time: ${bestTimeToVisit}`} />}
            {localLanguage && <Chip label={`Language: ${localLanguage}`} />}
            {currency && <Chip label={`Currency: ${currency}`} />}
          </div>
        </PreviewSection>
      )}

      {/* Highlights */}
      {Array.isArray(highlights) && highlights.length > 0 && (
        <PreviewSection title="Highlights" icon={Sparkles}>
          <div className="flex flex-wrap gap-2">
            {highlights.map((h, i) => (
              <Chip key={`${h}-${i}`} label={h} />
            ))}
          </div>
        </PreviewSection>
      )}

      {/* Day-by-day itinerary */}
      {Array.isArray(days) && days.length > 0 && (
        <PreviewSection title="Day-by-day plan" icon={Calendar}>
          <div className="space-y-4">
            {days.map((day, i) => (
              <article
                key={day?.day ?? i}
                className="rounded-xl p-4"
                style={{ backgroundColor: 'rgba(28,10,0,0.45)', border: '1px solid var(--border-glass)' }}
              >
                <header className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
                  <h4 className="font-semibold" style={{ color: 'var(--text-primary)' }}>
                    <span className="gradient-text">Day {day?.day ?? i + 1}</span>
                    {day?.title ? ` — ${day.title}` : ''}
                  </h4>
                  {day?.theme && (
                    <span className="text-xs uppercase tracking-wide" style={{ color: 'var(--sunset-amber)' }}>
                      {day.theme}
                    </span>
                  )}
                </header>

                <div className="space-y-2">
                  <TimeSlot icon={Sunrise} label="Morning" text={day?.morning} accent={MORNING_ACCENT} />
                  <TimeSlot icon={Sun} label="Afternoon" text={day?.afternoon} accent={AFTERNOON_ACCENT} />
                  <TimeSlot icon={Sunset} label="Evening" text={day?.evening} accent={EVENING_ACCENT} />
                </div>

                <div className="mt-3 flex flex-wrap gap-2">
                  {day?.accommodation && <Chip label={`Stay: ${day.accommodation}`} />}
                  {day?.estimatedDailyBudget != null && (
                    <Chip label={`Daily budget: ${formatCurrency(day.estimatedDailyBudget)}`} />
                  )}
                </div>
              </article>
            ))}
          </div>
        </PreviewSection>
      )}

      {/* Cuisine */}
      {Array.isArray(cuisine) && cuisine.length > 0 && (
        <PreviewSection title="Local cuisine" icon={Utensils}>
          <div className="flex flex-wrap gap-2">
            {cuisine.map((c, i) => (
              <Chip key={`${c}-${i}`} label={c} />
            ))}
          </div>
        </PreviewSection>
      )}

      {/* Packing list */}
      {packingGroups.length > 0 && (
        <PreviewSection title="Packing list" icon={Check}>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            {packingGroups.map(([group, items]) => (
              <div key={group}>
                <p className="mb-2 text-sm font-semibold" style={{ color: 'var(--text-primary)' }}>
                  {group}
                </p>
                <ul className="space-y-1">
                  {items.map((item, i) => (
                    <li key={`${item}-${i}`} className="flex items-start gap-2 text-sm" style={{ color: 'var(--text-secondary)' }}>
                      <Check size={14} className="mt-0.5 shrink-0" style={{ color: 'var(--sunset-orange)' }} aria-hidden="true" />
                      {item}
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </PreviewSection>
      )}

      {/* Budget breakdown */}
      {budgetEntries.length > 0 && (
        <PreviewSection title="Budget breakdown" icon={Wallet}>
          <dl className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            {budgetEntries.map(([key, value]) => (
              <div
                key={key}
                className="flex items-center justify-between rounded-lg px-3 py-2"
                style={{ backgroundColor: 'rgba(28,10,0,0.45)' }}
              >
                <dt className="text-sm capitalize" style={{ color: 'var(--text-secondary)' }}>
                  {key}
                </dt>
                <dd className="text-sm font-medium" style={{ color: 'var(--text-primary)' }}>
                  {typeof value === 'number' ? formatCurrency(value) : String(value)}
                </dd>
              </div>
            ))}
          </dl>
        </PreviewSection>
      )}

      {/* Travel tips */}
      {Array.isArray(travelTips) && travelTips.length > 0 && (
        <PreviewSection title="Travel tips" icon={Sparkles}>
          <ul className="space-y-2">
            {travelTips.map((tip, i) => (
              <li key={`${tip}-${i}`} className="flex items-start gap-2 text-sm" style={{ color: 'var(--text-secondary)' }}>
                <Check size={14} className="mt-0.5 shrink-0" style={{ color: 'var(--sunset-orange)' }} aria-hidden="true" />
                {tip}
              </li>
            ))}
          </ul>
        </PreviewSection>
      )}

      {/* Emergency contacts */}
      {Array.isArray(emergencyContacts) && emergencyContacts.length > 0 && (
        <PreviewSection title="Emergency contacts" icon={Users}>
          <ul className="space-y-1">
            {emergencyContacts.map((contact, i) => (
              <li key={i} className="text-sm" style={{ color: 'var(--text-secondary)' }}>
                {typeof contact === 'string'
                  ? contact
                  : `${contact?.name ?? 'Contact'}: ${contact?.number ?? ''}`}
              </li>
            ))}
          </ul>
        </PreviewSection>
      )}
    </div>
  );
}

/**
 * A single labeled time-of-day activity row with a distinct warm accent
 * (amber morning / cyan afternoon / orange evening), mirroring PlanDetail.
 * @param {{ icon: React.ComponentType, label: string, text: string, accent: string }} props
 */
function TimeSlot({ icon: Icon, label, text, accent }) {
  if (!text) return null;
  return (
    <div
      className="flex items-start gap-3 rounded-xl p-3"
      style={{ backgroundColor: `${accent}14`, border: `1px solid ${accent}33` }}
    >
      <span
        className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg"
        style={{ backgroundColor: `${accent}26` }}
        aria-hidden="true"
      >
        <Icon size={16} style={{ color: accent }} />
      </span>
      <div className="min-w-0">
        <p className="text-xs font-semibold uppercase tracking-wide" style={{ color: accent }}>
          {label}
        </p>
        <p className="text-sm" style={{ color: 'var(--text-secondary)' }}>
          {text}
        </p>
      </div>
    </div>
  );
}

/** A compact rounded chip/tag (warm amber tint). */
function Chip({ label }) {
  return (
    <span
      className="inline-flex items-center rounded-full px-3 py-1 text-xs font-medium"
      style={{
        backgroundColor: 'rgba(251,191,36,0.14)',
        border: '1px solid var(--border-glass)',
        color: 'var(--text-warm)',
      }}
    >
      {label}
    </span>
  );
}
