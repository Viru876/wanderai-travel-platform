/**
 * WanderAI — useAuth hook
 *
 * Convenience accessor for the authentication session. It reads `AuthContext`
 * and returns the session value ({ user, loading, login, register, googleLogin,
 * logout, updateProfile, isAuthenticated }). It throws a clear error when used
 * outside an `<AuthProvider>` so misconfiguration surfaces immediately during
 * development instead of failing silently with an undefined context.
 *
 * Author: Virendra Singh <shekhawatvirendrasingh876@gmail.com>
 * Plan Smarter. Travel Better. Powered by AI.
 */

import { useContext } from 'react';
import { AuthContext } from '../context/AuthContext';

/**
 * Access the current authentication context.
 * @returns {{
 *   user: object | null,
 *   loading: boolean,
 *   login: (email: string, password: string) => Promise<object>,
 *   register: (name: string, email: string, password: string) => Promise<object>,
 *   googleLogin: (credential: string) => Promise<object>,
 *   logout: () => Promise<void>,
 *   updateProfile: (payload: object) => Promise<object>,
 *   isAuthenticated: boolean,
 * }}
 * @throws {Error} when called outside of an <AuthProvider>.
 */
export default function useAuth() {
  const context = useContext(AuthContext);

  if (context === null || context === undefined) {
    throw new Error('useAuth must be used within an <AuthProvider>. Wrap your app in AuthProvider.');
  }

  return context;
}
