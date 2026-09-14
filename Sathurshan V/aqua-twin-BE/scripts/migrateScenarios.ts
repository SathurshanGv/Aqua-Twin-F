import dotenv from 'dotenv';
import { connectDatabase } from '../src/config';
import { logger } from '../src/utils/logger';
import * as fs from 'fs';
import * as path from 'path';

// Load environment variables
dotenv.config();

interface ScenarioTemplate {
  id: string;
  name: string;
  description: string;
  adjustments: {
    feedingRatePercentChange: number;
    aerationHoursChange: number;
    stockDensityPercentChange: number;
    temperatureOffsetCelsius?: number;
    turbidityOffsetNTU?: number;
  };
  projectedEffects: {
    [key: string]: {
      direction: string;
      magnitudePercent: number;
      rationale: string;
    };
  };
  riskFlags: string[];
  recommendedActions: string[];
}

interface ScenarioData {
  version: string;
  templates: ScenarioTemplate[];
}

async function migrateScenarioTemplates() {
  try {
    await connectDatabase();
    logger.info('Connected to MongoDB');

    // Load scenario templates data
    const scenariosPath = path.join(__dirname, '../data/what_if_scenario_templates.json');
    const scenariosData: ScenarioData = JSON.parse(fs.readFileSync(scenariosPath, 'utf8'));
    
    logger.info(`Loaded ${scenariosData.templates.length} scenario templates`);

    // Create a collection for scenario templates if it doesn't exist
    const db = mongoose.connection.db;
    if (!db) {
      throw new Error('Database connection not established');
    }
    const scenariosCollection = db.collection('scenario_templates');

    // Clear existing scenarios
    await scenariosCollection.deleteMany({});
    logger.info('Cleared existing scenario templates');

    // Insert new scenarios with additional metadata
    const scenariosWithMetadata = scenariosData.templates.map(template => ({
      ...template,
      version: scenariosData.version,
      createdAt: new Date(),
      updatedAt: new Date(),
      isActive: true,
    }));

    await scenariosCollection.insertMany(scenariosWithMetadata);

    logger.info('Scenario templates migrated successfully');

    // Display summary
    logger.info('Scenarios Summary:', {
      version: scenariosData.version,
      totalTemplates: scenariosData.templates.length,
      templateIds: scenariosData.templates.map(t => t.id),
      templateNames: scenariosData.templates.map(t => t.name),
    });

  } catch (error) {
    logger.error('Error migrating scenario templates:', error);
    process.exit(1);
  } finally {
    process.exit(0);
  }
}

// Add mongoose import
import mongoose from 'mongoose';

migrateScenarioTemplates();
