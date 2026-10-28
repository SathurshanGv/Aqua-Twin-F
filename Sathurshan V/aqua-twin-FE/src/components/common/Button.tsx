import React from 'react';
import { TouchableOpacity, Text, ActivityIndicator, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Colors } from '../../constants/theme';

interface ButtonProps {
  title: string;
  onPress: () => void;
  variant?: 'primary' | 'secondary' | 'danger';
  disabled?: boolean;
  loading?: boolean;
}

const GRADIENTS: Record<string, [string, string]> = {
  primary: ['#0EA5E9', '#0284C7'],
  secondary: ['#34D399', '#059669'],
  danger: ['#F87171', '#DC2626'],
};

export const Button: React.FC<ButtonProps> = ({
  title,
  onPress,
  variant = 'primary',
  disabled = false,
  loading = false,
}) => {
  const body = loading ? (
    <ActivityIndicator color={Colors.white} />
  ) : (
    <Text style={{ color: Colors.textInverse, fontSize: 15, fontWeight: '700', letterSpacing: 0.3 }}>
      {title}
    </Text>
  );

  return (
    <TouchableOpacity
      onPress={onPress}
      disabled={disabled || loading}
      activeOpacity={0.85}
      style={{ opacity: disabled ? 0.6 : 1 }}
    >
      {disabled ? (
        <View
          style={{
            backgroundColor: Colors.gray200,
            paddingVertical: 14,
            paddingHorizontal: 24,
            borderRadius: 14,
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          {body}
        </View>
      ) : (
        <LinearGradient
          colors={GRADIENTS[variant]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={{
            paddingVertical: 14,
            paddingHorizontal: 24,
            borderRadius: 14,
            alignItems: 'center',
            justifyContent: 'center',
            shadowColor: 'rgba(2, 132, 199, 0.4)',
            shadowOffset: { width: 0, height: 6 },
            shadowOpacity: 1,
            shadowRadius: 14,
            elevation: 6,
          }}
        >
          {body}
        </LinearGradient>
      )}
    </TouchableOpacity>
  );
};
