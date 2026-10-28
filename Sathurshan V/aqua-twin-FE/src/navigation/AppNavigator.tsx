import React from 'react';
import { NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { TabNavigator } from './TabNavigator';
import { AuthScreen } from '../screens/AuthScreen';
import { PredictionResultScreen } from '../screens/PredictionResultScreen';
import { SimulationLabScreen } from '../screens/SimulationLabScreen';
import type { ScenarioResult } from '../types';
import { useAuthStore } from '../store/useAuthStore';
import { useAuthListener } from '../hooks/useAuthListener';

export type RootStackParamList = {
  Auth: undefined;
  Main: undefined;
  PredictionResult: {
    result: ScenarioResult;
    stationLabel?: string;
  };
  SimulationLab: undefined;
};

const Stack = createNativeStackNavigator<RootStackParamList>();

export const AppNavigator: React.FC = () => {
  useAuthListener(); // Load persisted auth state (JWT from AWS)
  const user = useAuthStore((s) => s.user);
  const loading = useAuthStore((s) => s.loading);

  return (
    <NavigationContainer>
      <Stack.Navigator screenOptions={{ headerShown: false }}>
        {user ? (
          <>
            <Stack.Screen name="Main" component={TabNavigator} />
            <Stack.Screen
              name="PredictionResult"
              component={PredictionResultScreen}
              options={{ animation: 'slide_from_bottom', headerShown: false }}
            />
            <Stack.Screen
              name="SimulationLab"
              component={SimulationLabScreen}
              options={{ animation: 'slide_from_right', headerShown: false }}
            />
          </>
        ) : (
          <Stack.Screen name="Auth" component={AuthScreen} />
        )}
      </Stack.Navigator>
    </NavigationContainer>
  );
};
