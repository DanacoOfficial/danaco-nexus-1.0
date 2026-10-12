# Wdrożenie Nexus One w organizacji

Dokument dla administratora IT (persona z PRD §2). Decyzje: ADR-0059 (zasady organizacji i rodziny w Nexusie)
i ADR-0061 (szablony i instalator dla firm).

## Skąd przeglądarka bierze zasady

| Źródło | Kto ustawia | Kiedy działa | Zakres w Chromium |
|---|---|---|---|
| Zasady komputera: rejestr Windows, profil macOS, pliki JSON Linuksa | administrator IT na komputerach | od pierwszego uruchomienia, bez logowania | komputer |
| Zasady organizacji z konta Nexus | administrator organizacji w panelu konta Nexus Home | po zalogowaniu kontem członka, odświeżane przy starcie i co 3 godziny, zapamiętane w profilu | użytkownik (źródło „chmura”) |

Zasada o tej samej nazwie, ustawiona na komputerze, ma pierwszeństwo przed zasadą z konta (zakres komputera
wygrywa z zakresem użytkownika). Zasady z konta obejmują wyłącznie katalog z `GET /api/nexus-one/katalog-zasad`;
zasady komputera mogą być dowolnymi zasadami Chromium.

## Szablony: ADMX/ADML, profil macOS, JSON

Szablony powstają z katalogu zasad Nexusa, więc zawsze zgadzają się z tym, co organizacja ustawia w panelu:

```bash
przegladarka/scripts/generate-policy-templates.py \
  --catalog https://danaco-nexus.pl/api/nexus-one/katalog-zasad \
  --output wyniki-zasad \
  [--values wartosci.json --organization "Nazwa firmy"]
```

Bez `--values` powstają tylko szablony Windows (`windows/nexus-one.admx`, `windows/pl-PL/nexus-one.adml`,
`windows/en-US/nexus-one.adml` oraz szablon aktualizatora `windows/nexus-one-updater.admx` z plikami `nexus-one-updater.adml`; wersja `en-US` ma polskie teksty, bo Windows szuka jej, gdy brakuje katalogu
języka). Z `--values` (obiekt JSON `nazwa zasady → wartość`, sprawdzany z katalogiem) powstają też:

| Plik | System | Gdzie trafia |
|---|---|---|
| `windows/nexus-one.reg` | Windows | import `regedit` albo preferencje GPO; klucz `HKLM\Software\Policies\Danaco\NexusOne` |
| `macos/app.nexus-one.NexusOne.mobileconfig` | macOS | profil konfiguracyjny MDM; domena zasad to identyfikator pakietu `app.nexus-one.NexusOne` |
| `linux/nexus-one.json` | Linux | `/etc/nexus-one/policies/managed/nexus-one.json` (zasady zalecane: `…/recommended/`) |

### Windows (GPO)
1. Skopiuj `nexus-one.admx` oraz katalogi `pl-PL` i `en-US` do `C:\Windows\PolicyDefinitions` albo do magazynu
   centralnego domeny (`\\<domena>\SYSVOL\<domena>\Policies\PolicyDefinitions`).
2. W konsoli zasad grupy: Konfiguracja komputera → Szablony administracyjne → Nexus One.
3. Zasady zapisują się w `HKLM\Software\Policies\Danaco\NexusOne` (własny klucz Nexus One, łatka 090, ADR-0075).
   Przeglądarka **nie czyta** już `HKLM\Software\Policies\Chromium`, więc zasady Chrome i Chromium na tym samym
   komputerze nie wpływają na Nexus One i odwrotnie.

#### Migracja z klucza `Software\Policies\Chromium`
Dotyczy administratorów, którzy wdrożyli zasady z wcześniejszych szablonów (zapisywały do `Software\Policies\Chromium`).
1. Zainstaluj nowe szablony ADMX/ADML (zastępują stare pliki `nexus-one.admx`) i ustaw zasady ponownie w GPO; wartości
   trafią do nowego klucza. Najprostsza droga dla wielu komputerów.
