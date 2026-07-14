/**
 * Render tests for ProtectedRoute — Task 14.4
 *
 * Verifies the route guard's three states:
 *   - loading -> shows Loader, hides children
 *   - resolved + no user -> redirects to /login
 *   - resolved + user -> renders children
 *
 * Requirements: 9.2, 9.3
 */

import { describe, it, expect, beforeEach, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter, Routes, Route } from 'react-router-dom';

// Mock the auth hook so we can control the session state deterministically.
vi.mock('../hooks/useAuth', () => ({ default: vi.fn() }));

import useAuth from '../hooks/useAuth';
import ProtectedRoute from '../components/ProtectedRoute';

/** Render a protected "/secret" route alongside a "/login" landing route. */
function renderGuarded(initialPath = '/secret') {
  return render(
    <MemoryRouter initialEntries={[initialPath]}>
      <Routes>
        <Route
          path="/secret"
          element={
            <ProtectedRoute>
              <div>SECRET</div>
            </ProtectedRoute>
          }
        />
        <Route path="/login" element={<div>LOGIN PAGE</div>} />
      </Routes>
    </MemoryRouter>
  );
}

describe('ProtectedRoute', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('shows the loading state and hides children while the session bootstraps', () => {
    useAuth.mockReturnValue({ user: null, loading: true });

    renderGuarded();

    // The Loader renders its label; the guarded content must not appear yet.
    expect(screen.getByText(/Preparing your journey/i)).toBeInTheDocument();
    expect(screen.queryByText('SECRET')).not.toBeInTheDocument();
  });

  it('redirects unauthenticated users to /login', () => {
    useAuth.mockReturnValue({ user: null, loading: false });

    renderGuarded();

    expect(screen.getByText('LOGIN PAGE')).toBeInTheDocument();
    expect(screen.queryByText('SECRET')).not.toBeInTheDocument();
  });

  it('renders the protected children for an authenticated user', () => {
    useAuth.mockReturnValue({ user: { id: '1', name: 'Test' }, loading: false });

    renderGuarded();

    expect(screen.getByText('SECRET')).toBeInTheDocument();
    expect(screen.queryByText('LOGIN PAGE')).not.toBeInTheDocument();
  });
});
