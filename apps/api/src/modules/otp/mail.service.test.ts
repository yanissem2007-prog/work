import { afterEach, describe, expect, it, vi } from 'vitest';

vi.hoisted(() => {
  process.env.NODE_ENV = 'test';
  process.env.JWT_ACCESS_SECRET = 'test-access-secret-0123456789';
  process.env.JWT_REFRESH_SECRET = 'test-refresh-secret-0123456789';
  process.env.MONGODB_URI ??= 'mongodb://127.0.0.1:1/placeholder';
  process.env.MAILTRAP_USER = '';
  process.env.MAILTRAP_PASS = '';
});

const smtp = vi.hoisted(() => ({ sendMail: vi.fn(), createTransport: vi.fn() }));
vi.mock('nodemailer', () => {
  smtp.createTransport.mockImplementation(() => ({ sendMail: smtp.sendMail }));
  return { default: { createTransport: smtp.createTransport } };
});

import { env } from '../../config/env';
import { logger } from '../../config/logger';
import { getTransporter, sendMail, sendOtpEmail } from './mail.service';
import { renderOtpEmail } from './templates/otp';

const restoreCreds = () => {
  env.MAILTRAP_USER = '';
  env.MAILTRAP_PASS = '';
};

afterEach(() => {
  restoreCreds();
  smtp.sendMail.mockReset();
  vi.restoreAllMocks();
});

describe('renderOtpEmail', () => {
  it('puts the code in the subject, html and text and greets by name', () => {
    const { subject, html, text } = renderOtpEmail({ to: 'a@work.dz', name: 'Rym', code: '482913', minutes: 5 });
    expect(subject).toBe('482913 is your WORK verification code');
    expect(html).toContain('4&#8202;8&#8202;2&#8202;9&#8202;1&#8202;3');
    expect(html).toContain('Hi Rym,');
    expect(html).toContain('5 minutes');
    expect(text).toContain('Your WORK verification code: 482913');
    expect(text.startsWith('Hi Rym,')).toBe(true);
  });

  it('falls back to a neutral greeting', () => {
    expect(renderOtpEmail({ to: 'a@work.dz', code: '000111', minutes: 3 }).text.startsWith('Hi,\n')).toBe(true);
  });
});

describe('sendMail', () => {
  it('only previews the message when no SMTP credentials are configured', async () => {
    const info = vi.spyOn(logger, 'info');
    await sendMail({ to: 'walid@work.dz', subject: 'Salam', html: '<p>Bienvenue  <b>Walid</b></p>' });
    expect(smtp.sendMail).not.toHaveBeenCalled();
    expect(info).toHaveBeenCalledWith('Bienvenue Walid');
  });

  it('prefers the plain-text body for the preview', async () => {
    const info = vi.spyOn(logger, 'info');
    await sendMail({ to: 'walid@work.dz', subject: 'Salam', html: '<p>x</p>', text: 'Saha ftourek' });
    expect(info).toHaveBeenCalledWith('Saha ftourek');
  });

  it('delivers through SMTP with the configured sender when credentials exist', async () => {
    env.MAILTRAP_USER = 'mailtrap-user';
    env.MAILTRAP_PASS = 'mailtrap-pass';
    smtp.sendMail.mockResolvedValue({});
    await sendMail({ to: 'lyes@work.dz', subject: 'Code', html: '<p>1</p>' });
    expect(smtp.sendMail).toHaveBeenCalledWith(
      expect.objectContaining({ from: env.MAIL_FROM, to: 'lyes@work.dz', subject: 'Code' })
    );
    expect(smtp.createTransport).toHaveBeenCalledWith(
      expect.objectContaining({ auth: { user: 'mailtrap-user', pass: 'mailtrap-pass' }, secure: false })
    );
    // Transport is created once and reused.
    expect(getTransporter()).toBe(getTransporter());
    expect(smtp.createTransport).toHaveBeenCalledTimes(1);
  });

  it('logs and rethrows SMTP failures', async () => {
    env.MAILTRAP_USER = 'u';
    env.MAILTRAP_PASS = 'p';
    smtp.sendMail.mockRejectedValue(new Error('535 auth failed'));
    const error = vi.spyOn(logger, 'error');
    await expect(sendMail({ to: 'x@work.dz', subject: 's', html: 'h' })).rejects.toThrow('535 auth failed');
    expect(error).toHaveBeenCalled();
  });
});

describe('sendOtpEmail', () => {
  it('renders the OTP template and sends it', async () => {
    env.MAILTRAP_USER = 'u';
    env.MAILTRAP_PASS = 'p';
    smtp.sendMail.mockResolvedValue({});
    await sendOtpEmail({ to: 'sarah@work.dz', name: 'Sarah', code: '123456', minutes: 5 });
    const msg = smtp.sendMail.mock.calls[0][0];
    expect(msg.subject).toBe('123456 is your WORK verification code');
    expect(msg.text).toContain('123456');
  });
});
