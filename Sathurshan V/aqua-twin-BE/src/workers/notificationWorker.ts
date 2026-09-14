import { SQSHandler, SQSEvent } from 'aws-lambda';
import { sendWelcomeEmail, sendAlertEmail, sendWeeklyReport as sendWeeklyReportEmail, sendPasswordResetEmail } from '../services/emailService';
import { sendAlertSMS, sendOTP } from '../services/smsService';
import { logger } from '../utils/logger';

export const handler: SQSHandler = async (event: SQSEvent) => {
  for (const record of event.Records) {
    try {
      const payload = JSON.parse(record.body) as {
        type: string;
        email: string;
        phone?: string;
        data: Record<string, unknown>;
      };

      switch (payload.type) {
        case 'welcome': {
          await sendWelcomeEmail(payload.email, payload.data.displayName as string);
          break;
        }
        case 'alert': {
          await sendAlertEmail(
            payload.email,
            payload.data.pondId as string,
            payload.data.riskLevel as string,
            payload.data.params as Record<string, unknown>
          );
          if (payload.phone) {
            await sendAlertSMS(payload.phone, payload.data.pondId as string, payload.data.riskLevel as string);
          }
          break;
        }
        case 'report': {
          await sendWeeklyReportEmail(
            payload.email,
            payload.data.farmId as string,
            payload.data.reportData as { score: number; riskLevel: string; ponds: number }
          );
          break;
        }
        case 'otp': {
          if (payload.phone) {
            await sendOTP(payload.phone, payload.data.otp as string);
          }
          break;
        }
        case 'reset': {
          await sendPasswordResetEmail(payload.email, payload.data.resetLink as string);
          break;
        }
        default:
          logger.warn('Unknown notification type', payload.type);
      }
    } catch (err) {
      logger.error('Failed to process SQS message', err);
    }
  }
};
