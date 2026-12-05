// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-web/src/modules/files/preview-window.tsx
// Responsibility:   Implements preview-window.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
// Podgląd pliku z przestrzeni konta w oknie na cały ekran (telefon) albo dużym oknie
// (komputer). Zawartość pokazuje wspólny `PodgladPliku`; obrazy PNG i JPEG można otworzyć
// w edytorze. Okno stoi poza kontenerem modułu, bo `container-type` zamykałby
// `position: fixed` w granicach panelu.

import { lazy, Suspense, useRef, useState } from "react";
import { PodgladPliku } from "../../components/preview/preview-file";
import { Button } from "../../ui";
import { useOknoModalne } from "../../ui/use-window-modal";
import type { PlikPrzestrzeni } from "./api";
import { nazwaPliku } from "./sorting";

const EdytorObrazuPliku = lazy(() => import("./editor-image-file"));

/** Obrazy, które edytor zapisuje bez zmiany formatu. */
export const czyObrazEdytowalny = (mime: string): boolean => /^image\/(png|jpeg)$/.test(mime.split(";")[0].trim().toLowerCase());

export interface PodgladOknoProps {
  plik: PlikPrzestrzeni;
  /** Zmienia się po nadpisaniu pliku, żeby podgląd wczytał go ponownie. */
  wersja?: string;
  naZamknij: () => void;
  /** Plik nadpisano w edytorze obrazu. */
  naZapisObrazu: (id: string, sha256: string) => void;
  /** Gumka wytworzyła nowy plik. */
  naNowyPlik: (nazwa: string) => void;
}

function przyciskZamkniecia(panel: HTMLElement | null): HTMLButtonElement | null {
  if (!panel) return null;
  return (
    panel.querySelector<HTMLButtonElement>('button[aria-label="Zamknij"]') ??
    [...panel.querySelectorAll<HTMLButtonElement>("button")].find((przycisk) => przycisk.textContent?.trim() === "Zamknij") ??
    null
  );
}

export function PodgladOkno({ plik, wersja, naZamknij, naZapisObrazu, naNowyPlik }: PodgladOknoProps) {
  const panel = useRef<HTMLDivElement>(null);
  const [edytor, setEdytor] = useState(false);
  const [info, setInfo] = useState("");
  const nazwa = nazwaPliku(plik);
  // Esc przechodzi przez przycisk „Zamknij” widoku, który pyta o niezapisane zmiany.
  useOknoModalne(panel, () => przyciskZamkniecia(panel.current)?.click());

  return (
    <div
      className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm sm:p-6"
      onMouseDown={(zdarzenie) => zdarzenie.target === zdarzenie.currentTarget && !edytor && przyciskZamkniecia(panel.current)?.click()}
    >
      <div
        ref={panel}
        role="dialog"
        aria-modal="true"
        aria-label={`Podgląd pliku ${nazwa}`}
        tabIndex={-1}
        className="mx-auto flex h-full max-w-6xl flex-col overflow-hidden bg-app sm:rounded-2xl sm:border sm:border-line sm:shadow-2xl"
      >
        {info && (
          <p role="status" className="border-b border-line bg-accent-soft px-4 py-2 text-sm text-fg">
            {info}
          </p>
        )}
        {edytor ? (
          <Suspense
            fallback={
              <p role="status" className="p-4 text-sm text-muted">
                Wczytywanie edytora…
              </p>
            }
          >
            <EdytorObrazuPliku
              id={plik.id}
              nazwa={nazwa}
              mime={plik.mime}
              naZamknij={() => setEdytor(false)}
              naZapis={(sha256) => naZapisObrazu(plik.id, sha256)}
              naNowyPlik={(nowa) => {
                setInfo(`Poprawiony obraz zapisano jako nowy plik: ${nowa}.`);
                naNowyPlik(nowa);
              }}
            />
          </Suspense>
        ) : (
          <>
            {czyObrazEdytowalny(plik.mime) && (
              <div className="flex justify-end border-b border-line px-3 py-2">
                <Button variant="secondary" size="sm" className="pointer-coarse:min-h-11" onClick={() => setEdytor(true)}>
                  Edytuj obraz
                </Button>
              </div>
            )}
            <div className="min-h-0 flex-1">
              <PodgladPliku
                key={`${plik.id}:${wersja ?? ""}`}
                zrodlo={{ rodzaj: "plikiRozmow", kontekst: plik.id }}
                sciezka={plik.id}
                nazwa={nazwa}
                mime={plik.mime}
                naZamknij={naZamknij}
              />
            </div>
          </>
        )}
      </div>
    </div>
  );
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
