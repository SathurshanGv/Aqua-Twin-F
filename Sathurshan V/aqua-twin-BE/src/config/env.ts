import dotenv from 'dotenv';
import { z } from 'zod';

dotenv.config();

const envSchema = z.object({
  PORT: z.string().default('3000').transform(Number),
  NODE_ENV: z.enum(['development', 'production', 'test']).default('development'),
  // Optional in dev/mock mode so the server boots without keys; required for real auth/Gemini.
  JWT_SECRET: z.string().default('dev-secret-change-me'),
  JWT_EXPIRES_IN: z.string().default('7d'),
  MONGODB_URI: z.string().default('mongodb://localhost:27017/aqua_twin'),
  GEMINI_API_KEY: z.string().optional(),
  PYTHON_PATH: z.string().default('python3'),
  ML_MODELS_PATH: z.string().default('./ml_models'),

  // Integration toggles
  MOCK_MODE: z
    .string()
    .default('false')
    .transform((v) => v === 'true'),
  AQUAVOLT_INGEST_PUBLIC: z
    .string()
    .default('true')
    .transform((v) => v === 'true'),
  // Optional shared secret — when set, /api/v1/ingest requires it as
  // the x-ingest-key header. Leave unset for open dev behavior.
  AQUAVOLT_INGEST_KEY: z.string().optional(),
  // ThingSpeak source for scripts/backfillThingSpeak.ts.
  TS_CHANNEL_ID: z.string().optional(),
  TS_READ_API_KEY: z.string().optional(),

  // AWS
  AWS_REGION: z.string().default('ap-south-1'),
  AWS_ACCESS_KEY_ID: z.string().optional(),
  AWS_SECRET_ACCESS_KEY: z.string().optional(),

  // S3
  S3_BUCKET_NAME: z.string().default('aquatwin-uploads'),

  // SES
  SES_FROM_EMAIL: z.string().email().optional(),

  // SMSLENS
  SMSLENS_API_KEY: z.string().optional(),
  SMSLENS_SENDER_ID: z.string().default('AQUATW'),

  // SQS
  SQS_NOTIFICATION_QUEUE_URL: z.string().optional(),

  // Redis (supports both direct REDIS_URL or Upstash REST credentials)
  REDIS_URL: z.string().optional(),
  UPSTASH_REDIS_REST_URL: z.string().optional(),
  UPSTASH_REDIS_REST_TOKEN: z.string().optional(),
});

const parsed = envSchema.safeParse(process.env);

if (!parsed.success) {
  console.error('Invalid environment variables:', parsed.error.format());
  throw new Error('Environment validation failed');
}

export const env = parsed.data;
