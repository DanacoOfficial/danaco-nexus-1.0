export type PushPlatform = 'android' | 'ios';

/**
 * What a device is told: that something changed and how many changes arrived since the last notification.
 * Never a sender, subject, address or text of a message.
 */
export interface PushNotice {
  kind: 'mail' | 'calendar' | 'change';
  count: number;
  /** Language of the fixed notification text. */
  locale: 'pl' | 'en';
}

/** Outcome of one send; `invalid-token` means the platform no longer knows the device and the registration can go. */
export type PushOutcome = 'sent' | 'invalid-token' | 'failed';

export interface PushAdapter {
  readonly platform: PushPlatform;
  send(deviceToken: string, notice: PushNotice): Promise<PushOutcome>;
}

/** The adapters that have credentials, and the platforms without them with the reason sending is off. */
export interface PushRuntime {
  adapters: Partial<Record<PushPlatform, PushAdapter>>;
  disabled: { platform: PushPlatform; reason: string }[];
}

export const PUSH_RUNTIME = Symbol('PUSH_RUNTIME');

/** Fixed texts of the notification: the same for every message, so the platform learns nothing about the mail. */
export const NOTICE_TEXT = {
  pl: {
    title: 'Nexus Mail',
    mail: 'Nowa wiadomość',
    calendar: 'Zmiana w kalendarzu',
    change: 'Nowe zmiany',
  },
  en: {
    title: 'Nexus Mail',
    mail: 'New message',
    calendar: 'Calendar change',
    change: 'New changes',
  },
} as const;

/** The signature of an HTTPS POST; adapters take it so that tests do not touch the network. */
export type HttpPost = (
  url: string,
  headers: Record<string, string>,
  body: string,
) => Promise<{ status: number; body: string }>;
