// Types mirroring Sathurshan V's src/types/index.ts so the frontend can talk
// to the AquaTwin backend without importing the backend's TS project.

export type RiskLevel = 'low' | 'medium' | 'high' | 'critical';

export interface PondState {
  pondId: string;
  farmId: string;
  timestamp: string;
  ph: number;
  temperature: number;
  dissolvedOxygen: number; // mg/L
  ammonia: number;
  nitrite: number;
  turbidity: number;
  salinity?: number;
  feedRate?: number;
}

export interface ScenarioAdjustment {
  stationId?: string;
  speciesKey?: string;
  feedingRatePercentChange?: number;
  aerationHoursChange?: number;
  stockDensityPercentChange?: number;
  temperatureOffsetCelsius?: number;
  turbidityOffsetNTU?: number;
}

export interface ProjectedEffect {
  direction: 'increase' | 'decrease' | 'stable';
  magnitudePercent: number;
  rationale: string;
}

export interface ScenarioResult {
  scenarioId: string;
  baseState?: Partial<PondState>;
  predictedState: Partial<PondState>;
  riskLevel: RiskLevel;
  confidence: number;
  recommendation: string;
  projectedEffects?: Record<string, ProjectedEffect>;
  createdAt: string;
  speciesKey?: string;
}

export interface AdvisorResponse {
  advice: string;
  riskLevel: RiskLevel;
  actionItems: string[];
  confidence: number;
}

export interface FarmReadiness {
  farmId: string;
  score: number;
  metrics: {
    ph: number;
    temperature: number;
    dissolvedOxygen: number;
    ammonia: number;
  };
  riskFactors: {
    phRisk: RiskLevel;
    oxygenRisk: RiskLevel;
    ammoniaRisk: RiskLevel;
    temperatureRisk: RiskLevel;
    turbidityRisk?: RiskLevel;
    nitriteRisk?: RiskLevel;
    overall: RiskLevel;
  };
  calculatedAt: string;
}

export interface TrainingSession {
  sessionId: string;
  userId: string;
  scenarioId: string;
  title?: string;
  score: number;
  durationMinutes: number;
  speciesKey?: string;
  riskLevel?: RiskLevel;
  source?: string;
  completedAt: string;
}

export interface TrainingStats {
  totalSessions: number;
  avgScore: number;
  bestScore: number;
  totalMinutes: number;
}
