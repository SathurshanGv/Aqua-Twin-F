import React from 'react';
import { View, Text, Switch } from 'react-native';
import { Colors } from '../../constants/colors';
import { Card } from '../common/Card';
import { usePondStore } from '../../store/usePondStore';

export const RealVsSimulatedToggle: React.FC = () => {
  const { isSimulated, toggleSimulation } = usePondStore();

  return (
    <Card style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
      <View>
        <Text style={{ fontSize: 16, fontWeight: '600', color: Colors.gray[800] }}>
          View Mode
        </Text>
        <Text style={{ fontSize: 13, color: Colors.gray[500], marginTop: 2 }}>
          {isSimulated ? 'Simulated predictions' : 'Live sensor readings'}
        </Text>
      </View>
      <Switch
        value={isSimulated}
        onValueChange={toggleSimulation}
        trackColor={{ false: Colors.gray[300], true: Colors.primary + '80' }}
        thumbColor={isSimulated ? Colors.primary : Colors.gray[400]}
      />
    </Card>
  );
};
