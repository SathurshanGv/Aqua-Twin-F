import React from 'react';
import { View, Text, Dimensions } from 'react-native';
import { LineChart } from 'react-native-chart-kit';
import type { PondHistoryPoint } from '../../types';
import { Colors } from '../../constants/colors';
import { Card } from '../common/Card';

const screenWidth = Dimensions.get('window').width;

interface ParameterChartProps {
  title: string;
  data: PondHistoryPoint[];
  parameter: string;
  color?: string;
}

export const ParameterChart: React.FC<ParameterChartProps> = ({
  title,
  data,
  parameter,
  color = Colors.primary,
}) => {
  if (!data || data.length === 0) {
    return (
      <Card style={{ padding: 24, alignItems: 'center' }}>
        <Text style={{ color: Colors.gray[500], fontSize: 14 }}>No data available</Text>
      </Card>
    );
  }

  const values = data
    .map((d) => (d as any)[parameter] as number)
    .filter((v) => typeof v === 'number');

  const labels = data
    .filter((_, i) => i % Math.ceil(data.length / 5) === 0)
    .map((d) => {
      const date = new Date(d.timestamp);
      return `${date.getHours()}:${date.getMinutes().toString().padStart(2, '0')}`;
    });

  const chartData = {
    labels: labels.length ? labels : [''],
    datasets: [
      {
        data: values.length ? values : [0],
        color: () => color,
        strokeWidth: 2,
      },
    ],
  };

  return (
    <Card style={{ marginBottom: 16 }}>
      <Text style={{ fontSize: 16, fontWeight: '600', color: Colors.gray[800], marginBottom: 12 }}>
        {title}
      </Text>
      <LineChart
        data={chartData}
        width={screenWidth - 64}
        height={180}
        chartConfig={{
          backgroundColor: Colors.white,
          backgroundGradientFrom: Colors.white,
          backgroundGradientTo: Colors.white,
          decimalPlaces: 1,
          color: () => color,
          labelColor: () => Colors.gray[500],
          propsForDots: {
            r: '3',
            strokeWidth: '2',
            stroke: color,
          },
        }}
        bezier
        style={{ borderRadius: 8 }}
        withInnerLines={false}
        withOuterLines={false}
      />
    </Card>
  );
};
