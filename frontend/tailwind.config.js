/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        darkBg: '#0b0f19',
        cardBg: 'rgba(17, 24, 39, 0.7)',
        accentColor: '#6366f1', // indigo-500
      }
    },
  },
  plugins: [],
}
