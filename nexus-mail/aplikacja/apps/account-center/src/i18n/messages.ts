/** Interface texts of Account Center; Polish first, English second, identical keys. */
const pl = {
  title: 'Konto Nexus',
  mailboxes: 'Twoje skrzynki',
  none: 'Nie masz jeszcze skrzynki pocztowej.',
  create: 'Utwórz skrzynkę',
  name: 'Nazwa',
  domain: 'Domena',
  available: 'Adres jest dostępny',
  checking: 'Sprawdzanie…',
  created: 'Skrzynka została utworzona.',
  openMail: 'Przejdź do poczty',
  used: 'zajęte',
  signOut: 'Wyloguj',
  error: 'Wystąpił błąd',
  aliases: 'Aliasy',
  newAlias: 'Nowy alias',
  addAlias: 'Dodaj alias',
  removeAlias: 'Usuń alias',
  groups: 'Grupy',
  groupName: 'Nazwa grupy',
  members: 'Członkowie (jeden adres w wierszu)',
  createGroup: 'Utwórz grupę',
  deleteGroup: 'Usuń grupę',
  domains: 'Własne domeny',
  domainName: 'Nazwa domeny',
  addDomain: 'Dodaj domenę',
  deleteDomain: 'Usuń domenę',
  dnsRecords: 'Rekordy DNS',
  dnsIntro: 'Dodaj te rekordy w panelu rejestratora domeny',
  verify: 'Sprawdź',
  verified: 'zweryfikowana',
  notVerified: 'oczekuje na rekordy DNS',
  security: 'Bezpieczeństwo',
  accountSettings: 'Hasło, weryfikacja dwuetapowa i urządzenia',
};

export type MessageKey = keyof typeof pl;

const en: Record<MessageKey, string> = {
  title: 'Nexus account',
  mailboxes: 'Your mailboxes',
  none: 'You have no mailbox yet.',
  create: 'Create mailbox',
  name: 'Name',
  domain: 'Domain',
  available: 'The address is available',
  checking: 'Checking…',
  created: 'The mailbox was created.',
  openMail: 'Go to mail',
  used: 'used',
  signOut: 'Sign out',
  error: 'An error occurred',
  aliases: 'Aliases',
  newAlias: 'New alias',
  addAlias: 'Add alias',
  removeAlias: 'Remove alias',
  groups: 'Groups',
  groupName: 'Group name',
  members: 'Members (one address per line)',
  createGroup: 'Create group',
  deleteGroup: 'Delete group',
  domains: 'Custom domains',
  domainName: 'Domain name',
  addDomain: 'Add domain',
  deleteDomain: 'Delete domain',
  dnsRecords: 'DNS records',
  dnsIntro: 'Add these records at the registrar of',
  verify: 'Check',
  verified: 'verified',
  notVerified: 'waiting for DNS records',
  security: 'Security',
  accountSettings: 'Password, two-step verification and devices',
};

export type Locale = 'pl' | 'en';

export function messages(locale: Locale): Record<MessageKey, string> {
  return locale === 'en' ? en : pl;
}

export function localeFromLanguage(language: string | null | undefined): Locale {
  return language?.toLowerCase().startsWith('en') ? 'en' : 'pl';
}
