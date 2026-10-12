# ADR-0074: Wydania Nexus One przez lokalną bramkę skryptów wydań, bez GitHub Actions

- Status: zaakceptowana (decyzja właściciela z 12.10.2026, pozycja 47 rejestru)
- Data: 2026-10-12
- Powiązane: ADR-0001, ADR-0036, ADR-0039; rejestr decyzji 27, 28; punkty A1 N-21 i N-25

## Kontekst
Workflowy CI przeglądarki usunięto 7.10.2026 (`8aaa239`); dokumenty pytały, czy odtworzyć CI na runnerze GitHub, czy przejść
na bramkę na serwerze (pytanie P-06). Decyzja 47: Nexus Mail i Nexus One nie używają GitHub Actions, a wydania przechodzą
przez lokalną bramkę skryptów wydań (ADR-0038 Nexus Mail przyjęta).

## Decyzja
- Wydanie Nexus One przechodzi przez bramkę skryptów wydań repozytorium głównego (`zbuduj.sh nexus-one`, hooki w
  `infrastruktura/deploy/wydania/aplikacja.sh`). Bramka obejmuje teraz także WebUI przeglądarki (`przegladarka/webui`:
  zależności z zamrożonego lockfile, lint, typy, testy z pokryciem) obok `sync/`, serwera aktualizacji, skryptów wdrożenia
  i stosu compose. Wariant zastępczy N-25 z A1 (lokalna bramka zamiast workflow) jest więc przyjęty, a nie odrzucony.
- Chromium nie jest budowane ani testowane w bramce: `nexus_unittests`, `browser_tests`, `interactive_ui_tests`,
  `export-patches.sh --check` i pakowanie wykonuje się na maszynach budujących (`infrastruktura/docs/bramka-wydan.md`),
  a wynik zapisuje w `docs/validation/gates.md`.
- W repozytorium nie ma `.github/workflows`; Dependabot (`.github/dependabot.yml` w czterech obszarach) pilnuje wyłącznie
  pakietów npm, wpisy `github-actions` usunięto. Nieużywany `infrastruktura/github/repositories.json` (lista zadań CI
  nieistniejących repozytoriów) usunięto; `branch-protection.json` (bez wymaganych kontroli) zostaje.
- Dokumenty nie obiecują CI: `ci-runners.md` zastąpiono opisem `bramka-wydan.md`, F12 w `gates.md` opisuje bramkę lokalną.

## Konsekwencje
- Przebieg bramki wymaga programów `pnpm`, `node`, `shellcheck`, `shfmt`, `python3` i Dockera na koncie budującym.
- Zgodne z regułą testów (pozycja 8): testy pisze się i utrzymuje, uruchamia je bramka i jedyny przebieg całego procesu.
