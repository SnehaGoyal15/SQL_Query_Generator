import { createMailer } from '../config/smtp.js';
import { sendBrevoEmail } from './brevoEmail.js';

export async function sendEmail({ to, subject, text }) {
  // First try: Brevo HTTP API (works everywhere - port 443)
  try {
    const brevoResult = await sendBrevoEmail({ to, subject, text });
    if (brevoResult && brevoResult.success) {
      console.log(`[mail] Email sent via Brevo API to ${to}`);
      return { provider: 'brevo-api', success: true, messageId: brevoResult.messageId };
    }
  } catch (error) {
    console.warn('[mail] Brevo API failed:', error?.message || error);
  }

  // Fallback: SMTP
  try {
    const mailer = createMailer();
    if (!mailer) {
      console.log('[mail] No email provider configured. Skipping send.', { to, subject });
      return { mocked: true };
    }

    await mailer.sendMail({
      from: process.env.SMTP_USER,
      to,
      subject,
      text
    });

    console.log(`[mail] Email sent via SMTP to ${to}`);
    return { provider: 'smtp', success: true };
  } catch (error) {
    console.error('[mail] SMTP failed:', error?.message || error);
    return { provider: 'none', success: false, error: error?.message || 'SMTP failed' };
  }
}