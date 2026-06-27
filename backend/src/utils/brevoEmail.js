import dotenv from 'dotenv';
dotenv.config();

const BREVO_API_URL = 'https://api.brevo.com/v3/smtp/email';

export async function sendBrevoEmail({ to, subject, text, html }) {
  const apiKey = process.env.BREVO_API_KEY;
  const senderEmail = process.env.BREVO_SENDER_EMAIL;

  if (!apiKey) {
    console.warn('[brevo] Missing BREVO_API_KEY. Please add it to .env');
    return null;
  }

  if (!senderEmail) {
    console.warn('[brevo] Missing BREVO_SENDER_EMAIL. Please add it to .env');
    return null;
  }

  const payload = {
    sender: {
      name: 'AI SQL Generator',
      email: senderEmail,
    },
    to: [
      {
        email: to,
      },
    ],
    subject: subject,
    textContent: text,
    htmlContent: html || `<p>${text}</p>`,
  };

  try {
    const response = await fetch(BREVO_API_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'api-key': apiKey,
      },
      body: JSON.stringify(payload),
    });

    const result = await response.json();

    if (!response.ok) {
      console.error('[brevo] API error:', result);
      return null;
    }

    console.log(`[brevo] Email sent to ${to} | Message ID: ${result.messageId}`);
    return result;
  } catch (error) {
    console.error('[brevo] Error:', error.message);
    return null;
  }
}