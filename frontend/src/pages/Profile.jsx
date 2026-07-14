/**
 * WanderAI — Profile page (view / update)
 *
 * The traveler's account page. It reads the current session from `useAuth`
 * and renders an identity glass card (avatar or a gradient initial fallback,
 * name, email, an optional bio, and the total-trips count) alongside an edit
 * form powered by React Hook Form.
 *
 * The edit form manages three fields:
 *   - name    (required)
 *   - bio     (optional, capped at 200 characters with a live, screen-reader
 *              announced character counter)
 *   - avatar  (optional URL, lightly validated as an http(s) link)
 *
 * On submit it calls `updateProfile({ name, bio, avatar })`, toasts success on
 * resolution and `err.response?.data?.message` on failure, and disables the
 * controls while the request is in flight. Requirements: 9.1 (frontend page
 * set), 1.8 (authenticated profile update of name/bio/avatar).
 *
 * Author: Virendra Singh <shekhawatvirendrasingh876@gmail.com>
 * Plan Smarter. Travel Better. Powered by AI.
 */

import { useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { motion } from 'framer-motion';
import toast from 'react-hot-toast';
import { Mail, User, Image as ImageIcon, FileText, Save, Loader2, Plane } from 'lucide-react';

import useAuth from '../hooks/useAuth';

/** Maximum allowed bio length, mirrored from the backend User model (≤200). */
const BIO_MAX = 200;

/** Permissive http(s) URL check for the optional avatar field. */
const URL_PATTERN = /^https?:\/\/.+/i;

/** Derive a display initial from a name (or email) for the avatar fallback. */
const initialOf = (user) => {
  const source = (user?.name || user?.email || '?').trim();
  return source ? source.charAt(0).toUpperCase() : '?';
};

/**
 * Account profile view + edit form.
 * @returns {JSX.Element}
 */
export default function Profile() {
  const { user, updateProfile } = useAuth();

  const {
    register,
    handleSubmit,
    watch,
    reset,
    formState: { errors, isSubmitting, isDirty },
  } = useForm({
    mode: 'onTouched',
    defaultValues: {
      name: user?.name ?? '',
      bio: user?.bio ?? '',
      avatar: user?.avatar ?? '',
    },
  });

  // Keep the form in sync if the session user changes (e.g. after bootstrap).
  useEffect(() => {
    reset({
      name: user?.name ?? '',
      bio: user?.bio ?? '',
      avatar: user?.avatar ?? '',
    });
  }, [user, reset]);

  // Watch the bio for the live character counter.
  const bioValue = watch('bio', '');
  const bioLength = bioValue?.length ?? 0;

  /**
   * Persist profile changes.
   * @param {{ name: string, bio: string, avatar: string }} values
   */
  const onSubmit = async (values) => {
    try {
      await updateProfile({
        name: values.name.trim(),
        bio: values.bio?.trim() ?? '',
        avatar: values.avatar?.trim() ?? '',
      });
      toast.success('Profile updated.');
    } catch (err) {
      toast.error(err.response?.data?.message || 'Could not update your profile.');
    }
  };

  const totalTrips = Number.isFinite(user?.totalTrips) ? user.totalTrips : 0;

  return (
    <main className="section-container py-10">
      {/* Header */}
      <header className="flex flex-col gap-2">
        <h1
          className="flex items-center gap-2 text-3xl font-extrabold sm:text-4xl"
          style={{ color: 'var(--text-primary)' }}
        >
          <Plane size={28} style={{ color: 'var(--sunset-orange)' }} aria-hidden="true" />
          Your <span className="gradient-text">Profile</span>
        </h1>
        <p className="text-sm" style={{ color: 'var(--text-muted)' }}>
          Manage how you appear across WanderAI.
        </p>
      </header>

      <div className="mt-8 grid grid-cols-1 gap-6 lg:grid-cols-5">
        {/* Identity card ---------------------------------------------------- */}
        <motion.section
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.35, ease: 'easeOut' }}
          className="glass-card flex flex-col items-center gap-4 p-6 text-center lg:col-span-2"
          aria-label="Your account summary"
        >
          {user?.avatar ? (
            <img
              src={user.avatar}
              alt={`${user?.name ?? 'Your'} avatar`}
              className="h-24 w-24 rounded-full object-cover"
              style={{ border: '2px solid var(--border-glass)' }}
            />
          ) : (
            <span
              className="flex h-24 w-24 items-center justify-center rounded-full text-3xl font-bold"
              style={{
                backgroundImage:
                  'linear-gradient(135deg, var(--sunset-orange), var(--sunset-amber))',
                color: '#ffffff',
              }}
              aria-hidden="true"
            >
              {initialOf(user)}
            </span>
          )}

          <div className="min-w-0">
            <h2 className="truncate text-xl font-bold" style={{ color: 'var(--text-primary)' }}>
              {user?.name ?? 'Traveler'}
            </h2>
            <p
              className="mt-1 flex items-center justify-center gap-1.5 truncate text-sm"
              style={{ color: 'var(--text-muted)' }}
            >
              <Mail size={14} aria-hidden="true" />
              {user?.email ?? '—'}
            </p>
          </div>

          {user?.bio ? (
            <p className="text-sm" style={{ color: 'var(--text-secondary, var(--text-muted))' }}>
              {user.bio}
            </p>
          ) : (
            <p className="text-sm italic" style={{ color: 'var(--text-muted)' }}>
              No bio yet.
            </p>
          )}

          <div
            className="mt-2 flex items-center gap-2 rounded-full px-4 py-1.5"
            style={{ backgroundColor: 'rgba(255,255,255,0.04)', border: '1px solid var(--border-glass)' }}
          >
            <Plane size={16} style={{ color: 'var(--sunset-orange)' }} aria-hidden="true" />
            <span className="text-sm font-semibold" style={{ color: 'var(--text-primary)' }}>
              {totalTrips}
            </span>
            <span className="text-sm" style={{ color: 'var(--text-muted)' }}>
              {totalTrips === 1 ? 'trip' : 'trips'}
            </span>
          </div>
        </motion.section>

        {/* Edit form ------------------------------------------------------- */}
        <motion.section
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4, ease: 'easeOut' }}
          className="glass-card p-6 lg:col-span-3"
          aria-label="Edit your profile"
        >
          <h2 className="mb-5 text-lg font-semibold" style={{ color: 'var(--text-primary)' }}>
            Edit profile
          </h2>

          <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-5">
            {/* Name -------------------------------------------------------- */}
            <div>
              <label htmlFor="name" className="mb-1.5 block text-sm font-medium">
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
                  {...register('name', {
                    required: 'Name is required',
                    setValueAs: (v) => (typeof v === 'string' ? v : ''),
                  })}
                />
              </div>
              {errors.name && (
                <p id="name-error" role="alert" className="mt-1.5 text-sm text-red-400">
                  {errors.name.message}
                </p>
              )}
            </div>

            {/* Email (read-only) ------------------------------------------ */}
            <div>
              <label htmlFor="email" className="mb-1.5 block text-sm font-medium">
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
                  value={user?.email ?? ''}
                  readOnly
                  disabled
                  className="input-field pl-10 opacity-70"
                  aria-describedby="email-hint"
                />
              </div>
              <p id="email-hint" className="mt-1.5 text-xs" style={{ color: 'var(--text-muted)' }}>
                Your email address cannot be changed.
              </p>
            </div>

            {/* Avatar URL -------------------------------------------------- */}
            <div>
              <label htmlFor="avatar" className="mb-1.5 block text-sm font-medium">
                Avatar URL
              </label>
              <div className="relative">
                <ImageIcon
                  className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2"
                  style={{ color: 'var(--text-muted)' }}
                  aria-hidden="true"
                />
                <input
                  id="avatar"
                  type="url"
                  inputMode="url"
                  placeholder="https://example.com/avatar.png"
                  className="input-field pl-10"
                  aria-invalid={errors.avatar ? 'true' : 'false'}
                  aria-describedby={errors.avatar ? 'avatar-error' : undefined}
                  {...register('avatar', {
                    validate: (value) =>
                      !value || URL_PATTERN.test(value.trim()) || 'Enter a valid http(s) URL',
                  })}
                />
              </div>
              {errors.avatar && (
                <p id="avatar-error" role="alert" className="mt-1.5 text-sm text-red-400">
                  {errors.avatar.message}
                </p>
              )}
            </div>

            {/* Bio with live counter -------------------------------------- */}
            <div>
              <div className="mb-1.5 flex items-center justify-between">
                <label htmlFor="bio" className="block text-sm font-medium">
                  Bio
                </label>
                <span
                  className="text-xs tabular-nums"
                  style={{ color: bioLength > BIO_MAX ? '#ef4444' : 'var(--text-muted)' }}
                  aria-live="polite"
                  aria-label={`${bioLength} of ${BIO_MAX} characters used`}
                >
                  {bioLength}/{BIO_MAX}
                </span>
              </div>
              <div className="relative">
                <FileText
                  className="pointer-events-none absolute left-3 top-3 h-4 w-4"
                  style={{ color: 'var(--text-muted)' }}
                  aria-hidden="true"
                />
                <textarea
                  id="bio"
                  rows={4}
                  maxLength={BIO_MAX}
                  placeholder="Tell fellow travelers a little about yourself…"
                  className="input-field resize-none pl-10 pt-2.5"
                  aria-invalid={errors.bio ? 'true' : 'false'}
                  aria-describedby={errors.bio ? 'bio-error' : undefined}
                  {...register('bio', {
                    maxLength: {
                      value: BIO_MAX,
                      message: `Bio must be ${BIO_MAX} characters or fewer`,
                    },
                  })}
                />
              </div>
              {errors.bio && (
                <p id="bio-error" role="alert" className="mt-1.5 text-sm text-red-400">
                  {errors.bio.message}
                </p>
              )}
            </div>

            {/* Submit ------------------------------------------------------ */}
            <button
              type="submit"
              className="btn-primary w-full sm:w-auto"
              disabled={isSubmitting || !isDirty}
              aria-busy={isSubmitting}
            >
              {isSubmitting ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                  Saving…
                </>
              ) : (
                <>
                  <Save className="h-4 w-4" aria-hidden="true" />
                  Save changes
                </>
              )}
            </button>
          </form>
        </motion.section>
      </div>
    </main>
  );
}
