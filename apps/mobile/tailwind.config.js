/** @type {import('tailwindcss').Config} */
const checklistPreset = require('@checklist/shared/tailwind-preset');

module.exports = {
  presets: [require('nativewind/preset'), checklistPreset],
  content: ['./App.{js,jsx,ts,tsx}', './src/**/*.{js,jsx,ts,tsx}'],
  theme: {
    extend: {},
  },
  plugins: [],
};
