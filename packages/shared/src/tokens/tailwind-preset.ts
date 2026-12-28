import {
  themeBorderRadius,
  themeColors,
  themeFontFamily,
  themeFontSize,
  themeSpacing,
  themeTransitions,
} from './design-tokens.js';

/**
 * Tailwind CSS / NativeWind Preset compartilhado entre apps/web e apps/mobile.
 */
export const checklistTailwindPreset = {
  theme: {
    extend: {
      colors: { ...themeColors },
      borderRadius: { ...themeBorderRadius },
      spacing: { ...themeSpacing },
      fontFamily: {
        headline: [...themeFontFamily.headline],
        title: [...themeFontFamily.title],
        body: [...themeFontFamily.body],
        label: [...themeFontFamily.label],
        mono: [...themeFontFamily.mono],
      },
      fontSize: { ...themeFontSize },
      transitionDuration: { ...themeTransitions.duration },
      transitionDelay: { ...themeTransitions.delay },
      transitionTimingFunction: { ...themeTransitions.timingFunction },
    },
  },
};

export default checklistTailwindPreset;
