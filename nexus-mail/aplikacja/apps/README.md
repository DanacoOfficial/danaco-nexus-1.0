# Nexus Mail — Aplikacje klienckie

| | |
|---|---|
| **Produkt** | Nexus Mail |
| **Rodzaj** | Poczta elektroniczna w ekosystemie Danaco Nexus |
| **Opis** | Nexus Mail jest systemem poczty elektronicznej z kalendarzem, kontaktami i notatkami, obsługiwanym przez klienta web, aplikację desktopową i mobilną oraz panele konta i administratora, zintegrowanym z kontem Nexus Home i asystentem Nexus. |
| **Producent** | Danaco Holding Group Sp. z o.o. |
| **Twórca** | Danaco Holding Group Sp. z o.o. (Dariusz Naharnowicz) |
| **Wersja** | v0.1.0 |
| **Status** | Deweloperski |
| **Data** | 2026-10-12 |

**Informacje szczegółowe dokumentu:**

| | |
|---|---|
| **Tytuł** | Aplikacje klienckie |
| **Klasa dokumentu** | Nawigacja |
| **Odbiorcy** | deweloper aplikacji Nexus Mail, agent budujący klientów, kontrola wydań Nexus Mail |
| **Przeznaczenie** | Wymienia aplikacje klienckie w katalogu `apps/`, aby deweloper znalazł katalog właściwej aplikacji i jej opis. |
| **Zakres** | wykaz aplikacji w katalogu `aplikacja/apps/`, zasady sprzątania katalogu |
| **Poza zakresem** | opis działania aplikacji (README każdej aplikacji), pakiety wspólne ([Pakiety klienckie](../packages/README.md)) |
| **Dokument nadrzędny** | [Nexus Mail — monorepo klientów](../README.md) |
| **Dokumenty powiązane** | [Account Center](account-center/README.md) · [Panel administratora](admin/README.md) · [Pakiety klienckie](../packages/README.md) |
| **Źródła normatywne** | zawartość katalogu `aplikacja/apps/` |
| **Zasada nadrzędna** | Wykaz odzwierciedla katalog `apps/`; katalog bez wpisu w wykazie jest usterką dokumentu. |

## Spis treści

1. [Cel](#1-cel)
2. [Kto korzysta](#2-kto-korzysta)
3. [Wykaz](#3-wykaz)
4. [Sprzątanie](#4-sprzątanie)
5. [Kryteria odbioru](#5-kryteria-odbioru)

---

## 1. Cel

Aplikacje klienckie Nexus Mail: webmail, centrum konta, panel administratora, desktop i mobile.

---

## 2. Kto korzysta

Zespół Nexus Mail (programiści i agenci) oraz kontrola wydań Nexus Mail.

---

## 3. Wykaz

| Plik/katalog | Rola | Kto tworzy | Trwały |
|---|---|---|---|
| `README.md` | ten opis | zespół (git) | tak |
| `account-center/` | centrum konta (Next.js) | zespół (git) | tak |
| `admin/` | panel administratora (Next.js) | zespół (git) | tak |
| `desktop/` | Nexus Mail — aplikacja desktopowa | zespół (git) | tak |
| `mobile/` | Nexus Mail — aplikacja mobilna | zespół (git) | tak |
| `web/` | webmail (Next.js) | zespół (git) | tak |

---

## 4. Sprzątanie

Zmiany wyłącznie commitem w tym repozytorium; zbędny plik usuwa się `git rm` i wpisem w tym
wykazie. Plików roboczych, kopii i wyników uruchomień tu się nie zostawia.

---

## 5. Kryteria odbioru

| Warunek | Sposób sprawdzenia |
|---|---|
| Każdy katalog z `aplikacja/apps/` ma wpis w wykazie | porównanie `ls aplikacja/apps` z rozdziałem „Wykaz” |
| Każdy wpis wykazu wskazuje istniejący katalog | `ls aplikacja/apps` |

---

*Koniec dokumentu. Aplikacje klienckie — Nawigacja, wersja 0.1.0, 2026-10-12.*

---
*Nexus Mail — Poczta elektroniczna w ekosystemie Danaco Nexus · v0.1.0 · status Deweloperski*
*© 2025–2026 Danaco Holding Group Sp. z o.o. Wszelkie prawa zastrzeżone.*
*Warunki korzystania: [Licencja produktu](../LICENSE). Kontakt: support@danaco-group.pl*
