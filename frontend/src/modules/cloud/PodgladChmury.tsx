// Podgląd pliku z Chmury na wspólnym `PodgladPliku`: HTML, Markdown, PDF, SVG, obrazy, tekst i kod, JSON,
// audio i wideo, z edycją tekstu (nadpisanie z If-Match) i edytorem obrazów PNG/JPEG.
// Nakładka wypełnia moduł (a nie okno przeglądarki), więc działa tak samo samodzielnie i w panelu.

import { lazy, Suspense, useCallback, useRef, useState } from "react";
import { PodgladPliku } from "../../components/podglad/PodgladPliku";
import { rozpoznajTyp } from "../../components/podglad/zrodla";
import { Button } from "../../ui";
import { useOknoModalne } from "../../ui/useOknoModalne";
import { Loading, useConfirm } from "../_biuro/ui";
import type { CloudEntry } from "./api";
import { czyObrazEdytowalny } from "./EdycjaObrazuChmury";

const EdycjaObrazuChmury = lazy(() => import("./EdycjaObrazuChmury"));

/** Czy plik ma podgląd w aplikacji; pozostałe pliki po otwarciu są pobierane. */
export function maPodglad(entry: Pick<CloudEntry, "type" | "name" | "mime">): boolean {
  return entry.type === "file" && rozpoznajTyp(entry.name, entry.mime ?? "").rodzaj !== "inny";
}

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
  const nakladka = useRef<HTMLDivElement>(null);
  const [zmieniony, setZmieniony] = useState(false);
  const [edytujObraz, setEdytujObraz] = useState(startEdycja && czyObrazEdytowalny(entry));
  const [wersja, setWersja] = useState(0);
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
    <div
      className="absolute inset-0 z-40 flex bg-app @3xl:bg-black/60 @3xl:p-4"
      onMouseDown={(event) => event.target === event.currentTarget && void zamknij()}
    >
      <div
        ref={nakladka}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-label={`Podgląd: ${entry.name}`}
        className="mx-auto flex size-full min-h-0 max-w-6xl flex-col overflow-hidden bg-app @3xl:rounded-2xl @3xl:border @3xl:border-line @3xl:shadow-2xl"
      >
        {edytujObraz ? (
          <Suspense fallback={<Loading />}>
            <EdycjaObrazuChmury
              entry={entry}
              naZapisano={onChanged}
              naZamknij={() => {
                setEdytujObraz(false);
                setWersja((numer) => numer + 1);
              }}
            />
          </Suspense>
        ) : (
          <>
            {czyObrazEdytowalny(entry) && (
              <div className="flex items-center justify-end gap-2 border-b border-line px-3 py-1.5 @xl:justify-between">
                <p className="hidden min-w-0 truncate text-xs text-muted @xl:block">Przytnij, obróć albo popraw kolory tego obrazu.</p>
                <Button size="sm" onClick={() => setEdytujObraz(true)}>
                  Edytuj obraz
                </Button>
              </div>
            )}
            <div className="min-h-0 flex-1">
              <PodgladPliku
                key={wersja}
                zrodlo={{ rodzaj: "chmura", kontekst: entry.path }}
                sciezka={entry.path}
                nazwa={entry.name}
                mime={entry.mime ?? ""}
                // Przycisk „Zamknij” podglądu pyta o niezapisane zmiany.
                naZamknij={onClose}
                naZmiany={naZmiany}
              />
            </div>
          </>
        )}
      </div>
      {confirmDialog}
    </div>
  );
}
