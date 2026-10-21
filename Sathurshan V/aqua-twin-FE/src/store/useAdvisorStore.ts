import { create } from 'zustand';
import type { Message, ChatSession } from '../types';
import * as chatService from '../services/chatService';
import * as localStorage from '../utils/chatStorage';
import { generateId } from '../utils/helpers';

interface AdvisorStore {
  messages: Message[];
  isTyping: boolean;
  error: string | null;

  // Session management
  sessions: ChatSession[];
  activeSessionId: string | null;

  addMessage: (message: Message) => void;
  setIsTyping: (isTyping: boolean) => void;
  clearChat: () => void;
  setError: (error: string | null) => void;

  // Session actions
  loadAllSessions: () => Promise<void>;
  createSession: (firstMessage: Message, speciesKey?: string) => Promise<void>;
  switchSession: (sessionId: string) => Promise<void>;
  deleteSession: (sessionId: string) => Promise<void>;
  saveCurrentSession: () => Promise<void>;
  startNewChat: () => void;
}

export const useAdvisorStore = create<AdvisorStore>((set, get) => ({
  messages: [],
  isTyping: false,
  error: null,
  sessions: [],
  activeSessionId: null,

  addMessage: (message) =>
    set((state) => ({ messages: [...state.messages, message] })),
  setIsTyping: (isTyping) => set({ isTyping }),
  clearChat: () => set({ messages: [] }),
  setError: (error) => set({ error }),

  loadAllSessions: async () => {
    try {
      // Try backend first (MongoDB)
      const sessions = await chatService.getSessions();
      const activeId = await localStorage.loadActiveSessionId();
      set({ sessions, activeSessionId: activeId });

      // Restore last active session's messages
      if (activeId) {
        const active = sessions.find((s) => s.sessionId === activeId);
        if (active) {
          set({ messages: active.messages });
        }
      }

      // Cache to AsyncStorage for offline use
      await localStorage.saveSessions(sessions);
    } catch {
      // Backend unreachable — fall back to AsyncStorage
      try {
        const sessions = await localStorage.loadSessions();
        const activeId = await localStorage.loadActiveSessionId();
        set({ sessions, activeSessionId: activeId });
        if (activeId) {
          const active = sessions.find((s) => s.sessionId === activeId);
          if (active) {
            set({ messages: active.messages });
          }
        }
      } catch {
        // Both failed — start fresh
      }
    }
  },

  createSession: async (firstMessage, speciesKey) => {
    const title = firstMessage.content.length > 40
      ? firstMessage.content.slice(0, 40) + '...'
      : firstMessage.content;
    const now = new Date().toISOString();

    try {
      // Try backend first
      const session = await chatService.createSession(title, speciesKey, firstMessage);
      const { sessions } = get();
      const updated = [...sessions, session];
      set({ sessions: updated, activeSessionId: session.sessionId });
      await localStorage.saveSessions(updated);
      await localStorage.saveActiveSessionId(session.sessionId);
    } catch {
      // Backend failed — create locally
      const session: ChatSession = {
        sessionId: generateId(),
        farmId: 'default',
        pondId: 'default',
        title,
        speciesKey,
        messages: [firstMessage],
        createdAt: now,
        updatedAt: now,
      };
      const { sessions } = get();
      const updated = [...sessions, session];
      set({ sessions: updated, activeSessionId: session.sessionId });
      await localStorage.saveSessions(updated);
      await localStorage.saveActiveSessionId(session.sessionId);
    }
  },

  switchSession: async (sessionId) => {
    const { sessions, messages, activeSessionId } = get();

    // Save current session before switching
    if (activeSessionId) {
      const updatedSessions = sessions.map((s) =>
        s.sessionId === activeSessionId
          ? { ...s, messages, updatedAt: new Date().toISOString() }
          : s
      );
      await localStorage.saveSessions(updatedSessions);
      set({ sessions: updatedSessions });
    }

    // Try to load from backend
    try {
      const session = await chatService.getSession(sessionId);
      if (session) {
        set({ messages: session.messages, activeSessionId: sessionId });
        await localStorage.saveActiveSessionId(sessionId);
        return;
      }
    } catch {
      // Backend failed — try local cache
    }

    // Fallback to local
    const target = sessions.find((s) => s.sessionId === sessionId);
    if (target) {
      set({ messages: target.messages, activeSessionId: sessionId });
      await localStorage.saveActiveSessionId(sessionId);
    }
  },

  deleteSession: async (sessionId) => {
    const { sessions, activeSessionId } = get();
    const updated = sessions.filter((s) => s.sessionId !== sessionId);
    set({ sessions: updated });
    await localStorage.saveSessions(updated);

    // Delete from backend
    try {
      await chatService.deleteSession(sessionId);
    } catch {
      // Backend delete failed — session is removed locally at least
    }

    // If we deleted the active session, clear messages
    if (activeSessionId === sessionId) {
      set({ messages: [], activeSessionId: null });
    }
  },

  saveCurrentSession: async () => {
    const { sessions, activeSessionId, messages } = get();
    if (!activeSessionId) return;

    // Update local cache
    const updated = sessions.map((s) =>
      s.sessionId === activeSessionId
        ? { ...s, messages, updatedAt: new Date().toISOString() }
        : s
    );
    set({ sessions: updated });
    await localStorage.saveSessions(updated);

    // Sync last message to backend
    const lastMessage = messages[messages.length - 1];
    if (lastMessage) {
      try {
        await chatService.addMessage(activeSessionId, lastMessage);
      } catch {
        // Backend sync failed — message is in local cache
      }
    }
  },

  startNewChat: () => {
    set({ messages: [], activeSessionId: null });
  },
}));
