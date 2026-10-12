# Danaco Nexus — Zgodność prawna i ochrona danych

| | |
|---|---|
| **Produkt** | Danaco Nexus |
| **Rodzaj** | Personal AI Workspace |
| **Producent** | Danaco Holding Group Sp. z o.o. |
| **Twórca** | Dariusz Naharnowicz |
| **Wersja** | etap 1B, stan po przeniesieniu kont i dokumentów prawnych do Nexus Home |
| **Status** | Deweloperski |
| **Data** | 2026-10-11 |

**Informacje szczegółowe dokumentu:**

| | |
|---|---|
| **Tytuł** | Zgodność prawna produktu — dokumentacja wewnętrzna Nexusa |
| **Klasa dokumentu** | Opis stanu wykonania |
| **Odbiorcy** | właściciel produktu · radca prawny · deweloper · weryfikator |
| **Przeznaczenie** | Wskazuje, skąd pochodzą twierdzenia o przetwarzaniu danych w Nexusie i które z nich leżą w Nexus Home. |
| **Zakres** | Rejestr czynności przetwarzania, mapa danych w kodzie Nexusa, umowy powierzenia, dostępność |
| **Poza zakresem** | Treść regulaminu, polityki prywatności i informacji o plikach cookie, konta, zgody, grupy, płatności — należą do Nexus Home |
| **Źródła normatywne** | `backend/nexus/models/**` · `backend/nexus/api/auth.py` · `backend/nexus/home/**` · `backend/nexus/platnosci/**` |
| **Zasada nadrzędna** | Dokument opisuje stan faktyczny produktu. Każda wymieniona kategoria danych ma odpowiednik w kodzie; kategoria bez pokrycia w kodzie jest usterką dokumentu, nie kodu. |

**Stan po przeniesieniu (11.10.2026).** Dokumenty prawne (regulamin, polityka prywatności, informacja o plikach
cookie), konta, rejestr zgód, grupy i płatności prowadzi Nexus Home; w Nexusie nie ma już stron
`/portal/regulamin`, `/portal/prywatnosc` i `/portal/cookies`, pliku `tresc-prawna.ts`, tabel `grupy*` i
`portal_zgody` ani pokazu bez konta (ciasteczko `nexus_demo`, `/api/demo`). Wzmianki o nich w rozdziałach
5 i 6 oraz w [PROJEKT-1.4.md](PROJEKT-1.4.md), [REJESTR-CZYNNOSCI.md](REJESTR-CZYNNOSCI.md) i
[DANE-W-KODZIE.md](DANE-W-KODZIE.md) opisują stan sprzed przeniesienia; do czasu przeglądu radcy są
materiałem wyjściowym dla dokumentacji Nexus Home, nie opisem kodu Nexusa.

## Spis treści

