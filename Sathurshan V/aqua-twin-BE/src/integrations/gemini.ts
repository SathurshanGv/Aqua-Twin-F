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
}

export async function callGemini(context: GeminiContext): Promise<string> {
  const systemPrompt = buildSystemPrompt(context);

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
- Ammonia: ${pondState.ammonia} mg/L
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
