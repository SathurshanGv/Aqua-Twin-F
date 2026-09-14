import dotenv from 'dotenv';
import { connectDatabase } from '../src/config';
import { PondReadingModel } from '../src/models/PondReading';
import { UserModel } from '../src/models/User';
import { logger } from '../src/utils/logger';
import * as fs from 'fs';
import * as path from 'path';

// Load environment variables
dotenv.config();

interface FirebaseReading {
  pondId: string;
  timestamp: number;
  temperature: number;
  ph: number;
  dissolvedOxygen: number;
  ammonia: number | null;
  turbidity: number;
  nitrate: number | null;
  population: number | null;
  fishLength: number | null;
  fishWeight: number | null;
  source: string;
}

async function migratePondReadings() {
  try {
    await connectDatabase();
    logger.info('Connected to MongoDB');

    // Load Firebase data
    const firebaseDataPath = path.join(__dirname, '../data/firebase_seed_data.json');
    const firebaseData: FirebaseReading[] = JSON.parse(fs.readFileSync(firebaseDataPath, 'utf8'));
    
    logger.info(`Loaded ${firebaseData.length} readings from Firebase data`);

    // Get demo user for farmId
    const demoUser = await UserModel.findOne({ email: 'farmer@aquatwin.com' });
    if (!demoUser) {
      throw new Error('Demo user not found. Please run seedUser.ts first.');
    }

    const farmId = demoUser.farmId || 'farm_demo_001';
    
    // Clear existing readings for this farm
    const deleteResult = await PondReadingModel.deleteMany({ farmId });
    logger.info(`Cleared ${deleteResult.deletedCount} existing readings for farm ${farmId}`);

    // Map and insert readings
    const readingsToInsert = firebaseData.map((reading) => ({
      pondId: reading.pondId,
      farmId,
      timestamp: new Date(reading.timestamp),
      temperature: reading.temperature,
      ph: reading.ph,
      dissolvedOxygen: reading.dissolvedOxygen,
      ammonia: reading.ammonia || 0,
      nitrite: reading.nitrate || 0, // Map nitrate to nitrite for now
      turbidity: reading.turbidity || 50, // Default turbidity if null
      salinity: undefined,
      manganese: undefined,
      population: reading.population || undefined,
      fishLength: reading.fishLength || undefined,
      fishWeight: reading.fishWeight || undefined,
      feedRate: undefined,
      source: reading.source,
      imageUrls: [],
    }));

    // Insert in batches to avoid memory issues
    const batchSize = 1000;
    let insertedCount = 0;

    for (let i = 0; i < readingsToInsert.length; i += batchSize) {
      const batch = readingsToInsert.slice(i, i + batchSize);
      const result = await PondReadingModel.insertMany(batch);
      insertedCount += result.length;
      
      if ((i / batchSize) % 10 === 0) {
        logger.info(`Inserted ${insertedCount}/${readingsToInsert.length} readings`);
      }
    }

    logger.info(`Migration completed. Inserted ${insertedCount} pond readings for farm ${farmId}`);

    // Show some stats
    const uniquePonds = await PondReadingModel.distinct('pondId', { farmId });
    const dateRange = await PondReadingModel.aggregate([
      { $match: { farmId } },
      {
        $group: {
          _id: null,
          minDate: { $min: '$timestamp' },
          maxDate: { $max: '$timestamp' },
          count: { $sum: 1 },
        },
      },
    ]);

    logger.info('Migration Summary:', {
      farmId,
      uniquePonds: uniquePonds.length,
      pondIds: uniquePonds,
      totalReadings: dateRange[0]?.count || 0,
      dateRange: {
        from: dateRange[0]?.minDate,
        to: dateRange[0]?.maxDate,
      },
    });

  } catch (error) {
    logger.error('Error migrating pond readings:', error);
    process.exit(1);
  } finally {
    process.exit(0);
  }
}

migratePondReadings();
