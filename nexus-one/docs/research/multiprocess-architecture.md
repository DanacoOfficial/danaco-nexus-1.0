# Architektura wieloprocesowa

## Procesy

| Proces | Rola | Kluczowe ścieżki |
|---|---|---|
| Browser | UI, nawigacja, sieć (przez Network Service), profile, uprawnienia, zarządzanie procesami | `content/browser/`, `chrome/browser/`, `content/browser/renderer_host/render_process_host_impl.cc` |
| Renderer | Blink + V8 dla jednej lub wielu stron tej samej witryny (Site Isolation), sandbox | `content/renderer/`, `third_party/blink/renderer/` |
| GPU (Viz) | kompozycja, rasteryzacja, wyświetlanie | `content/browser/gpu/gpu_process_host.cc`, `components/viz/service/` |
| Network Service | cały ruch HTTP(S), cookies, cache | `services/network/network_service.cc` |
| Utility | izolowane usługi: dekodowanie, audio, storage, drukowanie | `content/browser/service_host/utility_process_host.cc`, `services/` |
| Zygote (Linux) | szybkie forkowanie rendererów z załadowanym kodem | `content/zygote/` |
| Crashpad handler | zbieranie zrzutów awarii | `components/crash/core/app/` |

Uruchamianie procesów potomnych: `content/browser/child_process_launcher.cc`, sandbox nakładany przez
`sandbox/policy/`.

## IPC: Mojo

- Interfejsy w plikach `*.mojom`, generowane wiązania C++/TS/Java (`mojo/public/tools/bindings/`).
- Połączenia typowane: `mojo::Remote<T>` / `mojo::Receiver<T>` (`mojo/public/cpp/bindings/`).
- Rejestracja interfejsów dostępnych z ramki: `BinderMap` w
  `chrome/browser/chrome_browser_interface_binders.cc` — tu Nexus rejestruje `PageHandlerFactory`
  swoich stron WebUI.

## Wnioski dla Nexus

| Decyzja | Uzasadnienie |
|---|---|
| Logika kont, Sync, workspace'ów, asystenta — w procesie browser jako `KeyedService` per profil | dostęp do sieci, OSCrypt i profilu wyłącznie z procesu browser |
| Strony `nexus://` jako WebUI z interfejsami Mojo (`PageHandler`) | renderer WebUI nie ma dostępu do plików/sieci poza Mojo — minimalna powierzchnia |
| Ekstrakcja treści strony dla asystenta w rendererze karty, przekazywana przez browser | treść strony nigdy nie trafia bezpośrednio do renderera WebUI innej witryny |
| Brak nowych typów procesów | każdy nowy proces to nowa polityka sandboxa do utrzymania |
