import { SendEmailCommand } from '@aws-sdk/client-ses';
import { sesClient } from '../config/aws';
import { env } from '../config/env';
import { logger } from '../utils/logger';

const FROM = env.SES_FROM_EMAIL;

export async function sendWelcomeEmail(to: string, displayName?: string): Promise<void> {
  if (!FROM) {
    logger.warn('SES_FROM_EMAIL not set; skipping welcome email');
    return;
  }

  const name = displayName || 'Farmer';
  const html = `
    <h2>Welcome to AquaTwin, ${name}!</h2>
    <p>Your digital twin training platform for aquaculture is ready.</p>
    <p>Start monitoring your ponds and getting AI-powered advice.</p>
  `;

  await sesClient.send(new SendEmailCommand({
    Source: FROM,
    Destination: { ToAddresses: [to] },
    Message: {
      Subject: { Data: 'Welcome to AquaTwin!' },
      Body: { Html: { Data: html } },
    },
  }));
}

export async function sendAlertEmail(
  to: string,
  pondId: string,
  riskLevel: string,
  params: Record<string, unknown>
): Promise<void> {
  if (!FROM) {
    logger.warn('SES_FROM_EMAIL not set; skipping alert email');
    return;
  }

  const html = `
    <h2 style="color:red;">AquaTwin Critical Alert</h2>
    <p><strong>Pond:</strong> ${pondId}</p>
    <p><strong>Risk Level:</strong> ${riskLevel}</p>
    <p><strong>Parameters:</strong></p>
    <ul>
      ${Object.entries(params).map(([k, v]) => `<li>${k}: ${v}</li>`).join('')}
    </ul>
    <p>Check your dashboard immediately.</p>
  `;

  await sesClient.send(new SendEmailCommand({
    Source: FROM,
    Destination: { ToAddresses: [to] },
    Message: {
      Subject: { Data: `AquaTwin Alert: ${riskLevel} risk on ${pondId}` },
      Body: { Html: { Data: html } },
    },
  }));
}

export async function sendWeeklyReport(
  to: string,
  farmId: string,
  reportData: { score: number; riskLevel: string; ponds: number }
): Promise<void> {
  if (!FROM) {
    logger.warn('SES_FROM_EMAIL not set; skipping weekly report');
    return;
  }

  const html = `
    <h2>AquaTwin Weekly Farm Report</h2>
    <p><strong>Farm:</strong> ${farmId}</p>
    <p><strong>Readiness Score:</strong> ${reportData.score}%</p>
    <p><strong>Risk Level:</strong> ${reportData.riskLevel}</p>
    <p><strong>Ponds Monitored:</strong> ${reportData.ponds}</p>
  `;

  await sesClient.send(new SendEmailCommand({
    Source: FROM,
    Destination: { ToAddresses: [to] },
    Message: {
      Subject: { Data: `Weekly Farm Report — ${farmId}` },
      Body: { Html: { Data: html } },
    },
  }));
}

export async function sendPasswordResetEmail(to: string, resetLink: string): Promise<void> {
  if (!FROM) {
    logger.warn('SES_FROM_EMAIL not set; skipping password reset');
    return;
  }

  const html = `
    <h2>Reset your AquaTwin password</h2>
    <p>Click the link below to reset your password. This link expires in 1 hour.</p>
    <p><a href="${resetLink}" style="display:inline-block;padding:10px 20px;background:#0ea5e9;color:#fff;text-decoration:none;border-radius:6px;">Reset Password</a></p>
  `;

  await sesClient.send(new SendEmailCommand({
    Source: FROM,
    Destination: { ToAddresses: [to] },
    Message: {
      Subject: { Data: 'AquaTwin Password Reset' },
      Body: { Html: { Data: html } },
    },
  }));
}
