import { createContext, useContext, useMemo, type ReactNode } from 'react';

const en = {
  'app.name': 'Nexus Cloud',
  'app.skip': 'Skip to content',
  'common.cancel': 'Cancel',
  'common.close': 'Close',
  'common.save': 'Save',
  'common.retry': 'Try again',
  'common.loading': 'Loading',
  'common.copy': 'Copy',
  'common.copied': 'Copied',
  'nav.files': 'Files',
  'nav.trash': 'Trash',
  'nav.backups': 'Browser backups',
  'nav.account': 'Nexus Account',
  'nav.main': 'Cloud sections',
  'nav.signOut': 'Sign out',
  'files.title': 'Files',
  'files.root': 'My files',
  'files.newFolder': 'New folder',
  'files.upload': 'Upload files',
  'files.empty': 'This folder is empty',
  'files.emptyBody': 'Upload files or create a folder to get started.',
  'files.name': 'Name',
  'files.size': 'Size',
  'files.modified': 'Modified',
  'files.actions': 'Actions for {name}',
  'files.download': 'Download',
  'files.rename': 'Rename',
  'files.move': 'Move',
  'files.moveHere': 'Move here',
  'files.versions': 'Versions',
  'files.share': 'Share',
  'files.delete': 'Move to trash',
  'files.folderName': 'Folder name',
  'files.newName': 'New name',
  'files.uploading': 'Uploading {name}',
  'files.uploaded': '{name} uploaded',
  'files.scan.pending': 'Scanning',
  'files.scan.infected': 'Blocked: malware',
  'files.scan.unscanned': 'Not scanned (too large)',
  'files.breadcrumbs': 'Folder path',
  'versions.title': 'Versions of {name}',
  'versions.current': 'Current',
  'versions.restore': 'Restore',
  'versions.number': 'Version {n}',
  'share.title': 'Share {name}',
  'share.permission': 'People with the link can',
  'share.view': 'View',
  'share.download': 'View and download',
  'share.edit': 'View, download and replace',
  'share.password': 'Password (optional)',
  'share.expires': 'Expires (optional)',
  'share.create': 'Create link',
  'share.link': 'Link — copy it now, it is shown only once',
  'share.active': 'Active links',
  'share.none': 'No active links',
  'share.revoke': 'Remove link',
  'share.protected': 'Password',
  'share.expiresAt': 'Until {date}',
  'trash.title': 'Trash',
  'trash.empty': 'Trash is empty',
  'trash.emptyBody': 'Deleted items stay here until the retention period of your plan ends.',
  'trash.restore': 'Restore',
  'trash.purge': 'Delete forever',
  'trash.emptyAll': 'Empty trash',
  'trash.deleted': 'Deleted {date}',
  'backups.title': 'Browser backups',
  'backups.empty': 'No backups yet',
  'backups.emptyBody':
    'Nexus One backs up your browser profile here when you turn on profile backup.',
  'backups.profile': '{profile} on {device}',
  'usage.label': '{used} of {quota} used',
  'public.title': 'Shared with you',
  'public.locked': 'This link is protected with a password.',
  'public.password': 'Password',
  'public.unlock': 'Open',
  'public.folder': 'Folder contents',
  'public.notFound': 'This link does not exist or has expired.',
  'public.replace': 'Upload a new version',
  'public.replaced': 'New version saved.',
  'error.title': 'Something went wrong',
} as const;

export type MessageKey = keyof typeof en;
type Messages = Record<MessageKey, string>;

