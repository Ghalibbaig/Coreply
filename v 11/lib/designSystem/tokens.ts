/**
 * CoReply Design System Tokens
 * Single source of truth for colors, spacing, typography, shadows, and breakpoints.
 * Use CSS variables (injected by ThemeProvider) in Tailwind for design consistency.
 */

export const colors = {
  // Brand
  primary:   { 50: '#eef2ff', 100: '#e0e7ff', 200: '#c7d2fe', 300: '#a5b4fc', 400: '#818cf8', 500: '#6366f1', 600: '#4f46e5', 700: '#4338ca', 800: '#3730a3', 900: '#312e81' },
  secondary: { 50: '#fdf4ff', 100: '#fae8ff', 200: '#f5d0fe', 300: '#f0abfc', 400: '#e879f9', 500: '#d946ef', 600: '#c026d3', 700: '#a21caf', 800: '#86198f', 900: '#701a75' },

  // Semantic
  success: { light: '#dcfce7', DEFAULT: '#22c55e', dark: '#166534' },
  warning: { light: '#fef9c3', DEFAULT: '#eab308', dark: '#713f12' },
  error:   { light: '#fee2e2', DEFAULT: '#ef4444', dark: '#7f1d1d' },
  info:    { light: '#dbeafe', DEFAULT: '#3b82f6', dark: '#1e3a5f' },

  // Neutrals
  neutral: {
    0:   '#ffffff',
    50:  '#f8fafc',
    100: '#f1f5f9',
    200: '#e2e8f0',
    300: '#cbd5e1',
    400: '#94a3b8',
    500: '#64748b',
    600: '#475569',
    700: '#334155',
    800: '#1e293b',
    900: '#0f172a',
    950: '#020617',
  },

  // Channels
  channels: {
    whatsapp:  '#25D366',
    facebook:  '#1877F2',
    instagram: '#E1306C',
    telegram:  '#0088cc',
    tiktok:    '#010101',
    email:     '#6366f1',
    web:       '#8b5cf6',
    voice:     '#f59e0b',
  },
} as const;

export const spacing = {
  0:   '0px',
  1:   '4px',
  2:   '8px',
  3:   '12px',
  4:   '16px',
  5:   '20px',
  6:   '24px',
  8:   '32px',
  10:  '40px',
  12:  '48px',
  16:  '64px',
  20:  '80px',
  24:  '96px',
} as const;

export const typography = {
  fontFamily: {
    sans:  "'Plus Jakarta Sans', system-ui, -apple-system, sans-serif",
    mono:  "'JetBrains Mono', 'Fira Code', 'Courier New', monospace",
  },
  fontSize: {
    xs:   ['11px', { lineHeight: '16px' }],
    sm:   ['12px', { lineHeight: '18px' }],
    base: ['14px', { lineHeight: '20px' }],
    md:   ['16px', { lineHeight: '24px' }],
    lg:   ['18px', { lineHeight: '28px' }],
    xl:   ['20px', { lineHeight: '30px' }],
    '2xl':['24px', { lineHeight: '32px' }],
    '3xl':['30px', { lineHeight: '36px' }],
    '4xl':['36px', { lineHeight: '40px' }],
  },
  fontWeight: {
    normal:    400,
    medium:    500,
    semibold:  600,
    bold:      700,
    extrabold: 800,
    black:     900,
  },
} as const;

export const radii = {
  none: '0px',
  sm:   '4px',
  md:   '8px',
  lg:   '12px',
  xl:   '16px',
  '2xl':'20px',
  '3xl':'24px',
  full: '9999px',
} as const;

export const shadows = {
  sm:    '0 1px 2px 0 rgb(0 0 0 / 0.05)',
  md:    '0 4px 6px -1px rgb(0 0 0 / 0.1), 0 2px 4px -2px rgb(0 0 0 / 0.1)',
  lg:    '0 10px 15px -3px rgb(0 0 0 / 0.1), 0 4px 6px -4px rgb(0 0 0 / 0.1)',
  xl:    '0 20px 25px -5px rgb(0 0 0 / 0.1), 0 8px 10px -6px rgb(0 0 0 / 0.1)',
  '2xl': '0 25px 50px -12px rgb(0 0 0 / 0.25)',
  glow:  '0 0 20px rgb(99 102 241 / 0.3)',
  none:  'none',
} as const;

export const breakpoints = {
  xs:  '480px',
  sm:  '640px',
  md:  '768px',
  lg:  '1024px',
  xl:  '1280px',
  '2xl':'1536px',
} as const;

export const transitions = {
  fast:   'all 0.1s ease-out',
  base:   'all 0.2s ease-out',
  slow:   'all 0.3s ease-out',
  spring: 'all 0.4s cubic-bezier(0.34, 1.56, 0.64, 1)',
} as const;

export const zIndex = {
  base:       0,
  raised:     10,
  dropdown:   100,
  sticky:     200,
  overlay:    300,
  modal:      400,
  popover:    500,
  toast:      600,
  tooltip:    700,
} as const;

/** CSS custom properties string for injection into :root */
export function getCSSVariables(dark = false): string {
  const c = colors;
  return `
    --color-primary: ${c.primary[500]};
    --color-primary-hover: ${c.primary[600]};
    --color-primary-light: ${c.primary[100]};
    --color-secondary: ${c.secondary[500]};
    --color-success: ${c.success.DEFAULT};
    --color-warning: ${c.warning.DEFAULT};
    --color-error: ${c.error.DEFAULT};
    --color-info: ${c.info.DEFAULT};

    --color-bg: ${dark ? c.neutral[950] : c.neutral[0]};
    --color-bg-subtle: ${dark ? c.neutral[900] : c.neutral[50]};
    --color-bg-muted: ${dark ? c.neutral[800] : c.neutral[100]};
    --color-surface: ${dark ? '#0D1117' : '#ffffff'};
    --color-surface-raised: ${dark ? '#161b22' : '#f8fafc'};

    --color-border: ${dark ? 'rgba(255,255,255,0.06)' : c.neutral[200]};
    --color-border-strong: ${dark ? 'rgba(255,255,255,0.12)' : c.neutral[300]};

    --color-text-primary: ${dark ? c.neutral[50] : c.neutral[900]};
    --color-text-secondary: ${dark ? c.neutral[400] : c.neutral[600]};
    --color-text-muted: ${dark ? c.neutral[600] : c.neutral[400]};
    --color-text-inverse: ${dark ? c.neutral[900] : c.neutral[0]};

    --radius-sm: ${radii.sm};
    --radius-md: ${radii.md};
    --radius-lg: ${radii.lg};
    --radius-xl: ${radii.xl};
    --radius-2xl: ${radii['2xl']};
    --radius-full: ${radii.full};

    --shadow-sm: ${shadows.sm};
    --shadow-md: ${shadows.md};
    --shadow-lg: ${shadows.lg};
    --shadow-xl: ${shadows.xl};
    --shadow-glow: ${shadows.glow};
  `;
}

export default { colors, spacing, typography, radii, shadows, breakpoints, transitions, zIndex };
