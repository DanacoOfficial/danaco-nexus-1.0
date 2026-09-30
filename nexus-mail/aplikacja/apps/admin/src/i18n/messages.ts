/** Interface texts of the administration portal; Polish first, English second, identical keys. */
const pl = {
  title: 'Nexus Mail — administracja',
  loading: 'Ładowanie…',
  noAccess: 'Twoje konto nie ma uprawnień administracyjnych. Poproś właściciela organizacji o rolę.',
  organization: 'Organizacja',
  platform: 'Cała platforma',
  signOut: 'Wyloguj',
  domains: 'Domeny',
  users: 'Użytkownicy',
  admins: 'Administratorzy',
  audit: 'Audyt',
  domainName: 'Nazwa domeny',
  addDomain: 'Dodaj domenę',
  verified: 'zweryfikowana',
  unverified: 'oczekuje na DNS',
  search: 'Szukaj',
  searchUsers: 'Adres lub nazwa',
  disable: 'Zablokuj',
  disabled: 'zablokowane',
  subject: 'Identyfikator użytkownika',
  role: 'Rola',
  grant: 'Nadaj rolę',
  revoke: 'Odbierz',
  roleOwner: 'właściciel',
  roleAdmin: 'administrator',
  roleHelpdesk: 'helpdesk',
  roleAuditor: 'audytor',
  when: 'Kiedy',
  actor: 'Kto',
  operation: 'Operacja',
  outcome: 'Wynik',
  allowed: 'dozwolone',
  denied: 'odmowa',
  failed: 'błąd',
  empty: 'Brak pozycji.',
  forbidden: 'Twoja rola nie pozwala na tę operację.',
  error: 'Operacja nie powiodła się.',
  saved: 'Zapisano.',
};

type Messages = Record<keyof typeof pl, string>;

const en: Messages = {
  title: 'Nexus Mail — administration',
  loading: 'Loading…',
  noAccess: 'Your account has no administrative role. Ask the organization owner for one.',
  organization: 'Organization',
  platform: 'Whole platform',
  signOut: 'Sign out',
  domains: 'Domains',
  users: 'Users',
  admins: 'Administrators',
  audit: 'Audit',
  domainName: 'Domain name',
  addDomain: 'Add domain',
  verified: 'verified',
  unverified: 'waiting for DNS',
  search: 'Search',
  searchUsers: 'Address or name',
  disable: 'Lock',
  disabled: 'locked',
  subject: 'User identifier',
  role: 'Role',
  grant: 'Grant role',
  revoke: 'Revoke',
  roleOwner: 'owner',
  roleAdmin: 'administrator',
  roleHelpdesk: 'helpdesk',
  roleAuditor: 'auditor',
  when: 'When',
  actor: 'Who',
  operation: 'Operation',
  outcome: 'Outcome',
  allowed: 'allowed',
  denied: 'denied',
  failed: 'failed',
  empty: 'Nothing here.',
  forbidden: 'Your role does not allow this operation.',
  error: 'The operation failed.',
  saved: 'Saved.',
};

export type Locale = 'pl' | 'en';
export type MessageKey = keyof typeof pl;

export function messages(locale: Locale): Messages {
  return locale === 'en' ? en : pl;
}

export function localeFromLanguage(header: string | null): Locale {
  return header?.toLowerCase().startsWith('en') ? 'en' : 'pl';
}
