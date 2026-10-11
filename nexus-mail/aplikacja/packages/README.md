# Pakiety klienckie

## Cel

Pakiety wspólne aplikacji klienckich Nexus Mail.

## Kto korzysta

Zespół Nexus Mail (programiści i agenci) oraz bramka wydań Nexus Mail.

## Wykaz

| Plik/katalog     | Rola                                                                                 | Kto tworzy   | Trwały |
| ---------------- | ------------------------------------------------------------------------------------ | ------------ | ------ |
| `README.md`      | ten opis                                                                             | zespół (git) | tak    |
| `bff/`           | warstwa BFF z sesją i pośrednikiem JMAP                                              | zespół (git) | tak    |
| `brand/`         | @nexus-mail/brand                                                                    | zespół (git) | tak    |
| `client-core/`   | @nexus-mail/client-core: logika wspólna desktopu i mobile (logowanie, konto, poczta, kalendarz, asystent, push)      | zespół (git) | tak    |
| `design-system/` | @nexus-mail/design-system                                                            | zespół (git) | tak    |
| `domain/`        | model domeny poczty                                                                  | zespół (git) | tak    |
| `i18n/`          | @nexus-mail/i18n: teksty, odmiana przez liczebnik, formatowanie dat i liczb (pl, en) | zespół (git) | tak    |
| `jmap-client/`   | klient JMAP                                                                          | zespół (git) | tak    |
| `sync/`          | synchronizacja klientów                                                              | zespół (git) | tak    |

## Sprzątanie

Zmiany wyłącznie commitem w tym repozytorium; zbędny plik usuwa się `git rm` i wpisem w tym wykazie. Plików roboczych, kopii i wyników uruchomień tu się nie zostawia.
