import { ScheduledHandler } from 'aws-lambda';
import { UserModel } from '../models/User';
import { enqueueNotification } from '../services/queueService';
import { logger } from '../utils/logger';

export const handler: ScheduledHandler = async () => {
  logger.info('Running weekly report worker');
  try {
    const users = await UserModel.find({ notificationPrefs: { $exists: true } }).lean();
    for (const user of users) {
      if (!user.notificationPrefs?.email) continue;
      if (!user.farmId) continue;

      // TODO: compute real readiness score and pond count
      const reportData = {
        score: Math.floor(Math.random() * 40) + 60, // mock 60–100
        riskLevel: 'low',
        ponds: 3,
      };

      await enqueueNotification({
        type: 'report',
        userId: user._id.toString(),
        email: user.email,
        data: { farmId: user.farmId, reportData },
      });
    }
    logger.info(`Weekly reports enqueued for ${users.length} users`);
  } catch (err) {
    logger.error('Weekly report worker failed', err);
  }
};
