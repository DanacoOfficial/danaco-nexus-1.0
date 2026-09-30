import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import type { AppConfig } from '../config/config.js';
import { contextOf } from '../common/request-context.js';
import { createMailTransport, MailerService } from './mailer.service.js';
import { localeOf, renderTemplate } from './templates.js';

const config = {
  SMTP_HOST: '127.0.0.1',
  SMTP_PORT: 587,
  SMTP_SECURE: false,
  MAIL_FROM: 'Nexus <noreply@example.com>',
} as AppConfig;

describe('mail transport', () => {
  it('requires STARTTLS without implicit TLS and uses credentials and a private CA when configured', () => {
    const plain = createMailTransport(config);
    expect(plain.options).toMatchObject({ requireTLS: true, secure: false });
    const ca = join(mkdtempSync(join(tmpdir(), 'ca-')), 'ca.pem');
    writeFileSync(ca, '-----BEGIN CERTIFICATE-----\n-----END CERTIFICATE-----\n');
    const authenticated = createMailTransport({
      ...config,
      SMTP_SECURE: true,
      SMTP_USER: 'relay',
      SMTP_PASSWORD: 'pw',
      SMTP_CA_FILE: ca,
    });
    expect(authenticated.options).toMatchObject({
      secure: true,
      requireTLS: false,
      auth: { user: 'relay', pass: 'pw' },
    });
    const withoutPassword = createMailTransport({ ...config, SMTP_USER: 'relay' });
    expect(withoutPassword.options).toMatchObject({ auth: { user: 'relay', pass: '' } });
  });

  it('sends rendered templates marked as automatic', async () => {
    const sent: Record<string, unknown>[] = [];
    const mailer = new MailerService(config, {
      sendMail: (message: Record<string, unknown>) => {
        sent.push(message);
        return Promise.resolve({});
      },
    } as never);
    await mailer.send('jan@example.com', 'verify-email', 'en', 'https://account.example.com/verify?token=x');
    expect(sent[0]).toMatchObject({ to: 'jan@example.com', headers: { 'Auto-Submitted': 'auto-generated' } });
    expect(String(sent[0]?.['text'])).toContain('https://account.example.com/verify?token=x');
  });
});

describe('templates and locales', () => {
  it('falls back to Polish for unknown locales and renders templates without links', () => {
    expect(localeOf('en-US')).toBe('en');
    expect(localeOf('de-DE')).toBe('pl');
    expect(localeOf(undefined)).toBe('pl');
    expect(renderTemplate('password-changed', 'pl').text.length).toBeGreaterThan(10);
    expect(renderTemplate('verify-email', 'pl', 'https://a.example/v?x=1&y="2"').html).toContain(
      '&#38;y=&#34;2&#34;',
    );
  });
});

describe('request context', () => {
  it('uses fallbacks for missing address and agent and truncates long agents', () => {
    expect(contextOf({ ip: undefined, headers: {} } as never)).toEqual({
      ip: 'unknown',
      userAgent: 'unknown',
    });
    expect(
      contextOf({ ip: '192.0.2.1', headers: { 'user-agent': 'a'.repeat(600) } } as never).userAgent,
    ).toHaveLength(512);
  });
});
