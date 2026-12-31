/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ['./app/**/*.{js,jsx}', './components/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: { ivory: '#F4EBDD', gold: '#C6A46A', espresso: '#493323', beige: '#DCC9AD', ink: '#30251F' },
      fontFamily: { serif: ['var(--font-serif)', 'Georgia', 'serif'], sans: ['var(--font-sans)', 'system-ui', 'sans-serif'] },
      letterSpacing: { luxe: '0.22em' },
    },
  },
  plugins: [],
};
