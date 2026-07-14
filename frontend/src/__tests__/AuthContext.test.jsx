/**
 * Render tests for AuthContext bootstrap — Task 14.4
 *
 * Verifies that AuthProvider bootstraps the session on mount via GET /auth/me
 * and exposes the resolved user through useAuth, and that a failed request
 * leaves the user null (logged-out) after loading resolves.
 *
 * Requirements: 9.4
 */

import { describe, it, expect, beforeEach, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';

// Mock the shared axios instance's default export plus the named event constant
// that AuthContext imports.
vi.mock('../api/axios', () => ({
  default: { get: vi.fn() },
  UNAUTHORIZED_EVENT: 'wanderai:unauthorized',
}));

import api from '../api/axios';
import { AuthProvider } from '../context/AuthContext';
import useAuth from '../hooks/useAuth';

/** Tiny consumer that surfaces the session state as text for assertions. */
function SessionProbe() {
  const { user, loading } = useAuth();
  if (loading) return <div>LOADING</div>;
  return <div>USER:{user?.name ?? 'NONE'}</div>;
}

function renderWithProvider() {
  return render(
    <AuthProvider>
      <SessionProbe />
    </AuthProvider>
  );
}

describe('AuthContext bootstrap', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('calls GET /auth/me and exposes the resolved user', async () => {
    api.get.mockResolvedValueOnce({ data: { user: { id: '1', name: 'Test' } } });

    renderWithProvider();

    expect(api.get).toHaveBeenCalledWith('/auth/me');
    expect(await screen.findByText('USER:Test')).toBeInTheDocument();
  });

  it('leaves the user null when the bootstrap request fails', async () => {
    api.get.mockRejectedValueOnce(new Error('network down'));

    renderWithProvider();

    expect(api.get).toHaveBeenCalledWith('/auth/me');
    // Once loading resolves, the probe should report no user.
    await waitFor(() => expect(screen.getByText('USER:NONE')).toBeInTheDocument());
  });
});
