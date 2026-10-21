import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { Platform, View, StyleSheet } from 'react-native';
import { AppNavigator } from './src/navigation/AppNavigator';
import './global.css';

const styles = StyleSheet.create({
  webBackdrop: {
    flex: 1,
    backgroundColor: '#0B1724',
  },
  webFrame: {
    flex: 1,
    width: '100%',
    maxWidth: 420,
    alignSelf: 'center',
    borderLeftWidth: 1,
    borderRightWidth: 1,
    borderColor: '#1F2937',
    overflow: 'hidden',
  },
  fill: {
    flex: 1,
  },
});

export default function App() {
  const isWeb = Platform.OS === 'web';

  return (
    <SafeAreaProvider>
      <View style={isWeb ? styles.webBackdrop : styles.fill}>
        <View style={isWeb ? styles.webFrame : styles.fill}>
          <AppNavigator />
        </View>
      </View>
      <StatusBar style="auto" />
    </SafeAreaProvider>
  );
}
