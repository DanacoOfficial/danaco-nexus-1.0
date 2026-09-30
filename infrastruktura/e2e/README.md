# E2E całego stosu (F14)

Testy Playwright na uruchomionym stosie `compose` (`../compose`, brama portali `localhost:8443`).

| Plik | Zakres |
|---|---|
| `stack.spec.ts` | portale: rejestracja z e-mailem (Mailpit), przesłanie do Cloud ze skanem ClamAV, odpowiedź asystenta (Ollama), axe |
| `browser.spec.ts` | przeglądarka Nexus One (`NEXUS_BROWSER`, domyślnie `chromium/src/out/linux-x64-testing/chrome`) z przełącznikami ADR-0034: logowanie PKCE przez portal, Sync widoczny w portalu, panel asystenta |
| `side-panel.ts` | otwieranie panelu bocznego prawdziwym skrótem (`xdotool` pod Xvfb) i sterowanie nim przez cel CDP `browser_ui` |

```bash
pnpm install
pnpm test          # pod xvfb-run; wymaga xdotool i działającego stosu
```

Każdy przebieg rejestruje nowe konto, a Account pozwala na 10 rejestracji na godzinę z jednego
adresu — przy wielu przebiegach wyzeruj licznik (`docs/runbook.md`). Uruchamiaj pojedynczo:
równoległe przebiegi dzielą stos i konto Mailpit.
