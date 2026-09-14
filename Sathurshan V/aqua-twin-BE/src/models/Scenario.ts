import mongoose, { Schema, Document } from 'mongoose';

export interface ScenarioDocument extends Document {
  scenarioId: string;
  farmId: string;
  pondId: string;
  adjustments: Record<string, unknown>;
  durationHours: number;
  notes?: string;
  createdBy: string;
  createdAt: Date;
}

const ScenarioSchema = new Schema<ScenarioDocument>(
  {
    scenarioId: { type: String, required: true, unique: true, index: true },
    farmId: { type: String, required: true, index: true },
    pondId: { type: String, required: true, index: true },
    adjustments: { type: Schema.Types.Mixed, required: true },
    durationHours: { type: Number, required: true },
    notes: { type: String },
    createdBy: { type: String, required: true },
    createdAt: { type: Date, default: Date.now },
  },
  { timestamps: true }
);

ScenarioSchema.index({ farmId: 1, createdAt: -1 });

export const ScenarioModel = mongoose.model<ScenarioDocument>('Scenario', ScenarioSchema);
