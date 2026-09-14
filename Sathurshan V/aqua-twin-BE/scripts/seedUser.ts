import dotenv from 'dotenv';
import { connectDatabase } from '../src/config';
import { UserModel } from '../src/models/User';
import { hashPassword } from '../src/services/authService';
import { logger } from '../src/utils/logger';

// Load environment variables
dotenv.config();

async function seedSampleUser() {
  try {
    await connectDatabase();
    logger.info('Connected to MongoDB');

    // Check if sample user already exists
    const existingUser = await UserModel.findOne({ email: 'farmer@aquatwin.com' });
    if (existingUser) {
      logger.info('Sample user already exists');
      return;
    }

    // Create sample user
    const passwordHash = await hashPassword('demo123456');
    const sampleUser = await UserModel.create({
      email: 'farmer@aquatwin.com',
      passwordHash,
      displayName: 'Demo Farmer',
      phone: '+919876543210',
      role: 'farmer',
      farmId: 'farm_demo_001',
      notificationPrefs: {
        sms: true,
        email: true,
      },
    });

    logger.info('Sample user created successfully:', {
      email: sampleUser.email,
      displayName: sampleUser.displayName,
      farmId: sampleUser.farmId,
    });

    console.log('\n=== Sample User Credentials ===');
    console.log('Email: farmer@aquatwin.com');
    console.log('Password: demo123456');
    console.log('===============================\n');

  } catch (error) {
    logger.error('Error seeding sample user:', error);
    process.exit(1);
  } finally {
    process.exit(0);
  }
}

seedSampleUser();
