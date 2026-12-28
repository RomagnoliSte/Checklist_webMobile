/**
 * Design Tokens Compartilhados (Web + Mobile) — Módulo Checklist Veicular.
 */

export const themeColors = {
  // Status Operacionais e Alertas
  'status-progress': '#0369A1',
  'on-status-progress': '#FFFFFF',
  'status-progress-bg': '#E0F2FE',
  'on-status-progress-bg': '#0C4A6E',

  'status-success': '#15803D',
  'on-status-success': '#FFFFFF',
  'status-success-bg': '#DCFCE7',
  'on-status-success-bg': '#14532D',

  'status-warning': '#B45309',
  'on-status-warning': '#FFFFFF',
  'status-warning-bg': '#FEF3C7',
  'on-status-warning-bg': '#78350F',

  'status-info': '#4338CA',
  'on-status-info': '#FFFFFF',
  'status-info-bg': '#E0E7FF',
  'on-status-info-bg': '#312E81',

  'badge-neutral-bg': '#EFF1F3',
  'on-badge-neutral-bg': '#3A485B',

  // Marca & Ação (Light Theme)
  'light-primary': '#00142F',
  'light-on-primary': '#FFFFFF',
  'light-primary-container': '#0F294A',
  'light-on-primary-container': '#FFFFFF',

  'light-secondary': '#515F74',
  'light-on-secondary': '#FFFFFF',
  'light-secondary-container': '#D5E3FC',
  'light-on-secondary-container': '#183152',

  'light-tertiary': '#230F00',
  'light-on-tertiary': '#FFFFFF',
  'light-tertiary-container': '#402100',
  'light-on-tertiary-container': '#FFEEE1',

  'light-error': '#BA1A1A',
  'light-on-error': '#FFFFFF',
  'light-error-container': '#FFDAD6',
  'light-on-error-container': '#93000A',

  // Superfícies, Texto e Bordas
  'light-background': '#F7F9FB',
  'light-on-background': '#191C1E',
  'light-surface': '#F7F9FB',
  'light-surface-dim': '#D8DADC',
  'light-surface-bright': '#FFFFFF',
  'light-surface-container-lowest': '#FFFFFF',
  'light-surface-container-low': '#F2F4F6',
  'light-surface-container': '#ECEEF0',
  'light-surface-container-high': '#E6E8EA',
  'light-surface-container-highest': '#E0E3E5',
  'light-on-surface': '#191C1E',
  'light-surface-variant': '#E0E2EB',
  'light-on-surface-variant': '#44474E',
  'light-outline': '#74777F',
  'light-outline-variant': '#C4C6CF',
  'light-inverse-surface': '#2D3133',
  'light-inverse-on-surface': '#EFF1F3',
  'light-inverse-primary': '#B0C8F1',
} as const;

export const themeBorderRadius = {
  sm: '4px',
  DEFAULT: '8px',
  md: '12px',
  lg: '16px',
  full: '9999px',
} as const;

export const themeBorderRadiusPx = {
  sm: 4,
  DEFAULT: 8,
  md: 12,
  lg: 16,
  full: 9999,
} as const;

export const themeSpacing = {
  'gutter-xs': '4px',
  'gutter-sm': '8px',
  'gutter-md': '16px',
  'gutter-lg': '24px',
  'gutter-xl': '32px',
  section: '32px',
  'page-margin': '16px',
} as const;

export const themeSpacingPx = {
  'gutter-xs': 4,
  'gutter-sm': 8,
  'gutter-md': 16,
  'gutter-lg': 24,
  'gutter-xl': 32,
  section: 32,
  'page-margin': 16,
} as const;

export const themeFontFamily = {
  headline: ['"Mulish"', 'sans-serif'],
  title: ['"Mulish"', 'sans-serif'],
  body: ['"Instrument Sans"', 'sans-serif'],
  label: ['"Instrument Sans"', 'sans-serif'],
  mono: ['"Source Code Pro"', 'monospace'],
} as const;

export const themeFontFamilyNative = {
  headline: 'Mulish_700Bold',
  headlineSemiBold: 'Mulish_600SemiBold',
  headlineExtraBold: 'Mulish_800ExtraBold',
  title: 'Mulish_700Bold',
  body: 'InstrumentSans_400Regular',
  bodyMedium: 'InstrumentSans_500Medium',
  label: 'InstrumentSans_600SemiBold',
  labelBold: 'InstrumentSans_700Bold',
  mono: 'SourceCodePro_600SemiBold',
  monoMedium: 'SourceCodePro_500Medium',
  monoBold: 'SourceCodePro_700Bold',
} as const;

export type FontSizeToken = [
  string,
  { lineHeight: string; letterSpacing: string; fontWeight: string },
];

export const themeFontSize: Record<string, FontSizeToken> = {
  'headline-lg': ['28px', { lineHeight: '36px', letterSpacing: '-0.25px', fontWeight: '700' }],
  'headline-md': ['22px', { lineHeight: '28px', letterSpacing: '-0.15px', fontWeight: '700' }],
  'title-lg': ['18px', { lineHeight: '24px', letterSpacing: '0px', fontWeight: '700' }],
  'title-md': ['16px', { lineHeight: '22px', letterSpacing: '0px', fontWeight: '700' }],
  'body-lg': ['16px', { lineHeight: '24px', letterSpacing: '0px', fontWeight: '400' }],
  'body-md': ['14px', { lineHeight: '20px', letterSpacing: '0px', fontWeight: '400' }],
  'body-sm': ['12px', { lineHeight: '16px', letterSpacing: '0.1px', fontWeight: '400' }],
  'label-lg': ['14px', { lineHeight: '20px', letterSpacing: '0.1px', fontWeight: '600' }],
  'label-md': ['12px', { lineHeight: '16px', letterSpacing: '0.2px', fontWeight: '600' }],
  'label-sm': ['12px', { lineHeight: '14px', letterSpacing: '0.25px', fontWeight: '600' }],
  'mono-md': ['14px', { lineHeight: '20px', letterSpacing: '0.2px', fontWeight: '600' }],
  'mono-sm': ['12px', { lineHeight: '16px', letterSpacing: '0.2px', fontWeight: '600' }],
};

export const themeTransitions = {
  duration: {
    'state-change': '120ms',
    'surface-enter': '200ms',
  },
  delay: {
    'state-change': '0ms',
    'surface-enter': '0ms',
  },
  timingFunction: {
    'state-change': 'ease-out',
    'surface-enter': 'cubic-bezier(0.2, 0, 0, 1)',
  },
} as const;

export const designTokens = {
  colors: themeColors,
  borderRadius: themeBorderRadius,
  borderRadiusPx: themeBorderRadiusPx,
  spacing: themeSpacing,
  spacingPx: themeSpacingPx,
  fontFamily: themeFontFamily,
  fontFamilyNative: themeFontFamilyNative,
  fontSize: themeFontSize,
  transitions: themeTransitions,
} as const;

export type ThemeColorToken = keyof typeof themeColors;
export type ThemeSpacingToken = keyof typeof themeSpacing;
export type ThemeRadiusToken = keyof typeof themeBorderRadius;
