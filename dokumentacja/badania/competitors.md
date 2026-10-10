# Analiza konkurencji

Stan wiedzy: 2026. Źródła: dokumentacja publiczna produktów, cenniki, specyfikacje protokołów.
Legenda: ● pełne · ◐ częściowe / płatne / przez dodatek · ○ brak.

## Macierz funkcji

| Funkcja | Outlook + Exchange Online (M365) | Gmail + Workspace | Proton Mail | Fastmail | Zoho Mail | Thunderbird | Spark | **Nexus Mail** |
|---|---|---|---|---|---|---|---|---|
| Własna domena | ● | ● | ◐ (płatne) | ● | ● | n/d (klient) | n/d | ● (kreator DNS, weryfikacja) |
| IMAP / POP3 dla innych klientów | ● / ● | ● / ● | ◐ (Bridge) | ● / ● | ● / ● | klient | klient | ● / ● |
| JMAP | ○ | ○ | ○ | ● (autor standardu) | ○ | ○ | ○ | ● (klienci Nexus) |
| CalDAV / CardDAV | ○ (EWS/Graph) | ● / ◐ | ○ | ● / ● | ● / ● | ● | ○ | ● / ● |
| Kalendarz, zadania, kontakty, notatki | ● ● ● ● (OneNote) | ● ● ● ◐ (Keep) | ● ○ ● ○ | ● ○ ● ● | ● ● ● ● | ● ● ● ○ | ◐ ○ ○ ○ | ● ● ● ● |
| Reguły po stronie serwera | ● | ● (filtry) | ● (Sieve) | ● (Sieve) | ● | ○ (lokalne) | ○ | ● (Sieve, edytor) |
| Cofnięcie i planowanie wysyłki | ● / ● | ● / ● | ● / ● | ● / ● | ● / ● | ○ / ◐ | ● / ● | ● / ● (w kolejce serwera) |
| Wyszukiwanie z operatorami | ● | ● | ◐ (lokalne indeksy) | ● | ● | ● | ◐ | ● |
| Tryb offline web | ◐ | ● | ○ | ○ | ○ | n/d | n/d | ● (IndexedDB + kolejka) |
| Szyfrowanie E2E | ◐ (S/MIME, OME) | ◐ (S/MIME, CSE w Enterprise) | ● (OpenPGP) | ○ | ◐ | ● (OpenPGP) | ○ | ◐ (ADR-0011: OpenPGP/S/MIME) |
| Passkeys / MFA | ● / ● | ● / ● | ● / ● | ● / ● | ● / ● | n/d | ◐ | ● / ● |
| Asystent AI | ● (Copilot, płatny) | ● (Gemini) | ◐ (Scribe, lokalny model) | ○ | ● (Zia) | ○ | ● | ● (wybór dostawcy, tryb lokalny) |
| Wielokontowość w kliencie | ● | ◐ (Gmailify, wygaszane) | ○ | ◐ | ◐ | ● | ● | ◐ (Nexus ●; IMAP/Gmail/M365 w natywnych) |
| Panel admina z RBAC i audytem | ● | ● | ● | ◐ | ● | n/d | n/d | ● |
| Ślad wiadomości (message trace) | ● | ● (Email Log Search) | ○ | ◐ | ● | n/d | n/d | ● |
| Samodzielny hosting | ◐ (Exchange SE) | ○ | ○ | ○ | ○ | n/d | n/d | ● (Compose, Helm) |
| Otwarte standardy klienta | ◐ | ◐ | ◐ | ● | ◐ | ● | ◐ | ● |

## Mocne i słabe strony

| Produkt | Mocne strony | Słabe strony / luki |
|---|---|---|
| Outlook + Exchange Online | ekosystem Office, polityki zgodności, Teams, dojrzały panel | ciężki klient, EWS wygaszane w Exchange Online (2026), Copilot płatny i związany z chmurą Microsoft |
| Gmail + Workspace | najlepsze wyszukiwanie i antyspam, offline w przeglądarce | brak JMAP/CardDAV dla wszystkich, prywatność (model reklamowy w wersji darmowej), zamknięty ekosystem |
| Proton Mail | E2E domyślnie, prywatność | IMAP tylko przez Bridge, ograniczone wyszukiwanie po stronie serwera, słabsze kalendarze i zadania |
| Fastmail | JMAP, szybkość, standardy (Sieve, CalDAV) | brak AI, brak E2E, brak samodzielnego hostingu |
| Zoho Mail | cena, pakiet biurowy, AI | interfejs mniej dopracowany, integracje poza Zoho słabsze |
| Thunderbird | wolny klient, OpenPGP | brak własnego serwera i usług, synchronizacja między urządzeniami zależna od serwera |
| Spark | wygodny klient wielokontowy, AI | dane przechodzą przez serwery Readdle, brak serwera poczty |

## Luki, które wypełnia Nexus Mail

1. **Asystent AI z kontrolą danych** — wybór dostawcy per instalacja, tryb tylko lokalny (Ollama),
   treść poczty jako dane z ochroną przed prompt injection, akcje wyłącznie po potwierdzeniu.
2. **Otwarte standardy od serwera po klienta** — JMAP dla klientów Nexus, a IMAP/POP3/CalDAV/CardDAV/
   ManageSieve dla wszystkich innych, bez „mostów” i płatnych progów.
3. **Samodzielny hosting na poziomie SaaS** — konfiguracja serwera jako kod, Compose/Helm/Terraform,
   kopie z testem odtworzenia, monitoring — rzadkie w otwartych rozwiązaniach.
4. **Samoobsługa i administracja w jednym** — Account Center (skrzynki, aliasy, grupy, domeny
   z kreatorem DNS) i portal z RBAC, audytem oraz śladem wiadomości.
5. **Offline w przeglądarce** — replika IndexedDB z kolejką zmian, jak Gmail, w otwartym produkcie.
