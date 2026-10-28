export const Colors = {
  primary: '#0284C7',
  secondary: '#10B981',
  danger: '#EF4444',
  warning: '#F59E0B',
  info: '#0284C7',
  bg: '#F3F7FB',
  dark: '#0F3754',
  white: '#FFFFFF',
  gray: {
    100: '#F1F5F9',
    200: '#E2E8F0',
    300: '#CBD5E1',
    400: '#94A3B8',
    500: '#64748B',
    600: '#475569',
    700: '#334155',
    800: '#1E293B',
    900: '#0F172A',
  },
} as const;

export const RiskColors: Record<string, string> = {
  low: '#10B981',
  medium: '#F59E0B',
  high: '#EF4444',
  critical: '#7F1D1D',
};

export const ParameterColors: Record<string, string> = {
  ph: '#8B5CF6',
  temperature: '#F59E0B',
  dissolvedOxygen: '#0EA5E9',
  ammonia: '#EF4444',
  nitrite: '#EC4899',
  turbidity: '#6B7280',
  salinity: '#10B981',
  fishCount: '#3B82F6',
  feedRate: '#F97316',
};
