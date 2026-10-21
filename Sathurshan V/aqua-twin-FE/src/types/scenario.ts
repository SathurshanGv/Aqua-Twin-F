import type { PondState } from './pond';

export type RiskLevel = 'low' | 'medium' | 'high' | 'critical';

export interface ScenarioAdjustment {
  stationId?: string;
  speciesKey?: string;
  // Non-Pondsdata adjustments (removed from UI but kept for backward compat)
  feedingRatePercentChange?: number;
  aerationHoursChange?: number;
  stockDensityPercentChange?: number;
  // Pondsdata property offsets
  phOffset?: number;
  temperatureOffsetCelsius?: number;
  dissolvedOxygenOffset?: number;
  ammoniaOffset?: number;
  turbidityOffsetNTU?: number;
  nitrateOffset?: number;
  manganeseOffset?: number;
}

export interface ProjectedEffect {
  direction: 'increase' | 'decrease' | 'stable';
  magnitudePercent: number;
  rationale: string;
}

export interface ScenarioTemplate {
  id: string;
  name: string;
  description: string;
  adjustments: ScenarioAdjustment;
  projectedEffects: Record<string, ProjectedEffect>;
  riskFlags: string[];
  recommendedActions: string[];
}

export interface ScenarioInput {
  scenarioId?: string;
  farmId: string;
  pondId: string;
  templateId?: string;
  adjustments: ScenarioAdjustment;
  durationHours: number;
  notes?: string;
  createdBy: string;
}

export interface ScenarioResult {
  scenarioId: string;
  baseState: Partial<PondState>;
  predictedState: Partial<PondState>;
  riskLevel: RiskLevel;
  confidence: number;
  recommendation: string;
  projectedEffects: Record<string, ProjectedEffect>;
  createdAt: string;
  source?: 'ml-model' | 'simulated' | 'rule-based';
  speciesKey?: string;
}

export interface SavedScenario {
  scenarioId: string;
  farmId: string;
  pondId: string;
  templateId?: string;
  adjustments: ScenarioAdjustment;
  durationHours: number;
  notes?: string;
  createdBy: string;
  createdAt: string;
}
