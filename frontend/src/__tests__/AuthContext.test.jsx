/**
 * Render tests for AuthContext bootstrap — Task 14.4
 *
 * Verifies that AuthProvider bootstraps the session on mount via GET /auth/me
 * and exposes the resolved user through useAuth, and that a failed request
 * leaves the user null (logged-out) after loading resolves. Also covers
 * `googleLogin`, which posts the Google credential to /auth/google and stores
 * the returned user exactly like the email/password login flow.
 *
 * Requirements: 9.4
 */

import { describe, it, expect, beforeEach, vi } from 'vitest';
import { render, screen, waitFor, fireEvent } from '@testing-library/react';

// Mock the shared axios instance's default export plus the named event constant
// that AuthContext imports.
vi.mock('../api/axios', () => ({
  default: { get: vi.fn(), post: vi.fn() },
  UNAUTHORIZED_EVENT: 'wanderai:unauthorized',
}));

import api from '../api/axios';
import { AuthProvider } from '../context/AuthContext';
import useAuth from '../hooks/useAuth';

/** Tiny consumer that surfaces the session state as text for assertions. */
function SessionProbe() {
  const { user, loading, googleLogin } = useAuth();
  if (loading) return <div>LOADING</div>;
  return (
    <div>
      <div>USER:{user?.name ?? 'NONE'}</div>
      <button onClick={() => googleLogin('fake-credential')}>google-login</button>
    </div>
  );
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

  it('googleLogin posts the credential to /auth/google and stores the returned user', async () => {
    // Bootstrap starts logged out, then the user triggers Google sign-in.
    api.get.mockRejectedValueOnce(new Error('no session yet'));
    api.post.mockResolvedValueOnce({ data: { user: { id: '2', name: 'Googly' } } });

    renderWithProvider();
    await screen.findByText('USER:NONE');

    fireEvent.click(screen.getByText('google-login'));

    expect(await screen.findByText('USER:Googly')).toBeInTheDocument();
    expect(api.post).toHaveBeenCalledWith('/auth/google', { credential: 'fake-credential' });
  });
});
