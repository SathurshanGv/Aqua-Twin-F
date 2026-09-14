export const Colors = {
  primary: '#0EA5E9',
  secondary: '#10B981',
  danger: '#EF4444',
  warning: '#F59E0B',
  info: '#3B82F6',
  bg: '#F0F9FF',
  dark: '#0C4A6E',
  white: '#FFFFFF',
  gray: {
    100: '#F3F4F6',
    200: '#E5E7EB',
    300: '#D1D5DB',
    400: '#9CA3AF',
    500: '#6B7280',
    600: '#4B5563',
    700: '#374151',
    800: '#1F2937',
    900: '#111827',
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
