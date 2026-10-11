/**
 * Texts of the functions the desktop and mobile apps share with the webmail (sender warnings, read receipts,
 * source and printing, folders, send later, search help, calendars, tasks, contacts, notes, assistant tasks).
 * Kept apart from the older catalogs so each group of functions adds its own keys in one place.
 */
export const parityPl = {
  'mail.warn.title': 'Uwaga: nadawca może nie być tym, za kogo się podaje',
  'mail.warn.dmarc-fail': 'Serwer odbiorcy uznał, że wiadomość nie pochodzi z domeny nadawcy (DMARC).',
  'mail.warn.unauthenticated': 'Nie udało się potwierdzić nadawcy (SPF i DKIM).',
  'mail.warn.display-name-address': 'Nazwa nadawcy zawiera inny adres niż rzeczywisty.',
  'mail.warn.reply-to-mismatch': 'Odpowiedź trafi na adres z innej domeny niż nadawca.',
  'mail.reportPhishing': 'Zgłoś jako phishing',
  'mail.phishingReported': 'Wiadomość przeniesiono do spamu.',
  'mail.importanceHigh': 'Wysoka ważność',
  'mail.importanceLow': 'Niska ważność',
  'mail.receiptAsk': 'Nadawca prosi o potwierdzenie przeczytania.',
  'mail.receiptSend': 'Wyślij potwierdzenie',
  'mail.receiptSkip': 'Nie wysyłaj',
  'mail.receiptSent': 'Wysłano potwierdzenie przeczytania.',
  'mail.receiptSubject': 'Potwierdzenie przeczytania',
  'mail.receiptText': 'Wiadomość została otwarta przez odbiorcę.',
  'mail.print': 'Drukuj',
  'mail.viewSource': 'Pokaż źródło',
  'mail.saveEml': 'Zapisz jako .eml',
  'mail.sourceTitle': 'Źródło wiadomości',
  'mail.sourceTruncated': 'Pokazano początek źródła; pełne źródło zapisz jako .eml.',
  'mail.emlSaved': 'Zapisano wiadomość jako {name}.',
} as const;

export const parityEn: Record<keyof typeof parityPl, string> = {
  'mail.warn.title': 'Warning: the sender may not be who they claim to be',
  'mail.warn.dmarc-fail':
    'The receiving server found that the message does not come from the sender’s domain (DMARC).',
  'mail.warn.unauthenticated': 'The sender could not be verified (SPF and DKIM).',
  'mail.warn.display-name-address': 'The sender’s name contains a different address than the real one.',
  'mail.warn.reply-to-mismatch': 'Replies go to an address of a different domain than the sender.',
  'mail.reportPhishing': 'Report as phishing',
  'mail.phishingReported': 'The message was moved to spam.',
  'mail.importanceHigh': 'High importance',
  'mail.importanceLow': 'Low importance',
  'mail.receiptAsk': 'The sender asks for a read receipt.',
  'mail.receiptSend': 'Send receipt',
  'mail.receiptSkip': 'Do not send',
  'mail.receiptSent': 'The read receipt was sent.',
  'mail.receiptSubject': 'Read receipt',
  'mail.receiptText': 'The message was opened by the recipient.',
  'mail.print': 'Print',
  'mail.viewSource': 'Show source',
  'mail.saveEml': 'Save as .eml',
  'mail.sourceTitle': 'Message source',
  'mail.sourceTruncated': 'The start of the source is shown; save it as .eml for the whole.',
  'mail.emlSaved': 'Saved the message as {name}.',
};
