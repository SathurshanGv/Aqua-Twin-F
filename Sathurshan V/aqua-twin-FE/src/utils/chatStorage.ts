import AsyncStorage from '@react-native-async-storage/async-storage';
import type { ChatSession, Message } from '../types';

const SESSIONS_KEY = '@advisor_sessions';
const ACTIVE_SESSION_KEY = '@advisor_active_session';

export async function saveSessions(sessions: ChatSession[]): Promise<void> {
  await AsyncStorage.setItem(SESSIONS_KEY, JSON.stringify(sessions));
}

export async function loadSessions(): Promise<ChatSession[]> {
  const raw = await AsyncStorage.getItem(SESSIONS_KEY);
  return raw ? JSON.parse(raw) : [];
}

export async function saveActiveSessionId(id: string): Promise<void> {
  await AsyncStorage.setItem(ACTIVE_SESSION_KEY, id);
}

export async function loadActiveSessionId(): Promise<string | null> {
  return AsyncStorage.getItem(ACTIVE_SESSION_KEY);
}
