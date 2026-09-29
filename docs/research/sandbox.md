# Sandbox

| Platforma | Mechanizm | Ścieżki |
|---|---|---|
| Wspólne | typy sandboxa per proces, polityki | `sandbox/policy/`, `sandbox/policy/sandbox_type.cc` |
| Windows | tokeny ograniczone, job objects, AppContainer, niski poziom integralności, interceptory API | `sandbox/win/src/sandbox_policy_base.cc`, `sandbox/win/src/` |
| macOS | Seatbelt (profile SBPL) | `sandbox/mac/seatbelt.cc`, `sandbox/policy/mac/renderer.sb` |
| Linux | seccomp-BPF (filtr syscalli) + przestrzenie nazw użytkownika; `chrome-sandbox` (SUID) jako rezerwa | `sandbox/linux/seccomp-bpf/`, `sandbox/policy/linux/bpf_renderer_policy_linux.cc`, `sandbox/linux/suid/sandbox.c` |

## Wnioski dla Nexus

- Zero osłabień: żadna łatka Nexus nie dotyka `sandbox/`; przełączniki `--no-sandbox` pozostają tylko dla testów.
- Kod Nexus w rendererze (ekstrakcja treści) działa w istniejącym sandboxie renderera.
- Pakiet deb/rpm instaluje `chrome-sandbox` z prawami `4755` tylko gdy przestrzenie nazw użytkownika są
  niedostępne (logika z `chrome/installer/linux/common/`).
