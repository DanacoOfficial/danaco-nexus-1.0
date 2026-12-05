// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           packages/nexus-mail-i18n/src/locales/pl.ts
// Responsibility:   Implements pl.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import type { PluralMessage } from '../plural.js';

export type Message = string | PluralMessage;

/** Polish is the source language: its keys define `MessageKey`, and English must translate every one of them. */
export const pl = {
  'actions.send': 'Wyślij',
  'actions.save': 'Zapisz',
  'actions.saveDraft': 'Zapisz szkic',
  'actions.cancel': 'Anuluj',
  'actions.delete': 'Usuń',
  'actions.discard': 'Odrzuć',
  'actions.archive': 'Archiwizuj',
  'actions.reply': 'Odpowiedz',
  'actions.replyAll': 'Odpowiedz wszystkim',
  'actions.forward': 'Przekaż dalej',
  'actions.move': 'Przenieś',
  'actions.download': 'Pobierz',
  'actions.close': 'Zamknij',
  'actions.retry': 'Spróbuj ponownie',
  'actions.undo': 'Cofnij',
  'actions.search': 'Szukaj',
  'actions.compose': 'Napisz wiadomość',
  'states.loading': 'Wczytywanie…',
  'states.saved': 'Zapisano',
  'states.draftSaved': 'Zapisano szkic o {time}',
  'states.sending': 'Wysyłanie…',
  'states.sent': 'Wysłano',
  'states.offline': 'Brak połączenia. Zmiany zostaną wysłane po jego odzyskaniu.',
  'errors.generic': 'Coś poszło nie tak. Spróbuj ponownie za chwilę.',
  'errors.network': 'Nie udało się połączyć z serwerem.',
  'errors.required': 'To pole jest wymagane.',
  'errors.email': 'Podaj poprawny adres e-mail, na przykład anna@firma.pl.',
  'errors.sendFailed': 'Nie udało się wysłać wiadomości.',
  'modules.mail': 'Poczta',
  'modules.calendar': 'Kalendarz',
  'modules.tasks': 'Zadania',
  'modules.contacts': 'Kontakty',
  'modules.notes': 'Notatki',
  'modules.settings': 'Ustawienia',
  'mail.list': 'Wiadomości',
  'mail.noSubject': '(bez tematu)',
  'mail.newMessage': 'Nowa wiadomość',
  'mail.from': 'Od',
  'mail.to': 'Do',
  'mail.cc': 'DW',
  'mail.bcc': 'UDW',
  'mail.subject': 'Temat',
  'mail.attachments': 'Załączniki',
  'mail.attachmentCount': {
    one: '{count} załącznik',
    few: '{count} załączniki',
    many: '{count} załączników',
    other: '{count} załącznika',
  },
  'mail.unreadCount': {
    one: '{count} nieprzeczytana wiadomość',
    few: '{count} nieprzeczytane wiadomości',
    many: '{count} nieprzeczytanych wiadomości',
    other: '{count} nieprzeczytanej wiadomości',
  },
  'mail.messageCount': {
    one: '{count} wiadomość',
    few: '{count} wiadomości',
    many: '{count} wiadomości',
    other: '{count} wiadomości',
  },
  'mail.emptyTitle': 'Skrzynka jest pusta',
  'mail.emptyDescription': 'Nowe wiadomości pojawią się tutaj, gdy tylko nadejdą.',
  'mail.remoteContentBlocked': 'Zdalne obrazy są zablokowane.',
  'mail.showImages': 'Pokaż obrazy',
  'mail.attachment': 'załącznik',
  'mail.flagged': 'oznaczona',
  'mail.unread': 'nieprzeczytana',
  'tasks.list': 'Zadania',
  'tasks.empty': 'Brak zadań. Dodaj pierwsze, aby zacząć.',
  'tasks.overdue': 'Po terminie',
  'tasks.highPriority': 'Pilne',
  'tasks.count': {
    one: '{count} zadanie',
    few: '{count} zadania',
    many: '{count} zadań',
    other: '{count} zadania',
  },
  'calendar.allDay': 'Cały dzień',
  'calendar.more': '+{count} więcej',
  'calendar.eventCount': {
    one: '{count} wydarzenie',
    few: '{count} wydarzenia',
    many: '{count} wydarzeń',
    other: '{count} wydarzenia',
  },
  'contacts.remove': 'Usuń odbiorcę {name}',
  'contacts.noResults': 'Nie znaleziono kontaktu. Wciśnij Enter, aby dodać wpisany adres.',
  'contacts.resultCount': {
    one: '{count} podpowiedź',
    few: '{count} podpowiedzi',
    many: '{count} podpowiedzi',
    other: '{count} podpowiedzi',
  },
  'contacts.invalid': '„{value}” nie jest poprawnym adresem e-mail.',
  'assistant.name': 'Nexus',
  'assistant.ask': 'Zapytaj Nexusa',
  'assistant.log': 'Rozmowa z Nexusem',
  'assistant.composer': 'Wiadomość do Nexusa',
  'assistant.placeholder': 'Zapytaj o tę wiadomość',
  'assistant.empty': 'Zapytaj o wiadomość, wątek albo terminy. Nexus widzi tylko Twoją pocztę.',
  'assistant.suggestions': 'Propozycje pytań',
  'assistant.you': 'Ty',
  'assistant.stop': 'Zatrzymaj',
  'assistant.error': 'Nie udało się uzyskać odpowiedzi. Twoja poczta jest bezpieczna; spróbuj za chwilę.',
  'notifications.region': 'Powiadomienia',
  'notifications.dismiss': 'Zamknij powiadomienie',
  'theme.light': 'Jasny',
  'theme.dark': 'Ciemny',
  'theme.amoled': 'AMOLED',
  'theme.midnight': 'Północ',
  'a11y.skipToContent': 'Przejdź do treści',
} as const satisfies Record<string, Message>;

export type MessageKey = keyof typeof pl;

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
