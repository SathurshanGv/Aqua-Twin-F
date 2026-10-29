import { callGemini, GeminiContext } from '../integrations/gemini';
import { getPondState, getPondHistory } from './pondService';
import { calculateRisk, overallRiskLevel } from '../utils/calculations';
import { PondState, AdvisorResponse, RiskLevel } from '../types';
import { SPECIES_PROFILES } from '../constants/speciesProfiles';
import { logger } from '../utils/logger';

function getSpeciesProfile(speciesKey: string) {
  return SPECIES_PROFILES[speciesKey.toLowerCase()];
}

export async function getAdvisorResponse(
  farmId: string,
  pondId: string,
  userQuery: string
): Promise<AdvisorResponse> {
  const pondState = await getPondState(farmId, pondId);
  if (!pondState) {
    throw new Error('Pond not found');
  }

  const risk = calculateRisk(pondState);
  const riskLevel = overallRiskLevel(risk);
  const history = await getRecentHistory(farmId, pondId);

  const context: GeminiContext = {
    pondState,
    riskLevel,
    history,
    userQuery,
  };

  try {
    const advice = await callGemini(context);
    return {
      advice,
      riskLevel,
      actionItems: extractActionItems(advice),
      confidence: estimateConfidence(riskLevel),
    };
  } catch (err) {
    logger.error('Advisor service error', err);
    return {
      advice: 'Unable to retrieve advice at this time. Please check pond parameters manually.',
      riskLevel,
      actionItems: getDefaultActions(riskLevel),
      confidence: 0.5,
    };
  }
}

export async function getAdvisorResponseWithState(
  pondState: PondState,
  userQuery: string,
  options?: {
    speciesKey?: string;
    conversationHistory?: { role: 'user' | 'assistant'; content: string }[];
    scenarioContext?: { adjustments: string; predictedRisk: string; duration: number };
  }
): Promise<AdvisorResponse> {
  const risk = calculateRisk(pondState);
  const riskLevel = overallRiskLevel(risk);

  // Look up species profile from the local species constants
  const speciesProfile = options?.speciesKey ? getSpeciesProfile(options.speciesKey) : undefined;

  const context: GeminiContext = {
    pondState,
    riskLevel,
    userQuery,
    speciesKey: options?.speciesKey,
    speciesProfile,
    conversationHistory: options?.conversationHistory,
    scenarioContext: options?.scenarioContext,
  };

  const advice = await callGemini(context);
  return {
    advice,
    riskLevel,
    actionItems: extractActionItems(advice),
    confidence: estimateConfidence(riskLevel),
  };
}

export interface ScenarioPlanInput {
  pondState: PondState;
  scenarioResult: {
    baseState: Record<string, number | undefined>;
    predictedState: Record<string, number | undefined>;
    projectedEffects?: Record<string, { direction: string; magnitudePercent: number; rationale: string }>;
    riskLevel: string;
    confidence: number;
    recommendation: string;
    source?: string;
  };
  adjustments: string;
  durationHours: number;
  speciesKey?: string;
}

// Scenario → master plan: ships the full prediction output to Gemini and
// returns a structured action plan (uses the scenarioPlan prompt path).
export async function getScenarioPlanResponse(
  input: ScenarioPlanInput
): Promise<AdvisorResponse> {
  const { pondState, scenarioResult, adjustments, durationHours, speciesKey } = input;
  const speciesProfile = speciesKey ? getSpeciesProfile(speciesKey) : undefined;

  const context: GeminiContext = {
    pondState,
    riskLevel: (scenarioResult.riskLevel as RiskLevel) ?? 'medium',
    userQuery: `Generate an action plan for the scenario: ${adjustments} over ${durationHours}h`,
    speciesKey,
    speciesProfile,
    scenarioPlan: {
      adjustments,
      durationHours,
      baseState: scenarioResult.baseState ?? {},
      predictedState: scenarioResult.predictedState ?? {},
      projectedEffects: scenarioResult.projectedEffects,
      riskLevel: scenarioResult.riskLevel,
      confidence: scenarioResult.confidence,
      recommendation: scenarioResult.recommendation,
      modelSource: scenarioResult.source,
    },
  };

  const advice = await callGemini(context);
  const riskLevel = (scenarioResult.riskLevel as RiskLevel) ?? 'medium';
  return {
    advice,
    riskLevel,
    actionItems: extractActionItems(advice),
    confidence: estimateConfidence(riskLevel),
  };
}

async function getRecentHistory(farmId: string, pondId: string): Promise<string[]> {
  const history = await getPondHistory(farmId, pondId, 5);
  return history.map((h) => {
    const date = h.timestamp.toISOString();
    return `${date} | pH:${h.ph} DO:${h.dissolvedOxygen} NH3:${h.toxicAmmonia ?? h.ammonia ?? 'n/a'} Temp:${h.temperature}`;
  });
}

function extractActionItems(advice: string): string[] {
  const lines = advice.split('\n').filter((line) => line.trim().startsWith('-') || line.trim().startsWith('*'));
  return lines.map((line) => line.replace(/^[-*]\s*/, '').trim()).slice(0, 5);
}

function getDefaultActions(riskLevel: RiskLevel): string[] {
  const actions: Record<RiskLevel, string[]> = {
    low: ['Continue regular monitoring', 'Log daily measurements'],
    medium: ['Increase monitoring frequency', 'Check aeration systems', 'Review feeding schedule'],
    high: ['Immediate water quality check required', 'Activate backup aeration', 'Consider partial water change', 'Contact specialist'],
    critical: ['EMERGENCY: Evacuate fish if possible', 'Immediate water change', 'Maximize aeration', 'Call emergency aquaculture support'],
  };
  return actions[riskLevel] || actions.medium;
}

function estimateConfidence(riskLevel: RiskLevel): number {
  const map: Record<RiskLevel, number> = { low: 0.95, medium: 0.85, high: 0.75, critical: 0.9 };
  return map[riskLevel];
}
