// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-mail-account-center/src/i18n/messages.ts
// Responsibility:   Implements messages.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { countText, formatText, type Locale, type MessageParams, type PluralMessage } from '@nexus-mail/i18n';

/** Interface texts of Account Center; Polish first, English second, identical keys. */
const pl = {
  title: 'Konto Nexus',
  skipToContent: 'Przejdź do treści',
  theme: 'Motyw',
  themeLight: 'Jasny',
  themeDark: 'Ciemny',
  themeAmoled: 'AMOLED',
  themeMidnight: 'Midnight',
  mailboxes: 'Twoje skrzynki',
  none: 'Nie masz jeszcze skrzynki pocztowej.',
  loading: 'Ładowanie…',
  retry: 'Spróbuj ponownie',
  refresh: 'Odśwież',
  domain: 'Domena',
  openMail: 'Przejdź do poczty',
  used: 'zajęte',
  signOut: 'Wyloguj',
  error: 'Wystąpił błąd',
  noMailboxTitle: 'Twoje konto nie ma jeszcze skrzynki',
  noMailboxLead:
    'Skrzynka pocztowa powstaje razem z kontem Nexus: przy rejestracji w Nexus Home konto dostaje adres kończący się na @nexus.mail.pl, który jest też Twoim loginem do poczty.',
  noMailboxHint:
    'Jeśli konto zostało założone przed chwilą, odśwież stronę za moment. Aliasy, grupy i własne domeny dodasz, gdy skrzynka będzie gotowa.',
  registerAccount: 'Załóż konto w Nexus Home',
  opensHome: 'otwiera stronę Nexus Home',
  signedOutRegister: 'Nie masz konta Nexus? Załóż je — razem z kontem dostaniesz skrzynkę @nexus.mail.pl.',
  aliases: 'Aliasy',
  newAlias: 'Nowy alias',
  addAlias: 'Dodaj alias',
  removeAlias: 'Usuń alias',
  groups: 'Grupy',
  groupsEmpty: 'Nie masz jeszcze grup. Grupa to adres, na który przychodzi poczta do kilku osób.',
  groupName: 'Nazwa grupy',
  members: 'Członkowie (jeden adres w wierszu)',
  createGroup: 'Utwórz grupę',
  deleteGroup: 'Usuń grupę',
  saveMembers: 'Zapisz członków',
  externalMember: 'spoza Twoich domen',
  externalMembersTitle: 'Adresy spoza Twoich domen',
  externalMembersWarning:
    'Poczta wysłana na adres grupy będzie przekazywana także tym osobom. Upewnij się, że to właściwe adresy i że ich właściciele wiedzą o członkostwie.',
  confirmExternal: 'Potwierdzam dodanie tych adresów',
  cancel: 'Anuluj',
  domains: 'Własne domeny',
  domainsEmpty: 'Nie dodano jeszcze własnej domeny.',
  domainName: 'Nazwa domeny',
  addDomain: 'Dodaj domenę',
  deleteDomain: 'Usuń domenę',
  dnsRecords: 'Rekordy DNS',
  dnsIntro: 'Dodaj te rekordy w panelu rejestratora domeny',
  verify: 'Sprawdź',
  verifying: 'Sprawdzanie rekordów…',
  verified: 'zweryfikowana',
  notVerified: 'oczekuje na rekordy DNS',
  verifyResult: 'Wynik sprawdzenia',
  verifyReady: 'Wszystkie wymagane rekordy są poprawne. Możesz zakładać skrzynki w tej domenie.',
  verifyNotReady: 'Brakuje wymaganych rekordów. Zmiany w DNS mogą być widoczne dopiero po kilku minutach.',
  checkOk: 'poprawny',
  checkMissing: 'nie znaleziono',
  checkMismatch: 'inna wartość',
  checkError: 'nie udało się sprawdzić',
  copy: 'Kopiuj',
  copied: 'Skopiowano',
  copyRecord: 'Kopiuj wartość rekordu',
  recordType: 'Typ',
  recordName: 'Nazwa',
  recordValue: 'Wartość',
  recordRequired: 'wymagany',
  recordRecommended: 'zalecany',
  zoneFile: 'Plik strefy',
  purposeOwnership: 'Potwierdzenie własności',
  purposeMailRouting: 'Odbieranie poczty (MX)',
  purposeSpf: 'Nadawcy poczty (SPF)',
  purposeDkim: 'Podpis wiadomości (DKIM)',
  purposeDmarc: 'Zasady ochrony przed podszywaniem (DMARC)',
  purposeMtaSts: 'Szyfrowanie połączeń (MTA-STS)',
  purposeTlsRpt: 'Raporty szyfrowania (TLS-RPT)',
  purposeDane: 'Zabezpieczenie certyfikatu (DANE)',
  purposeClientDiscovery: 'Automatyczna konfiguracja programów pocztowych',
  purposeBimi: 'Znak przy wiadomościach (BIMI)',
  purposeCertificateAuthority: 'Urzędy certyfikacji (CAA)',
  purposeHost: 'Adresy serwera poczty',
  registrar: 'Gdzie trzymasz domenę?',
  registrarSteps: 'Jak dodać rekordy',
  security: 'Bezpieczeństwo',
  accountSettings: 'Hasło, adres e-mail i zalogowane aplikacje',
  securityNote: 'Hasłem i dostępem do konta zarządzasz w ustawieniach konta Nexus, poza tą stroną.',
  externalLink: 'otwiera ustawienia konta Nexus',
  genericError: 'Coś poszło nie tak. Spróbuj ponownie za chwilę.',
  problemSignIn: 'Sesja wygasła. Zaloguj się ponownie.',
  problemInvalidRequest: 'Sprawdź wpisane dane i spróbuj ponownie.',
  problemCrossSite:
    'Żądanie zostało odrzucone ze względów bezpieczeństwa. Odśwież stronę i spróbuj ponownie.',
  problemAliasLimit: 'Osiągnięto limit aliasów ({limit}).',
  problemListLimit: 'Osiągnięto limit grup ({limit}).',
  problemInvalidRecipient: 'Jeden z adresów członków jest niepoprawny: {detail}',
  problemDomainExists: 'Ta domena jest już dodana.',
  problemDomainLimit: 'Osiągnięto limit własnych domen ({limit}).',
  problemInvalidDomain: 'Wpisz poprawną nazwę domeny, na przykład firma.pl.',
  problemDomainInUse: 'Najpierw usuń skrzynki założone w tej domenie.',
  problemDomainNotVerified:
    'Domena nie została jeszcze zweryfikowana. Dodaj rekordy DNS i kliknij „Sprawdź”.',
  problemDomainNotSelfService: 'W tej domenie skrzynki i grupy zakłada administrator.',
  problemLegalHold: 'Skrzynka jest objęta blokadą prawną i nie można jej usunąć.',
  problemMailServer: 'Serwer poczty chwilowo nie odpowiada. Spróbuj ponownie za chwilę.',
  problemTooManyAttempts: 'Zbyt wiele prób. Spróbuj ponownie za {wait}.',
  close: 'Zamknij',
  confirmIrreversible: 'Tej operacji nie można cofnąć.',
  confirmGroupTitle: 'Usunąć grupę?',
  confirmGroupDescription: 'Adres grupy przestanie działać, a wiadomości na niego nie dotrą. Tej operacji nie można cofnąć.',
  confirmDomainTitle: 'Usunąć domenę?',
  signInFailedTitle: 'Nie udało się zalogować',
  signInRetry: 'Zaloguj ponownie',
  signInExpired: 'Logowanie trwało zbyt długo. Zaloguj się jeszcze raz.',
  signInDenied: 'Logowanie zostało odrzucone. Zaloguj się jeszcze raz albo sprawdź, czy konto ma dostęp do poczty.',
  signInFailed: 'Nie udało się dokończyć logowania. Spróbuj ponownie, a jeśli to się powtórzy, zgłoś to administratorowi.',
};

