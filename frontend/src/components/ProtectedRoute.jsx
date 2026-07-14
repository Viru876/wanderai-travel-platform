/**
 * WanderAI — ProtectedRoute
 *
 * Route guard for authenticated areas of the app. It reads the current session
 * from `useAuth` and gates its children:
 *   - While the session is still bootstrapping (`loading`), it shows a full-screen
 *     Loader instead of the guarded content, avoiding a flash of the login page.
 *   - Once resolved, unauthenticated visitors are redirected to `/login`
 *     (with `replace` so the guarded URL does not linger in history).
 *   - Authenticated users see the protected children.
 *
 * Author: Virendra Singh <shekhawatvirendrasingh876@gmail.com>
 * Plan Smarter. Travel Better. Powered by AI.
 */

import { Navigate } from 'react-router-dom';
import useAuth from '../hooks/useAuth';
import Loader from './Loader';

/**
 * Gate access to authenticated routes.
 * @param {{ children: React.ReactNode }} props
 * @returns {JSX.Element}
 */
export default function ProtectedRoute({ children }) {
  const { user, loading } = useAuth();

  if (loading) {
    return <Loader fullScreen label="Preparing your journey…" />;
  }

  if (!user) {
    return <Navigate to="/login" replace />;
  }

  return children;
}