1. [Co jest w pakiecie](#1-co-jest-w-pakiecie)
2. [Skąd pochodzą twierdzenia](#2-skąd-pochodzą-twierdzenia)
3. [Dokumenty prawne](#3-dokumenty-prawne)
4. [Utrzymanie: kiedy dokument trzeba zmienić](#4-utrzymanie-kiedy-dokument-trzeba-zmienić)
5. [Sprawy do rozstrzygnięcia przez właściciela produktu](#5-sprawy-do-rozstrzygnięcia-przez-właściciela-produktu)
6. [Gotowe brzmienie brakujących akapitów polityki](#6-gotowe-brzmienie-brakujących-akapitów-polityki-do-zatwierdzenia)

---

## 1. Co jest w pakiecie

| Dokument | Rola |
|---|---|
| [REJESTR-CZYNNOSCI.md](REJESTR-CZYNNOSCI.md) | rejestr czynności przetwarzania |
| [DANE-W-KODZIE.md](DANE-W-KODZIE.md) | mapa danych w kodzie |
| [DPA.md](DPA.md) | umowy powierzenia i instrumenty przekazania poza EOG |
| [PROJEKT-1.4.md](PROJEKT-1.4.md) | projekt dokumentów w wersji 1.4 (do akceptacji; materiał dla Nexus Home) |
| [LOKALIZACJA-SERWERA.md](LOKALIZACJA-SERWERA.md) | lokalizacja serwera (dowód) |
| [DOSTEPNOSC.md](DOSTEPNOSC.md) | dostępność usługi dla osób z niepełnosprawnościami (projekt do akceptacji) |
| [IZOLACJA-KONT.md](IZOLACJA-KONT.md) | rozdzielenie danych kont |

## 2. Skąd pochodzą twierdzenia

Każde twierdzenie ma źródło w kodzie — pełne zestawienie podaje [mapa danych w kodzie](DANE-W-KODZIE.md).
Najważniejsze zależności po stronie Nexusa:

| Twierdzenie | Źródło |
|---|---|
| Ciasteczka Nexusa: sesji (`nexus_session`) i początku logowania w Home (`nexus_logowanie_home`, 10 minut, ścieżka `/api/auth/home`) | `backend/nexus/api/auth.py` (`COOKIE_NAME`, `CIASTECZKO_LOGOWANIA`, `SCIEZKA_LOGOWANIA`), `backend/nexus/home/logowanie.py` (`CZAS_LOGOWANIA`) |
| Flagi `HttpOnly`, `SameSite=Lax`; `Secure` z ustawienia | wywołania `set_cookie` w `api/auth.py`; `settings.cookie_secure` w `backend/nexus/config.py` |
| Zasięg `nexus_session` obejmuje poddomeny | `domain=settings.cookie_domain or None` — `backend/nexus/api/auth.py` (`_ciasteczko_sesji`), `NEXUS_COOKIE_DOMAIN` |
| Sesja aplikacji: 30 dni | `backend/nexus/config.py` (`session_days`) |
| Nexus nie przechowuje haseł kont; loguje przez OIDC | `backend/nexus/home/logowanie.py` |
| Hasło podłączonej skrzynki i hasło do chmury przechowywane czytelnie, bo serwer loguje się nimi w imieniu użytkownika | `backend/nexus/mail.py` (`config_path`, `save_accounts`), `settings.chmura_token_file` |
| Każde konto ma własną przestrzeń; limit pliku i przestrzeni | `owner_id` w `backend/nexus/db.py` i `models/research.py`, `auth.wlasciciel`, `backend/nexus/api/files.py` |
| Kredyty konta i księga ich zmian w Home; naliczenia z Nexusa | `backend/nexus/home/rozliczenie.py` (`ObciazenieHome`), `backend/nexus/platnosci/kredyty.py`, `GET /api/platnosci/kredyty` |
| Usunięcie konta w Home jest nieodwracalne, a Nexus kasuje natychmiast po zdarzeniu Home dane konta, także jego wpisy dziennika audytowego (decyzja 35); dobowe uzgodnienie zostaje zabezpieczeniem | `backend/nexus/api/modules/konta_wewnetrzne.py`, `backend/nexus/usuwanie_konta.py` (`usun_dane_konta`, `uzgodnij_konta_z_home`) |
| Po 30 dniach braku opłaty Nexus usuwa dane funkcji płatnych ponad plan bezpłatny (rozmowy asystenta, zadania, baza wiedzy, pliki ponad przydział); konto zostaje (decyzja 36) | `backend/nexus/api/modules/konta_wewnetrzne.py`, `backend/nexus/usuwanie_konta.py` (`usun_dane_ponad_plan`) |
| Klucze pamięci lokalnej i wpis pamięci sesji `dn-ladowanie` | `frontend/src/theme.ts`, `frontend/src/voice/VoiceMode.tsx`, `frontend/src/modules/research/index.tsx`, `frontend/public/ladowanie/ladowanie.js` |
| Zasobnik `nexus-share` z plikami przekazanymi przez „Udostępnij” | `frontend/public/share-target.js`, `frontend/src/share.ts` |
| Brak analityki i ciasteczek podmiotów trzecich | brak skryptów zewnętrznych w `frontend/index.html` |
| Co trafia do silnika (Claude) | `backend/nexus/agent/runner.py`, `backend/nexus/agent/prompt.py`, `backend/nexus/config.py` |
| Wyszukiwanie i odczyt stron po stronie Anthropic | `backend/nexus/agent/runner.py` (`WEB_TOOLS`) |
| Rozmowa głosowa przez Google Cloud | `backend/nexus/voice.py`, `backend/nexus/voice_google.py`, `settings.voice_google_key_file` |
| Serwer poczty jako odbiorca: wiadomości portalu (formularz kontaktu, wycofanie stron) i wysyłka zlecona agentowi | `backend/nexus/portal/poczta_portalu.py` (`NadawcaSmtp`), `backend/nexus/mail.py` |
| Poczta, kalendarz i chmura osobista jako kategorie danych | `backend/nexus/mail.py`, `backend/nexus/calendar.py`, `backend/nexus/cloud_service.py` |
| Strony użytkownika pod `/s/<adres>` mogą wczytywać skrypty zewnętrzne | `backend/nexus/api/modules/strony.py` (`SITE_CSP`) |
| Plany, cennik, Stripe, faktury | Nexus Home; w Nexusie [płatności](../platnosci/README.md) |
| Działania poza Nexusem dopiero po zatwierdzeniu | `backend/nexus/models/biuro.py` (`PendingAction`), `desktop/src/agent/powershellPolicy.js` |

## 3. Dokumenty prawne

Regulamin, politykę prywatności i informację o plikach cookie publikuje Nexus Home. Zmiana w kodzie Nexusa,
która dotyka ich treści, wymaga zmiany tam; Nexus nie ma własnej kopii tych tekstów.

## 4. Utrzymanie: kiedy dokument trzeba zmienić

| Zmiana w kodzie | Co poprawić |
|---|---|
| Nowa tabela w `backend/nexus/models/**` albo nowa kolumna z danymi osobowymi | rejestr czynności, mapa danych; polityka w Nexus Home |
| Nowe ciasteczko albo zmiana czasu życia sesji | mapa danych; informacja o cookie w Nexus Home |
| Nowy klucz w `localStorage`, `sessionStorage` albo nowy zasobnik `Cache Storage` | mapa danych; informacja o cookie w Nexus Home |
| Zmiana cennika kredytów | [KREDYTY.md](../platnosci/KREDYTY.md), rejestr; regulamin i polityka w Nexus Home |
| Nowa tabela z `owner_id` albo zmiana zakresu rozdzielenia kont | [IZOLACJA-KONT.md](IZOLACJA-KONT.md), rejestr |
| Nowy dostawca zewnętrzny (analityka, wysyłka, magazyn) | rejestr czynności, [DPA.md](DPA.md); polityka w Nexus Home |
| Zmiana zakresu danych przekazywanych do Claude | rejestr czynności; polityka w Nexus Home |
| Dodanie albo usunięcie klucza Google Cloud dla mowy (`voice_google_key_file`) | rejestr czynności (CZ-11), mapa danych |
| Zmiana `NEXUS_CHMURA_URL` na adres poza serwerem Danaco | rejestr czynności (CZ-12), mapa danych |

## 5. Sprawy do rozstrzygnięcia przez właściciela produktu

| Sprawa | Dlaczego |
|---|---|
| ~~Dane rejestrowe spółki: KRS, NIP, adres siedziby~~ **— przekazane 28.09.2026** | adres, KRS, NIP i REGON są w `ADMINISTRATOR.daneRejestrowe` i w `frontend/src/portal/sprzedawca.ts` (stopki, kontakt); zostaje oznaczenie sądu rejestrowego i kapitał zakładowy z odpisu KRS (art. 206 KSH w stopce poczty) |
| Inspektor ochrony danych — czy wyznaczony | polityka nie twierdzi ani że jest, ani że go nie ma; decyzja D19 — [DPA.md, rozdz. 3](DPA.md#3-decyzje-właściciela-d19) |
| Rodzaj konta Anthropic, na które zalogowany jest Claude Code CLI | od tego zależy, czy przekazane treści mogą posłużyć do rozwoju modeli; polityka odsyła dziś do warunków konta, zamiast rozstrzygać |
| Umowa powierzenia przetwarzania z Anthropic, Google, ze Stripe i z dostawcą serwera | art. 28 RODO; bez niej rejestr czynności ma lukę — stan i co zaakceptować: [DPA.md](DPA.md) |
| Kwalifikacja dostawcy serwera poczty portalu | **stan na 21.09.2026: poczta portalu nie jest wysyłana** — `NEXUS_PORTAL_MAIL_NADAWCA` nie jest ustawione, więc wiadomości trafiają do dziennika aplikacji, a nie do żadnego dostawcy. Sprawa staje się aktualna dopiero po włączeniu wysyłki SMTP. Polityka (rozdz. 6) i rejestr (rozdz. 3) opisują dostawcę zgodnie jako odbiorcę technicznego. Jeżeli dostawca przechowuje wiadomości portalu na zlecenie Danaco, potrzebna jest umowa z art. 28 RODO i zmiana obu dokumentów |
| Czy rozmowa głosowa ma iść przez Google Cloud | dziś rozstrzyga o tym obecność pliku `dane/app/google-api-key`, a nie osobne ustawienie produktu; przy kluczu nagranie głosu trafia do Google przy każdej wypowiedzi (CZ-11) |
| Instrument przekazania poza EOG | rozdz. 7 polityki wskazuje rozdział V RODO ogólnie, bo konkretny instrument wynika z umowy |
| **Polityka prywatności milczy o przetwarzaniu wizerunku** | polityka w Nexus Home wymienia kategorie danych (konto, sesje, rozmowy, pliki, kredyty, pokaz…), ale **ani razu nie pada w niej słowo „twarz” ani „biometr”**, choć agent uruchamia na serwerze programy przetwarzające twarze na zdjęciach i nagraniach (CZ-14; do 28.09.2026 było to osobne narzędzie agenta liczące wektory cech twarzy). Zasada nadrzędna tego pakietu mówi, że każda kategoria danych ma mieć odpowiednik w polityce — tu jest odwrotnie: kategoria istnieje w kodzie, a nie ma jej w dokumencie. Do rozstrzygnięcia razem z podstawą przetwarzania (art. 9 RODO). Ta sama luka dotyczy **zaproszeń do grupy**: tabela `grupy_zaproszenia` trzyma adres e-mail osoby zapraszanej, także takiej, która nie ma konta — polityka opisuje plan Grupa (regulamin, pkt 3), ale nie mówi, że przetwarzamy dane osoby trzeciej |
| **Polityka milczy o tym, że dodatek czyta strony** | rozszerzenie ma `host_permissions: ["<all_urls>"]` i na polecenie użytkownika odczytuje tytuł, adres i treść odwiedzanej strony (do 24 000 znaków), po czym wysyła je do rozmowy i do silnika (`extension/src/tresc/index.ts:35-37`, `ekstraktor.ts`). W polityce rozszerzenie pada raz, przy kluczach urządzeń — o czytaniu stron nie ma ani słowa. Gotowy tekst: rozdz. 6.3 |
| **Licencje modeli twarzy** | część modeli programów twarzy (CZ-14) ma licencje wyłącznie niekomercyjne, a sprzedaż jest włączona od 21.09.2026. **Rozstrzygnięcie właściciela z 21.09.2026:** sprzedaż działa na czas testów, ryzyko przyjęte świadomie. 28.09.2026 osobne narzędzie rozpoznawania twarzy zniknęło z rejestru narzędzi agenta (be41518), a techniczną blokadę modeli niekomercyjnych dla kont klientów (Z25) właściciel wykreślił z planu napraw — zapis tej sprawy w `NEXUS_LICENCJE_PRZYJETE` dotyczy narzędzia, którego już nie ma. **Sprawa zostaje otwarta** razem z decyzją D18 (czy wizerunek zostaje dostępny klientom) |
| **Polityka i rejestr milczały o SMS-ach z telefonu** | aplikacja Android ma funkcję „Szkice odpowiedzi na SMS”: po włączeniu i nadaniu `READ_SMS` odczytuje ostatnie wiadomości i **wysyła wybrany wątek na serwer** jako nową rozmowę (`sms/SmsActivity.kt:142-143`). Treść SMS-a to dane osobowe nadawcy, który z Danaco umowy nie zawierał. Dopisane 21.09.2026: **CZ-16** w rejestrze, gotowy tekst w rozdz. 6.3a |
| **Polityka i rejestr milczały o zawartości ekranu telefonu** | języczek przy krawędzi otwiera panel Nexusa nad dowolną aplikacją; przycisk „ekran” wysyła zrzut (`MediaProjection`) i/lub tekst odczytany przez usługę dostępności (`overlay/EdgeTabService.kt`). To najszersza kategoria danych w produkcie — na ekranie może być wszystko. Dopisane 21.09.2026: **CZ-17**, gotowy tekst w rozdz. 6.3b |
| ~~Rola administratora wobec danych osób trzecich~~ **— rozstrzygnięte 21.09.2026** | administratorem jest **użytkownik**, Danaco jest podmiotem przetwarzającym. Zostaje do zrobienia: wzór umowy powierzenia dla klientów biznesowych, akapity polityki (teksty gotowe w rozdz. 6.1–6.3b) i decyzja produktowa, czy przy włączaniu każdej z czterech funkcji ma stanąć jedno zdanie o tym, że to użytkownik odpowiada za podstawę wobec osoby trzeciej. Szczegóły i skutki: rozdz. 6.3c |
| Przegląd prawniczy całości | przytoczone przepisy i terminy wymagają potwierdzenia przez radcę prawnego przed publikacją |

## 6. Gotowe brzmienie brakujących akapitów polityki (do zatwierdzenia)

**Pięć** luk — rozpoznawanie twarzy, zaproszenia do grupy, treść stron czytana przez
dodatek do przeglądarki oraz (znalezione 21.09.2026 przy przeglądzie klienta Android)
treść SMS-ów i zawartość ekranu telefonu — nie wymaga decyzji biznesowej co do **treści**,
tylko zatwierdzenia i wskazania podstawy prawnej. Żeby nie zostawiać właścicielowi samego
opisu problemu, niżej stoi tekst gotowy do wklejenia.

Cztery z nich stawiają przy tym **jedno wspólne pytanie** o rolę administratora wobec
danych osób trzecich — opisane osobno w §6.3c. Warto zacząć od niego, bo rozstrzyga
brzmienie pozostałych.
**Do polityki nie został wpisany** — dokument prawny zmienia się z podpisem właściciela,
nie decyzją wykonawcy. **Stan 28.09.2026:** teksty z 6.2–6.3c (z opisem wizerunku zamiast
usuniętego narzędzia rozpoznawania twarzy) są w projekcie wersji 1.4 — [PROJEKT-1.4.md](PROJEKT-1.4.md),
do akceptacji prawnika i właściciela.

### 6.1 Dwa wiersze do tabeli „3. Jakie dane zbieramy”

Wiersz o twarzach opisywał narzędzie rozpoznawania twarzy, które 28.09.2026 zniknęło z rejestru
narzędzi agenta (be41518). Brzmienie według stanu obecnego — wizerunek przetwarzany programami
serwera — jest w projekcie 1.4 ([PROJEKT-1.4.md](PROJEKT-1.4.md), zmiany 11 i 12). Zostaje wiersz
o zaproszeniach:

```
| Zaproszenia do grupy | adres poczty osoby zapraszanej, skrót tokenu zaproszenia, kto zaprosił, data wygaśnięcia i przyjęcia | zaproszenie wysłane przez założyciela grupy — także do osoby, która nie ma jeszcze konta |
```

### 6.2 Akapit pod tabelą

Akapit o twarzach — w projekcie 1.4 w brzmieniu dla programów serwera (akapit „Wizerunek”).

```
Adres poczty osoby, którą zapraszasz do grupy, przetwarzamy po to, żeby doręczyć jej
zaproszenie i powiązać przyjęcie z właściwą grupą. Zaproszenie wygasa, a niewykorzystane
usuwamy razem z grupą.
```

### 6.3 Trzecia luka, znaleziona 21.09.2026: treść cudzych stron z rozszerzenia

Rozszerzenie przeglądarki **czyta treść odwiedzanych stron**: `extension/src/tresc/ekstraktor.ts` wyodrębnia artykuł (limit
24 000 znaków), `opinie.ts` — opinie, a menu kontekstowe bierze zaznaczenie. Wysyłany
ładunek to `{ kind: "page", title, url, text }` (`extension/src/tresc/index.ts:35-37`),
czyli **tytuł, adres i treść cudzej strony** — dalej do silnika.

W polityce prywatności rozszerzenie pada **raz**, i to przy zupełnie innej kategorii:
„Klucze urządzeń … dodatek do przeglądarki”. O czytaniu stron nie ma tam ani słowa.
To ta sama klasa luki co biometria: kategoria istnieje w produkcie, a nie ma jej
w dokumencie, który czyta klient.

**Rozstrzygnięcie zakresu (21.09.2026).** Do tego dnia rozszerzenie brało
`host_permissions: ["<all_urls>"]`, czyli dostęp do wszystkich stron już przy instalacji.
Właściciel rozstrzygnął, że zakres wybiera użytkownik. Uprawnienie do stron jest teraz
opcjonalne (`optional_host_permissions`), a w opcjach rozszerzenia stoi wybór trzech
zakresów: „Tylko po kliknięciu” (domyślny, `activeTab` — dostęp do jednej karty na czas
jednej wizyty), „Wybrane witryny” i „Wszystkie strony”. Skrypt treści nie jest już wpisany
w manifeście na stałe; tło rejestruje go wyłącznie na witrynach, na które użytkownik się
zgodził (`extension/src/wspolne/zakres.ts`). Zawężenie zakresu oddaje wcześniejszą zgodę.

Obowiązek informacyjny to zmienia o tyle, że zakres odczytu jest odtąd decyzją
użytkownika podejmowaną świadomie, a nie warunkiem instalacji. Sam wiersz w tabeli
danych zostaje bez zmian — kategoria danych jest ta sama.

Gotowy wiersz do tabeli „3. Jakie dane zbieramy”:

```
| Praca z dodatkiem do przeglądarki | tytuł i adres strony, którą otwierasz w przeglądarce, oraz jej treść (zaznaczenie, artykuł albo cała strona, do 24 000 znaków); przy włączonym ustawieniu także zrzut widocznej karty | Twoje polecenie w dodatku: otwarcie panelu albo pozycja z menu kontekstowego |
```

Akapit pod tabelę (brzmienie z projektu 1.4, zmiana Z38; materiał dla Nexus Home):

```
Dodatek do przeglądarki (rozszerzenie). Dodatek nie czyta stron w tle. Treść odczytuje dopiero wtedy, gdy o to poprosisz – otwierając jego panel albo wybierając pozycję z menu po zaznaczeniu tekstu – i tylko z karty, w której to robisz. Odczytana treść trafia tą samą drogą co wiadomość napisana w oknie: do Twojej rozmowy i do silnika, który ją prowadzi. Na których stronach dodatek może działać, wybierasz w jego opcjach, a zrzut widocznej karty dołącza tylko wtedy, gdy włączysz to ustawienie – domyślnie jest wyłączone.
```

Na plus obecnego zachowania (i warto to w polityce nazwać): dodatek **nie czyta stron
w tle**, a zrzut karty jest **domyślnie wyłączony** (`extension/src/wspolne/ustawienia.ts:68`).
Opis w polityce nie musi więc niczego obiecywać na wyrost — wystarczy, żeby mówił prawdę.

Możliwość do rozważenia (nie zmieniam sam, bo to decyzja o zachowaniu produktu):
dzisiejsze ustawienie `ukryteHosty` chowa **pływający przycisk**, ale skrypt treści i tak
wchodzi na każdą stronę `http(s)` (`extension/manifest.json`, `content_scripts.matches`).
Nic stamtąd nie wychodzi bez polecenia, ale klient, który chce mieć Nexusa **wyłączonego**
na stronie banku, nie ma dziś takiego przełącznika — ma tylko ukrycie przycisku. Gdyby
polityka miała obiecywać więcej niż „nie czytamy w tle”, to jest miejsce, w którym produkt
musiałby dołożyć wyłącznik per adres.

Do rozstrzygnięcia razem z tym wpisem: czy strony, na których użytkownik pracuje dodatkiem,
mogą zawierać dane osób trzecich (zwykle tak) i co z tego wynika dla podstawy przetwarzania —
tak samo jak przy zdjęciach przetwarzanych programami twarzy.

### 6.3a Czwarta luka, znaleziona 21.09.2026: treść SMS-ów z aplikacji Android

Klient Android ma funkcję „Szkice odpowiedzi na SMS” (przełącznik w ustawieniach,
uprawnienie `READ_SMS` nadawane osobno). Po włączeniu aplikacja odczytuje do 300 ostatnich
wiadomości, pokazuje 50 wątków, a wybrany wątek **wysyła na serwer** jako nową rozmowę,
żeby silnik napisał szkic odpowiedzi (`android/.../sms/SmsActivity.kt:142-143`).

Polityka prywatności nie wspomina o SMS-ach ani słowem. Rejestr czynności też ich nie
zawierał — dopisałem **CZ-16**.

Gotowe brzmienie do tabeli „3. Jakie dane zbieramy”:

> | Treść wiadomości SMS (tylko aplikacja Android, tylko po włączeniu funkcji „Szkice
> odpowiedzi na SMS” i nadaniu uprawnienia) | numer nadawcy, treść, data i kierunek
> wiadomości z wybranego wątku | przygotowanie przez asystenta szkicu odpowiedzi na Twoją
> prośbę |

Gotowy akapit pod tabelą:

> **SMS-y.** Jeżeli włączysz w aplikacji Android funkcję „Szkice odpowiedzi na SMS”
> i nadasz jej uprawnienie do czytania wiadomości, przy każdym użyciu wybierasz jeden wątek —
> i dopiero wtedy jego treść trafia na nasz serwer jako nowa rozmowa, na tych samych
> zasadach co wszystko, co piszesz Nexusowi. Aplikacja nie czyta wiadomości w tle, nie
> przechowuje ich na telefonie i nie wysyła niczego bez Twojego kliknięcia. Pamiętaj, że
> w wątku są też słowa drugiej strony — wysyłasz wtedy również cudzą wiadomość.

Do rozstrzygnięcia razem z tym wpisem — i jest to **ta sama sprawa co przy zdjęciach
przetwarzanych programami twarzy i przy stronach z dodatku**: nadawca SMS-a nie zawarł z Danaco żadnej umowy
i o niczym nie wie, a jego wiadomość bywa danymi szczególnej kategorii (art. 9 RODO) —
wystarczy SMS z przychodni albo z banku. Trzy funkcje, jedno pytanie: kto jest
administratorem danych osób trzecich, które użytkownik sam wnosi do Nexusa.

### 6.3b Piąta luka: zawartość ekranu telefonu

Ta sama aplikacja Android ma języczek przy krawędzi ekranu, który otwiera panel Nexusa nad
dowolną inną aplikacją. Przycisk „ekran” w panelu wysyła do asystenta **zrzut ekranu**
(`MediaProjection`, zgoda systemowa za każdym razem) i/lub **tekst odczytany z widoku**
przez opcjonalną usługę dostępności. Polityka o tym nie mówi; rejestr też nie mówił —
dopisałem **CZ-17**.

Gotowe brzmienie do tabeli „3. Jakie dane zbieramy”:

> | Zawartość ekranu telefonu (tylko aplikacja Android, tylko po naciśnięciu przycisku
> „ekran” w panelu) | zrzut ekranu i/lub tekst widoczny w aplikacji pod panelem, tytuł okna |
> odpowiedź asystenta na to, co masz właśnie przed sobą |

Gotowy akapit pod tabelą:

> **Zawartość ekranu.** Panel Nexusa można otworzyć nad inną aplikacją. Jeżeli naciśniesz
> w nim przycisk „ekran”, wyślesz nam zrzut tego, co widać, albo tekst z tej aplikacji —
> po to, żeby asystent mógł się do tego odnieść. Za każdym razem prosi o to system, a poza
> tym momentem aplikacja nie patrzy na Twój ekran i nic z niego nie zbiera. Pamiętaj, że
> na zrzucie znajdzie się **wszystko**, co w tej chwili widać — także cudze wiadomości,
> nazwiska czy dane, które akurat masz otwarte.

To jest najszersza kategoria danych w całym produkcie: na ekranie może być dosłownie
wszystko. Warto rozważyć własne ostrzeżenie w aplikacji przy pierwszym użyciu — zgoda
systemowa mówi tylko o „przechwytywaniu zawartości ekranu” i nie wspomina, dokąd ona trafia.

### 6.3c Jedno pytanie zamiast czterech — **rozstrzygnięte 21.09.2026**

Luki 6.3, 6.3a i 6.3b oraz zastrzeżenie przy CZ-14 wyglądały na cztery osobne sprawy, ale
sprowadzały się do jednej:

| Funkcja | Czyje dane użytkownik wnosi |
|---|---|
| programy twarzy (CZ-14) | twarze osób widocznych na jego zdjęciach i nagraniach |
| dodatek do przeglądarki (6.3) | treść stron, które ogląda — w tym cudze profile i wiadomości |
| szkice odpowiedzi na SMS (CZ-16, 6.3a) | wiadomości od nadawców, którzy o Nexusie nie wiedzą |
| zawartość ekranu telefonu (CZ-17, 6.3b) | cokolwiek akurat widać, łącznie z cudzą korespondencją |

**Decyzja właściciela: administratorem tych danych jest użytkownik, a Danaco Nexus jest
podmiotem przetwarzającym.**

#### Co z tego wynika

1. **Podstawa wobec użytkownika** pozostaje art. 6 ust. 1 lit. b RODO (wykonanie umowy) —
   to się nie zmienia.
2. **Wobec osób trzecich** Danaco nie decyduje o celach ani sposobach przetwarzania:
   decyduje użytkownik, kierując narzędzie na konkretne zdjęcie, stronę, wątek SMS albo
   ekran. Danaco wykonuje to polecenie technicznie.
3. **Dla klienta biznesowego** oznacza to konieczność **umowy powierzenia** (art. 28 RODO)
   jako części umowy o korzystanie z usługi. Bez niej klient-przedsiębiorca powierza dane
   bez podstawy — i to jest jego naruszenie, nie nasze, ale nie wolno go na nie wystawiać.
4. **Dla konsumenta** wchodzi w grę wyłączenie „na użytek własny” z art. 2 ust. 2 lit. c
   RODO, o ile korzysta z tych funkcji w sprawach osobistych, a nie zawodowych.
5. **Obowiązki Danaco jako podmiotu przetwarzającego**: przetwarzać wyłącznie na
   udokumentowane polecenie, zapewnić poufność i bezpieczeństwo, pomagać w realizacji praw
   osób, usunąć albo zwrócić dane po zakończeniu usługi, prowadzić rejestr kategorii
   czynności wykonywanych w imieniu administratora (art. 30 ust. 2).

#### Co trzeba jeszcze zrobić

| Zadanie | Gdzie |
|---|---|
| dopisać do polityki akapity z 6.1, 6.2, 6.3, 6.3a i 6.3b (teksty gotowe) | polityka w Nexus Home |
| dopisać zdanie o roli: przy tych czterech funkcjach administratorem jest użytkownik | jw., rozdz. o rolach |
| przygotować wzór umowy powierzenia dla klientów biznesowych | nowy dokument w `dokumentacja/zgodnosc/` |
| uzupełnić CZ-14, CZ-16, CZ-17 i wpis o dodatku o rozstrzygniętą podstawę | `REJESTR-CZYNNOSCI.md` |
| rozstrzygnąć, czy przed pierwszym użyciem każdej z tych funkcji ma stanąć osobne pytanie | decyzja produktowa |

Ostatni wiersz jest wart uwagi: skoro administratorem jest użytkownik, to **on** odpowiada
za podstawę wobec osoby trzeciej. Uczciwie jest mu to powiedzieć w chwili, w której włącza
funkcję — jednym zdaniem, raz, a nie w regulaminie.

### 6.4 Czego to nie rozstrzyga

- **Podstawa prawna z art. 9** dla biometrii: zgoda (art. 9 ust. 2 lit. a) czy uznanie,
  że administratorem tego przetwarzania jest wyłącznie użytkownik, a Nexus jest tu
  podmiotem przetwarzającym. Od tego zależy, czy przed pierwszym użyciem programów twarzy
  ma stanąć pytanie o zgodę.
- **Licencje modeli twarzy** (rozdz. 5) — bez jej rozstrzygnięcia opis w polityce
  i tak dotyczyłby funkcji, której nie wolno sprzedawać.
Rejestr czynności opisuje stan z 28.09.2026 w CZ-14 (wizerunek przetwarzany programami serwera),
a podstawa z art. 9 czeka tam na decyzję właściciela (D18).

---

*Koniec dokumentu. Zgodność prawna produktu — etap 1B, 2026-09-20.*

---
*Danaco Nexus — Personal AI Workspace · etap 1B · status Deweloperski*
*© 2026 Danaco Holding Group Sp. z o.o. Wszelkie prawa zastrzeżone — Dariusz Naharnowicz.*
*Kontakt: support@danaco-nexus.pl*
