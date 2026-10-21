import React from 'react';
import { View, Text, useWindowDimensions } from 'react-native';
import { LineChart } from 'react-native-chart-kit';
import type { PondHistoryPoint } from '../../types';
import { Colors } from '../../constants/colors';
import { Card } from '../common/Card';

const FRAME_WIDTH = 420; // max app width — matches the centered web frame in App.tsx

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
  const { width } = useWindowDimensions();
  const chartWidth = Math.min(width, FRAME_WIDTH) - 64;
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

  // For ranges > 2 days, label with dates instead of times
  const spanMs = data.length > 1
    ? new Date(data[data.length - 1].timestamp).getTime() - new Date(data[0].timestamp).getTime()
    : 0;
  const useDate = spanMs > 2 * 24 * 60 * 60 * 1000;

  const labels = data
    .filter((_, i) => i % Math.ceil(data.length / 5) === 0)
    .map((d) => {
      const date = new Date(d.timestamp);
      if (useDate) {
        return `${date.getDate()}/${date.getMonth() + 1}`;
      }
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
        width={chartWidth}
        height={180}
        chartConfig={{
          backgroundColor: Colors.white,
          backgroundGradientFrom: Colors.white,
          backgroundGradientTo: Colors.white,
          decimalPlaces: 1,
          color: () => color,
          labelColor: () => Colors.gray[500],
          propsForDots: {
            r: data.length > 60 ? '0' : '3',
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
