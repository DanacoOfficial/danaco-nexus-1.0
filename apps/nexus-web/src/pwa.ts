// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-web/src/pwa.ts
// Responsibility:   Implements pwa.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
// Aplikacja instalowana (PWA): rejestracja service workera, aktualizacje i instalacja.

import { useEffect, useState } from "react";
import { registerSW } from "virtual:pwa-register";

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

type Listener = () => void;

let deferredPrompt: BeforeInstallPromptEvent | null = null;
let updateReady = false;
let applyUpdate: (() => Promise<void>) | null = null;
const listeners = new Set<Listener>();
const notify = () => listeners.forEach((listener) => listener());

export function isStandalone(): boolean {
  return (
    window.matchMedia?.("(display-mode: standalone)").matches ||
    window.matchMedia?.("(display-mode: window-controls-overlay)").matches ||
    (navigator as Navigator & { standalone?: boolean }).standalone === true
  );
}

/** Okno aplikacji na Androida (`NexusAndroid/`) albo na komputer (Electron): „/” jest tam startem aplikacji. */
export function jestOknemAplikacji(userAgent: string = navigator.userAgent): boolean {
  return /NexusAndroid\/|Electron\//.test(userAgent);
}

export function isIos(): boolean {
  const platform = navigator.userAgent;
  return /iPhone|iPad|iPod/.test(platform) || (platform.includes("Macintosh") && navigator.maxTouchPoints > 1);
}

/** Rejestruje service worker (raz, przy starcie aplikacji). */
export function setupPwa(): void {
  window.addEventListener("beforeinstallprompt", (event) => {
    event.preventDefault();
    deferredPrompt = event as BeforeInstallPromptEvent;
    notify();
  });
  window.addEventListener("appinstalled", () => {
    deferredPrompt = null;
    notify();
  });
  if (!("serviceWorker" in navigator) || import.meta.env.DEV) return;
  const update = registerSW({
    onNeedRefresh() {
      updateReady = true;
      notify();
    },
    onRegisteredSW(_url, registration) {
      // Aplikacja otwarta długo (na przykład zainstalowana) sprawdza aktualizacje co godzinę.
      if (registration) setInterval(() => void registration.update(), 60 * 60 * 1000);
    },
  });
  applyUpdate = () => update(true);
}

export interface PwaState {
  canInstall: boolean;
  iosHint: boolean;
  updateReady: boolean;
  install: () => Promise<void>;
  update: () => void;
}

export function usePwa(): PwaState {
  const [, setVersion] = useState(0);
  useEffect(() => {
    const listener = () => setVersion((value) => value + 1);
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
    };
  }, []);
  return {
    canInstall: deferredPrompt !== null && !isStandalone(),
    iosHint: isIos() && !isStandalone(),
    updateReady,
    install: async () => {
      if (!deferredPrompt) return;
      await deferredPrompt.prompt();
      await deferredPrompt.userChoice;
      deferredPrompt = null;
      notify();
    },
    update: () => void applyUpdate?.(),
  };
}

/** Strony publiczne (produkt, portal) przyjmują nową wersję same.

 Service worker działa w trybie „prompt”: nowa wersja czeka, aż ktoś ją przyjmie. Aplikacja
 pokazuje na to pasek „Jest nowa wersja”, ale strona produktu i portal nie mają takiego
 miejsca — gość oglądał poprzednie wydanie, dopóki nie zamknął wszystkich kart. Tu nic nie
 trzyma stanu pracy, więc przeładowanie na nową wersję jest bezpieczne. `wlaczona` = false
 na stronach z formularzami (konto, panel), gdzie przeładowanie zgubiłoby wpisane dane. */
export function useSamaAktualizacja(wlaczona = true): void {
  const { updateReady, update } = usePwa();
  useEffect(() => {
    if (wlaczona && updateReady) update();
  }, [wlaczona, updateReady, update]);
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
