import mongoose, { Schema, Document } from 'mongoose';

export interface PondReadingDocument extends Document {
  pondId: string;
  farmId: string;
  timestamp: Date;
  entryId?: number;
  temperature: number;
  ph: number;
  dissolvedOxygen: number;
  ammonia?: number;
  toxicAmmonia?: number;
  tanMgL?: number;
  tanTestedAt?: Date;
  nitrite?: number;
  turbidity?: number;
  salinity?: number;
  manganese?: number;
  population?: number;
  fishLength?: number;
  fishWeight?: number;
  feedRate?: number;
  source: string;
  dataQuality?: 'good' | 'low_confidence';
  imageUrls?: string[];
}

const PondReadingSchema = new Schema<PondReadingDocument>(
  {
    pondId: { type: String, required: true, index: true },
    farmId: { type: String, required: true, index: true },
    timestamp: { type: Date, required: true, default: Date.now, index: true },
    // ThingSpeak entry_id when the reading originated from that channel —
    // lets the backfill dedupe idempotently.
    entryId: { type: Number },
    temperature: { type: Number, required: true },
    ph: { type: Number, required: true },
    dissolvedOxygen: { type: Number, required: true },
    // Optional — stored only when a real sensor supplies them; never defaulted.
    ammonia: { type: Number },
    // Derived (Emerson unionized fraction) when a TAN test exists on the
    // pond profile; tanMgL records which TAN value produced this NH3.
    toxicAmmonia: { type: Number },
    tanMgL: { type: Number },
    tanTestedAt: { type: Date },
    nitrite: { type: Number },
    turbidity: { type: Number },
    salinity: { type: Number },
    manganese: { type: Number },
    population: { type: Number },
    fishLength: { type: Number },
    fishWeight: { type: Number },
    feedRate: { type: Number },
    source: { type: String, default: 'real_sensor' },
  dataQuality: { type: String, enum: ['good', 'low_confidence'] },
    imageUrls: [{ type: String }],
  },
  { timestamps: true }
);

PondReadingSchema.index({ farmId: 1, pondId: 1, timestamp: -1 });

export const PondReadingModel = mongoose.model<PondReadingDocument>('PondReading', PondReadingSchema);
