/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        // WanderAI "Golden Hour Travel" warm design tokens
        skyDawn: '#0f172a',
        skyDay: '#0c1445',
        horizon: '#1e3a5f',
        sunsetOrange: '#f97316',
        sunsetAmber: '#fbbf24',
        sunsetPink: '#f43f5e',
        oceanTeal: '#0891b2',
        sand: '#fef3c7',
        cloud: 'rgba(255,255,255,0.08)',
        text: {
          primary: '#f8fafc',
          secondary: '#94a3b8',
          warm: '#fed7aa',
        },
      },
      fontFamily: {
        sans: ['Inter', 'ui-sans-serif', 'system-ui', 'sans-serif'],
      },
    },
  },
  plugins: [],
};
