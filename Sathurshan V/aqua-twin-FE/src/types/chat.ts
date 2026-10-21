import type { RiskLevel } from './scenario';

export interface Message {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: string;
}

export interface AdvisorResponse {
  advice: string;
  riskLevel: RiskLevel;
  actionItems: string[];
  confidence: number;
}

export interface ChatSession {
  sessionId: string;
  farmId: string;
  pondId: string;
  title: string;
  speciesKey?: string;
  messages: Message[];
  createdAt: string;
  updatedAt: string;
}
