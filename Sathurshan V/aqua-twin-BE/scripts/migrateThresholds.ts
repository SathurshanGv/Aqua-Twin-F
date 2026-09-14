import dotenv from 'dotenv';
import { connectDatabase } from '../src/config';
import { logger } from '../src/utils/logger';
import * as fs from 'fs';
import * as path from 'path';

// Load environment variables
dotenv.config();

interface FishHealthThresholds {
  species: string[];
  version: string;
  updated_at: string;
  parameters: {
    temperature: any;
    ph: any;
    dissolved_oxygen: any;
    ammonia: any;
    nitrate: any;
    turbidity: any;
  };
  composite_scoring: {
    description: string;
    weights: Record<string, number>;
  };
}

async function migrateFishHealthThresholds() {
  try {
    await connectDatabase();
    logger.info('Connected to MongoDB');

    // Load thresholds data
    const thresholdsPath = path.join(__dirname, '../data/fish_health_thresholds.json');
    const thresholdsData: FishHealthThresholds = JSON.parse(fs.readFileSync(thresholdsPath, 'utf8'));
    
    logger.info('Loaded fish health thresholds');

    // Create a collection for thresholds if it doesn't exist
    const db = mongoose.connection.db;
    if (!db) {
      throw new Error('Database connection not established');
    }
    const thresholdsCollection = db.collection('fish_health_thresholds');

    // Clear existing thresholds
    await thresholdsCollection.deleteMany({});
    logger.info('Cleared existing thresholds');

    // Insert new thresholds
    await thresholdsCollection.insertOne({
      ...thresholdsData,
      createdAt: new Date(),
      updatedAt: new Date(),
    });

    logger.info('Fish health thresholds migrated successfully');

    // Display key information
    logger.info('Thresholds Summary:', {
      species: thresholdsData.species,
      version: thresholdsData.version,
      parameters: Object.keys(thresholdsData.parameters),
      compositeWeights: thresholdsData.composite_scoring.weights,
    });

  } catch (error) {
    logger.error('Error migrating fish health thresholds:', error);
    process.exit(1);
  } finally {
    process.exit(0);
  }
}

// Add mongoose import
import mongoose from 'mongoose';

migrateFishHealthThresholds();
