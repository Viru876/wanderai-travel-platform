/**
 * WanderAI — Authentication Context
 *
 * `AuthContext` is the single source of truth for the browser session. It uses
 * the shared Axios instance (which sends the httpOnly `wanderai_token` cookie
 * automatically via `withCredentials`) to bootstrap the current user on mount
 * and to perform login, register, logout, and profile-update operations.
 *
 * The backend never exposes the JWT to JavaScript, so session state is derived
 * purely from `GET /auth/me`. When the API reports a 401 (surfaced through the
 * `wanderai:unauthorized` window event dispatched by the Axios interceptor),
 * the context clears the local user so guarded UI reacts immediately.
 *
 * Exposed value: { user, loading, login, register, googleLogin, logout, updateProfile, isAuthenticated }.
 *
 * Author: Virendra Singh <shekhawatvirendrasingh876@gmail.com>
 * Plan Smarter. Travel Better. Powered by AI.
 */

import { createContext, useCallback, useEffect, useState } from 'react';
import api, { UNAUTHORIZED_EVENT } from '../api/axios';

/**
 * React context holding the authenticated session. Consumers should read it via
 * the `useAuth` hook rather than importing this directly.
 */
export const AuthContext = createContext(null);

/**
 * AuthProvider — wraps the application and provides session state plus the auth
 * action methods to all descendants.
 *
 * @param {{ children: React.ReactNode }} props
 */
export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  // Bootstrap the session once on mount by asking the backend who we are.
  useEffect(() => {
    let active = true;

    (async () => {
      try {
        const res = await api.get('/auth/me');
        if (active) setUser(res.data.user);
      } catch {
        // No valid session (401 or network error) — treat as logged out.
        if (active) setUser(null);
      } finally {
        if (active) setLoading(false);
      }
    })();

    return () => {
      active = false;
    };
  }, []);

  // Clear the local session whenever the Axios interceptor reports a 401.
  useEffect(() => {
    const handleUnauthorized = () => setUser(null);
    window.addEventListener(UNAUTHORIZED_EVENT, handleUnauthorized);
    return () => window.removeEventListener(UNAUTHORIZED_EVENT, handleUnauthorized);
  }, []);

  /**
   * Authenticate with email and password. On success the httpOnly cookie is set
   * by the backend and the returned user is stored locally.
   * @param {string} email
   * @param {string} password
   * @returns {Promise<object>} the authenticated user
   */
  const login = useCallback(async (email, password) => {
    const res = await api.post('/auth/login', { email, password });
    setUser(res.data.user);
    return res.data.user;
  }, []);

  /**
   * Create a new account. On success the session cookie is set and the created
   * user is stored locally.
   * @param {string} name
   * @param {string} email
   * @param {string} password
   * @returns {Promise<object>} the created user
   */
  const register = useCallback(async (name, email, password) => {
    const res = await api.post('/auth/register', { name, email, password });
    setUser(res.data.user);
    return res.data.user;
  }, []);

  /**
   * Authenticate with a verified Google ID token. On success the backend sets
   * the same httpOnly session cookie as login/register and the returned user
   * is stored locally, so the rest of the app works unchanged.
   * @param {string} credential - The Google ID token from `<GoogleLogin>`'s onSuccess.
   * @returns {Promise<object>} the authenticated user
   */
  const googleLogin = useCallback(async (credential) => {
    const res = await api.post('/auth/google', { credential });
    setUser(res.data.user);
    return res.data.user;
  }, []);

  /**
   * End the session. Always clears the local user, even if the request fails,
   * so the UI never gets stuck in an authenticated state.
   * @returns {Promise<void>}
   */
  const logout = useCallback(async () => {
    try {
      await api.post('/auth/logout');
    } finally {
      setUser(null);
    }
  }, []);

  /**
   * Update the current user's profile (name, bio, avatar).
   * @param {{ name?: string, bio?: string, avatar?: string }} payload
   * @returns {Promise<object>} the updated user
   */
  const updateProfile = useCallback(async (payload) => {
    const res = await api.put('/auth/profile', payload);
    setUser(res.data.user);
    return res.data.user;
  }, []);

  const value = {
    user,
    loading,
    login,
    register,
    googleLogin,
    logout,
    updateProfile,
    isAuthenticated: !!user,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export default AuthContext;
