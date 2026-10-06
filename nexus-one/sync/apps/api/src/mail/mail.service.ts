import { Inject, Injectable } from '@nestjs/common';
import { createTransport, type Transporter } from 'nodemailer';
import { ACCOUNT_CONFIG, type AccountConfig } from '../config.js';

export type MailTemplate = 'verify_email' | 'reset_password' | 'new_signin' | 'deletion_scheduled';

interface Rendered {
  subject: string;
  text: string;
}

type Locale = 'pl' | 'en';

const templates: Record<MailTemplate, Record<Locale, (p: Record<string, string>) => Rendered>> = {
  verify_email: {
    en: (p) => ({
      subject: 'Confirm your Nexus Account e-mail',
      text: `Hello ${p.name},\n\nConfirm your e-mail address to finish creating your Nexus Account:\n${p.link}\n\nThe link is valid for 24 hours. If you did not create an account, ignore this message.`,
    }),
    pl: (p) => ({
      subject: 'Potwierdź adres e-mail konta Nexus',
      text: `Dzień dobry ${p.name},\n\npotwierdź adres e-mail, aby dokończyć zakładanie konta Nexus:\n${p.link}\n\nLink jest ważny 24 godziny. Jeśli to nie Ty zakładasz konto, zignoruj tę wiadomość.`,
    }),
  },
  reset_password: {
    en: (p) => ({
      subject: 'Reset your Nexus Account password',
      text: `Hello ${p.name},\n\nUse this link to set a new password:\n${p.link}\n\nThe link is valid for 1 hour and can be used once. All signed-in devices will be signed out.`,
    }),
    pl: (p) => ({
      subject: 'Zmiana hasła konta Nexus',
      text: `Dzień dobry ${p.name},\n\nużyj tego linku, aby ustawić nowe hasło:\n${p.link}\n\nLink jest ważny 1 godzinę i działa jeden raz. Wszystkie zalogowane urządzenia zostaną wylogowane.`,
    }),
  },
  new_signin: {
    en: (p) => ({
      subject: 'New sign-in to your Nexus Account',
      text: `Hello ${p.name},\n\nYour account was signed in from ${p.device} (${p.ip}) at ${p.time}.\nIf this was not you, change your password and sign out other sessions: ${p.link}`,
    }),
    pl: (p) => ({
      subject: 'Nowe logowanie do konta Nexus',
      text: `Dzień dobry ${p.name},\n\nna Twoje konto zalogowano się z ${p.device} (${p.ip}) o ${p.time}.\nJeśli to nie Ty, zmień hasło i wyloguj inne sesje: ${p.link}`,
    }),
  },
  deletion_scheduled: {
    en: (p) => ({
      subject: 'Your Nexus Account will be deleted',
      text: `Hello ${p.name},\n\nYour account and all its data will be permanently deleted on ${p.date}.\nTo keep your account, sign in and cancel the deletion: ${p.link}`,
    }),
    pl: (p) => ({
      subject: 'Konto Nexus zostanie usunięte',
      text: `Dzień dobry ${p.name},\n\nTwoje konto i wszystkie dane zostaną trwale usunięte ${p.date}.\nAby zachować konto, zaloguj się i anuluj usunięcie: ${p.link}`,
    }),
  },
};

export function renderMail(
  template: MailTemplate,
  locale: string,
  params: Record<string, string>,
): Rendered {
  const language: Locale = locale.startsWith('pl') ? 'pl' : 'en';
  return templates[template][language](params);
}

@Injectable()
export class MailService {
  private readonly transport: Transporter;

  constructor(@Inject(ACCOUNT_CONFIG) private readonly config: AccountConfig) {
    this.transport = createTransport(config.SMTP_URL);
  }

  async send(
    to: string,
    template: MailTemplate,
    locale: string,
    params: Record<string, string>,
  ): Promise<void> {
    const { subject, text } = renderMail(template, locale, params);
    await this.transport.sendMail({ from: this.config.MAIL_FROM, to, subject, text });
  }
}
