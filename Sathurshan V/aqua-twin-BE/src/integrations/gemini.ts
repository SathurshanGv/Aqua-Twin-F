import axios from 'axios';
import { env } from '../config/env';
import { logger } from '../utils/logger';
import { PondState, RiskLevel } from '../types';

const GEMINI_API_URL = 'https://generativelanguage.googleapis.com/v1beta/models/gemini-3.6-flash:generateContent';

export interface GeminiContext {
  pondState: PondState;
  riskLevel: RiskLevel;
  history?: string[];
  userQuery: string;
  speciesKey?: string;
  speciesProfile?: {
    name: string;
    optimalPh: { min: number; max: number };
    optimalTemperature: { min: number; max: number };
    optimalDissolvedOxygen: { min: number; max: number };
    optimalAmmonia: { min: number; max: number };
    description: string;
  };
  conversationHistory?: { role: 'user' | 'assistant'; content: string }[];
  scenarioContext?: {
    adjustments: string;
    predictedRisk: string;
    duration: number;
  };
  scenarioPlan?: {
    adjustments: string;
    durationHours: number;
    predictedState: Record<string, number | undefined>;
    baseState: Record<string, number | undefined>;
    projectedEffects?: Record<string, { direction: string; magnitudePercent: number; rationale: string }>;
    riskLevel: string;
    confidence: number;
    recommendation: string;
    modelSource?: string;
  };
}

export async function callGemini(context: GeminiContext): Promise<string> {
  const systemPrompt = context.scenarioPlan
    ? buildScenarioPlanPrompt(context)
    : buildSystemPrompt(context);

  const payload = {
    contents: [
      {
        role: 'user',
        parts: [{ text: systemPrompt }],
      },
    ],
    generationConfig: {
      temperature: 0.7,
      maxOutputTokens: 2048,
    },
  };

  try {
    const response = await axios.post(
      `${GEMINI_API_URL}?key=${env.GEMINI_API_KEY}`,
      payload,
      { headers: { 'Content-Type': 'application/json' } }
    );

    const data = response.data as {
      candidates?: Array<{
        content?: {
          parts?: Array<{ text?: string }>;
        };
      }>;
    };

    const text = data.candidates?.[0]?.content?.parts?.[0]?.text;
    if (!text) {
      throw new Error('Empty response from Gemini');
    }
    return text;
  } catch (err) {
    logger.error('Gemini API call failed', err);
    throw new Error('Failed to get advisor response');
  }
}

function buildSystemPrompt(context: GeminiContext): string {
  const { pondState, riskLevel, history, userQuery, speciesKey, speciesProfile, conversationHistory, scenarioContext } = context;

  const speciesText = speciesProfile
    ? `Species: ${speciesProfile.name} (${speciesKey})
   Optimal ranges: pH ${speciesProfile.optimalPh.min}-${speciesProfile.optimalPh.max}, Temp ${speciesProfile.optimalTemperature.min}-${speciesProfile.optimalTemperature.max}°C, DO ${speciesProfile.optimalDissolvedOxygen.min}-${speciesProfile.optimalDissolvedOxygen.max} mg/L, Ammonia 0-${speciesProfile.optimalAmmonia.max} mg/L
   Notes: ${speciesProfile.description}`
    : '';

  const historyText = history && history.length > 0
    ? `Recent history: ${history.join('\n')}`
    : '';

  const conversationText = conversationHistory && conversationHistory.length > 0
    ? `Previous conversation:\n${conversationHistory.map(m => `${m.role}: ${m.content}`).join('\n')}`
    : '';

  const scenarioText = scenarioContext
    ? `User recently ran a scenario: ${scenarioContext.adjustments} for ${scenarioContext.duration} hours. Predicted risk: ${scenarioContext.predictedRisk}.`
    : '';

  return `
You are AquaTwin Advisor, an expert aquaculture consultant AI.
${speciesText}
Current pond state:
- pH: ${pondState.ph}
- Temperature: ${pondState.temperature}°C
- Dissolved Oxygen: ${pondState.dissolvedOxygen} mg/L
- Ammonia: ${pondState.ammonia} mg/L${pondState.toxicAmmonia !== undefined ? `\n- Toxic NH3 (unionized, derived from TAN ${pondState.tanMgL} mg/L test): ${pondState.toxicAmmonia} mg/L` : ''}
- Nitrite: ${pondState.nitrite} mg/L
- Turbidity: ${pondState.turbidity} NTU
Risk level: ${riskLevel}
${historyText}
${scenarioText}
${conversationText}
User question: ${userQuery}

Provide actionable, concise advice in bullet points. Tailor your advice to the specific species above. Include immediate actions if risk is high or critical.
`;
}

