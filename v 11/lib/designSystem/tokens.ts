/**
 * Typed aliases for the canonical CSS design tokens in styles/tokens.css.
 * Keep runtime color and layout values in that stylesheet; these aliases let
 * TypeScript components consume the same contract without copying values.
 */
const palette = (name: string) => `var(--color-${name})`;

export const colors = {
  primary: {
    50: palette('primary-50'),
    100: palette('primary-100'),
    200: palette('primary-200'),
    300: palette('primary-300'),
    400: palette('primary-400'),
    500: palette('primary'),
    600: palette('primary-hover'),
    700: palette('primary-700'),
    800: palette('primary-800'),
    900: palette('primary-900'),
  },
  secondary: {
    50: palette('secondary-50'),
    100: palette('secondary-100'),
    200: palette('secondary-200'),
    300: palette('secondary-300'),
    400: palette('secondary-400'),
    500: palette('secondary-500'),
    600: palette('secondary-600'),
    700: palette('secondary-700'),
    800: palette('secondary-800'),
    900: palette('secondary-900'),
  },
  success: { light: 'rgb(var(--color-success-rgb) / 0.12)', DEFAULT: palette('success'), dark: palette('success') },
  warning: { light: 'rgb(var(--color-warning-rgb) / 0.12)', DEFAULT: palette('warning'), dark: palette('warning') },
  error: { light: 'rgb(var(--color-error-rgb) / 0.12)', DEFAULT: palette('error'), dark: palette('error') },
  info: { light: 'rgb(var(--color-info-rgb) / 0.12)', DEFAULT: palette('info'), dark: palette('info') },
  neutral: {
    0: palette('neutral-0'),
    50: palette('neutral-50'),
    100: palette('neutral-100'),
    200: palette('neutral-200'),
    300: palette('neutral-300'),
    400: palette('neutral-400'),
    500: palette('neutral-500'),
    600: palette('neutral-600'),
    700: palette('neutral-700'),
    800: palette('neutral-800'),
    900: palette('neutral-900'),
    950: palette('neutral-950'),
  },
  channels: {
    whatsapp: palette('channel-whatsapp'),
    facebook: palette('channel-facebook'),
    instagram: palette('channel-instagram'),
    telegram: palette('channel-telegram'),
    tiktok: palette('channel-tiktok'),
    email: palette('channel-email'),
    web: palette('channel-web'),
    voice: palette('channel-voice'),
  },
} as const;

export const spacing = {
  0: 'var(--space-0)',
  1: 'var(--space-1)',
  2: 'var(--space-2)',
  3: 'var(--space-3)',
  4: 'var(--space-4)',
  5: 'var(--space-5)',
  6: 'var(--space-6)',
  8: 'var(--space-8)',
  10: 'var(--space-10)',
  12: 'var(--space-12)',
  16: 'var(--space-16)',
  20: 'var(--space-20)',
  24: 'var(--space-24)',
} as const;

export const typography = {
  fontFamily: {
    sans: 'var(--font-sans)',
    mono: 'var(--font-mono)',
  },
  fontSize: {
    xs: ['var(--font-size-xs)', { lineHeight: 'var(--line-height-xs)' }],
    sm: ['var(--font-size-sm)', { lineHeight: 'var(--line-height-sm)' }],
    base: ['var(--font-size-base)', { lineHeight: 'var(--line-height-base)' }],
    md: ['var(--font-size-md)', { lineHeight: 'var(--line-height-md)' }],
    lg: ['var(--font-size-lg)', { lineHeight: 'var(--line-height-lg)' }],
    xl: ['var(--font-size-xl)', { lineHeight: 'var(--line-height-xl)' }],
    '2xl': ['var(--font-size-2xl)', { lineHeight: 'var(--line-height-2xl)' }],
    '3xl': ['var(--font-size-3xl)', { lineHeight: 'var(--line-height-3xl)' }],
    '4xl': ['var(--font-size-4xl)', { lineHeight: 'var(--line-height-4xl)' }],
  },
  fontWeight: {
    normal: 400,
    medium: 500,
    semibold: 600,
    bold: 700,
    extrabold: 800,
    black: 900,
  },
} as const;

export const radii = {
  none: '0px',
  sm: 'var(--radius-sm)',
  md: 'var(--radius-md)',
  lg: 'var(--radius-lg)',
  xl: 'var(--radius-xl)',
  '2xl': 'var(--radius-2xl)',
  '3xl': 'var(--radius-3xl)',
  full: 'var(--radius-full)',
} as const;

export const shadows = {
  sm: 'var(--shadow-sm)',
  md: 'var(--shadow-md)',
  lg: 'var(--shadow-lg)',
  xl: 'var(--shadow-elev-3)',
  '2xl': 'var(--shadow-elev-4)',
  glow: 'var(--shadow-glow)',
  none: 'none',
} as const;

export const breakpoints = {
  xs: '480px',
  sm: '640px',
  md: '768px',
  lg: '1024px',
  xl: '1280px',
  '2xl': '1536px',
} as const;

export const transitions = {
  fast: 'all var(--transition-fast)',
  base: 'all var(--transition-base)',
  slow: 'all var(--transition-slow)',
  spring: 'all 320ms cubic-bezier(0.22, 1, 0.36, 1)',
} as const;

export const zIndex = {
  base: 'var(--z-base)',
  raised: 'var(--z-sticky)',
  dropdown: 'var(--z-popover)',
  sticky: 'var(--z-sticky)',
  overlay: 'var(--z-drawer)',
  modal: 'var(--z-modal)',
  popover: 'var(--z-popover)',
  toast: 'var(--z-toast)',
  tooltip: 'var(--z-toast)',
} as const;

export default { colors, spacing, typography, radii, shadows, breakpoints, transitions, zIndex };
