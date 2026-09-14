import mongoose, { Schema, Document } from 'mongoose';
import { TrainingSession } from '../types';

export interface TrainingSessionDocument extends TrainingSession, Document {}

const TrainingSessionSchema = new Schema<TrainingSessionDocument>(
  {
    sessionId: { type: String, required: true, unique: true, index: true },
    userId: { type: String, required: true, index: true },
    scenarioId: { type: String, required: true },
    title: { type: String },
    score: { type: Number, required: true, min: 0, max: 100 },
    durationMinutes: { type: Number, required: true },
    speciesKey: { type: String },
    riskLevel: { type: String, enum: ['low', 'medium', 'high', 'critical'] },
    source: { type: String },
    completedAt: { type: Date, default: Date.now },
  },
  { timestamps: true }
);

export const TrainingSessionModel = mongoose.model<TrainingSessionDocument>('TrainingSession', TrainingSessionSchema);
