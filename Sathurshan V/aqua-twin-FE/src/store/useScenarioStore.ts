import { create } from 'zustand';
import type { ScenarioInput, ScenarioResult, SavedScenario } from '../types';

interface ScenarioStore {
  scenarios: SavedScenario[];
  activeScenario: SavedScenario | null;
  predictionResult: ScenarioResult | null;
  loading: boolean;
  error: string | null;

  setScenarios: (scenarios: SavedScenario[]) => void;
  setActiveScenario: (scenario: SavedScenario | null) => void;
  setPredictionResult: (result: ScenarioResult | null) => void;
  addScenario: (scenario: SavedScenario) => void;
  setLoading: (loading: boolean) => void;
  setError: (error: string | null) => void;
}

export const useScenarioStore = create<ScenarioStore>((set) => ({
  scenarios: [],
  activeScenario: null,
  predictionResult: null,
  loading: false,
  error: null,

  setScenarios: (scenarios) => set({ scenarios }),
  setActiveScenario: (activeScenario) => set({ activeScenario }),
  setPredictionResult: (predictionResult) => set({ predictionResult }),
  addScenario: (scenario) =>
    set((state) => ({ scenarios: [scenario, ...state.scenarios] })),
  setLoading: (loading) => set({ loading }),
  setError: (error) => set({ error }),
}));
