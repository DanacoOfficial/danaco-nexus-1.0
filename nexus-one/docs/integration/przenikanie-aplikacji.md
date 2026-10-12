# Przenikanie Nexus One i Nexusa: projekt integracji

Wykonuje obietnicę ADR-0043 („lista akcji w projekcie integracji”). Dotyczy NO-042 i NO-043.

## Cel
Lista akcji, którymi użytkownik przechodzi między przeglądarką a aplikacją Nexus bez kopiowania adresów, z
rozdziałem: co robi Nexus One (zrobione w kodzie tej gałęzi), co ma zrobić repozytorium `nexus` (zadania poniżej).

## Kto korzysta
Zespół Nexus One (wykonanie), zespół repozytorium `nexus` (zadania N-1…N-3), właściciel (decyzja P-K4).

## Zasady
- Przeglądarka nie dostaje nowych uprawnień do API Nexusa: używa tokenu OIDC z zakresami z kontraktu
  (`dokumentacja/integracje/nexus-one.md` w repozytorium `nexus`, §3); punkt spoza tabeli kontraktu odpowiada 401.
- Adres aplikacji Nexus to `ServiceConfig.issuer` (ta sama domena co API). Trasy aplikacji: `/c/<uuid rozmowy>`,
  `/m/<moduł>` (np. `/m/cloud`, `/m/kalendarz`), `/share-target` (`frontend/src/shell/route.ts`).
- Treść strony trafia do Nexusa tylko na jawną akcję użytkownika (PRD AI-05); rozmowa incognito nie zapisuje stron w
  bazie wiedzy (Nexus odrzuca `knowledge_save`).
- Linki przychodzące (`nexus://…`) są ograniczone do adresów http(s); `chrome://` i `javascript:` są odrzucane.

## Akcje z Nexus One do Nexusa
| Akcja | Gdzie w przeglądarce | Mechanizm | Stan |
|---|---|---|---|
| Otwórz w Nexusie (rozmowa) | panel asystenta, pasek akcji rozmowy | `openUrl` na `<issuer>/c/<id>`; widoczna tylko dla zapisanych rozmów | zrobione w kodzie |
| Wyślij stronę do Nexusa („Zapamiętaj w Nexusie”) | panel asystenta, „Przekaż do Nexusa” | wiadomość „Zapisz tę stronę w mojej bazie wiedzy…” z `kontekst_strony`; dla PDF plik przez Cloud | zrobione w kodzie; zużywa kredyty jak każda rozmowa |
| Zapisz w plikach | panel asystenta, „Przekaż do Nexusa” | strona jako Markdown w `/Nexus One/Strony/<tytuł>.md`, PDF jako `/Nexus One/<nazwa>.pdf` (`PUT /api/cloud/plik`) | zrobione w kodzie |
| Dodaj do kalendarza | panel asystenta, „Przekaż do Nexusa” | otwiera `<issuer>/m/kalendarz?nowe=1&tytul=<tytuł strony>&opis=<adres>` | przeglądarka gotowa; formularz z danymi czeka na N-1 (bez N-1 otwiera się sam kalendarz) |
| Zapisz w Cloud (pobrania) | panel Cloud | `readDownload` + wysyłanie (ADR-0032) | istniało |
| Otwórz Nexus Cloud, kalendarz | panel Cloud, nowa karta | `openUrl` na `/m/cloud`, `/m/kalendarz` | istniało |

Nie zrobiono menu kontekstowego strony (prawy przycisk): wymaga łatki Chromium i budowy, której nie wolno uruchamiać;
te same akcje są w panelu asystenta.