export type MessageKey = keyof typeof pl;

const en: Record<MessageKey, string> = {
  title: 'Nexus account',
  skipToContent: 'Skip to content',
  theme: 'Theme',
  themeLight: 'Light',
  themeDark: 'Dark',
  themeAmoled: 'AMOLED',
  themeMidnight: 'Midnight',
  mailboxes: 'Your mailboxes',
  none: 'You have no mailbox yet.',
  loading: 'Loading…',
  retry: 'Try again',
  refresh: 'Refresh',
  domain: 'Domain',
  openMail: 'Go to mail',
  used: 'used',
  signOut: 'Sign out',
  error: 'An error occurred',
  noMailboxTitle: 'Your account has no mailbox yet',
  noMailboxLead:
    'A mailbox is created together with the Nexus account: at registration in Nexus Home the account gets an address ending in @nexus.mail.pl, which is also your mail sign-in.',
  noMailboxHint:
    'If the account was created a moment ago, refresh in a little while. You can add aliases, groups and custom domains once the mailbox is ready.',
  registerAccount: 'Create an account in Nexus Home',
  opensHome: 'opens the Nexus Home page',
  signedOutRegister: 'No Nexus account yet? Create one — the account comes with an @nexus.mail.pl mailbox.',
  aliases: 'Aliases',
  newAlias: 'New alias',
  addAlias: 'Add alias',
  removeAlias: 'Remove alias',
  groups: 'Groups',
  groupsEmpty: 'You have no groups yet. A group is an address whose mail goes to several people.',
  groupName: 'Group name',
  members: 'Members (one address per line)',
  createGroup: 'Create group',
  deleteGroup: 'Delete group',
  saveMembers: 'Save members',
  externalMember: 'outside your domains',
  externalMembersTitle: 'Addresses outside your domains',
  externalMembersWarning:
    'Mail sent to the group address will also be forwarded to these people. Make sure the addresses are right and their owners know about the membership.',
  confirmExternal: 'I confirm adding these addresses',
  cancel: 'Cancel',
  domains: 'Custom domains',
  domainsEmpty: 'You have not added a custom domain yet.',
  domainName: 'Domain name',
  addDomain: 'Add domain',
  deleteDomain: 'Delete domain',
  dnsRecords: 'DNS records',
  dnsIntro: 'Add these records at the registrar of',
  verify: 'Check',
  verifying: 'Checking the records…',
  verified: 'verified',
  notVerified: 'waiting for DNS records',
  verifyResult: 'Check result',
  verifyReady: 'All required records are correct. You can create mailboxes in this domain.',
  verifyNotReady: 'Required records are missing. DNS changes may take a few minutes to show.',
  checkOk: 'correct',
  checkMissing: 'not found',
  checkMismatch: 'different value',
  checkError: 'could not be checked',
  copy: 'Copy',
  copied: 'Copied',
  copyRecord: 'Copy the record value',
  recordType: 'Type',
  recordName: 'Name',
  recordValue: 'Value',
  recordRequired: 'required',
  recordRecommended: 'recommended',
  zoneFile: 'Zone file',
  purposeOwnership: 'Proof of ownership',
  purposeMailRouting: 'Receiving mail (MX)',
  purposeSpf: 'Authorized senders (SPF)',
  purposeDkim: 'Message signature (DKIM)',
  purposeDmarc: 'Spoofing protection policy (DMARC)',
  purposeMtaSts: 'Connection encryption (MTA-STS)',
  purposeTlsRpt: 'Encryption reports (TLS-RPT)',
  purposeDane: 'Certificate pinning (DANE)',
  purposeClientDiscovery: 'Automatic configuration of mail programs',
  purposeBimi: 'Brand mark in messages (BIMI)',
  purposeCertificateAuthority: 'Certificate authorities (CAA)',
  purposeHost: 'Mail server addresses',
  registrar: 'Where is your domain registered?',
  registrarSteps: 'How to add the records',
  security: 'Security',
  accountSettings: 'Password, email address and signed-in apps',
  securityNote:
    'Your password and account access are managed in the Nexus account settings, outside this page.',
  externalLink: 'opens the Nexus account settings',
  genericError: 'Something went wrong. Please try again in a moment.',
  problemSignIn: 'Your session has expired. Please sign in again.',
  problemInvalidRequest: 'Check the data you entered and try again.',
  problemCrossSite: 'The request was refused for security reasons. Refresh the page and try again.',
  problemAliasLimit: 'The alias limit has been reached ({limit}).',
  problemListLimit: 'The group limit has been reached ({limit}).',
  problemInvalidRecipient: 'One of the member addresses is not valid: {detail}',
  problemDomainExists: 'This domain has already been added.',
  problemDomainLimit: 'The limit of custom domains has been reached ({limit}).',
  problemInvalidDomain: 'Enter a valid domain name, for example example.com.',
  problemDomainInUse: 'Delete the mailboxes created in this domain first.',
  problemDomainNotVerified: 'The domain is not verified yet. Add the DNS records and click “Check”.',
  problemDomainNotSelfService: 'In this domain, mailboxes and groups are created by an administrator.',
  problemLegalHold: 'The mailbox is under a legal hold and cannot be deleted.',
  problemMailServer: 'The mail server is not answering for a moment. Please try again shortly.',
  problemTooManyAttempts: 'Too many attempts. Try again in {wait}.',
  close: 'Close',
  confirmIrreversible: 'This cannot be undone.',
  confirmGroupTitle: 'Delete the group?',
  confirmGroupDescription:
    'The group address will stop working and messages sent to it will not arrive. This cannot be undone.',
  confirmDomainTitle: 'Delete the domain?',
  signInFailedTitle: 'Sign-in failed',
  signInRetry: 'Sign in again',
  signInExpired: 'Signing in took too long. Please sign in again.',
  signInDenied: 'The sign-in was refused. Sign in again or check that the account has access to mail.',
  signInFailed: 'The sign-in could not be completed. Try again, and tell the administrator if it keeps happening.',
};

