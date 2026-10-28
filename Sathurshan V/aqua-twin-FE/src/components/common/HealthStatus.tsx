import React from 'react';
import { View, Text } from 'react-native';
import type { RiskLevel } from '../../types';
import { Colors } from '../../constants/theme';

const TONE: Record<string, { bg: string; text: string; dot: string }> = {
  low:      { bg: Colors.successLight, text: Colors.successDark, dot: Colors.success },
  medium:   { bg: Colors.warningLight, text: Colors.warningDark, dot: Colors.warning },
  high:     { bg: Colors.errorLight,   text: Colors.errorDark,   dot: Colors.error },
  critical: { bg: '#FEE2E2',           text: '#7F1D1D',          dot: '#B91C1C' },
};

interface HealthStatusProps {
  level: RiskLevel;
  label?: string;
}

export const HealthStatus: React.FC<HealthStatusProps> = ({ level, label }) => {
  const tone = TONE[level] ?? { bg: Colors.gray100, text: Colors.gray500, dot: Colors.gray400 };
  const displayLabel = label ?? level.charAt(0).toUpperCase() + level.slice(1);

  return (
    <View
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        alignSelf: 'flex-start',
        backgroundColor: tone.bg,
        paddingHorizontal: 12,
        paddingVertical: 6,
        borderRadius: 9999,
      }}
    >
      <View
        style={{
          width: 8,
          height: 8,
          borderRadius: 4,
          backgroundColor: tone.dot,
          marginRight: 6,
        }}
      />
      <Text style={{ color: tone.text, fontSize: 13, fontWeight: '600', letterSpacing: 0.2 }}>
        {displayLabel}
      </Text>
    </View>
  );
};
