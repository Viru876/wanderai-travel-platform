/**
 * WanderAI — usePlans hook
 *
 * A reusable React hook that centralizes all travel-plan concerns so pages stay
 * declarative: plan CRUD, liking, visibility toggling, AI itinerary generation,
 * and community browsing (filters, sort, pagination). It leans on the shared
 * Axios instance (`api/axios.js`) which already sends the httpOnly
 * `wanderai_token` cookie with every request.
 *
 * State is intentionally light: a shared `loading` flag and `error` value are
 * toggled around each request, plus an optional `plans` cache populated by
 * `getMyPlans()`. Helpers never swallow failures for expected flows — they
 * rethrow so callers (forms, toasts) can react — but `loading` is always reset
 * in a `finally` block. All helpers are memoized with `useCallback`.
 *
 * Author: Virendra Singh <shekhawatvirendrasingh876@gmail.com>
 * Plan Smarter. Travel Better. Powered by AI.
 */

import { useCallback, useState } from 'react';
import api from '../api/axios';

/**
 * Extract the list/object payload from a backend response, tolerating both the
 * `{ success, data }` envelope and a raw body.
 */
const unwrap = (res) => (res?.data?.data !== undefined ? res.data.data : res?.data);

export default function usePlans() {
  const [plans, setPlans] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  /** GET /plans — the current user's plans. Also caches them in `plans`. */
  const getMyPlans = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await api.get('/plans');
      const list = unwrap(res) ?? [];
      setPlans(list);
      return list;
    } catch (err) {
      setError(err);
      throw err;
    } finally {
      setLoading(false);
    }
  }, []);

  /** GET /plans/:id — a single plan (owner or public). */
  const getPlan = useCallback(async (id) => {
    setLoading(true);
    setError(null);
    try {
      const res = await api.get(`/plans/${id}`);
      return unwrap(res);
    } catch (err) {
      setError(err);
      throw err;
    } finally {
      setLoading(false);
    }
  }, []);

  /** POST /plans — persist a new plan. */
  const createPlan = useCallback(async (payload) => {
    setLoading(true);
    setError(null);
    try {
      const res = await api.post('/plans', payload);
      return unwrap(res);
    } catch (err) {
      setError(err);
      throw err;
    } finally {
      setLoading(false);
    }
  }, []);

  /** PUT /plans/:id — update an owned plan. */
  const updatePlan = useCallback(async (id, payload) => {
    setLoading(true);
    setError(null);
    try {
      const res = await api.put(`/plans/${id}`, payload);
      return unwrap(res);
    } catch (err) {
      setError(err);
      throw err;
    } finally {
      setLoading(false);
    }
  }, []);

  /** DELETE /plans/:id — delete an owned plan (cascades expenses). */
  const deletePlan = useCallback(async (id) => {
    setLoading(true);
    setError(null);
    try {
      const res = await api.delete(`/plans/${id}`);
      return unwrap(res);
    } catch (err) {
      setError(err);
      throw err;
    } finally {
      setLoading(false);
    }
  }, []);

  /** POST /plans/:id/like — like a public plan. */
  const likePlan = useCallback(async (id) => {
    setLoading(true);
    setError(null);
    try {
      const res = await api.post(`/plans/${id}/like`);
      return unwrap(res);
    } catch (err) {
      setError(err);
      throw err;
    } finally {
      setLoading(false);
    }
  }, []);

  /** PUT /plans/:id/visibility — toggle a plan's public/private state. */
  const toggleVisibility = useCallback(async (id) => {
    setLoading(true);
    setError(null);
    try {
      const res = await api.put(`/plans/${id}/visibility`);
      return unwrap(res);
    } catch (err) {
      setError(err);
      throw err;
    } finally {
      setLoading(false);
    }
  }, []);

  /** POST /ai/generate — generate a full itinerary via Gemini. */
  const generateItinerary = useCallback(async (params) => {
    setLoading(true);
    setError(null);
    try {
      const res = await api.post('/ai/generate', params);
      return unwrap(res);
    } catch (err) {
      setError(err);
      throw err;
    } finally {
      setLoading(false);
    }
  }, []);

  /**
   * GET /plans/community — public plans with optional filters, sort, and
   * pagination. Only supplied query params are forwarded so unset filters are
   * ignored by the backend.
   *
   * @returns {Promise<{ data: Array, pagination: object }>}
   */
  const getCommunity = useCallback(async ({
    destination,
    travelStyle,
    budgetType,
    sort,
    page,
    limit,
  } = {}) => {
    setLoading(true);
    setError(null);
    try {
      const params = {};
      if (destination) params.destination = destination;
      if (travelStyle) params.travelStyle = travelStyle;
      if (budgetType) params.budgetType = budgetType;
      if (sort) params.sort = sort;
      if (page) params.page = page;
      if (limit) params.limit = limit;

      const res = await api.get('/plans/community', { params });
      return {
        data: res?.data?.data ?? [],
        pagination: res?.data?.pagination ?? null,
      };
    } catch (err) {
      setError(err);
      throw err;
    } finally {
      setLoading(false);
    }
  }, []);

  return {
    // state
    plans,
    loading,
    error,
    // helpers
    getMyPlans,
    getPlan,
    createPlan,
    updatePlan,
    deletePlan,
    likePlan,
    toggleVisibility,
    generateItinerary,
    getCommunity,
  };
}