export type { Locale };
type Texts = Record<MessageKey, string>;

const languages = new WeakMap<object, Locale>([
  [pl, 'pl'],
  [en, 'en'],
]);

export function messages(locale: Locale): Texts {
  return locale === 'en' ? en : pl;
}

/** Language of a catalog obtained from `messages`; Polish for any other object. */
export function languageOf(t: Texts): Locale {
  return languages.get(t) ?? 'pl';
}

/** The labels of the theme choice, as the design system's `AppHeader` wants them. */
export function themeLabels(t: Texts) {
  return { theme: t.theme, light: t.themeLight, dark: t.themeDark, amoled: t.themeAmoled, midnight: t.themeMidnight };
}

/** A text of the catalog with its `{name}` placeholders filled; numbers are formatted for the language. */
export function format(t: Texts, key: MessageKey, params: MessageParams = {}): string {
  return formatText(languageOf(t), t[key], params);
}

/** Texts that depend on a count; the form follows the plural rules of the language. */
export type CountKey = 'problemMemberLimit';

const counts: Record<Locale, Record<CountKey, PluralMessage>> = {
  pl: {
    problemMemberLimit: {
      one: 'Grupa może mieć najwyżej {count} członka.',
      few: 'Grupa może mieć najwyżej {count} członków.',
      many: 'Grupa może mieć najwyżej {count} członków.',
      other: 'Grupa może mieć najwyżej {count} członka.',
    },
  },
  en: {
    problemMemberLimit: {
      one: 'A group can have at most {count} member.',
      other: 'A group can have at most {count} members.',
    },
  },
};

export function count(t: Texts, key: CountKey, number: number): string {
  const locale = languageOf(t);
  return countText(locale, counts[locale][key], number);
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
