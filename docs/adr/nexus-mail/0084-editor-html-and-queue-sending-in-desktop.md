<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           docs/adr/nexus-mail/0084-editor-html-and-queue-sending-in-desktop.md -->
<!-- Responsibility:   Documents 0084-editor-html-and-queue-sending-in-desktop.md. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          1.0.0, 2026-12-05 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->
# ADR-0084: Edytor HTML i kolejka wysyłania w oknie wiadomości desktopu

- Status: przyjęta
- Data: 2026-10-11
- Dotyczy: `aplikacja/apps/desktop`, `aplikacja/packages/client-core`
- Powiązane: ADR-0050 (edytor webmaila), ADR-0052 (praca offline), decyzje planu 2 (pełny zakres) i 14 (wspólne moduły)

## Kontekst

Okno wiadomości desktopu miało pole tekstowe, wysyłanie załączników jednym żądaniem i brak obrazów w treści. Webmail ma
edytor HTML (TipTap), wznawialny przesył fragmentami (`uploadFile`, rejestr fragmentów), obrazy jako części `cid:`,
szablony i podpisy HTML. Desktop ma pokazywać te same funkcje, a kod wspólny ma leżeć w `client-core`.

## Rozważone warianty

| Kryterium | A. Własny, prostszy edytor desktopu | B. Ten sam silnik (TipTap) i ta sama logika czyszczenia |
|---|---|---|
| Zgodność wyglądu wiadomości z webmailem | niepewna | ta sama |
| Czyszczenie HTML | druga implementacja | `sanitizeOutgoingHtml` z `domain` |
| Koszt | mniejszy pakiet | osiem pakietów TipTap w desktopie (te same wersje) |

## Decyzja

Wybrany wariant: ten sam silnik (TipTap) i ta sama logika czyszczenia.

1. Desktop używa TipTap w tych samych wersjach co webmail (`apps/desktop/package.json`). Komponent
   `components/rich-editor/rich-editor.tsx` to port edytora webmaila: formatowanie, listy, linki, tabele, obrazy,
   blok podpisu. Ten sam komponent służy oknu wiadomości, podpisom tożsamości i szablonom.
2. `ComposeFields` w `client-core` niesie opcjonalne `html`, `replyTo`, `inlineImages`, `importance`, `readReceipt`;
   `toDraftInput` przekazuje je do `DraftInput`. Tryb tekstowy zostawia `html` puste.
3. `ComposeSession` dostaje zależność `prepare`: wywoływana przed zapisem szkicu i wysłaniem, pozwala edytorowi zamienić
   zawartość na `html`, wersję tekstową i obrazy wgrane jako części wiadomości. Przy zwykłym zapisie wiadomość ma więc
   zawsze `textBody` i `htmlBody`.
4. Kolejka przesyłu (`UploadQueue`, `browserLedger`) przechodzi do `client-core`; desktop wysyła załączniki przez
   `uploadFile` z postępem, ponowieniem i przerwaniem. Wysłanie czeka na zakończenie przesyłania.
5. Podpis wybranej tożsamości jest blokiem edytora (zamiana przy zmianie nadawcy); szablony wstawiane są ze zmiennymi
   (`applyTemplateHtml`). Domyślna tożsamość pochodzi z ustawień konta (`defaultIdentityId`), jak w webmailu.

## Skutki

- Wiadomości z desktopu i webmaila mają ten sam kształt (`multipart/alternative`, obrazy `cid:`).
- Przesył wznawialny działa tylko tam, gdzie serwer ma rozszerzenie `Blob/upload`; bez niego idzie jednym żądaniem
  (zachowanie `uploadFile`). Rozszerzenie jest oznaczone w dokumentacji jako niepotwierdzone uruchomieniem.
- Wygląd treści edytora (listy, tabele, cytaty) wymaga stylów w systemie projektowym; zgłoszone zakresowi paneli
  i systemu projektowego.

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
