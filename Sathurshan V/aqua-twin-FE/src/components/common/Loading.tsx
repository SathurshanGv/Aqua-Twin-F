import React from 'react';
import { View, ActivityIndicator, Text } from 'react-native';
import { Colors } from '../../constants/colors';

interface LoadingProps {
  message?: string;
  inline?: boolean;
}

export const Loading: React.FC<LoadingProps> = ({ message = 'Loading...', inline = false }) => {
  if (inline) {
    return (
      <View style={{ flexDirection: 'row', alignItems: 'center' }}>
        <ActivityIndicator size="small" color={Colors.primary} />
        <Text style={{ marginLeft: 8, color: Colors.gray[600], fontSize: 14 }}>
          {message}
        </Text>
      </View>
    );
  }

  return (
    <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center' }}>
      <ActivityIndicator size="large" color={Colors.primary} />
      <Text style={{ marginTop: 12, color: Colors.gray[600], fontSize: 16 }}>
        {message}
      </Text>
    </View>
  );
};
