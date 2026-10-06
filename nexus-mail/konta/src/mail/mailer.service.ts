import { readFileSync } from 'node:fs';
import { Inject, Injectable, Logger } from '@nestjs/common';
import nodemailer, { type Transporter } from 'nodemailer';
import { APP_CONFIG, type AppConfig } from '../config/config.js';
import { type Locale, renderTemplate, type TemplateName } from './templates.js';

export const MAIL_TRANSPORT = Symbol('MAIL_TRANSPORT');

export function createMailTransport(config: AppConfig): Transporter {
  return nodemailer.createTransport({
    host: config.SMTP_HOST,
    port: config.SMTP_PORT,
    secure: config.SMTP_SECURE,
    requireTLS: !config.SMTP_SECURE,
    auth: config.SMTP_USER ? { user: config.SMTP_USER, pass: config.SMTP_PASSWORD ?? '' } : undefined,
    tls: config.SMTP_CA_FILE ? { ca: readFileSync(config.SMTP_CA_FILE) } : undefined,
  });
}

/** Sends transactional messages (verification, reset, notices) through the mail server's submission port. */
@Injectable()
export class MailerService {
  private readonly logger = new Logger('Mailer');

  constructor(
    @Inject(APP_CONFIG) private readonly config: AppConfig,
    @Inject(MAIL_TRANSPORT) private readonly transport: Pick<Transporter, 'sendMail'>,
  ) {}

  async send(to: string, template: TemplateName, locale: Locale, link?: string): Promise<void> {
    const rendered = renderTemplate(template, locale, link);
    const result = (await this.transport.sendMail({
      from: this.config.MAIL_FROM,
      to,
      subject: rendered.subject,
      text: rendered.text,
      html: rendered.html,
      headers: { 'Auto-Submitted': 'auto-generated' },
    })) as { messageId?: string };
    this.logger.log({ template, messageId: result.messageId }, 'transactional mail sent');
  }
}
