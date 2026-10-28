export const Colors = {
  // Primary Aqua Twin Colors — deeper, more saturated cyan for a premium feel
  primary: '#0284C7',
  primaryDark: '#075985',
  primaryLight: '#38BDF8',

  // Secondary Colors
  secondary: '#10B981',
  secondaryDark: '#059669',
  secondaryLight: '#34D399',

  // Accent Colors
  accent: '#F59E0B',
  accentDark: '#B45309',
  accentLight: '#FCD34D',

  // Status Colors
  success: '#10B981',
  successLight: '#D1FAE5',
  successDark: '#047857',

  warning: '#F59E0B',
  warningLight: '#FEF3C7',
  warningDark: '#B45309',

  error: '#EF4444',
  errorLight: '#FEE2E2',
  errorDark: '#B91C1C',

  info: '#0284C7',
  infoLight: '#E0F2FE',
  infoDark: '#0369A1',

  // Neutral Colors — cool slate family (blue-tinted, softer than pure gray)
  white: '#FFFFFF',
  gray50: '#F8FAFC',
  gray100: '#F1F5F9',
  gray200: '#E2E8F0',
  gray300: '#CBD5E1',
  gray400: '#94A3B8',
  gray500: '#64748B',
  gray600: '#475569',
  gray700: '#334155',
  gray800: '#1E293B',
  gray900: '#0F172A',

  // Background Colors — soft blue-tinted canvas
  background: '#F3F7FB',
  surface: '#FFFFFF',
  surfaceSoft: '#F8FAFC',
  card: '#FFFFFF',

  // Text Colors — slightly softer than pure black for premium typography
  textPrimary: '#0F172A',
  textSecondary: '#475569',
  textTertiary: '#94A3B8',
  textInverse: '#FFFFFF',

  // Border Colors — softer, tinted edges
  border: '#E2E8F0',
  borderLight: '#EDF2F7',
  borderDark: '#CBD5E1',

  // Shadow Colors — navy-tinted (diffuse colored shadows = premium)
  shadow: 'rgba(15, 55, 90, 0.12)',
  shadowDark: 'rgba(15, 45, 75, 0.18)',
};

export const Spacing = {
  xs: 4,
  sm: 8,
  md: 16,
  lg: 24,
  xl: 32,
  xxl: 48,
  xxxl: 64,
};

export const BorderRadius = {
  sm: 6,
  md: 10,
  lg: 14,
  xl: 18,
  xxl: 26,
  full: 9999,
};

export const Typography = {
  // Font Sizes
  xs: 12,
  sm: 14,
  base: 16,
  lg: 18,
  xl: 20,
  xxl: 24,
  xxxl: 28,
  huge: 32,
  
  // Font Weights
  light: '300' as const,
  normal: '400' as const,
  medium: '500' as const,
  semibold: '600' as const,
  bold: '700' as const,
  extrabold: '800' as const,
};

export const Shadow = {
  sm: {
    shadowColor: Colors.shadow,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.5,
    shadowRadius: 6,
    elevation: 2,
  },
  md: {
    shadowColor: Colors.shadow,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.8,
    shadowRadius: 14,
    elevation: 4,
  },
  lg: {
    shadowColor: Colors.shadow,
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 1,
    shadowRadius: 22,
    elevation: 8,
  },
  xl: {
    shadowColor: Colors.shadowDark,
    shadowOffset: { width: 0, height: 12 },
    shadowOpacity: 1,
    shadowRadius: 30,
    elevation: 12,
  },
};
