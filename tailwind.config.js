/** @type {import('tailwindcss').Config} */
export default {
  darkMode: 'class',
  content: [
    // FIX: actual code is in Frontend/src/, not src/
    './Frontend/src/**/*.{js,ts,jsx,tsx}',
    './Frontend/index.html',
    './index.html',
  ],
  theme: {
    extend: {
      colors: {
        // CSS-variable backed: auto-switch when html.light class is present
        background: 'var(--color-bg)',
        panel:      'var(--color-panel)',
        cyan:       '#00E5FF',
        orange:     '#FF7A00',
        // white/black as CSS-var RGB triplets so all opacity utilities
        // (text-white/40, bg-black/20, border-white/5, …) flip automatically
        white: 'rgb(var(--tw-white) / <alpha-value>)',
        black: 'rgb(var(--tw-black) / <alpha-value>)',
      },
    },
  },
  plugins: [],
}