## Akcje z Nexusa do Nexus One
| Akcja | Mechanizm | Stan |
|---|---|---|
| Otwórz w Nexus One | odnośnik `nexus://nexus-newtab/?open=<adres zakodowany>`; system przekazuje go przeglądarce (`x-scheme-handler/nexus` w `build/linux/nexus-one.desktop`), łatka 020 zamienia `nexus://` na `chrome://`, a łatka 045 dopuszcza w `startup::ValidateLaunchUrlWebUnsafe` dokładnie `chrome://nexus-newtab/?open=<adres http(s)>` (jedna strona, jeden parametr `open`, adres tylko `http`/`https`, bez fragmentu; inne strony `chrome://` zostają odrzucone, a ten sam adres z karty internetowej odrzuca `ValidateLaunchUrlWebSafe`); nowa karta otwiera adres w karcie i zostaje nową kartą (`addressToOpen`) | po stronie Nexus One zrobione w kodzie i łatce (budowy i testu `url_util_unittest.cc` nie uruchomiono); odnośniki czekają na N-2; rejestracja protokołu `nexus` w Windows: MSI dla komputera zapisuje klucz `HKLM\Software\Classes\nexus` (`windows-msi/nexus-one.wxs`, niesprawdzone w maszynie Windows); instalator użytkownika (`mini_installer`, `NexusOneSetup.exe`) protokołu nie rejestruje — wymaga łatki instalatora Chromium i budowy (blokada) |
| Zapytaj w Nexus One | `nexus://nexus-newtab/?ask=<pytanie>` (ADR-0049) | istniało |

## Zadania dla repozytorium `nexus` (nie edytowane tu)
| Id | Zadanie | Dlaczego |
|---|---|---|
| N-1 | Moduł Kalendarz czyta `?nowe=1&tytul=&opis=` i otwiera formularz nowego wydarzenia z wypełnionym tytułem i opisem (adres strony); parametry przycinać (tytuł 200 znaków), nie ufać treści | żeby „Dodaj do kalendarza” prowadziło do gotowego wydarzenia |
| N-2 | W aplikacji Nexus przy linkach z rozmów, w pliku z adresem i w wynikach badań dodać akcję „Otwórz w Nexus One” z odnośnikiem `nexus://nexus-newtab/?open=<adres>`; pokazywać ją tylko, gdy konto ma urządzenie Nexus One (moduł Sprzęt) | strona zwrotna przenikania |
| N-3 | Opcjonalnie: punkt `POST /api/nexus-one/kalendarz/wydarzenia` (zakres `nexus.calendar`, aktywny plan) tworzący wydarzenie bez opuszczania przeglądarki; wymaga dopisania do tabeli §3 kontraktu | alternatywa dla N-1; wygodniejsza, ale rozszerza zakres tokenu |

## NO-043: poczta, badania, szybkie akcje rozszerzenia
ADR-0043 wymienia poczta Nexus Mail, badania i szybkie akcje rozszerzenia (`/api/rozszerzenie`). Kontrakt tokenu dla
przeglądarki ich nie obejmuje, więc nic z tego nie jest podłączone. Propozycje (do decyzji P-K4):
| Propozycja | Koszt | Uwaga |
|---|---|---|
| „Wyślij stronę e-mailem”: nowa wiadomość w Nexus Mail z adresem i tytułem w treści (`<issuer>` lub adres poczty, parametry wypełnienia po stronie Nexus Mail) | mały po stronie przeglądarki; zadanie dla Nexus Mail | adres poczty i parametry nowej wiadomości do ustalenia z zespołem Mail |
| „Zbadaj w Nexusie”: nowe badanie w module Badania z adresem strony jako pierwszym źródłem | mały po stronie przeglądarki; zadanie dla Nexusa | zużywa kredyty |
| Szybkie akcje rozszerzenia | nie przenosić: to dla rozszerzenia przeglądarkowego Nexusa, które w Nexus One ma zastąpić panel asystenta | |

Pytanie P-K4: które z tych akcji dodać (mogą wejść do panelu asystenta w „Przekaż do Nexusa”)?

## Sprzątanie
Dokument zastępuje obietnicę z ADR-0043; po wykonaniu N-1 i N-2 stan w tabelach zmienia się na „zrobione”.
