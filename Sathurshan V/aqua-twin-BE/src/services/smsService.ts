import axios from 'axios';
import { env } from '../config/env';
import { logger } from '../utils/logger';

const SMSLENS_API_URL = 'https://api.smslens.com/v1/send';

export async function sendAlertSMS(phone: string, pondId: string, riskLevel: string): Promise<void> {
  const apiKey = env.SMSLENS_API_KEY;
  if (!apiKey) {
    logger.warn('SMSLENS_API_KEY not set; skipping SMS alert');
    return;
  }

  const message = `AquaTwin ALERT: ${riskLevel.toUpperCase()} risk detected on pond ${pondId}. Check dashboard immediately.`;

  try {
    await axios.post(SMSLENS_API_URL, {
      apiKey,
      senderId: env.SMSLENS_SENDER_ID,
      to: phone,
      message,
    });
    logger.info(`SMS alert sent to ${phone}`);
  } catch (err) {
    logger.error('SMSLENS send failed', err);
  }
}

export async function sendOTP(phone: string, otp: string): Promise<void> {
  const apiKey = env.SMSLENS_API_KEY;
  if (!apiKey) {
    logger.warn('SMSLENS_API_KEY not set; skipping OTP SMS');
    return;
  }

  try {
    await axios.post(SMSLENS_API_URL, {
      apiKey,
      senderId: env.SMSLENS_SENDER_ID,
      to: phone,
      message: `Your AquaTwin OTP is: ${otp}. Valid for 5 minutes.`,
    });
    logger.info(`OTP sent to ${phone}`);
  } catch (err) {
    logger.error('SMSLENS OTP send failed', err);
  }
}
