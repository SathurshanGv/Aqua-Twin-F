import { create } from 'zustand';
import type { Message } from '../types';

interface AdvisorStore {
  messages: Message[];
  isTyping: boolean;
  error: string | null;

  addMessage: (message: Message) => void;
  setIsTyping: (isTyping: boolean) => void;
  clearChat: () => void;
  setError: (error: string | null) => void;
}

export const useAdvisorStore = create<AdvisorStore>((set) => ({
  messages: [],
  isTyping: false,
  error: null,

  addMessage: (message) =>
    set((state) => ({ messages: [...state.messages, message] })),
  setIsTyping: (isTyping) => set({ isTyping }),
  clearChat: () => set({ messages: [] }),
  setError: (error) => set({ error }),
}));
