import mongoose, { Schema, Document } from 'mongoose';
import { FarmReadiness } from '../types';

export interface FarmReadinessDocument extends FarmReadiness, Document {}

const FarmReadinessSchema = new Schema<FarmReadinessDocument>(
  {
    farmId: { type: String, required: true, index: true },
    score: { type: Number, required: true, min: 0, max: 100 },
    metrics: {
      ph: { type: Number, required: true },
      temperature: { type: Number, required: true },
      dissolvedOxygen: { type: Number, required: true },
      ammonia: { type: Number, required: true },
    },
    riskFactors: {
      phRisk: { type: String, enum: ['low', 'medium', 'high', 'critical'], required: true },
      oxygenRisk: { type: String, enum: ['low', 'medium', 'high', 'critical'], required: true },
      ammoniaRisk: { type: String, enum: ['low', 'medium', 'high', 'critical'], required: true },
      temperatureRisk: { type: String, enum: ['low', 'medium', 'high', 'critical'], required: true },
      turbidityRisk: { type: String, enum: ['low', 'medium', 'high', 'critical'] },
      nitriteRisk: { type: String, enum: ['low', 'medium', 'high', 'critical'] },
      overall: { type: String, enum: ['low', 'medium', 'high', 'critical'], required: true },
    },
    calculatedAt: { type: Date, default: Date.now },
  },
  { timestamps: true }
);

FarmReadinessSchema.index({ farmId: 1, calculatedAt: -1 });

export const FarmReadinessModel = mongoose.model<FarmReadinessDocument>('FarmReadiness', FarmReadinessSchema);
