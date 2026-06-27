/** Configuration Tailwind — couleurs via variables CSS pour le thème clair/sombre. */
const NAMES = [
  'primary', 'on-primary', 'primary-container', 'on-primary-container',
  'primary-fixed', 'primary-fixed-dim', 'on-primary-fixed', 'on-primary-fixed-variant', 'inverse-primary',
  'secondary', 'on-secondary', 'secondary-container', 'on-secondary-container',
  'secondary-fixed', 'secondary-fixed-dim', 'on-secondary-fixed', 'on-secondary-fixed-variant',
  'tertiary', 'on-tertiary', 'tertiary-container', 'on-tertiary-container',
  'tertiary-fixed', 'tertiary-fixed-dim', 'on-tertiary-fixed', 'on-tertiary-fixed-variant',
  'error', 'on-error', 'error-container', 'on-error-container',
  'background', 'on-background', 'surface', 'on-surface', 'surface-dim', 'surface-bright',
  'surface-container-lowest', 'surface-container-low', 'surface-container',
  'surface-container-high', 'surface-container-highest',
  'on-surface-variant', 'surface-variant', 'surface-tint',
  'outline', 'outline-variant', 'inverse-surface', 'inverse-on-surface',
];

const colors = Object.fromEntries(
  NAMES.map((n) => [n, `rgb(var(--color-${n}) / <alpha-value>)`]),
);

module.exports = {
  darkMode: 'class',
  content: ['./pages/**/*.html', './index.html', './assets/js/**/*.js'],
  safelist: [
    'text-primary', 'text-tertiary', 'text-error',
    'bg-primary', 'bg-tertiary', 'bg-error',
  ],
  theme: {
    extend: {
      colors,
      borderRadius: { DEFAULT: '0.5rem', lg: '1rem', xl: '1.5rem', full: '9999px' },
      fontFamily: {
        headline: ['Literata', 'serif'],
        display: ['Literata', 'serif'],
        body: ['Nunito Sans', 'sans-serif'],
        label: ['Nunito Sans', 'sans-serif'],
      },
    },
  },
  plugins: [require('@tailwindcss/forms'), require('@tailwindcss/container-queries')],
};
