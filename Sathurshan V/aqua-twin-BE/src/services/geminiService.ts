import { callGemini, GeminiContext } from '../integrations/gemini';
import { getPondState, getPondHistory } from './pondService';
import { calculateRisk, overallRiskLevel } from '../utils/calculations';
import { PondState, AdvisorResponse, RiskLevel } from '../types';
import { logger } from '../utils/logger';

// Species profiles for the advisor prompt (mirrors scenario_predictor.py SPECIES_PROFILES)
const SPECIES_PROFILES: Record<string, {
  name: string;
  optimalPh: { min: number; max: number };
  optimalTemperature: { min: number; max: number };
  optimalDissolvedOxygen: { min: number; max: number };
  optimalAmmonia: { min: number; max: number };
  description: string;
}> = {
  tilapia: { name: 'Nile Tilapia', optimalPh: { min: 6.5, max: 8.5 }, optimalTemperature: { min: 26, max: 32 }, optimalDissolvedOxygen: { min: 4.0, max: 8.0 }, optimalAmmonia: { min: 0, max: 0.5 }, description: 'Hardy freshwater fish, widely farmed in tropical regions.' },
  catfish: { name: 'African Catfish', optimalPh: { min: 6.5, max: 8.0 }, optimalTemperature: { min: 25, max: 30 }, optimalDissolvedOxygen: { min: 3.5, max: 7.0 }, optimalAmmonia: { min: 0, max: 0.4 }, description: 'Fast-growing, air-breathing catfish tolerant of low DO.' },
  carp: { name: 'Common Carp', optimalPh: { min: 6.5, max: 9.0 }, optimalTemperature: { min: 20, max: 30 }, optimalDissolvedOxygen: { min: 4.0, max: 8.0 }, optimalAmmonia: { min: 0, max: 0.6 }, description: 'Omnivorous and adaptable to various water conditions.' },
  murrel: { name: 'Murrel (Channa striata)', optimalPh: { min: 6.5, max: 8.0 }, optimalTemperature: { min: 24, max: 32 }, optimalDissolvedOxygen: { min: 4.0, max: 9.0 }, optimalAmmonia: { min: 0, max: 0.5 }, description: 'Air-breathing predatory fish. Tolerant of low DO. Station 1 — Guntur, AP.' },
  catla: { name: 'Catla (Catla catla)', optimalPh: { min: 7.0, max: 8.5 }, optimalTemperature: { min: 25, max: 32 }, optimalDissolvedOxygen: { min: 5.0, max: 12.0 }, optimalAmmonia: { min: 0, max: 0.3 }, description: 'Fast-growing surface feeder. Sensitive to low DO. Station 2 — Guntur, AP.' },
  multispecies: { name: 'Multi-species Pond', optimalPh: { min: 6.5, max: 8.5 }, optimalTemperature: { min: 24, max: 31 }, optimalDissolvedOxygen: { min: 5.0, max: 10.0 }, optimalAmmonia: { min: 0, max: 0.4 }, description: 'Mixed species pond. Uses composite thresholds. Station 3 — Guntur, AP.' },
  vannamei: { name: 'Whiteleg Shrimp', optimalPh: { min: 7.5, max: 8.5 }, optimalTemperature: { min: 28, max: 32 }, optimalDissolvedOxygen: { min: 4.0, max: 8.0 }, optimalAmmonia: { min: 0, max: 0.3 }, description: 'Pacific whiteleg shrimp. Widely farmed in brackish water. Sensitive to low DO.' },
  monodon: { name: 'Black Tiger Shrimp', optimalPh: { min: 7.5, max: 8.5 }, optimalTemperature: { min: 28, max: 30 }, optimalDissolvedOxygen: { min: 4.0, max: 8.0 }, optimalAmmonia: { min: 0, max: 0.3 }, description: 'Giant tiger prawn. High-value brackish water species. Fast-growing.' },
  seabass: { name: 'Asian Seabass', optimalPh: { min: 7.0, max: 8.0 }, optimalTemperature: { min: 26, max: 32 }, optimalDissolvedOxygen: { min: 5.0, max: 9.0 }, optimalAmmonia: { min: 0, max: 0.3 }, description: 'Barramundi. Euryhaline — tolerates fresh and brackish water. Premium market fish.' },
  mudcrab: { name: 'Mud Crab', optimalPh: { min: 7.5, max: 8.5 }, optimalTemperature: { min: 28, max: 31 }, optimalDissolvedOxygen: { min: 4.0, max: 8.0 }, optimalAmmonia: { min: 0, max: 0.4 }, description: 'Scylla serrata. Mangrove crab. Bottom-dwelling, high market demand.' },
  scampi: { name: 'Giant Prawn', optimalPh: { min: 7.0, max: 8.5 }, optimalTemperature: { min: 28, max: 30 }, optimalDissolvedOxygen: { min: 4.0, max: 8.0 }, optimalAmmonia: { min: 0, max: 0.3 }, description: 'Macrobrachium rosenbergii. Freshwater prawn. Lower-mid water dweller.' },
  milkfish: { name: 'Milkfish', optimalPh: { min: 7.5, max: 8.3 }, optimalTemperature: { min: 26, max: 32 }, optimalDissolvedOxygen: { min: 5.0, max: 9.0 }, optimalAmmonia: { min: 0, max: 0.3 }, description: 'Chanos chanos. Brackish/freshwater. Surface feeder. Tolerates wide salinity.' },
  grouper: { name: 'Grouper', optimalPh: { min: 7.5, max: 8.3 }, optimalTemperature: { min: 27, max: 30 }, optimalDissolvedOxygen: { min: 5.0, max: 9.0 }, optimalAmmonia: { min: 0, max: 0.3 }, description: 'Epinephelus spp. Reef fish. Bottom dweller. High-value export species.' },
  snapper: { name: 'Mangrove Snapper', optimalPh: { min: 7.0, max: 8.0 }, optimalTemperature: { min: 26, max: 30 }, optimalDissolvedOxygen: { min: 5.0, max: 9.0 }, optimalAmmonia: { min: 0, max: 0.3 }, description: 'Lutjanus argentimaculatus. Euryhaline. Mid-water. Popular in Asian markets.' },
  pearlspot: { name: 'Pearlspot', optimalPh: { min: 7.0, max: 8.0 }, optimalTemperature: { min: 26, max: 32 }, optimalDissolvedOxygen: { min: 4.0, max: 8.0 }, optimalAmmonia: { min: 0, max: 0.4 }, description: 'Etroplus suratensis (Karimeen). Brackish water. State fish of Kerala.' },
};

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

async function getRecentHistory(farmId: string, pondId: string): Promise<string[]> {
  const history = await getPondHistory(farmId, pondId, 5);
  return history.map((h) => {
    const date = h.timestamp.toISOString();
    return `${date} | pH:${h.ph} DO:${h.dissolvedOxygen} NH3:${h.ammonia ?? 'n/a'} Temp:${h.temperature}`;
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
