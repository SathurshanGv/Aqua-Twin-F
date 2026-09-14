import { execSync } from 'child_process';
import { logger } from '../src/utils/logger';

async function runAllMigrations() {
  try {
    logger.info('Starting complete data migration...');

    // Step 1: Seed sample user
    logger.info('Step 1: Seeding sample user...');
    execSync('npx ts-node scripts/seedUser.ts', { stdio: 'inherit' });

    // Step 2: Migrate pond readings
    logger.info('Step 2: Migrating pond readings...');
    execSync('npx ts-node scripts/migratePondReadings.ts', { stdio: 'inherit' });

    // Step 3: Migrate fish health thresholds
    logger.info('Step 3: Migrating fish health thresholds...');
    execSync('npx ts-node scripts/migrateThresholds.ts', { stdio: 'inherit' });

    // Step 4: Migrate scenario templates
    logger.info('Step 4: Migrating scenario templates...');
    execSync('npx ts-node scripts/migrateScenarios.ts', { stdio: 'inherit' });

    logger.info('✅ All migrations completed successfully!');
    
    console.log('\n=== Migration Complete ===');
    console.log('Sample user credentials:');
    console.log('Email: farmer@aquatwin.com');
    console.log('Password: demo123456');
    console.log('========================\n');

  } catch (error) {
    logger.error('Migration failed:', error);
    process.exit(1);
  }
}

runAllMigrations();
