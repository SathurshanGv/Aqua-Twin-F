export type HealthClassification = 'good' | 'moderate' | 'poor';
export type RiskFlag =
  | 'temp_low'
  | 'temp_high'
  | 'temp_critical_low'
  | 'temp_critical_high'
  | 'ph_low'
  | 'ph_high'
  | 'ph_critical_low'
  | 'ph_critical_high'
  | 'do_low'
  | 'do_critical'
  | 'ammonia_high'
  | 'ammonia_critical'
  | 'nitrate_high'
  | 'nitrate_critical'
  | 'turbidity_high'
  | 'turbidity_critical'
  | 'turbidity_low';

export interface ThresholdRange {
  min?: number;
  max?: number;
  score: number;
  flag?: RiskFlag;
}

export interface ParameterThresholds {
  unit: string;
  ranges: {
    good?: ThresholdRange;
    warning?: ThresholdRange;
    warning_low?: ThresholdRange;
    warning_high?: ThresholdRange;
    critical?: ThresholdRange;
    critical_low?: ThresholdRange;
    critical_high?: ThresholdRange;
    low?: ThresholdRange;
  };
  advice: Record<string, string>;
}

export interface CompositeScoring {
  description: string;
  weights: Record<string, number>;
}

export interface FishHealthThresholds {
  species: string[];
  version: string;
  updatedAt: string;
  parameters: Record<string, ParameterThresholds>;
  compositeScoring: CompositeScoring;
}

export interface HealthScore {
  pondId: string;
  timestamp: string;
  score: number; // 0-100
  classification: HealthClassification;
  riskFlags: RiskFlag[];
  parameterScores: Record<string, number>;
  overallAdvice: string;
}

export interface FarmReadiness {
  farmId: string;
  overallScore: number; // 0-100
  pondScores: Record<string, HealthScore>;
  readinessLevel: 'beginner' | 'intermediate' | 'advanced';
  completedModules: string[];
  recommendedNextSteps: string[];
}
