import React from 'react';
import { View, ViewStyle } from 'react-native';
import { Colors, Shadow, BorderRadius } from '../../constants/theme';

interface CardProps {
  children: React.ReactNode;
  style?: ViewStyle;
}

export const Card: React.FC<CardProps> = ({ children, style }) => {
  return (
    <View
      style={{
        backgroundColor: Colors.surface,
        borderRadius: BorderRadius.xl,
        borderWidth: 1,
        borderColor: Colors.borderLight,
        padding: 18,
        ...Shadow.md,
        ...style,
      }}
    >
      {children}
    </View>
  );
};
