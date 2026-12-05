// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-mail-account-center/src/i18n/registrars.ts
// Responsibility:   Implements registrars.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import type { Locale } from './messages';

export const REGISTRARS = ['ovh', 'cloudflare', 'home-pl', 'nazwa-pl', 'godaddy', 'other'] as const;
export type RegistrarId = (typeof REGISTRARS)[number];

interface Hint {
  name: string;
  steps: string[];
}

const GENERIC_PL = [
  'Skopiuj nazwę i wartość każdego rekordu z listy powyżej — przyciskiem „Kopiuj”.',
  'Rekordy typu TXT wklej bez dodatkowych cudzysłowów i bez dzielenia wartości na części, chyba że panel sam tego wymaga.',
  'Zapisz zmiany, odczekaj kilka minut (czasem do kilku godzin) i kliknij „Sprawdź”.',
];

const GENERIC_EN = [
  'Copy the name and the value of every record from the list above with the “Copy” button.',
  'Paste TXT records without extra quotation marks and without splitting the value, unless the panel asks for it.',
  'Save the changes, wait a few minutes (sometimes a few hours) and click “Check”.',
];

const pl: Record<RegistrarId, Hint> = {
  ovh: {
    name: 'OVHcloud',
    steps: [
      'W panelu OVHcloud otwórz Domeny, wybierz swoją domenę i przejdź do zakładki „Strefa DNS”.',
      'Kliknij „Dodaj wpis”, wybierz typ rekordu i w polu „Poddomena” wpisz samą część przed nazwą domeny (na przykład _dmarc); dla rekordu głównego zostaw pole puste.',
      'Jeżeli domena używa serwerów nazw innych niż OVHcloud, rekordy dodaj u tego, kto te serwery prowadzi.',
    ],
  },
  cloudflare: {
    name: 'Cloudflare',
    steps: [
      'W panelu Cloudflare wybierz domenę i otwórz DNS, a w nim Rekordy; kliknij „Dodaj rekord”.',
      'W polu „Nazwa” wpisz nazwę względną (na przykład _dmarc) albo @ dla domeny głównej.',
      'Przy rekordach A, AAAA i CNAME wyłącz proxy (szara chmurka, „Tylko DNS”) — poczta nie działa przez proxy Cloudflare.',
    ],
  },
  'home-pl': {
    name: 'home.pl',
    steps: [
      'W panelu home.pl znajdź ustawienia DNS domeny (zwykle „Zarządzanie DNS” albo „Edycja strefy DNS”).',
      'Nazwę rekordu wpisz względem domeny; jeśli panel wymaga pełnej nazwy, dopisz na końcu nazwę domeny.',
    ],
  },
  'nazwa-pl': {
    name: 'nazwa.pl',
    steps: [
      'W panelu nazwa.pl otwórz ustawienia DNS domeny (zwykle „Zarządzanie DNS”).',
      'Jeżeli panel ma osobne pola dla nazwy i domeny, wpisz w pierwszym tylko część przed nazwą domeny.',
    ],
  },
  godaddy: {
    name: 'GoDaddy',
    steps: [
      'W panelu GoDaddy otwórz swoją domenę i sekcję DNS, a w niej „Dodaj nowy rekord”.',
      'W polu „Nazwa” wpisz nazwę względną albo @ dla domeny głównej.',
    ],
  },
  other: {
    name: 'Inny rejestrator',
    steps: [
      'Znajdź w panelu rejestratora ustawienia DNS domeny (zwykle „Strefa DNS” albo „Zarządzanie DNS”).',
      'Sprawdź, czy panel oczekuje nazwy względnej (na przykład _dmarc) czy pełnej (_dmarc.twojadomena.pl) i wpisz ją w odpowiedniej postaci.',
      'Rekordy dodaj tam, gdzie wskazują serwery nazw domeny — nie zawsze jest to panel rejestratora.',
    ],
  },
};

const en: Record<RegistrarId, Hint> = {
  ovh: {
    name: 'OVHcloud',
    steps: [
      'In the OVHcloud panel open Domains, pick your domain and go to the “DNS zone” tab.',
      'Click “Add an entry”, choose the record type and enter only the part before the domain name in the “Subdomain” field (for example _dmarc); leave it empty for the apex.',
      'If the domain uses name servers other than OVHcloud, add the records where those servers are managed.',
    ],
  },
  cloudflare: {
    name: 'Cloudflare',
    steps: [
      'In the Cloudflare dashboard pick the domain, open DNS and then Records, and click “Add record”.',
      'In the “Name” field enter a relative name (for example _dmarc) or @ for the apex.',
      'Turn the proxy off for A, AAAA and CNAME records (grey cloud, “DNS only”) — mail does not pass through the Cloudflare proxy.',
    ],
  },
  'home-pl': {
    name: 'home.pl',
    steps: [
      'In the home.pl panel find the DNS settings of the domain (usually “DNS management” or “DNS zone editor”).',
      'Enter the record name relative to the domain; if the panel asks for the full name, append the domain.',
    ],
  },
  'nazwa-pl': {
    name: 'nazwa.pl',
    steps: [
      'In the nazwa.pl panel open the DNS settings of the domain (usually “DNS management”).',
      'If the panel has separate fields for the name and the domain, enter only the part before the domain in the first one.',
    ],
  },
  godaddy: {
    name: 'GoDaddy',
    steps: [
      'In the GoDaddy panel open your domain and its DNS section, then “Add new record”.',
      'In the “Name” field enter a relative name or @ for the apex.',
    ],
  },
  other: {
    name: 'Another registrar',
    steps: [
      'Find the DNS settings of the domain in the registrar’s panel (usually “DNS zone” or “DNS management”).',
      'Check whether the panel expects a relative name (for example _dmarc) or a full one (_dmarc.yourdomain.com) and enter it accordingly.',
      'Add the records where the domain’s name servers point — it is not always the registrar’s panel.',
    ],
  },
};

/** What to do at a registrar, followed by the steps every registrar shares. */
export function registrarHint(id: RegistrarId, locale: Locale): { name: string; steps: string[] } {
  const hint = (locale === 'en' ? en : pl)[id];
  return { name: hint.name, steps: [...hint.steps, ...(locale === 'en' ? GENERIC_EN : GENERIC_PL)] };
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
