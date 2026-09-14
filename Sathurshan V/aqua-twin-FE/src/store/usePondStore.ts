import { create } from 'zustand';
import type { PondState, PondHistoryPoint, HealthClassification, ScenarioAdjustment, ScenarioResult } from '../types';

interface PondStore {
  currentPond: PondState | null;
  pondHistory: PondHistoryPoint[];
  isSimulated: boolean;
  loading: boolean;
  error: string | null;
  lastUpdated: string | null;
  overallHealth: HealthClassification;
  scenarioInput: ScenarioAdjustment;
  scenarioResult: ScenarioResult | null;

  setCurrentPond: (pond: PondState | null) => void;
  setPondHistory: (history: PondHistoryPoint[]) => void;
  addHistoryPoint: (point: PondHistoryPoint) => void;
  toggleSimulation: () => void;
  setLoading: (loading: boolean) => void;
  setError: (error: string | null) => void;
  setOverallHealth: (health: HealthClassification) => void;
  setScenarioInput: (input: ScenarioAdjustment) => void;
  setScenarioResult: (result: ScenarioResult | null) => void;
}

export const usePondStore = create<PondStore>((set) => ({
  currentPond: null,
  pondHistory: [],
  isSimulated: false,
  loading: false,
  error: null,
  lastUpdated: null,
  overallHealth: 'good',
  scenarioInput: {},
  scenarioResult: null,

  setCurrentPond: (pond) =>
    set({
      currentPond: pond,
      lastUpdated: pond ? pond.timestamp : null,
    }),

  setPondHistory: (history) => set({ pondHistory: history }),

  addHistoryPoint: (point) =>
    set((state) => ({
      pondHistory: [...state.pondHistory.slice(-99), point],
    })),

  toggleSimulation: () => set((state) => ({ isSimulated: !state.isSimulated })),

  setLoading: (loading) => set({ loading }),

  setError: (error) => set({ error }),

  setOverallHealth: (overallHealth) => set({ overallHealth }),

  setScenarioInput: (scenarioInput) => set({ scenarioInput }),

  setScenarioResult: (scenarioResult) => set({ scenarioResult }),
}));
