import { create } from 'zustand';
import type { FarmReadiness } from '../services/readinessScoreService';

interface ReadinessStore {
  latestScore: FarmReadiness | null;
  scoreHistory: FarmReadiness[];
  loading: boolean;
  error: string | null;

  setLatestScore: (score: FarmReadiness | null) => void;
  setScoreHistory: (history: FarmReadiness[]) => void;
  addScoreHistory: (score: FarmReadiness) => void;
  setLoading: (loading: boolean) => void;
  setError: (error: string | null) => void;
}

export const useReadinessStore = create<ReadinessStore>((set) => ({
  latestScore: null,
  scoreHistory: [],
  loading: false,
  error: null,

  setLatestScore: (latestScore) => set({ latestScore }),
  setScoreHistory: (scoreHistory) => set({ scoreHistory }),
  addScoreHistory: (score) =>
    set((state) => ({ scoreHistory: [score, ...state.scoreHistory] })),
  setLoading: (loading) => set({ loading }),
  setError: (error) => set({ error }),
}));
