import type { Config } from 'tailwindcss';
import forms from '@tailwindcss/forms';
import checklistPreset from '@checklist/shared/tailwind-preset';

export default {
  darkMode: 'class',
  presets: [checklistPreset as Config],
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  plugins: [forms],
} satisfies Config;
