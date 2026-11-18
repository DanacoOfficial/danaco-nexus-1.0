<!-- Danaco Agent [danaco-agent-5-0] · Danaco Code CLI by Danaco Official -->
# Usługi czasu działania aplikacji mobilnej

## Cel

Usługi aplikacji mobilnej: logowanie kontem Nexus Home (w tym wejście do rejestracji), konto i kopia lokalna, szyfrowanie wiadomości, powiadomienia i magazyn wartości.

## Kto korzysta

Ekrany z `../app` i komponenty; programiści i agenci Nexus Mail.

## Wykaz

| Plik/katalog | Rola | Kto tworzy | Trwały |
|---|---|---|---|
| `README.md` | ten opis | zespół (git) | tak |
| `auth.ts` | klient OIDC, logowanie przez przeglądarkę systemową z PKCE (`signIn`, opcja `register` otwiera rejestrację w Nexus Home), tokeny poczty, konta zewnętrzne | zespół (git) | tak |
| `account-provider.tsx` | `AccountProvider`: konto zalogowanej osoby, kopia lokalna SQLite, runda synchronizacji co 30 s i po powrocie na pierwszy plan, strumień zmian | zespół (git) | tak |
| `crypto.ts`, `expo-crypto-source.ts` | usługa szyfrowania wiadomości; WebCrypto z `react-native-quick-crypto` i źródło losowości Expo | zespół (git) | tak |
| `secure-values.ts` | wartości w `expo-secure-store` dzielone na części; klucz urządzenia i klucz kopii lokalnej (ADR-0097, ADR-0099) | zespół (git) | tak |
| `binary-blob.ts` | `Blob` z częściami bajtowymi i `arrayBuffer()` w pamięci, gdy `Blob` React Native ich nie przyjmuje (postal-mime przy odczycie wiadomości zaszyfrowanej); instalowany razem z WebCrypto w `crypto.ts` | zespół (git) | tak |
| `kv.ts` | mały synchroniczny magazyn klucz–wartość (`expo-sqlite/kv-store`): ustawienia, identyfikator urządzenia, rejestracja powiadomień | zespół (git) | tak |
| `push-service.ts` | włączanie i wyłączanie powiadomień, rejestracja urządzenia w brokerze powiadomień | zespół (git) | tak |
| `ui-context.tsx` | kontekst interfejsu: motyw, język | zespół (git) | tak |
| `*.test.ts` | testy jednostkowe obok kodu | zespół (git) | tak |

## Sprzątanie

Test usuwa się razem z kodem, który sprawdza. Zbędny plik usuwa się poleceniem `git rm` razem z wpisem w wykazie.
