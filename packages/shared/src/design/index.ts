export const colors = {
  // Primary - Royal Blue (sampled from the JEB OS logo)
  royal: {
    50: '#E9EEFB',
    100: '#D3DDF7',
    200: '#A7BBEF',
    300: '#6FA0E8',
    400: '#3D7DD8',
    500: '#0850B8',
    600: '#003387', // Main royal blue
    700: '#002A6B',
    800: '#001C49',
    900: '#000F29',
    950: '#00081A',
  },

  // Primary - Bright Blue
  blue: {
    50: '#E9F6FE',
    100: '#D3EDFD',
    200: '#A7DBFB',
    300: '#7BC9F9',
    400: '#4FB7F7',
    500: '#0489E1', // Main bright blue
    600: '#036EB5',
    700: '#025389',
    800: '#02375C',
    900: '#011C2F',
  },

  // Accent - Leaf Green
  green: {
    50: '#EEF8ED',
    100: '#DDF1DB',
    200: '#BBE3B7',
    300: '#99D593',
    400: '#77C76F',
    500: '#51B742', // Main green
    600: '#419335',
    700: '#316E28',
    800: '#20491A',
    900: '#10250D',
  },

  // Warm paper + ink neutrals
  neutral: {
    50: '#F8F5EE',
    100: '#F1ECE1',
    200: '#E4DCCB',
    300: '#CFC3AB',
    400: '#A99C83',
    500: '#82755F',
    600: '#635846',
    700: '#4A4133',
    800: '#2F2A21',
    900: '#1A2334',
    950: '#101725',
  },

  // Premium accent - Brass
  brass: {
    200: '#ECDFBE',
    300: '#E0CB9C',
    400: '#C9A961',
    500: '#A9873F',
    600: '#866A2F',
  },

  paper: {
    50: '#FBF8F1',
    100: '#F6F1E7',
    200: '#EDE4D3',
  },

  // Semantic
  success: {
    light: '#ECFDF5',
    main: '#10B981',
    dark: '#065F46',
  },
  warning: {
    light: '#FFFAEB',
    main: '#F59E0B',
    dark: '#92400E',
  },
  error: {
    light: '#FEF2F2',
    main: '#EF4444',
    dark: '#991B1B',
  },
  info: {
    light: '#EFF6FF',
    main: '#3B82F6',
    dark: '#1E40AF',
  },
} as const;

export const spacing = {
  0: '0',
  1: '0.25rem', // 4px
  2: '0.5rem', // 8px
  3: '0.75rem', // 12px
  4: '1rem', // 16px
  5: '1.25rem', // 20px
  6: '1.5rem', // 24px
  8: '2rem', // 32px
  10: '2.5rem', // 40px
  12: '3rem', // 48px
  16: '4rem', // 64px
  20: '5rem', // 80px
  24: '6rem', // 96px
} as const;

export const borderRadius = {
  none: '0',
  sm: '0.25rem', // 4px
  md: '0.375rem', // 6px
  lg: '0.5rem', // 8px
  xl: '0.75rem', // 12px
  '2xl': '1rem', // 16px
  full: '9999px',
} as const;

export const shadows = {
  none: 'none',
  sm: '0 1px 2px 0 rgb(0 0 0 / 0.05)',
  md: '0 4px 6px -1px rgb(0 0 0 / 0.1), 0 2px 4px -2px rgb(0 0 0 / 0.1)',
  lg: '0 10px 15px -3px rgb(0 0 0 / 0.1), 0 4px 6px -4px rgb(0 0 0 / 0.1)',
  xl: '0 20px 25px -5px rgb(0 0 0 / 0.1), 0 8px 10px -6px rgb(0 0 0 / 0.1)',
} as const;

export const fontSizes = {
  xs: '0.75rem', // 12px
  sm: '0.875rem', // 14px
  base: '1rem', // 16px
  lg: '1.125rem', // 18px
  xl: '1.25rem', // 20px
  '2xl': '1.5rem', // 24px
  '3xl': '1.875rem', // 30px
  '4xl': '2.25rem', // 36px
  '5xl': '3rem', // 48px
} as const;

export const fontWeights = {
  normal: 400,
  medium: 500,
  semibold: 600,
  bold: 700,
} as const;

export const lineHeights = {
  tight: 1.25,
  normal: 1.5,
  relaxed: 1.75,
} as const;

export const transitions = {
  fast: '150ms ease',
  normal: '200ms ease',
  slow: '300ms ease',
} as const;

export const zIndices = {
  base: 0,
  dropdown: 100,
  sticky: 200,
  modal: 300,
  popover: 400,
  tooltip: 500,
  toast: 600,
} as const;

export const breakpoints = {
  sm: '640px',
  md: '768px',
  lg: '1024px',
  xl: '1280px',
  '2xl': '1536px',
} as const;

export type ColorScale = typeof colors.royal;
export type Spacing = typeof spacing;
export type BorderRadius = typeof borderRadius;
export type Shadows = typeof shadows;
export type FontSizes = typeof fontSizes;
export type FontWeights = typeof fontWeights;
