/** @type {import('tailwindcss').Config} */
export default {
  content: [
    // FIX: actual code is in Frontend/src/, not src/
    './Frontend/src/**/*.{js,ts,jsx,tsx}',
    './Frontend/index.html',
    './index.html',
  ],
  theme: {
    extend: {
      colors: {
        background: '#0A0A0F',
        panel:      '#111827',
        cyan:       '#00E5FF',
        orange:     '#FF7A00',
      },
    },
  },
  plugins: [],
}