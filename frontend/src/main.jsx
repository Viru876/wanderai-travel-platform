/**
 * WanderAI — Client Entry Point
 *
 * Boots the React application into #root. The provider order matters:
 *   <StrictMode> → <GoogleOAuthProvider> → <BrowserRouter> → <AuthProvider> → <TimeOfDayProvider> → <App/>
 * GoogleOAuthProvider sits outermost (after StrictMode) so any page can render
 * a `<GoogleLogin>` button; it tolerates an empty/undefined clientId at mount
 * time (Google sign-in simply won't be configured), so local dev without
 * VITE_GOOGLE_CLIENT_ID set never crashes the app. BrowserRouter must wrap
 * AuthProvider because the auth flow (redirects, guarded routes) relies on
 * router context, and AuthProvider must wrap App so every page and the Navbar
 * can read the session via useAuth. TimeOfDayProvider sits just inside
 * AuthProvider so every page and the Navbar can also read the time-of-day
 * theme (dawn/day/sunset/dusk/night) via useTimeOfDay, driving the
 * "Golden Hour Travel" body theming and greeting copy across the whole app.
 *
 * Author: Virendra Singh <shekhawatvirendrasingh876@gmail.com>
 * Plan Smarter. Travel Better. Powered by AI.
 * Requirements: 9.1, 9.2, 9.7, 12.5
 */

import React from 'react';
import ReactDOM from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import { GoogleOAuthProvider } from '@react-oauth/google';

import { AuthProvider } from './context/AuthContext';
import { TimeOfDayProvider } from './context/TimeOfDayContext';
import App from './App';
import './index.css';

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <GoogleOAuthProvider clientId={import.meta.env.VITE_GOOGLE_CLIENT_ID || ''}>
      <BrowserRouter>
        <AuthProvider>
          <TimeOfDayProvider>
            <App />
          </TimeOfDayProvider>
        </AuthProvider>
      </BrowserRouter>
    </GoogleOAuthProvider>
  </React.StrictMode>
);
