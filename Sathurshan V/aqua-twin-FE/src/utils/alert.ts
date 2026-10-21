import { Alert, Platform } from 'react-native';

// Web builds have no DOM lib types; browser globals are accessed via globalThis
const webAlert = (msg: string) => (globalThis as any).alert?.(msg);
const webConfirm = (msg: string) => (globalThis as any).confirm?.(msg) ?? false;

export function showAlert(title: string, message?: string) {
  if (Platform.OS === 'web') {
    webAlert(message ? `${title}\n\n${message}` : title);
    return;
  }
  Alert.alert(title, message);
}

export function confirmAlert(title: string, message: string, onConfirm: () => void, confirmText = 'OK') {
  if (Platform.OS === 'web') {
    if (webConfirm(`${title}\n\n${message}`)) onConfirm();
    return;
  }
  Alert.alert(title, message, [
    { text: 'Cancel', style: 'cancel' },
    { text: confirmText, style: 'destructive', onPress: onConfirm },
  ]);
}
