import mongoose, { Schema, Document } from 'mongoose';

export interface PondReadingDocument extends Document {
  pondId: string;
  farmId: string;
  timestamp: Date;
  temperature: number;
  ph: number;
  dissolvedOxygen: number;
  ammonia: number;
  nitrite?: number;
  turbidity: number;
  salinity?: number;
  manganese?: number;
  population?: number;
  fishLength?: number;
  fishWeight?: number;
  feedRate?: number;
  source: string;
  imageUrls?: string[];
}

const PondReadingSchema = new Schema<PondReadingDocument>(
  {
    pondId: { type: String, required: true, index: true },
    farmId: { type: String, required: true, index: true },
    timestamp: { type: Date, required: true, default: Date.now, index: true },
    temperature: { type: Number, required: true },
    ph: { type: Number, required: true },
    dissolvedOxygen: { type: Number, required: true },
    ammonia: { type: Number, required: true },
    nitrite: { type: Number },
    turbidity: { type: Number, required: true },
    salinity: { type: Number },
    manganese: { type: Number },
    population: { type: Number },
    fishLength: { type: Number },
    fishWeight: { type: Number },
    feedRate: { type: Number },
    source: { type: String, default: 'real_sensor' },
    imageUrls: [{ type: String }],
  },
  { timestamps: true }
);

PondReadingSchema.index({ farmId: 1, pondId: 1, timestamp: -1 });

export const PondReadingModel = mongoose.model<PondReadingDocument>('PondReading', PondReadingSchema);
