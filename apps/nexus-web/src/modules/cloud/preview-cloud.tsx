// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-web/src/modules/cloud/preview-cloud.tsx
// Responsibility:   Implements preview-cloud.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
// Podgląd pliku z Chmury na wspólnym `PodgladPliku`: HTML, Markdown, PDF, SVG, obrazy, tekst i kod, JSON,
// audio i wideo, z edycją tekstu (nadpisanie z If-Match) i edytorem obrazów PNG/JPEG.
// Nakładka wypełnia moduł (a nie okno przeglądarki), więc działa tak samo samodzielnie i w panelu.

import { lazy, Suspense, useCallback, useEffect, useRef, useState, type ReactNode, type RefObject } from "react";
import { PodgladPliku } from "../../components/preview/preview-file";
import { rozpoznajTyp } from "../../components/preview/sources";
import { Button } from "../../ui";
import { useOknoModalne } from "../../ui/use-window-modal";
import { Loading, useConfirm } from "../_office/ui";
import type { CloudEntry } from "./api";
import { czyObrazEdytowalny } from "./editing-image-cloud";

const EdycjaObrazuChmury = lazy(() => import("./editing-image-cloud"));

/** Czy plik ma podgląd w aplikacji; pozostałe pliki po otwarciu są pobierane. */
export function maPodglad(entry: Pick<CloudEntry, "type" | "name" | "mime">): boolean {
  return entry.type === "file" && rozpoznajTyp(entry.name, entry.mime ?? "").rodzaj !== "inny";
}

/** Element, do którego Tab może wejść; ukryte i wyłączone są pomijane. */
const OGNISKOWALNE = 'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

export function PodgladChmury({
  entry,
  startEdycja = false,
  onClose,
  onChanged,
}: {
  entry: CloudEntry;
  /** Od razu otwiera edytor obrazu (działanie „Edytuj obraz” z menu). */
  startEdycja?: boolean;
  onClose: () => void;
  /** Plik w chmurze się zmienił (zapis tekstu albo obrazu) – lista wymaga odświeżenia. */
  onChanged: () => void;
}) {
  const [edytujObraz, setEdytujObraz] = useState(startEdycja && czyObrazEdytowalny(entry));
  return edytujObraz ? (
    <NakladkaEdytora entry={entry} onChanged={onChanged} onClose={() => setEdytujObraz(false)} />
  ) : (
    <NakladkaPodgladu entry={entry} onClose={onClose} onChanged={onChanged} onEdytuj={() => setEdytujObraz(true)} />
  );
}

/** Tło i ramka nakładki: wypełnia moduł, więc działa samodzielnie i w panelu. */
function Ramka({
  children,
  etykieta,
  nakladka,
  onTlo,
}: {
  children: ReactNode;
  /** Etykieta okna; bez niej ramka jest zwykłym kontenerem (edytor obrazu sam jest oknem). */
  etykieta?: string;
  nakladka: RefObject<HTMLDivElement | null>;
  onTlo: () => void;
}) {
  return (
    <div
      className="absolute inset-0 z-40 flex bg-app @3xl:bg-black/60 @3xl:p-4"
      onMouseDown={(event) => event.target === event.currentTarget && onTlo()}
    >
      <div
        ref={nakladka}
        tabIndex={-1}
        role={etykieta ? "dialog" : undefined}
        aria-modal={etykieta ? true : undefined}
        aria-label={etykieta}
        className="mx-auto flex size-full min-h-0 max-w-6xl flex-col overflow-hidden bg-app @3xl:rounded-2xl @3xl:border @3xl:border-line @3xl:shadow-2xl"
      >
        {children}
      </div>
    </div>
  );
}

