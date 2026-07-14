/**
 * WanderAI — Register page ("Golden Hour Travel" split-screen redesign)
 *
 * A full-screen, split-screen account-creation experience. The outer container
 * paints an animated warm sunset gradient (`.animate-sunset-shift`) that slowly
 * cycles through dawn → sunset → night tones. On large screens the layout splits
 * into two columns: an inspirational panel on the left (a rotating travel quote
 * and a destination mosaic, provided by the shared <AuthAside> component) and the
 * registration form on the right. On small screens the aside is hidden and the
 * form fills the width.
 *
 * The account-creation behaviour is unchanged from the original design. React Hook
 * Form manages field state and validation: name is required, email is required and
 * pattern-checked, password is required with an 8-character minimum, and
 * confirmPassword must match password (validated live via a `validate` rule).
 *
 * A live password-strength meter reacts as the user types, scoring the password as
 * weak / medium / strong based on length and character-class variety, and renders a
 * colored progress bar with an accessible status label.
 *
 * On success the AuthContext stores the created user; we show a success toast and
 * navigate to `/dashboard`. On failure we surface the backend message via an error
 * toast. Users already authenticated are redirected to `/dashboard`.
 *
 * Requirements: 9.1, 9.6, 9.7, 9.8
 *
 * Author: Virendra Singh <shekhawatvirendrasingh876@gmail.com>
 * Plan Smarter. Travel Better. Powered by AI.
 */

import { useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { motion } from 'framer-motion';
import toast from 'react-hot-toast';
import { GoogleLogin } from '@react-oauth/google';
import { Eye, EyeOff, Loader2, Lock, Mail, Plane, User, UserPlus } from 'lucide-react';
import useAuth from '../hooks/useAuth';
import AuthAside from '../components/AuthAside';

// Only render the Google button when the frontend has been configured with a
// Client ID; otherwise a half-configured button would just fail on click.
const GOOGLE_CLIENT_ID = import.meta.env.VITE_GOOGLE_CLIENT_ID;

// Standard, pragmatic email pattern shared with the backend validation intent.
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// Multi-stop warm gradient; combined with `.animate-sunset-shift` it slowly
// pans across dawn → sunset → night warm tones.
const SUNSET_BG = {
  backgroundImage: 'linear-gradient(135deg, #0f172a, #7c2d12, #f97316, #f43f5e, #1c0a00)',
};

/**
 * Score a password's strength from its length and character-class variety.
 * Returns a level plus display metadata used to render the strength meter.
 * @param {string} password
 * @returns {{ score: number, level: 'empty'|'weak'|'medium'|'strong', label: string, color: string, percent: number }}
 */
function scorePassword(password) {
  if (!password) {
    return { score: 0, level: 'empty', label: '', color: 'transparent', percent: 0 };
  }

  let score = 0;
  if (password.length >= 8) score += 1;
  if (password.length >= 12) score += 1;
  if (/[a-z]/.test(password) && /[A-Z]/.test(password)) score += 1;
  if (/\d/.test(password)) score += 1;
  if (/[^A-Za-z0-9]/.test(password)) score += 1;

  if (score <= 2) {
    return { score, level: 'weak', label: 'Weak', color: '#ef4444', percent: 33 };
  }
  if (score <= 3) {
    return { score, level: 'medium', label: 'Medium', color: '#f59e0b', percent: 66 };
  }
  return { score, level: 'strong', label: 'Strong', color: '#22c55e', percent: 100 };
}

/**
 * Register — account creation form with a live password-strength meter.
 * @returns {JSX.Element}
 */
export default function Register() {
  const { register: registerUser, googleLogin, isAuthenticated } = useAuth();
  const navigate = useNavigate();
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);

  const {
    register,
    handleSubmit,
    watch,
    formState: { errors, isSubmitting },
  } = useForm({ mode: 'onTouched' });

  // Watch the password so the strength meter updates on every keystroke.
  const passwordValue = watch('password', '');
  const strength = scorePassword(passwordValue);

  // Already signed in? Skip the form entirely.
  if (isAuthenticated) {
    return <Navigate to="/dashboard" replace />;
  }

  /**
   * Create the account, then route into the app.
   * @param {{ name: string, email: string, password: string }} values
   */
  const onSubmit = async (values) => {
    try {
      await registerUser(values.name, values.email, values.password);
      toast.success('Account created — welcome to WanderAI!');
      navigate('/dashboard', { replace: true });
    } catch (err) {
      toast.error(err.response?.data?.message || 'Registration failed');
    }
  };

  /**
   * Exchange a verified Google credential for a WanderAI session, then route
   * onward exactly like the standard registration flow.
   * @param {import('@react-oauth/google').CredentialResponse} credentialResponse
   */
  const onGoogleSuccess = async (credentialResponse) => {
    try {
      await googleLogin(credentialResponse.credential);
      toast.success('Account created — welcome to WanderAI!');
      navigate('/dashboard', { replace: true });
    } catch (err) {
      toast.error(err.response?.data?.message || 'Google sign-in failed');
    }
  };

  return (
    <main className="animate-sunset-shift grid min-h-screen grid-cols-1 lg:grid-cols-2" style={SUNSET_BG}>
      {/* Left: inspirational panel (large screens only). */}
      <aside className="hidden lg:flex">
        <AuthAside />
      </aside>

      {/* Right: registration form. */}
      <section className="flex items-center justify-center px-4 py-12">
        <motion.div
          initial={{ opacity: 0, y: 24 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, ease: 'easeOut' }}
          className="glass-card w-full max-w-md border border-orange-500/30 p-8 sm:p-10"
        >
          <div className="mb-8 text-center">
            <span className="mx-auto mb-5 flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-golden text-slate-900 shadow-lg">
              <Plane className="h-7 w-7" aria-hidden="true" />
            </span>
            <h1 className="text-3xl font-bold">
              <span className="gradient-text">Create your account</span>
            </h1>
            <p className="mt-2 text-sm" style={{ color: 'var(--text-muted)' }}>
              Start planning smarter, traveling better.
            </p>
          </div>

          <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-5">
            {/* Name ---------------------------------------------------------- */}
            <div>
              <label htmlFor="name" className="mb-1.5 block text-sm font-medium" style={{ color: 'var(--text-warm)' }}>
                Name
              </label>
              <div className="relative">
                <User
                  className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2"
                  style={{ color: 'var(--text-muted)' }}
                  aria-hidden="true"
                />
                <input
                  id="name"
                  type="text"
                  autoComplete="name"
                  placeholder="Your name"
                  className="input-field pl-10"
                  aria-invalid={errors.name ? 'true' : 'false'}
                  aria-describedby={errors.name ? 'name-error' : undefined}
                  {...register('name', { required: 'Name is required' })}
                />
              </div>
              {errors.name && (
                <p id="name-error" role="alert" className="mt-1.5 text-sm text-red-400">
                  {errors.name.message}
                </p>
              )}
            </div>

            {/* Email --------------------------------------------------------- */}
            <div>
              <label htmlFor="email" className="mb-1.5 block text-sm font-medium" style={{ color: 'var(--text-warm)' }}>
                Email
              </label>
              <div className="relative">
                <Mail
                  className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2"
                  style={{ color: 'var(--text-muted)' }}
                  aria-hidden="true"
                />
                <input
                  id="email"
                  type="email"
                  autoComplete="email"
                  placeholder="you@example.com"
                  className="input-field pl-10"
                  aria-invalid={errors.email ? 'true' : 'false'}
                  aria-describedby={errors.email ? 'email-error' : undefined}
                  {...register('email', {
                    required: 'Email is required',
                    pattern: {
                      value: EMAIL_PATTERN,
                      message: 'Enter a valid email address',
                    },
                  })}
                />
              </div>
              {errors.email && (
                <p id="email-error" role="alert" className="mt-1.5 text-sm text-red-400">
                  {errors.email.message}
                </p>
              )}
            </div>

            {/* Password ------------------------------------------------------ */}
            <div>
              <label htmlFor="password" className="mb-1.5 block text-sm font-medium" style={{ color: 'var(--text-warm)' }}>
                Password
              </label>
              <div className="relative">
                <Lock
                  className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2"
                  style={{ color: 'var(--text-muted)' }}
                  aria-hidden="true"
                />
                <input
                  id="password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="new-password"
                  placeholder="At least 8 characters"
                  className="input-field pl-10 pr-11"
                  aria-invalid={errors.password ? 'true' : 'false'}
                  aria-describedby={
                    errors.password ? 'password-error password-strength' : 'password-strength'
                  }
                  {...register('password', {
                    required: 'Password is required',
                    minLength: {
                      value: 8,
                      message: 'Password must be at least 8 characters',
                    },
                  })}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  className="absolute right-2 top-1/2 -translate-y-1/2 rounded-lg p-1.5 transition-colors hover:bg-white/5"
                  style={{ color: 'var(--text-muted)' }}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  aria-pressed={showPassword}
                >
                  {showPassword ? (
                    <EyeOff className="h-4 w-4" aria-hidden="true" />
                  ) : (
                    <Eye className="h-4 w-4" aria-hidden="true" />
                  )}
                </button>
              </div>

              {/* Live strength meter */}
              {passwordValue && (
                <div id="password-strength" className="mt-2" aria-live="polite">
                  <div
                    className="h-1.5 w-full overflow-hidden rounded-full"
                    style={{ backgroundColor: 'rgba(255,255,255,0.08)' }}
                    role="progressbar"
                    aria-valuemin={0}
                    aria-valuemax={100}
                    aria-valuenow={strength.percent}
                    aria-label="Password strength"
                  >
                    <div
                      className="h-full rounded-full transition-all duration-300"
                      style={{ width: `${strength.percent}%`, backgroundColor: strength.color }}
                    />
                  </div>
                  <p className="mt-1 text-xs font-medium" style={{ color: strength.color }}>
                    Password strength: {strength.label}
                  </p>
                </div>
              )}

              {errors.password && (
                <p id="password-error" role="alert" className="mt-1.5 text-sm text-red-400">
                  {errors.password.message}
                </p>
              )}
            </div>

            {/* Confirm password --------------------------------------------- */}
            <div>
              <label htmlFor="confirmPassword" className="mb-1.5 block text-sm font-medium" style={{ color: 'var(--text-warm)' }}>
                Confirm password
              </label>
              <div className="relative">
                <Lock
                  className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2"
                  style={{ color: 'var(--text-muted)' }}
                  aria-hidden="true"
                />
                <input
                  id="confirmPassword"
                  type={showConfirm ? 'text' : 'password'}
                  autoComplete="new-password"
                  placeholder="Re-enter your password"
                  className="input-field pl-10 pr-11"
                  aria-invalid={errors.confirmPassword ? 'true' : 'false'}
                  aria-describedby={errors.confirmPassword ? 'confirm-error' : undefined}
                  {...register('confirmPassword', {
                    required: 'Please confirm your password',
                    validate: (value) =>
                      value === passwordValue || 'Passwords do not match',
                  })}
                />
                <button
                  type="button"
                  onClick={() => setShowConfirm((v) => !v)}
                  className="absolute right-2 top-1/2 -translate-y-1/2 rounded-lg p-1.5 transition-colors hover:bg-white/5"
                  style={{ color: 'var(--text-muted)' }}
                  aria-label={showConfirm ? 'Hide password' : 'Show password'}
                  aria-pressed={showConfirm}
                >
                  {showConfirm ? (
                    <EyeOff className="h-4 w-4" aria-hidden="true" />
                  ) : (
                    <Eye className="h-4 w-4" aria-hidden="true" />
                  )}
                </button>
              </div>
              {errors.confirmPassword && (
                <p id="confirm-error" role="alert" className="mt-1.5 text-sm text-red-400">
                  {errors.confirmPassword.message}
                </p>
              )}
            </div>

            {/* Submit -------------------------------------------------------- */}
            <button
              type="submit"
              className="btn-primary w-full"
              disabled={isSubmitting}
              aria-busy={isSubmitting}
            >
              {isSubmitting ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                  Creating account…
                </>
              ) : (
                <>
                  <UserPlus className="h-4 w-4" aria-hidden="true" />
                  Create account
                </>
              )}
            </button>
          </form>

          {/* Google sign-in — only rendered when the client id is configured. */}
          {GOOGLE_CLIENT_ID && (
            <div className="mt-6">
              <div className="flex items-center gap-3">
                <span className="h-px flex-1" style={{ backgroundColor: 'var(--border-warm, rgba(255,255,255,0.12))' }} />
                <span className="text-xs font-medium uppercase tracking-wide" style={{ color: 'var(--text-muted)' }}>
                  or continue with Google
                </span>
                <span className="h-px flex-1" style={{ backgroundColor: 'var(--border-warm, rgba(255,255,255,0.12))' }} />
              </div>
              <div className="mt-4 flex justify-center">
                <GoogleLogin
                  onSuccess={onGoogleSuccess}
                  onError={() => toast.error('Google sign-in failed')}
                  theme="filled_black"
                  shape="pill"
                  width="320"
                />
              </div>
            </div>
          )}

          <p className="mt-6 text-center text-sm" style={{ color: 'var(--text-muted)' }}>
            Already have an account?{' '}
            <Link to="/login" className="font-medium gradient-text hover:underline">
              Sign in
            </Link>
          </p>
        </motion.div>
      </section>
    </main>
  );
}
