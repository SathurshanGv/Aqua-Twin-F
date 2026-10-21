import api from '../api/axiosInstance';
import type { ChatSession, Message } from '../types';
import { useAuthStore } from '../store/useAuthStore';

const isAuthenticated = () => {
  const user = useAuthStore.getState().user;
  return !!user?.token || !!user?.uid;
};

const getUserId = () => {
  const user = useAuthStore.getState().user;
  return user?.uid ?? 'aquavolt-dev';
};

export async function getSessions(): Promise<ChatSession[]> {
  if (!isAuthenticated()) return [];
  try {
    const { data } = await api.get('/chat-sessions/public');
    return data.data || [];
  } catch {
    return [];
  }
}

export async function createSession(title: string, speciesKey?: string, firstMessage?: Message): Promise<ChatSession> {
  const { data } = await api.post('/chat-sessions/public', {
    title,
    speciesKey,
    firstMessage,
  });
  return data.data;
}

export async function getSession(sessionId: string): Promise<ChatSession | null> {
  try {
    const { data } = await api.get(`/chat-sessions/public/${sessionId}`);
    return data.data;
  } catch {
    return null;
  }
}

export async function addMessage(sessionId: string, message: Message): Promise<ChatSession | null> {
  const { data } = await api.post(`/chat-sessions/public/${sessionId}/messages`, { message });
  return data.data;
}

export async function updateSession(sessionId: string, updates: { title?: string; speciesKey?: string }): Promise<ChatSession | null> {
  const { data } = await api.patch(`/chat-sessions/public/${sessionId}`, updates);
  return data.data;
}

export async function deleteSession(sessionId: string): Promise<boolean> {
  try {
    const { data } = await api.delete(`/chat-sessions/public/${sessionId}`);
    return data.success;
  } catch {
    return false;
  }
}