2. Albo skopiuj istniejące wartości na komputerze (z uprawnieniami administratora), wybierając tylko zasady Nexus One:
   ```powershell
   New-Item -Path 'HKLM:\Software\Policies\Danaco\NexusOne' -Force | Out-Null
   Copy-Item -Path 'HKLM:\Software\Policies\Chromium\*' -Destination 'HKLM:\Software\Policies\Danaco\NexusOne' -Recurse -Force
   ```
   Sprawdź w `nexus://policy`, że zasady są widoczne, i dopiero potem usuń wartości ze starego klucza, jeśli inna
   przeglądarka oparta na Chromium ich nie używa.
3. Zasady wymuszone zasadami grupy w starym kluczu przestają działać po aktualizacji Nexus One do wersji z ADR-0075
   (przeglądarka ich nie widzi); zaplanuj migrację przed wdrożeniem tej wersji.
4. macOS (domena `app.nexus-one.NexusOne`) i Linux (`/etc/nexus-one/policies`) nie zmieniły się.

### macOS (MDM)
Wgraj `.mobileconfig` w Jamf, Intune, Kandji albo innym MDM. Profil jest deterministyczny: ta sama lista wartości
daje te same identyfikatory, więc ponowne wgranie aktualizuje profil, a nie dubluje go.

### Linux
Skopiuj plik do `/etc/nexus-one/policies/managed/`. Ścieżka pochodzi z łatki 090 (osobna od Chromium).

### Sprawdzenie
Strona zasad przeglądarki (`nexus://policy`) pokazuje zasady, ich źródło (platforma albo chmura) i wartości.

## Instalator MSI (Windows)
Definicja i skrypt budowy: `przegladarka/windows-msi/`. Pakiet instaluje przeglądarkę dla całego komputera:

```powershell
msiexec /i nexus-one-154.0.8037.1004-x64.msi /qn /l*v nexus-one-msi.log
msiexec /x nexus-one-154.0.8037.1004-x64.msi /qn
```

Można go wdrożyć przez GPO (Instalacja oprogramowania), Intune lub SCCM. MSI instaluje przeglądarkę i Nexus One Updater
(ADR-0050, ADR-0076), który prowadzi aktualizacje; nowe MSI służy do ponownego wdrożenia. Pakiet buduje runner Windows
z WiX 4 i podpisem Authenticode (B-05) — bez podpisu SmartScreen ostrzega przy ręcznej instalacji.

### Aktualizacje a zasady grupy
- **Bez updatera od początku:** `msiexec /i nexus-one-…-x64.msi /qn INSTALL_UPDATER=0`. Przeglądarka nie zaktualizuje się
  sama; nowe wersje wdrażasz kolejnym MSI.
- **Wyłączenie aktualizacji po instalacji:** szablon `nexus-one-updater.admx` (Konfiguracja komputera → Szablony
  administracyjne → Nexus One: aktualizacje) zapisuje `HKLM\Software\Policies\Danaco\Update`: `Update{8a4e2b91-5c3d-4f76-a1e8-6b9d0c2f4e37}`
  (0 wyłączone, 1 włączone, 2 tylko ręczne, 3 tylko automatyczne w tle), `UpdateDefault` (wartość dla pozostałych aplikacji
  updatera) i `AutoUpdateCheckPeriodMinutes`. Zasady updatera działają na komputerach należących do domeny albo
  zarządzanych (Intune), jak w Chromium Updater.
- Odinstalowanie MSI usuwa przeglądarkę; updater, który nie ma już zarejestrowanych aplikacji, sam się odinstalowuje.
- Zasady updatera nie wpływają na ścieżki aktualizacji w sklepach linuksowych (apt/dnf) ani na macOS.

Poza zakresem tego etapu: instalator PKG dla macOS (budowa i notaryzacja na maszynie macOS) oraz zarządzanie zasadami
z chmury bez konta (odpowiednik Chrome Enterprise Core, ADR-0028).
