# Eksploatacja

## Cel

Dokumenty eksploatacji produkcji Nexusa: alarmy, incydenty, izolacja narzędzi, skalowanie.

## Kto korzysta

Administrator i zespół Nexusa.

## Wykaz

| Plik/katalog | Rola | Kto tworzy | Trwały |
|---|---|---|---|
| `README.md` | ten opis | zespół (git) | tak |
| `ALERTS.md` | Reguły alarmowe, progi i droga powiadomienia | zespół (git) | tak |
| `IZOLACJA-NARZEDZI.md` | Izolacja programów narzędzi agenta (`bwrap`): ustawienie domyślne, zachowanie bez `bwrap`, kontrola, lista do potwierdzenia na przedsionku | zespół (git) | tak |
| `INCYDENTY.md` | Incydenty, naruszenia ochrony danych i awarie | zespół (git) | tak |
| `SKALOWANIE.md` | Repliki API, procesy wydzielone, pule połączeń, magazyn S3, kolejka, wdrożenie kroczące | zespół (git) | tak |

## Sprzątanie

Dokument nieaktualny poprawia się albo usuwa (`git rm`) razem z wpisem w wykazie; szkiców i notatek roboczych tu się nie zostawia.
