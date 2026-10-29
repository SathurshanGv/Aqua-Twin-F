export type RiskLevel = 'low' | 'medium' | 'high' | 'critical';

export interface User {
  uid?: string;
  email: string;
  passwordHash?: string;
  displayName?: string;
  role: 'farmer' | 'trainer' | 'admin';
  farmId?: string;
  phone?: string;
  profileImageUrl?: string;
  notificationPrefs?: {
    sms: boolean;
    email: boolean;
  };
  createdAt: Date;
}

export interface PondState {
  pondId: string;
  farmId: string;
  timestamp: Date;
  entryId?: number;
  ph: number;
  temperature: number;
  dissolvedOxygen: number;
  ammonia?: number;
  toxicAmmonia?: number;
  tanMgL?: number;
  tanTestedAt?: Date;
  nitrite?: number;
  turbidity?: number;
  salinity?: number;
  fishCount?: number;
  feedRate?: number;
  imageUrls?: string[];
  source?: string;
  dataQuality?: 'good' | 'low_confidence';
}

export interface SensorHealth {
  status: 'ok' | 'degraded' | 'offline' | 'unknown';
  since?: string;
  consecutiveRejects?: number;
  lastReason?: string | null;
  lastAcceptedAt?: string | null;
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

export interface ScenarioInput {
  scenarioId?: string;
  farmId: string;
  pondId: string;
  adjustments: Partial<PondState>;
  durationHours: number;
  notes?: string;
  createdBy: string;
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
  createdAt: Date;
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
    ammonia?: number;
    toxicAmmonia?: number;
  };
  riskFactors: {
    phRisk: RiskLevel;
    oxygenRisk: RiskLevel;
    ammoniaRisk?: RiskLevel;
    temperatureRisk: RiskLevel;
    turbidityRisk?: RiskLevel;
    nitriteRisk?: RiskLevel;
    overall: RiskLevel;
  };
  // Composite breakdown — deployment readiness means "sensors attached,
  // setup done, water right for the species", not just water quality.
  components?: {
    waterQuality: number;
    sensorHealth: number;
    connectivity: number;
    configuration: number;
    stability: number;
  };
  checklist?: { id: string; label: string; passed: boolean; detail?: string }[];
  speciesKey?: string;
  calculatedAt: Date;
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
  completedAt: Date;
}

export interface TrainingStats {
  totalSessions: number;
  avgScore: number;
  bestScore: number;
  totalMinutes: number;
}

export interface ApiError extends Error {
  statusCode?: number;
  isOperational?: boolean;
}
