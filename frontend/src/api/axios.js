/**
 * WanderAI — Shared Axios client
 *
 * A single, pre-configured Axios instance used by the entire frontend to talk
 * to the WanderAI backend API. It sends the httpOnly `wanderai_token` cookie
 * with every request (`withCredentials`) so protected routes stay authenticated,
 * and normalizes errors so callers can reliably read `error.response?.data?.message`.
 *
 * On a 401 response it does NOT hard-redirect. Instead it rejects the promise so
 * the caller (toasts, forms) can decide how to react, and dispatches a
 * framework-agnostic `wanderai:unauthorized` window event that AuthContext can
 * listen for to clear session state.
 *
 * Author: Virendra Singh <shekhawatvirendrasingh876@gmail.com>
 * Plan Smarter. Travel Better. Powered by AI.
 */

import axios from 'axios';

/** Custom window event dispatched whenever the API returns a 401 Unauthorized. */
export const UNAUTHORIZED_EVENT = 'wanderai:unauthorized';

const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL ?? '/api',
  withCredentials: true,
  headers: {
    'Content-Type': 'application/json',
    Accept: 'application/json',
  },
});

api.interceptors.response.use(
  // Pass successful responses through unchanged.
  (response) => response,
  // Normalize errors so callers can always read error.response?.data?.message.
  (error) => {
    const status = error?.response?.status;

    // On 401, let the caller handle it (no blind redirect) but notify listeners
    // such as AuthContext so they can clear the local session state.
    if (status === 401 && typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent(UNAUTHORIZED_EVENT, { detail: error?.response?.data }));
    }

    return Promise.reject(error);
  }
);

export default api;
