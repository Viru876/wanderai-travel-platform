/**
 * WanderAI — Login page ("Golden Hour Travel" split-screen redesign)
 *
 * A full-screen, split-screen sign-in experience. The outer container paints an
 * animated warm sunset gradient (`.animate-sunset-shift`) that slowly cycles
 * through dawn → sunset → night tones. On large screens the layout splits into
 * two columns: an inspirational panel on the left (a rotating travel quote and a
 * destination mosaic, provided by the shared <AuthAside> component) and the sign-in
 * form on the right. On small screens the aside is hidden and the form fills the
 * width.
 *
 * The authentication behaviour is unchanged from the original design. Form state
 * and validation are handled by React Hook Form: the email field is required and
 * must match an email pattern, and the password field is required. Inline,
 * accessible validation errors are shown beneath each field.
 *
 * On a successful login the AuthContext stores the user; we show a success toast
 * and redirect to the route the user originally intended to visit (captured in
 * `location.state.from`) or fall back to `/dashboard`. On failure we surface the
 * backend message (`err.response.data.message`) via an error toast. Users already
 * authenticated are redirected straight to `/dashboard`.
 *
 * Requirements: 9.1, 9.6, 9.7, 9.8
 *
 * Author: Virendra Singh <shekhawatvirendrasingh876@gmail.com>
 * Plan Smarter. Travel Better. Powered by AI.
 */

import { useState } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { motion } from 'framer-motion';
import toast from 'react-hot-toast';
import { GoogleLogin } from '@react-oauth/google';
import { Eye, EyeOff, Loader2, LogIn, Lock, Mail, Plane } from 'lucide-react';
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
 * Login — email/password sign-in form.
 * @returns {JSX.Element}
 */
export default function Login() {
  const { login, googleLogin, isAuthenticated } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [showPassword, setShowPassword] = useState(false);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm({ mode: 'onTouched' });

  // The route the user tried to reach before being bounced to /login.
  const redirectTo = location.state?.from?.pathname || '/dashboard';

  // Already signed in? Skip the form entirely.
  if (isAuthenticated) {
    return <Navigate to="/dashboard" replace />;
  }

  /**
   * Attempt to authenticate, then route the user onward.
   * @param {{ email: string, password: string }} values
   */
  const onSubmit = async (values) => {
    try {
      await login(values.email, values.password);
      toast.success('Welcome back!');
      navigate(redirectTo, { replace: true });
    } catch (err) {
      toast.error(err.response?.data?.message || 'Login failed');
    }
  };

  /**
   * Exchange a verified Google credential for a WanderAI session, then route
   * onward exactly like the email/password flow.
   * @param {import('@react-oauth/google').CredentialResponse} credentialResponse
   */
  const onGoogleSuccess = async (credentialResponse) => {
    try {
      await googleLogin(credentialResponse.credential);
      toast.success('Welcome back!');
      navigate(redirectTo, { replace: true });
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

      {/* Right: sign-in form. */}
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
              <span className="gradient-text">Welcome back</span>
            </h1>
            <p className="mt-2 text-sm" style={{ color: 'var(--text-muted)' }}>
              Sign in to keep planning smarter.
            </p>
          </div>

          <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-5">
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
                  autoComplete="current-password"
                  placeholder="Your password"
                  className="input-field pl-10 pr-11"
                  aria-invalid={errors.password ? 'true' : 'false'}
                  aria-describedby={errors.password ? 'password-error' : undefined}
                  {...register('password', { required: 'Password is required' })}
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
              {errors.password && (
                <p id="password-error" role="alert" className="mt-1.5 text-sm text-red-400">
                  {errors.password.message}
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
                  Signing in…
                </>
              ) : (
                <>
                  <LogIn className="h-4 w-4" aria-hidden="true" />
                  Sign in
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
            New to WanderAI?{' '}
            <Link to="/register" className="font-medium gradient-text hover:underline">
              Create an account
            </Link>
          </p>
        </motion.div>
      </section>
    </main>
  );
}
