# ADR-0101: Poczta bez limitów zależnych od planu — granica zabezpieczeń

- Status: przyjęta (decyzja właściciela 37, 12.10.2026)
- Data: 2026-10-12
- Dotyczy: `serwer/packages/stalwart-plan` (`plan.ts`, `environment.ts`, `container.ts`, `host-production.json`), `serwer/packages/stalwart-client`, `serwer/apps/control-plane` (usunięty moduł `limits/`, `config.ts`, migracja `0016`), `administracja/apps/admin-api`, `infrastruktura/scripts/maintenance.sh`
- Zmienia: ADR-0019 w części limitów wysyłki (`sending_limits`); zastępuje okres próbny nowych kont

## Kontekst

Decyzja 37: poczta e-mail jest bez limitów wysyłania i odbierania listów i bez limitów korzystania ze skrzynki, także w planie bezpłatnym. Dotąd płaszczyzna sterowania
ograniczała skrzynkę na trzy sposoby: limity wysyłki na organizację i skrzynkę (`sending_limits`, zasady `MtaInboundThrottle` w Stalwarcie), obniżony próg nowych kont
(lista `new-accounts`, `PROBATION_DAYS`) oraz domyślny przydział miejsca (`DEFAULT_QUOTA_BYTES`, 15 GB). Plan konta Home nie wpływał na nic z tego, ale decyzja zakazuje
także limitów niezależnych od planu, które ograniczają zwykłe korzystanie ze skrzynki.

## Rozważone warianty

| Kryterium | Usunąć wszystko, co ogranicza korzystanie ze skrzynki (wybrany) | Zostawić limity „bezpieczne”, usunąć zależne od planu | Zostawić jak jest |
|---|---|---|---|
| Zgodność z decyzją 37 | tak | nie (limit dzienny i próg nowych kont nadal ograniczają pocztę) | nie |
| Ochrona reputacji adresu IP przed spamem z przejętego konta | słabsza; zostaje wykrywanie nadużyć (filtr spamu, bany po błędach logowania, ADR-0093) | silniejsza | silniejsza |
| Utrzymanie | mniej kodu: moduł limitów, lista, zadania | średnie | największe |

## Decyzja

Usunięte (żaden z nich nie wraca bez nowej decyzji właściciela):

1. Moduł `limits/` płaszczyzny sterowania (trasy `/v1/organizations/{id}/limits`, `/v1/mailboxes/{id}/limits`, `/v1/limits/apply`), tabela `sending_limits`, odpowiadające im trasy `admin-api`
   (`…/limits`) i zadanie `apply-limits`. Migracja `0016_remove_plan_limits` usuwa tabelę i kolumnę `mailboxes.probation_until`.
2. Zasady `MtaInboundThrottle` planu Stalwarta (odbiorcy na konto na godzinę i dobę, osobny próg nowych kont). Plan zawiera teraz operację `reconcile` na `MtaInboundThrottle` bez wpisów,
   więc kolejne nałożenie planu usuwa zasady zostawione na serwerze przez wcześniejsze plany. Do sprawdzenia na etapie przy pierwszym nałożeniu (nie uruchamiano).
3. Okres próbny nowych kont: lista `new-accounts`, `PROBATION_DAYS`, `NEW_ACCOUNT_LIST`, zadanie `end-probations`, `NEW_ACCOUNT_MAX_MAILBOXES`, `NEW_ACCOUNT_DAYS`, `SELF_SERVICE_MAX_MAILBOXES`.
4. Przydział miejsca: `DEFAULT_QUOTA_BYTES` ma wartość domyślną 0, co klient Stalwarta zapisuje jako brak limitu (`quotas: {}`). Przydział nie zależy od planu Home. Pole `quotaBytes` w odpowiedziach
   zostaje i znaczy „przydział ustawiony przez administratora; 0 = bez przydziału” — odbiorcy (panele) pokazują wtedy samo zajęte miejsce (`usedBytes`). Administrator organizacji nadal może ustawić przydział
   skrzynki w swojej organizacji (`PUT /v1/mailboxes/{id}/quota`); to polityka organizacji, nie plan.

Zostają wyłącznie zabezpieczenia, które nie ograniczają zwykłego korzystania ze skrzynki:

| Zabezpieczenie | Gdzie | Dlaczego zostaje |
|---|---|---|
| Limity żądań HTTP (429, `Retry-After`) na trasach `/v1/me`, tokenach poczty, tokenie rezerwacji, kluczach, push, dokumentach publicznych i trasie Home | `rate-limit/request-limiter.ts` | ochrona API przed nadużyciem (`RATE_RULES`), zasady zlecenia |
| Rozmiar pojedynczej wiadomości 50 MiB (`maxMessageSize`) i do 100 odbiorców na wiadomość (`maxRecipients`, minimum z RFC 5321 §4.5.3.1) | plan Stalwarta | wymagane przez protokół i bezpieczeństwo serwera, nie liczy wiadomości w czasie |
| Granica wypuszczenia w przyszłość `FUTURERELEASE` (30 dni), pętle Sieve (`maxRedirects`, `maxOutMessages`) | plan Stalwarta | ochrona przed pętlami i wiadomościami w kolejce bez końca (ADR-0003, ADR-0004) |
| Bany po błędach logowania i zdarzeniach nadużyć, filtr spamu, ClamAV, greylisting | Stalwart, ADR-0093 | wykrywanie nadużyć, nie limit ilości poczty |
| Limity zasobów samoobsługi: grupy (`SELF_SERVICE_MAX_LISTS`, `…_LIST_MEMBERS`), własne domeny (`…_MAX_DOMAINS`), aliasy skrzynki (`…_MAX_ALIASES`) | `config.ts` | ochrona przestrzeni nazw i DNS przed masowym zakładaniem, nie ograniczają wysyłania ani odbierania |
| Opcjonalny dzienny pułap całego serwera podczas rozgrzewania adresu IP (`WARMUP_DAILY_LIMIT`, domyślnie wyłączony) | plan Stalwarta | decyzja operacyjna hosta o reputacji IP; bez zmiennej nie ma żadnego pułapu |
| Przydział miejsca ustawiony przez administratora organizacji | `PUT /v1/mailboxes/{id}/quota` | polityka organizacji, niezależna od planu |
| Dysk hosta | operacje | bez przydziałów jedynym ograniczeniem jest miejsce na dysku; obserwuje je monitoring hosta |

## Konsekwencje

- Skrzynka przejętego konta może wysyłać bez dziennego pułapu: ochroną jest wykrywanie nadużyć (spam, bany), a w razie incydentu wstrzymanie skrzynki (`suspended`) przez administratora.
- Zdarzenia Stalwarta `queue.quota-exceeded` i `queue.rate-limit-exceeded` zostają na liście webhooka: pojawią się tylko, gdy zadziała zabezpieczenie serwera albo przydział administratora.
- Do usunięcia po stronie klientów: pola `probationUntil` w odpowiedziach skrzynek (usunięte z API) i formularze limitów w panelu administratora (W3, ADR-0105 do 0107).
