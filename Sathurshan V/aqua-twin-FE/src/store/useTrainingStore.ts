import { create } from 'zustand';
import type { TrainingSession, TrainingStats } from '../types/training';

interface TrainingState {
  sessions: TrainingSession[];
  stats: TrainingStats | null;
  loading: boolean;
  error: string | null;
  setSessions: (s: TrainingSession[]) => void;
  setStats: (s: TrainingStats) => void;
  setLoading: (b: boolean) => void;
  setError: (e: string | null) => void;
  removeSession: (id: string) => void;
}

export const useTrainingStore = create<TrainingState>((set) => ({
  sessions: [],
  stats: null,
  loading: false,
  error: null,
  setSessions: (sessions) => set({ sessions }),
  setStats: (stats) => set({ stats }),
  setLoading: (loading) => set({ loading }),
  setError: (error) => set({ error, loading: false }),
  removeSession: (id) => set((state) => ({
    sessions: state.sessions.filter((s) => s.sessionId !== id),
  })),
}));
