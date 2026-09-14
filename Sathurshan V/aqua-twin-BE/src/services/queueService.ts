import { SendMessageCommand } from '@aws-sdk/client-sqs';
import { sqsClient } from '../config/aws';
import { env } from '../config/env';
import { logger } from '../utils/logger';

export type NotificationType = 'alert' | 'welcome' | 'report' | 'otp';

export interface NotificationPayload {
  type: NotificationType;
  userId: string;
  email: string;
  phone?: string;
  data: Record<string, unknown>;
}

export async function enqueueNotification(payload: NotificationPayload): Promise<void> {
  const queueUrl = env.SQS_NOTIFICATION_QUEUE_URL;
  if (!queueUrl) {
    logger.warn('SQS_NOTIFICATION_QUEUE_URL not set; skipping enqueue', payload);
    return;
  }

  try {
    await sqsClient.send(new SendMessageCommand({
      QueueUrl: queueUrl,
      MessageBody: JSON.stringify(payload),
      MessageAttributes: {
        type: { DataType: 'String', StringValue: payload.type },
      },
    }));
    logger.info(`Enqueued ${payload.type} notification for user ${payload.userId}`);
  } catch (err) {
    logger.error('Failed to enqueue notification', err);
  }
}
