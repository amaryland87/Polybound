/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './App.tsx', './components/**/*.tsx'],
  theme: {
    extend: {
      // Height breakpoints so everything fits on one phone screen without scrolling
      screens: {
        short: { raw: '(max-height: 800px)' },
        shorter: { raw: '(max-height: 600px)' },
        // Small phones such as the iPhone SE
        narrow: { raw: '(max-width: 379px)' },
        // Wide and tall: room for the roomier desktop sizes without scrolling
        tall: { raw: '(min-width: 640px) and (min-height: 860px)' },
      },
      // Neutral greys are tinted lavender so secondary text sits naturally on the indigo panels
      colors: {
        slate: {
          50: '#f6f5ff', 100: '#eeecff', 200: '#ddd9ff', 300: '#cbc5fa', 400: '#b0a9ef', 500: '#958de0',
          600: '#7369c6', 700: '#5248a6', 800: '#3b3189', 900: '#2b2272', 950: '#1c1552',
        },
      },
    },
  },
  plugins: [],
};
