# ADR-0007: Zdarzenia Stripe przypisywane wyłącznie po UUID konta i zapisanym kliencie

- Status: przyjęta w kodzie 11.10.2026; do zatwierdzenia przez właściciela
- Data: 2026-10-11
- Dotyczy: `backend/nexus_home/platnosci/zdarzenia.py`

## Kontekst

Konto Stripe jest wspólne z innymi produktami Danaco. Metadane i `client_reference_id` może wpisać każdy produkt, także cudzy adres e-mail albo UUID.

## Decyzja

| Nr | Decyzja | Uzasadnienie |
|---|---|---|
| 1 | Konto wskazuje wyłącznie UUID z łącznikami istniejącego konta; adres e-mail nie wskazuje konta | adres łatwo podrobić |
| 2 | Oznaczenie przyjmuje się tylko razem z klientem Stripe zapisanym przy tym koncie (kasa zapisuje go przed każdą sesją); konto bez zapisanego klienta nie przyjmuje żadnego | luka: cudzy UUID w metadanych zdarzenia innego klienta |
| 3 | Opłacona faktura subskrypcji bez rozpoznanego planu kończy się błędem (`PlanNieustalony`) i wraca przy ponowieniu, zamiast przydzielić plan bezpłatny | brak przydziału planu bezpłatnego za zapłaconą fakturę |

## Konsekwencje

- Zdarzenie bez rozpoznanego konta dostaje stan `pominiete`.
- Dawne subskrypcje z adresem e-mail w metadanych są rozpoznawane przez zapisanego klienta Stripe.
