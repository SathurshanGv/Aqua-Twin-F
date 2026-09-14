import { callGemini, GeminiContext } from '../integrations/gemini';
import { getPondState, getPondHistory } from './pondService';
import { calculateRisk, overallRiskLevel } from '../utils/calculations';
import { PondState, AdvisorResponse, RiskLevel } from '../types';
import { logger } from '../utils/logger';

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
  userQuery: string
): Promise<AdvisorResponse> {
  const risk = calculateRisk(pondState);
  const riskLevel = overallRiskLevel(risk);

  const context: GeminiContext = {
    pondState,
    riskLevel,
    userQuery,
  };

  const advice = await callGemini(context);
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
    return `${date} | pH:${h.ph} DO:${h.dissolvedOxygen} NH3:${h.ammonia} Temp:${h.temperature}`;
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
