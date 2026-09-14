import mongoose from 'mongoose';
import { TrainingSessionModel } from '../models/TrainingSession';
import { TrainingSession, TrainingStats, RiskLevel } from '../types';
import { logger } from '../utils/logger';

export interface TrainingSessionInput {
  userId: string;
  scenarioId: string;
  title?: string;
  score: number;
  durationMinutes: number;
  speciesKey?: string;
  riskLevel?: RiskLevel;
  source?: string;
}

export async function createTrainingSession(input: TrainingSessionInput): Promise<string> {
  const sessionId = new mongoose.Types.ObjectId().toString();
  await TrainingSessionModel.create({
    ...input,
    sessionId,
    completedAt: new Date(),
  });
  logger.info(`Training session created: ${sessionId}`);
  return sessionId;
}

export async function getTrainingSession(sessionId: string): Promise<TrainingSession | null> {
  const doc = await TrainingSessionModel.findOne({ sessionId }).lean();
  if (!doc) return null;
  return mapDoc(doc);
}

export async function getUserTrainingSessions(userId: string, limit = 50): Promise<TrainingSession[]> {
  const docs = await TrainingSessionModel
    .find({ userId })
    .sort({ completedAt: -1 })
    .limit(limit)
    .lean();
  return docs.map(mapDoc);
}

export async function updateTrainingSession(
  sessionId: string,
  updates: Partial<TrainingSession>
): Promise<TrainingSession | null> {
  const doc = await TrainingSessionModel.findOneAndUpdate(
    { sessionId },
    { $set: updates },
    { new: true, lean: true }
  );
  if (!doc) return null;
  return mapDoc(doc);
}

export async function deleteTrainingSession(sessionId: string): Promise<boolean> {
  const result = await TrainingSessionModel.deleteOne({ sessionId });
  return result.deletedCount > 0;
}

export async function getTrainingStats(userId: string): Promise<TrainingStats> {
  const docs = await TrainingSessionModel.find({ userId }).lean();
  const totalSessions = docs.length;
  if (totalSessions === 0) {
    return { totalSessions: 0, avgScore: 0, bestScore: 0, totalMinutes: 0 };
  }
  const scores = docs.map((d) => d.score);
  const avgScore = Math.round(scores.reduce((a, b) => a + b, 0) / totalSessions);
  const bestScore = Math.max(...scores);
  const totalMinutes = docs.reduce((a, d) => a + (d.durationMinutes || 0), 0);
  return { totalSessions, avgScore, bestScore, totalMinutes };
}

function mapDoc(doc: any): TrainingSession {
  return {
    sessionId: doc.sessionId,
    userId: doc.userId,
    scenarioId: doc.scenarioId,
    title: doc.title,
    score: doc.score,
    durationMinutes: doc.durationMinutes,
    speciesKey: doc.speciesKey,
    riskLevel: doc.riskLevel,
    source: doc.source,
    completedAt: doc.completedAt,
  };
}
