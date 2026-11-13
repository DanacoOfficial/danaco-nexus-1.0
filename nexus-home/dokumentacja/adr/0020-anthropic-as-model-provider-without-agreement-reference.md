# ADR-0020: Anthropic jako dostawca modelu, bez odwołania do standardowej umowy

- Status: przyjęta w kodzie 12.10.2026 (decyzja właściciela: silnik asystenta bez zmian; dokumenty prawne nie powołują się na standardową umowę powierzenia Anthropic); do zatwierdzenia przez właściciela
- Data: 2026-10-12
- Dotyczy: `backend/nexus_home/zgody.py`, `strona/index.html`, `strona/zaloz-konto.html`, `deploy/dokumenty/tresc.json` (regulamin 1.7, polityka prywatności 1.6); zmienia [ADR-0018](0018-processing-agreements-at-account-creation.md)

## Kontekst

[ADR-0018](0018-processing-agreements-at-account-creation.md) obejmował polem zgody standardowe umowy czterech podmiotów, w tym Anthropic. Dokumentacja zgodności Nexusa zapisuje, że umowa zależy od rodzaju konta, na którym działa silnik, a silnik zostaje bez zmian.

## Decyzja

| Nr | Decyzja | Uzasadnienie |
|---|---|---|
| 1 | Pole zgody i wpis `powierzenie` dotyczą umów Google, Stripe i OVH; brzmienia: `zgody.TRESC_REJESTRACJA`, `zgody.TRESC_POWIERZENIE` | dokument prawny nie wskazuje umowy, której zakresu nie rozstrzygnięto |
| 2 | Regulamin (rozdz. „Umowy powierzenia przetwarzania danych”) i polityka opisują Anthropic jako dostawcę modelu i podmiot przetwarzający, z zakresem danych z rozdz. „Co trafia do silnika” polityki, bez odsyłacza do umowy | stan faktyczny bez dodatkowej obietnicy |
| 3 | Nowe wersje dokumentów: regulamin 1.7, polityka 1.6 | zmiana treści prawnej |

## Konsekwencje

- Wpisy w rejestrze zgód z wersji 1.6 i 1.5 mają starsze brzmienie z czterema podmiotami; nie są zmieniane (wpisów się nie nadpisuje).
- Powrót do odsyłacza wymaga decyzji o rodzaju konta silnika i nowej wersji dokumentów.
