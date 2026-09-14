/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ['./src/**/*.{js,jsx,ts,tsx}', './App.tsx'],
  theme: {
    extend: {
      colors: {
        'aqua-primary': '#0EA5E9',
        'aqua-secondary': '#10B981',
        'aqua-danger': '#EF4444',
        'aqua-warning': '#F59E0B',
        'aqua-info': '#3B82F6',
        'aqua-bg': '#F0F9FF',
        'aqua-dark': '#0C4A6E',
      },
    },
  },
  plugins: [],
};