// Dedicated prompt for the scenario → action-plan pipeline: ships the FULL
// prediction output (state deltas, projected effects, confidence) and asks
// for a structured master plan rather than a generic bullet list.
function buildScenarioPlanPrompt(context: GeminiContext): string {
  const { pondState, speciesKey, speciesProfile, scenarioPlan } = context;
  if (!scenarioPlan) return '';

  const speciesText = speciesProfile
    ? `Species: ${speciesProfile.name} (${speciesKey})
   Optimal ranges: pH ${speciesProfile.optimalPh.min}-${speciesProfile.optimalPh.max}, Temp ${speciesProfile.optimalTemperature.min}-${speciesProfile.optimalTemperature.max}°C, DO ${speciesProfile.optimalDissolvedOxygen.min}-${speciesProfile.optimalDissolvedOxygen.max} mg/L, Ammonia 0-${speciesProfile.optimalAmmonia.max} mg/L
   Notes: ${speciesProfile.description}`
    : '';

  const paramLabels: Record<string, string> = {
    temperature: 'Temperature (°C)', ph: 'pH', dissolvedOxygen: 'DO (mg/L)',
    ammonia: 'Ammonia (mg/L)', nitrite: 'Nitrite (mg/L)', turbidity: 'Turbidity (NTU)',
    nitrate: 'Nitrate (mg/L)', manganese: 'Manganese (mg/L)', salinity: 'Salinity (ppt)',
  };
  const deltaLines = Object.keys(paramLabels)
    .filter((k) => scenarioPlan.baseState[k] !== undefined || scenarioPlan.predictedState[k] !== undefined)
    .map((k) => {
      const b = scenarioPlan.baseState[k];
      const a = scenarioPlan.predictedState[k];
      return `- ${paramLabels[k]}: ${b ?? 'n/a'} → ${a ?? 'n/a'}`;
    })
    .join('\n');

  const effectsText = scenarioPlan.projectedEffects && Object.keys(scenarioPlan.projectedEffects).length > 0
    ? `Projected effects:\n${Object.entries(scenarioPlan.projectedEffects)
        .map(([k, e]) => `- ${k}: ${e.direction} (${e.magnitudePercent}%) — ${e.rationale}`)
        .join('\n')}`
    : '';

  return `
You are AquaTwin Advisor, an expert aquaculture consultant AI. A farmer just ran a what-if scenario simulation on their pond and needs a concrete action plan.
${speciesText}
Current pond state (before scenario):
- pH: ${pondState.ph}
- Temperature: ${pondState.temperature}°C
- Dissolved Oxygen: ${pondState.dissolvedOxygen} mg/L
- Ammonia: ${pondState.ammonia} mg/L${pondState.toxicAmmonia !== undefined ? `\n- Toxic NH3 (unionized, derived from TAN ${pondState.tanMgL} mg/L test): ${pondState.toxicAmmonia} mg/L` : ''}
- Turbidity: ${pondState.turbidity} NTU

Scenario applied: ${scenarioPlan.adjustments} — projected over ${scenarioPlan.durationHours} hours.
Predicted parameter changes:
${deltaLines}
${effectsText}
Model assessment: risk=${scenarioPlan.riskLevel}, confidence=${Math.round(scenarioPlan.confidence * 100)}%${scenarioPlan.modelSource ? `, source=${scenarioPlan.modelSource}` : ''}.
Model recommendation: ${scenarioPlan.recommendation}

Write a structured master plan for the farmer using EXACTLY these section headers (bold with **), each containing 2-5 concise bullet points starting with "- ":
**Master Plan** — one-line verdict: is this scenario safe to apply?
**Why this risk** — which parameter changes drive the risk for this species
**Immediate actions (0-2 h)** — what to do before applying the change
**Next ${scenarioPlan.durationHours} h schedule** — ordered operational steps
**What to monitor** — specific parameters + thresholds to watch
**Contingency if it worsens** — fallback actions if predictions go wrong
Keep it practical and species-specific. No preamble.
`;
}
