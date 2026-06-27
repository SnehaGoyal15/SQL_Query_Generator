import { createMailer } from '../config/smtp.js';

export async function sendEmail({ to, subject, text }) {
  const mailer = createMailer();

  if (!mailer) {
    console.log('[mail] Email transport not configured. Skipping send.', { to, subject });
    return { mocked: true };
  }

  return mailer.sendMail({
    from: process.env.SMTP_USER,
    to,
    subject,
    text
  });
}