function NakladkaPodgladu({
  entry,
  onClose,
  onChanged,
  onEdytuj,
}: {
  entry: CloudEntry;
  onClose: () => void;
  onChanged: () => void;
  onEdytuj: () => void;
}) {
  const nakladka = useRef<HTMLDivElement>(null);
  const [zmieniony, setZmieniony] = useState(false);
  const [confirm, confirmDialog] = useConfirm();

  const zamknij = useCallback(async () => {
    if (zmieniony) {
      const ok = await confirm({
        title: "Zamknąć bez zapisywania?",
        message: <>Plik <strong>{entry.name}</strong> ma niezapisane zmiany. Zamknięcie je odrzuci.</>,
        confirmLabel: "Zamknij bez zapisywania",
        danger: true,
      });
      if (!ok) return;
    }
    onClose();
  }, [zmieniony, confirm, entry.name, onClose]);
  useOknoModalne(nakladka, () => void zamknij());

  const byloZmian = useRef(false);
  const naZmiany = useCallback(
    (nowy: boolean) => {
      // Zmiana „niezapisane → zapisane” odświeża listę (rozmiar i data pliku).
      if (byloZmian.current && !nowy) onChanged();
      byloZmian.current = nowy;
      setZmieniony(nowy);
    },
    [onChanged],
  );

  return (
    <Ramka etykieta={`Podgląd: ${entry.name}`} nakladka={nakladka} onTlo={() => void zamknij()}>
      {czyObrazEdytowalny(entry) && (
        <div className="flex items-center justify-end gap-2 border-b border-line px-3 py-1.5 @xl:justify-between">
          <p className="hidden min-w-0 truncate text-xs text-muted @xl:block">Przytnij, obróć albo popraw kolory tego obrazu.</p>
          <Button size="sm" className="pointer-coarse:min-h-11" onClick={onEdytuj}>
            Edytuj obraz
          </Button>
        </div>
      )}
      <div className="min-h-0 flex-1">
        <PodgladPliku
          zrodlo={{ rodzaj: "chmura", kontekst: entry.path }}
          sciezka={entry.path}
          nazwa={entry.name}
          mime={entry.mime ?? ""}
          // Przycisk „Zamknij” podglądu pyta o niezapisane zmiany.
          naZamknij={onClose}
          naZmiany={naZmiany}
        />
      </div>
      {confirmDialog}
    </Ramka>
  );
}

/**
 * Edytor obrazu w nakładce bez `useOknoModalne`: ten hook przechwytuje Esc na poziomie dokumentu i zamknąłby
 * całą nakładkę, zanim edytor zapyta o niezapisane zmiany. Tu Esc obsługuje sam edytor, a tabulację
 * zamyka pętla poniżej.
 */
function NakladkaEdytora({ entry, onClose, onChanged }: { entry: CloudEntry; onClose: () => void; onChanged: () => void }) {
  const nakladka = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const element = nakladka.current;
    if (!element) return;
    const poprzedni = document.activeElement as HTMLElement | null;
    const lista = () =>
      [...element.querySelectorAll<HTMLElement>(OGNISKOWALNE)].filter((el) => !el.closest("[hidden], [aria-hidden='true'], [inert]"));
    const naStart = window.setTimeout(() => (lista()[0] ?? element).focus(), 0);
    const naKlawisz = (zdarzenie: KeyboardEvent) => {
      if (zdarzenie.key !== "Tab") return;
      const elementy = lista();
      if (elementy.length === 0) {
        zdarzenie.preventDefault();
        return;
      }
      const skrajny = zdarzenie.shiftKey ? elementy[0] : elementy[elementy.length - 1];
      const cel = zdarzenie.shiftKey ? elementy[elementy.length - 1] : elementy[0];
      if (document.activeElement === skrajny || !element.contains(document.activeElement)) {
        zdarzenie.preventDefault();
        cel?.focus();
      }
    };
    element.addEventListener("keydown", naKlawisz);
    return () => {
      window.clearTimeout(naStart);
      element.removeEventListener("keydown", naKlawisz);
      if (poprzedni?.isConnected) poprzedni.focus();
    };
  }, []);

  return (
    <Ramka nakladka={nakladka} onTlo={() => undefined}>
      <Suspense fallback={<Loading />}>
        <EdycjaObrazuChmury entry={entry} naZapisano={onChanged} naZamknij={onClose} />
      </Suspense>
    </Ramka>
  );
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
