# Decyzje architektoniczne Nexus Home

## Cel

Zapis decyzji projektowych Nexus Home. Numery nadaje koordynator (rezerwacja 0001–0009); numer 0001 należy do dokumentu o drugim składniku i kluczach dostępu (część bezpieczeństwa).

## Kto korzysta

Zespół Nexus Home (programiści i agenci).

## Wykaz

| Plik/katalog | Rola | Kto tworzy | Trwały |
|---|---|---|---|
| `README.md` | ten opis | zespół (git) | tak |
| `0001-drugi-skladnik-i-klucze-dostepu.md` | aplikacja uwierzytelniająca, klucze dostępu, trwałe limity prób, captcha, `prompt`/`acr`/`amr` | zespół (git) | tak |
| `0002-wiadomosci-dodatkowe-za-przelacznikiem.md` | wiadomości „plan wznowiony” i „nowe logowanie” przygotowane, domyślnie wyłączone | zespół (git) | tak |
| `0003-wylogowanie-jednokrotne-zaplecza.md` | nadawca wylogowania jednokrotnego (back-channel), kolejka z ponowieniami | zespół (git) | tak |
| `0004-sesje-przegladarki-i-dziennik-bezpieczenstwa.md` | lista i odwołanie sesji, dziennik bezpieczeństwa konta | zespół (git) | tak |
| `0005-logowanie-kontem-zewnetrznym.md` | logowanie Google i Microsoft z drugim składnikiem | zespół (git) | tak |
| `0006-saml-organizacji-konfiguracja-bez-odbioru.md` | SAML organizacji: konfiguracja i metadane, odbiór wyłączony | zespół (git) | tak |
| `0007-zdarzenia-stripe-wylacznie-po-uuid-i-kliencie.md` | zdarzenia Stripe tylko po UUID konta i zapisanym kliencie | zespół (git) | tak |

## Sprzątanie

Decyzji nie usuwa się; zmianę zapisuje nowy dokument ze statusem „zastępuje”.
