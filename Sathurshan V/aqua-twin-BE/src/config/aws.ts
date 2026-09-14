import { S3Client } from '@aws-sdk/client-s3';
import { SESClient } from '@aws-sdk/client-ses';
import { SQSClient } from '@aws-sdk/client-sqs';
import { env } from './env';

const credentials = env.AWS_ACCESS_KEY_ID && env.AWS_SECRET_ACCESS_KEY
  ? {
      accessKeyId: env.AWS_ACCESS_KEY_ID,
      secretAccessKey: env.AWS_SECRET_ACCESS_KEY,
    }
  : undefined;

export const s3Client = new S3Client({
  region: env.AWS_REGION,
  credentials,
});

export const sesClient = new SESClient({
  region: env.AWS_REGION,
  credentials,
});

export const sqsClient = new SQSClient({
  region: env.AWS_REGION,
  credentials,
});
