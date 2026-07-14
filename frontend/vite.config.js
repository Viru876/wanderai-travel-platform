import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// Vite configuration for the WanderAI frontend.
// Vitest reads this same config file for its `test` block below.
export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    proxy: {
      // Proxy API calls to the backend during development.
      '/api': {
        target: 'http://localhost:5000',
        changeOrigin: true,
      },
    },
  },
  test: {
    environment: 'jsdom',
    globals: true,
    setupFiles: './src/setupTests.js',
    css: false,
  },
});
