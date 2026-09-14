import React from 'react';
import { View, Text } from 'react-native';
import type { RiskLevel } from '../../types';
import { RiskColors, Colors } from '../../constants/colors';

interface HealthStatusProps {
  level: RiskLevel;
  label?: string;
}

export const HealthStatus: React.FC<HealthStatusProps> = ({ level, label }) => {
  const color = RiskColors[level] ?? Colors.gray[400];
  const displayLabel = label ?? level.charAt(0).toUpperCase() + level.slice(1);

  return (
    <View style={{ flexDirection: 'row', alignItems: 'center' }}>
      <View
        style={{
          width: 10,
          height: 10,
          borderRadius: 5,
          backgroundColor: color,
          marginRight: 6,
        }}
      />
      <Text style={{ color, fontSize: 13, fontWeight: '600' }}>
        {displayLabel}
      </Text>
    </View>
  );
};
