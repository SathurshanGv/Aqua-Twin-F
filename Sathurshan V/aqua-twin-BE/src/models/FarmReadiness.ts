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
      ammonia: { type: Number },
      toxicAmmonia: { type: Number },
    },
    riskFactors: {
      phRisk: { type: String, enum: ['low', 'medium', 'high', 'critical'], required: true },
      oxygenRisk: { type: String, enum: ['low', 'medium', 'high', 'critical'], required: true },
      ammoniaRisk: { type: String, enum: ['low', 'medium', 'high', 'critical'] },
      temperatureRisk: { type: String, enum: ['low', 'medium', 'high', 'critical'], required: true },
      turbidityRisk: { type: String, enum: ['low', 'medium', 'high', 'critical'] },
      nitriteRisk: { type: String, enum: ['low', 'medium', 'high', 'critical'] },
      overall: { type: String, enum: ['low', 'medium', 'high', 'critical'], required: true },
    },
    components: {
      waterQuality: { type: Number },
      sensorHealth: { type: Number },
      connectivity: { type: Number },
      configuration: { type: Number },
      stability: { type: Number },
    },
    checklist: [{
      id: { type: String, required: true },
      label: { type: String, required: true },
      passed: { type: Boolean, required: true },
      detail: { type: String },
    }],
    speciesKey: { type: String },
    calculatedAt: { type: Date, default: Date.now },
  },
  { timestamps: true }
);

FarmReadinessSchema.index({ farmId: 1, calculatedAt: -1 });

export const FarmReadinessModel = mongoose.model<FarmReadinessDocument>('FarmReadiness', FarmReadinessSchema);
