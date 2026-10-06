export type Locale = 'pl' | 'en';

export type TemplateName =
  | 'verify-email'
  | 'already-registered'
  | 'password-reset'
  | 'password-reset-unknown'
  | 'password-changed'
  | 'email-change'
  | 'email-changed'
  | 'new-sign-in'
  | 'deletion-scheduled';

export interface RenderedMail {
  subject: string;
  text: string;
  html: string;
}

type Strings = Record<TemplateName, { subject: string; lines: string[]; action?: string }>;

const STRINGS: Record<Locale, Strings> = {
  pl: {
    'verify-email': {
      subject: 'Potwierdź adres e-mail konta Nexus',
      lines: [
        'Dziękujemy za założenie konta Nexus.',
        'Potwierdź adres e-mail, aby aktywować konto. Link jest ważny 24 godziny.',
      ],
      action: 'Potwierdź adres',
    },
    'already-registered': {
      subject: 'Próba rejestracji na Twój adres',
      lines: [
        'Ktoś próbował założyć konto Nexus na ten adres e-mail, ale konto już istnieje.',
        'Jeśli to Ty, zaloguj się albo zresetuj hasło. Jeśli nie — zignoruj tę wiadomość.',
      ],
      action: 'Przejdź do logowania',
    },
    'password-reset': {
      subject: 'Reset hasła konta Nexus',
      lines: [
        'Otrzymaliśmy prośbę o reset hasła.',
        'Link jest ważny 1 godzinę. Jeśli to nie Ty, zignoruj wiadomość — hasło się nie zmieni.',
      ],
      action: 'Ustaw nowe hasło',
    },
    'password-reset-unknown': {
      subject: 'Reset hasła — brak konta',
      lines: [
        'Otrzymaliśmy prośbę o reset hasła dla tego adresu, ale nie ma z nim powiązanego konta Nexus.',
        'Jeśli to nie Ty, zignoruj tę wiadomość.',
      ],
    },
    'password-changed': {
      subject: 'Hasło konta Nexus zostało zmienione',
      lines: [
        'Hasło do Twojego konta zostało zmienione.',
        'Jeśli to nie Ty, natychmiast zresetuj hasło i sprawdź urządzenia w Centrum konta.',
      ],
    },
    'email-change': {
      subject: 'Potwierdź nowy adres e-mail',
      lines: [
        'Potwierdź, że ten adres ma zostać adresem kontaktowym konta Nexus. Link jest ważny 24 godziny.',
      ],
      action: 'Potwierdź nowy adres',
    },
    'email-changed': {
      subject: 'Zmieniono adres kontaktowy konta Nexus',
      lines: [
        'Adres kontaktowy Twojego konta Nexus został zmieniony na inny.',
        'Jeśli to nie Ty, natychmiast zresetuj hasło i skontaktuj się z pomocą.',
      ],
    },
    'new-sign-in': {
      subject: 'Nowe logowanie do konta Nexus',
      lines: [
        'Zalogowano się do Twojego konta z nowego urządzenia.',
        'Jeśli to nie Ty, zmień hasło i usuń urządzenie w Centrum konta.',
      ],
    },
    'deletion-scheduled': {
      subject: 'Zaplanowano usunięcie konta Nexus',
      lines: [
        'Twoje konto i skrzynki zostaną usunięte po okresie karencji.',
        'Aby anulować, zaloguj się przed upływem tego terminu.',
      ],
    },
  },
  en: {
    'verify-email': {
      subject: 'Confirm the e-mail address of your Nexus account',
      lines: [
        'Thank you for creating a Nexus account.',
        'Confirm your e-mail address to activate it. The link is valid for 24 hours.',
      ],
      action: 'Confirm address',
    },
    'already-registered': {
      subject: 'Sign-up attempt with your address',
      lines: [
        'Someone tried to create a Nexus account with this e-mail address, but an account already exists.',
        'If it was you, sign in or reset your password. Otherwise, ignore this message.',
      ],
      action: 'Go to sign-in',
    },
    'password-reset': {
      subject: 'Reset the password of your Nexus account',
      lines: [
        'We received a request to reset your password.',
        'The link is valid for 1 hour. If it was not you, ignore this message.',
      ],
      action: 'Set a new password',
    },
    'password-reset-unknown': {
      subject: 'Password reset — no account',
      lines: [
        'We received a password reset request for this address, but no Nexus account uses it.',
        'If it was not you, ignore this message.',
      ],
    },
    'password-changed': {
      subject: 'Your Nexus password was changed',
      lines: [
        'The password of your account was changed.',
        'If it was not you, reset your password and review your devices in the Account Center.',
      ],
    },
    'email-change': {
      subject: 'Confirm your new e-mail address',
      lines: [
        'Confirm that this address becomes the contact address of your Nexus account. The link is valid for 24 hours.',
      ],
      action: 'Confirm new address',
    },
    'email-changed': {
      subject: 'The contact address of your Nexus account changed',
      lines: [
        'The contact address of your Nexus account was changed to another one.',
        'If it was not you, reset your password immediately and contact support.',
      ],
    },
    'new-sign-in': {
      subject: 'New sign-in to your Nexus account',
      lines: [
        'Your account was used to sign in from a new device.',
        'If it was not you, change your password and remove the device in the Account Center.',
      ],
    },
    'deletion-scheduled': {
      subject: 'Deletion of your Nexus account is scheduled',
      lines: [
        'Your account and mailboxes will be deleted after the grace period.',
        'Sign in before then to cancel.',
      ],
    },
  },
};

function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, (character) => `&#${character.charCodeAt(0)};`);
}

export function localeOf(value: string | undefined): Locale {
  return value?.toLowerCase().startsWith('en') ? 'en' : 'pl';
}

/** Plain-text and minimal HTML variants; links are the only dynamic content and are escaped. */
export function renderTemplate(name: TemplateName, locale: Locale, link?: string): RenderedMail {
  const strings = STRINGS[locale][name];
  const actionText = strings.action && link ? `${strings.action}: ${link}` : undefined;
  const text = [...strings.lines, ...(actionText ? ['', actionText] : []), '', '— Nexus'].join('\n');
  const paragraphs = strings.lines.map((line) => `<p>${escapeHtml(line)}</p>`).join('');
  const button =
    strings.action && link
      ? `<p><a href="${escapeHtml(link)}" style="display:inline-block;padding:10px 18px;border-radius:8px;background:#2563eb;color:#ffffff;text-decoration:none">${escapeHtml(strings.action)}</a></p>`
      : '';
  const html = `<!doctype html><html lang="${locale}"><body style="font-family:system-ui,sans-serif;color:#111827">${paragraphs}${button}<p>— Nexus</p></body></html>`;
  return { subject: strings.subject, text, html };
}
