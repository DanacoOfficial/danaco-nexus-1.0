# ADR-0054: Asystent w przeglądarce: modele wybiera Nexus, dokumenty jako pliki, plan z uprawnień

- Status: proponowana (akceptuje właściciel; zmiany w kodzie 11.10.2026, gałąź `wyglad-funkcje`); do potwierdzenia przez właściciela: pytanie P-K2 w PRD §7.2
- Data: 2026-10-11

## Kontekst
- `ux.md` obiecywał „wybór modelu”, a ADR-0043 mówi „te same modele z Nexusa” (NO-029). Sprawdzono API Nexusa:
  `POST /api/conversations/{id}/messages` przyjmuje `text`, `file_ids`, `voice` i `kontekst_strony`
  (`backend/nexus/api/conversations.py`, `SendMessage`); wyboru modelu, dostawcy ani klucza nie ma.
- Wbudowany podgląd PDF Chromium nie oddaje tekstu stronie, a przeglądarka czytała tylko `document.body.innerText`
  (NO-028, AI-04).
- Konto bez planu płatnego dowiadywało się o tym z odpowiedzi 402 przy rozmowie (NO-027, NO-044).

## Decyzja
1. **Wyboru modelu w przeglądarce nie ma.** Dopóki Nexus nie wystawi wyboru w API, `ux.md` mówi to wprost; PRD
   zostaje bez zmian do decyzji właściciela (PRD §7.2).
2. **Dokumenty idą do Nexusa jako pliki, tekst z nich czyta Nexus.**
   - Otwarty PDF: most `getActivePageFile` pobiera dokument ponownie z jego adresu http(s) w procesie przeglądarki
     (z ciasteczkami profilu, limit 64 MB, wyłącznie na prośbę użytkownika w panelu asystenta); asystent wysyła go do
     Cloud (`/Nexus One/<nazwa>.pdf`) i do rozmowy (`POST /api/cloud/do-rozmowy`).
   - Pliki z komputera (PDF, dokumenty biurowe, tekst, CSV): spinacz w polu wiadomości; trafiają do Cloud i
     dołączają do następnej wiadomości, tak jak na nowej karcie.
   - Dla stron HTML zostaje tekst strony w `kontekst_strony`.
   - Pliki lokalne (`file://`) i PDF-y wymagające logowania, którego ciasteczka nie obejmują, nie są obsługiwane:
     most odpowiada „brak pliku”, asystent pokazuje błąd.
3. **Plan konta:** `GET /api/nexus-one/uprawnienia` czytany przy otwarciu strony ustawień i co 15 minut
   (`entitlements.ts`). Konto bez planu widzi „Bez planu”, wyjaśnienie i przycisk „Wybierz plan” prowadzący na
   `zakup_url` z odpowiedzi. Asystent i nowa karta reagują nadal dopiero na odpowiedź 402 (z przyciskiem planów);
   odczyt przy starcie w procesie przeglądarki (poza otwartą stroną) nie jest zrobiony.

## Konsekwencje
- Nowy punkt mostu `getActivePageFile`, test jednostkowy w `nexus_bridge_handler_unittest.cc` napisany, nieuruchomiony.
- Wymaga, żeby Nexus czytał pliki z rozmowy (tak robi agent: manifest `[Załączone pliki]` w wiadomości); brak
  obsługi danego typu po stronie Nexusa objawi się odpowiedzią asystenta, nie błędem przeglądarki.
- Odczyt planu na stronie ustawień wymagał dopisania `nexus-settings` do listy stron z dostępem do sieci
  (ADR-0053, pkt 6).
