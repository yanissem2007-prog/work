import { logger } from './logger';
import { env } from './env';

export interface MailMessage {
  to: string;
  subject: string;
  html: string;
}

/** Deliver through Resend's HTTP API (no SDK needed — just fetch). */
async function sendViaResend(msg: MailMessage): Promise<void> {
  const res = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${env.RESEND_API_KEY}`,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({
      from: env.MAIL_FROM,
      to: msg.to,
      subject: msg.subject,
      html: msg.html
    })
  });
  if (!res.ok) {
    const detail = await res.text().catch(() => '');
    throw new Error(`Resend responded ${res.status}: ${detail}`);
  }
}

/**
 * Mail port for transactional email (verification, password reset).
 *
 * - RESEND_API_KEY set → deliver for real (any environment, so you can test it).
 * - No key, non-production → log a console preview + the magic link.
 * - No key, production → log an error instead of silently dropping the message,
 *   because a dropped verification email looks to the user like a broken signup.
 */
export const mail = {
  async send(msg: MailMessage): Promise<void> {
    if (env.RESEND_API_KEY) {
      try {
        await sendViaResend(msg);
      } catch (e) {
        logger.error(e, 'mail.send failed (Resend)');
        throw e;
      }
      return;
    }

    if (env.NODE_ENV !== 'production') {
      logger.info({ to: msg.to, subject: msg.subject }, 'mail.send (dev — console only)');
      logger.info(
        msg.html
          .replace(/<[^>]+>/g, ' ')
          .replace(/\s+/g, ' ')
          .trim()
      );
      return;
    }

    logger.error({ to: msg.to, subject: msg.subject }, 'mail.send skipped — RESEND_API_KEY not set in production');
  }
};