const pl: Messages = {
  'app.name': 'Nexus Cloud',
  'app.skip': 'Przejdź do treści',
  'common.cancel': 'Anuluj',
  'common.close': 'Zamknij',
  'common.save': 'Zapisz',
  'common.retry': 'Spróbuj ponownie',
  'common.loading': 'Wczytywanie',
  'common.copy': 'Kopiuj',
  'common.copied': 'Skopiowano',
  'nav.files': 'Pliki',
  'nav.trash': 'Kosz',
  'nav.backups': 'Kopie przeglądarki',
  'nav.account': 'Konto Nexus',
  'nav.main': 'Sekcje Cloud',
  'nav.signOut': 'Wyloguj',
  'files.title': 'Pliki',
  'files.root': 'Moje pliki',
  'files.newFolder': 'Nowy folder',
  'files.upload': 'Prześlij pliki',
  'files.empty': 'Ten folder jest pusty',
  'files.emptyBody': 'Prześlij pliki albo utwórz folder.',
  'files.name': 'Nazwa',
  'files.size': 'Rozmiar',
  'files.modified': 'Zmieniono',
  'files.actions': 'Działania dla {name}',
  'files.download': 'Pobierz',
  'files.rename': 'Zmień nazwę',
  'files.move': 'Przenieś',
  'files.moveHere': 'Przenieś tutaj',
  'files.versions': 'Wersje',
  'files.share': 'Udostępnij',
  'files.delete': 'Przenieś do kosza',
  'files.folderName': 'Nazwa folderu',
  'files.newName': 'Nowa nazwa',
  'files.uploading': 'Przesyłanie: {name}',
  'files.uploaded': 'Przesłano: {name}',
  'files.scan.pending': 'Skanowanie',
  'files.scan.infected': 'Zablokowany: złośliwe oprogramowanie',
  'files.scan.unscanned': 'Nieprzeskanowany (za duży)',
  'files.breadcrumbs': 'Ścieżka folderu',
  'versions.title': 'Wersje pliku {name}',
  'versions.current': 'Bieżąca',
  'versions.restore': 'Przywróć',
  'versions.number': 'Wersja {n}',
  'share.title': 'Udostępnij: {name}',
  'share.permission': 'Osoby z linkiem mogą',
  'share.view': 'Wyświetlać',
  'share.download': 'Wyświetlać i pobierać',
  'share.edit': 'Wyświetlać, pobierać i podmieniać',
  'share.password': 'Hasło (opcjonalnie)',
  'share.expires': 'Wygasa (opcjonalnie)',
  'share.create': 'Utwórz link',
  'share.link': 'Link — skopiuj go teraz, widać go tylko raz',
  'share.active': 'Aktywne linki',
  'share.none': 'Brak aktywnych linków',
  'share.revoke': 'Usuń link',
  'share.protected': 'Hasło',
  'share.expiresAt': 'Do {date}',
  'trash.title': 'Kosz',
  'trash.empty': 'Kosz jest pusty',
  'trash.emptyBody': 'Usunięte elementy są tu przechowywane przez okres wynikający z planu.',
  'trash.restore': 'Przywróć',
  'trash.purge': 'Usuń na zawsze',
  'trash.emptyAll': 'Opróżnij kosz',
  'trash.deleted': 'Usunięto {date}',
  'backups.title': 'Kopie przeglądarki',
  'backups.empty': 'Brak kopii',
  'backups.emptyBody':
    'Nexus One zapisuje tu kopię profilu przeglądarki po włączeniu kopii zapasowej.',
  'backups.profile': '{profile} na {device}',
  'usage.label': 'Zajęte {used} z {quota}',
  'public.title': 'Udostępnione dla Ciebie',
  'public.locked': 'Ten link jest chroniony hasłem.',
  'public.password': 'Hasło',
  'public.unlock': 'Otwórz',
  'public.folder': 'Zawartość folderu',
  'public.notFound': 'Ten link nie istnieje albo wygasł.',
  'public.replace': 'Wyślij nową wersję',
  'public.replaced': 'Zapisano nową wersję.',
  'error.title': 'Coś poszło nie tak',
};

const problems: Record<Locale, Record<string, string>> = {
  en: {
    name_taken: 'An item with this name already exists here.',
    quota_exceeded: 'Not enough storage in your plan.',
    file_too_large: 'The file is larger than your plan allows.',
    file_infected: 'The antivirus scan found malware in this file.',
    scan_pending: 'The file is still being scanned. Try again in a moment.',
    invalid_move: 'A folder cannot be moved into itself.',
    share_password_invalid: 'The password is not correct.',
    network_error: 'Cannot reach Nexus Cloud. Check your connection.',
    rate_limited: 'Too many attempts. Wait a moment.',
  },
  pl: {
    name_taken: 'Element o tej nazwie już tu istnieje.',
    quota_exceeded: 'Za mało miejsca w planie.',
    file_too_large: 'Plik jest większy, niż pozwala plan.',
    file_infected: 'Skan antywirusowy wykrył w tym pliku złośliwe oprogramowanie.',
    scan_pending: 'Plik jest jeszcze skanowany. Spróbuj za chwilę.',
    invalid_move: 'Folderu nie można przenieść do niego samego.',
    share_password_invalid: 'Nieprawidłowe hasło.',
    network_error: 'Brak połączenia z Nexus Cloud. Sprawdź sieć.',
    rate_limited: 'Zbyt wiele prób. Odczekaj chwilę.',
  },
};

export type Locale = 'en' | 'pl';

export function pickLocale(languages: readonly string[]): Locale {
  for (const tag of languages) {
    const language = tag.slice(0, 2).toLowerCase();
    if (language === 'pl' || language === 'en') return language;
  }
  return 'en';
}

export function translator(locale: Locale) {
  const dates = new Intl.DateTimeFormat(locale, { dateStyle: 'medium', timeStyle: 'short' });
  const numbers = new Intl.NumberFormat(locale, { maximumFractionDigits: 1 });
  const catalog = locale === 'pl' ? pl : en;
  return {
    locale,
    t: (key: MessageKey, values: Record<string, string | number> = {}) =>
      catalog[key].replace(/\{(\w+)\}/g, (_, name: string) => String(values[name] ?? `{${name}}`)),
    problem: (code: string, fallback: string) => problems[locale][code] ?? fallback,
    date: (iso: string) => dates.format(new Date(iso)),
    bytes: (value: number) => {
      const units = ['B', 'KB', 'MB', 'GB', 'TB'];
      let size = value;
      let unit = 0;
      while (size >= 1024 && unit < units.length - 1) {
        size /= 1024;
        unit += 1;
      }
      return `${numbers.format(size)} ${units[unit]}`;
    },
  };
}

export type Translator = ReturnType<typeof translator>;
const I18nContext = createContext<Translator>(translator('en'));

export function I18nProvider({ locale, children }: { locale: Locale; children: ReactNode }) {
  const value = useMemo(() => translator(locale), [locale]);
  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

export const useI18n = () => useContext(I18nContext);
