<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           docs/adr/nexus-mail/0034-without-helm-terraform-and-backup.md -->
<!-- Responsibility:   Documents 0034-without-helm-terraform-and-backup.md. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          1.0.0, 2026-12-05 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->
# ADR-0034: Bez Helm, Terraform i kopii zapasowych production

- Status: przyjęta (decyzja właściciela z 12.10.2026: bez Helm i Terraform, wdrożenie Docker Compose i skrypty wydań); brak kopii zapasowych production to decyzja właściciela z 11.10.2026
- Data: 2026-10-11
- Dotyczy: `infrastruktura/` (usunięte `helm/` i `terraform/`), `infrastruktura/scripts/smoke.sh`, `docs/architecture/nexus/dr.md`
- Zmienia: ADR-0026 (kopie zapasowe, RPO i RTO, wariant Kubernetes)

## Kontekst

Plan fazy infrastruktury zakładał trzy sposoby wdrożenia (Compose, Helm, Terraform) i kopie zapasowe z celami RPO 1 h i RTO 30 min. Production Nexus Mail działa
na jednym serwerze produkcyjnym wspólnym z innymi usługami, a wdrożenia prowadzą skrypty `repozytorium/wydania`. Właściciel zdecydował 11.10.2026, że
kopii zapasowych Nexus Mail nie ma.

## Rozważone warianty

| Kryterium | Zostawić Helm, Terraform i kopie | Usunąć Helm i Terraform, zostawić ręczne narzędzie kopii | Usunąć wszystko, także narzędzie kopii |
|---|---|---|---|
| Zgodność z hostem produkcyjnym | nie, kod niewykonywany i nieprzetestowany | tak | tak |
| Obietnice w dokumentacji | RPO 1 h, RTO 30 min bez pokrycia | brak obietnic | brak obietnic |
| Test odtworzenia w teście dymnym | tak | tak (na stosie lokalnym) | nie |
| Koszt utrzymania martwego kodu | wysoki | niski | najniższy |

## Decyzja

Helm i Terraform usunięto; właściciel potwierdził to 12.10.2026 (decyzja właściciela z 12.10.2026). Wdrożenie to Docker Compose i skrypty wydań. Production nie ma kopii zapasowych. Ręczne narzędzie `backup/backup.sh` i `restore.sh` oraz test odtworzenia w teście dymnym
(`scripts/smoke.sh`) usunięto (11.10.2026: „bez kopii zapasowych” obejmuje także narzędzie kopii); test dymny sprawdza wyłącznie start stosu,
bez obietnicy RPO i RTO. Dokumentacja nie opisuje już procedur odtwarzania z kopii (`docs/architecture/nexus/dr.md`).

## Konsekwencje

- Utrata dysku lub bazy oznacza utratę poczty użytkowników i danych płaszczyzny sterowania; zabezpiecza przed nią tylko ponawianie doręczenia przez nadawców.
- Operacje nieodwracalne (retencja poczty, usunięcie skrzynki lub konta) są trwałe.
- Zmiana decyzji wymaga zatwierdzonej przez właściciela automatyzacji kopii (osobna decyzja i ADR).
- Rejestr: `docs/architecture/nexus/blokady.md`.

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
