# Danaco Nexus 1.0: Przegląd architektury

Schemat pokazuje główne części produktu i kierunek żądań. Pomija hosty, adresy i szczegóły realizacji. Opis części zawiera [wersja angielska](architecture.md).

```mermaid
flowchart LR
    U([Użytkownik])
    C0["Klienty"]
    C1["Asystent"]
    C2["Konta i płatności"]
    C3["Poczta"]
    C4["Synchronizacja i aktualizacje"]
    U --> C0
    C0 --> C1
    C0 --> C2
    C0 --> C3
    C0 --> C4
```

Części produktu:

- Klienty
- Asystent
- Konta i płatności
- Poczta
- Synchronizacja i aktualizacje
