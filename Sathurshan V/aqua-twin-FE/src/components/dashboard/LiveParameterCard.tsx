import React from 'react';
import { View, Text } from 'react-native';
import { Card } from '../common/Card';
import { getRiskLevel } from '../../constants/thresholds';
import { formatValue } from '../../utils/formatters';

interface LiveParameterCardProps {
  label: string;
  parameter: string;
  value: number | undefined;
  unit: string;
  isSimulated?: boolean;
}

const RiskBadge = ({ level }: { level: 'low' | 'medium' | 'high' | 'critical' }) => {
  const styles = {
    low: 'bg-emerald-100 text-emerald-800',
    medium: 'bg-amber-100 text-amber-800',
    high: 'bg-orange-100 text-orange-800',
    critical: 'bg-red-100 text-red-800',
  };

  const labels = {
    low: 'Good',
    medium: 'Warning',
    high: 'Risk',
    critical: 'Critical',
  };

  return (
    <View className={`px-2 py-0.5 rounded-full ${styles[level]}`}>
      <Text className={`text-xs font-semibold ${styles[level]}`}>
        {labels[level]}
      </Text>
    </View>
  );
};

export const LiveParameterCard: React.FC<LiveParameterCardProps> = ({
  label,
  parameter,
  value,
  unit,
  isSimulated = false,
}) => {
  const risk = getRiskLevel(parameter, value ?? 0);
  const formatted = formatValue(value);

  return (
    <Card style={{ flex: 1, minWidth: '45%', marginBottom: 12 }}>
      <View className="flex-row justify-between items-center">
        <Text className="text-xs font-medium text-gray-500 uppercase tracking-wider">
          {label}
        </Text>
        {isSimulated && (
          <View className="bg-blue-100 px-1.5 py-0.5 rounded">
            <Text className="text-[10px] font-bold text-blue-600">SIM</Text>
          </View>
        )}
      </View>

      <View className="flex-row items-baseline mt-2">
        <Text className="text-3xl font-extrabold text-gray-900">
          {formatted}
        </Text>
        <Text className="text-sm text-gray-400 ml-1">{unit}</Text>
      </View>

      <View className="flex-row items-center mt-3">
        <RiskBadge level={risk} />
      </View>

      {/* Color-coded bottom bar */}
      <View className="mt-3 h-1 rounded-full overflow-hidden bg-gray-100">
        <View
          className={`h-full rounded-full ${
            risk === 'low'
              ? 'bg-emerald-500 w-3/4'
              : risk === 'medium'
              ? 'bg-amber-500 w-1/2'
              : risk === 'high'
              ? 'bg-orange-500 w-1/3'
              : 'bg-red-600 w-full'
          }`}
        />
      </View>
    </Card>
  );
};
