# Research Chromium 154.0.8037.57

Wszystkie ścieżki odnoszą się do drzewa `chromium/src` w przypiętej wersji (`73c14f6228d7`) i są
weryfikowane skryptem `./tools/check-chromium-paths.py` (bramka F1).

| Dokument | Obszar | Wpływ na Nexus |
|---|---|---|
| [environment.md](environment.md) | host, narzędzia, wersja | F0 |
| [multiprocess-architecture.md](multiprocess-architecture.md) | procesy, Mojo, usługi | gdzie umieszczać kod Nexus (browser vs renderer), interfejsy WebUI |
| [rendering-pipeline.md](rendering-pipeline.md) | Blink, cc, Viz | wydajność (F11), animacje ramy |
| [profiles.md](profiles.md) | profile, KeyedService | profile prywatne/biznesowe/rodzinne, usługi per profil |
| [extensions.md](extensions.md) | MV3, CWS | zgodność rozszerzeń (ADR-0008) |
| [sync.md](sync.md) | silnik i protokół Sync | serwer Nexus Sync (ADR-0005, F5) |
| [prefs-and-policy.md](prefs-and-policy.md) | preferencje, polityki | ustawienia, profile biznesowe, ochrona rodzicielska |
| [updater.md](updater.md) | `//chrome/updater`, Omaha, CUP | Nexus Updater (ADR-0007) |
| [sandbox.md](sandbox.md) | sandbox Windows/macOS/Linux | bezpieczeństwo (F10), bez osłabień |
| [site-isolation.md](site-isolation.md) | model bezpieczeństwa | WebUI, uprawnienia `nexus://` |
| [build-system.md](build-system.md) | GN, Ninja, Siso | skrypty budowy, CI |
