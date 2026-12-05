<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           docs/adr/nexus-mail/0090-confirmation-operations-irreversible.md -->
<!-- Responsibility:   Documents 0090-confirmation-operations-irreversible.md. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          1.0.0, 2026-12-05 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->
# ADR-0090: Potwierdzenia operacji nieodwracalnych w oknie systemu projektowego

- Status: przyjęta
- Data: 2026-10-11
- Dotyczy: `aplikacja/packages/design-system/src/web/confirm-action.tsx`, `aplikacja/apps/account-center`, `aplikacja/apps/admin`
- Uzupełnia: ADR-0009 (system projektowy)

## Kontekst

Księga systemu (`patterns.md`) wymaga, żeby operacje nieodwracalne miały okno potwierdzenia z nazwą działania na przycisku („Usuń folder”, nie „OK”).
W panelach powstały cztery lokalne potwierdzenia w miejscu (przycisk zamieniany na parę „Potwierdź” i „Anuluj”) i kilka operacji nieodwracalnych nie miało
żadnego: usunięcie wiadomości z kwarantanny, odebranie roli, usunięcie grupy, usunięcie i odebranie dostępu do skrzynki współdzielonej, anulowanie wysyłki
z kolejki, zwolnienie blokady prawnej. Gałąź `bezpieczenstwo-klienci` (commit `3169572`) dodała wariant w miejscu z ogólnym przyciskiem „Potwierdź”.

## Rozważone warianty

| Kryterium | A. Potwierdzenie w miejscu (przycisk zamieniany na parę) | B. Okno `Dialog` w jednym komponencie systemu |
|---|---|---|
| Zgodność z `patterns.md` (okno, nazwa działania) | nie | tak |
| Zwrot fokusu po anulowaniu | trzeba dopisać w każdym miejscu | zapewnia `Dialog` |
| Czytelność skutku (opis, cel) | mało miejsca w wierszu | pełne zdania, cel w osobnym polu |
| Powielenie kodu | tak, cztery kopie | jeden komponent |
| Ryzyko przypadkowego potwierdzenia | drugi przycisk w tym samym miejscu, co pierwszy | przycisk działania w oknie, fokus na pierwszym elemencie |

## Decyzja

Wybrany wariant: okno `Dialog` w jednym komponencie systemu. `ConfirmAction` (`design-system/src/web`) pokazuje przycisk operacji; jego naciśnięcie otwiera `Dialog` z pytaniem w tytule, opisem skutku,
celem operacji i dwoma przyciskami: „Anuluj” i przyciskiem działania nazwanym jak operacja. Nazwa przycisku wywołującego zawiera cel
(`Usuń grupę rodzina@firma.pl`). Escape i „Anuluj” nic nie zmieniają. W panelach każda operacja nieodwracalna przechodzi przez ten komponent:
w Account Center usunięcie grupy i domeny, w panelu usunięcie skrzynki, domeny, grupy, skrzynki współdzielonej, odebranie roli i dostępu, usunięcie z kwarantanny,
anulowanie wysyłki z kolejki i zwolnienie blokady prawnej. Włączenie blokady prawnej i zawieszenie wysyłki są odwracalne i zostają bez okna.

## Konsekwencje

- Komponent ma historię w czterech motywach i test jednostkowy; webmail może go użyć dla własnych operacji nieodwracalnych.
- Wariant z gałęzi `bezpieczenstwo-klienci` w części paneli jest zastąpiony; jej pozostałe zmiany dotyczą zakresu klientów.

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
