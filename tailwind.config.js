/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ['./src/**/*.{ts,tsx}'],
  presets: [require('nativewind/preset')],
  theme: {
    extend: {
      colors: {
        surface: '#EEF1F4',
        card: '#F7F8FA',
        line: '#C9D1DA',
        ink: '#1E2733',
        muted: '#4A5665',
        accent: '#136F63',
        'accent-ink': '#F4FBF9',
        danger: '#9B2C2C',
      },
      fontFamily: {
        ui: ['Lexend_400Regular'],
        'ui-medium': ['Lexend_500Medium'],
        'ui-bold': ['Lexend_600SemiBold'],
      },
      minHeight: { target: '44px' },
      minWidth: { target: '44px' },
    },
  },
  plugins: [],
};
