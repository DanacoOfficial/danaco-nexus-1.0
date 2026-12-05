// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-web/src/modules/_creative/ui.tsx
// Responsibility:   Implements ui.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
// Wspólne elementy interfejsu modułów twórczych: nagłówek, przełącznik, wybór pliku, komunikaty.

import { useRef, useState, type ReactNode } from "react";
import { uploadFile, type FileInfo } from "../../api";
import { CloseIcon } from "../../components/icons";
import { BrakKredytow } from "../../payments/missing-credits";
import { czyBrakSrodkow } from "../../payments/missing-funds";
import { buttonClass } from "../_office/ui";
import { UploadIcon } from "./icons";

// Odsyłacze `<a>` wyglądające jak przycisk (na przykład „Pobierz”) mają te same wymiary co `ui/button`.
export const buttonPrimary = buttonClass.primary;
export const buttonSecondary = buttonClass.secondary;
export const inputClass =
  "w-full rounded-xl border border-line bg-app px-3 py-2 text-sm outline-none transition-colors placeholder:text-muted focus:border-accent";
/** Pole wyboru w wierszu (szerokość według treści). */
export const selectInlineClass =
  "rounded-xl border border-line bg-app px-3 py-2 text-sm outline-none transition-colors focus:border-accent";
export const labelClass = "mb-1 block text-xs font-medium tracking-wide text-muted uppercase";

export function ModuleHeader({ title, subtitle, children }: { title: string; subtitle?: string; children?: ReactNode }) {
  return (
    <header className="safe-top flex flex-wrap items-center gap-3 border-b border-line/60 px-4 py-3 md:px-6">
      {/* Na telefonie podpis modułu przegrywał z przyciskami obok i urywał się w pół
        słowa („Nagranie: transkrypcja, n…”). Tytuł zostaje w jednym wierszu, a podpis
        schodzi pod spód na całą szerokość — tam ma miejsce, żeby się zmieścić. */}
      <div className="min-w-0 flex-1">
        <h1 className="truncate text-lg font-semibold tracking-tight">{title}</h1>
        {subtitle && <p className="hidden truncate text-sm text-muted sm:block">{subtitle}</p>}
      </div>
      {children}
      {subtitle && <p className="w-full text-sm text-muted sm:hidden">{subtitle}</p>}
    </header>
  );
}

export function Segmented<T extends string>({
  value,
  options,
  onChange,
  label,
  siatka = false,
}: {
  value: T;
  options: { value: T; label: string; icon?: ReactNode }[];
  onChange: (value: T) => void;
  label: string;
  /** Opcje w siatce dwóch kolumn (na przykład cztery narzędzia jako 2 × 2) zamiast jednego łamanego rzędu. */
  siatka?: boolean;
}) {
  return (
    <div
      role="radiogroup"
      aria-label={label}
      className={`gap-1 rounded-xl border border-line bg-raised/60 p-1 ${siatka ? "grid grid-cols-2" : "inline-flex flex-wrap"}`}
    >
      {options.map((option) => (
        <button
          key={option.value}
          type="button"
          role="radio"
          aria-checked={option.value === value}
          className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm transition-colors ${siatka ? "justify-center" : ""} ${
            option.value === value ? "bg-app font-medium text-fg shadow-sm" : "text-muted hover:text-fg"
          }`}
          onClick={() => onChange(option.value)}
        >
          {option.icon}
          {option.label}
        </button>
      ))}
    </div>
  );
}

export function ErrorBanner({ text, onClose }: { text: string; onClose: () => void }) {
  if (!text) return null;
  if (czyBrakSrodkow(text)) return <BrakKredytow komunikat={text} onZamknij={onClose} />;
  return (
    <div role="alert" className="flex items-start gap-2 rounded-xl border border-danger/40 bg-danger-soft px-3.5 py-2.5 text-sm text-danger">
      <span className="flex-1">{text}</span>
      <button type="button" className="shrink-0 opacity-70 hover:opacity-100" onClick={onClose} aria-label="Zamknij">
        <CloseIcon size={16} />
      </button>
    </div>
  );
}

/** Pole wyboru pliku (klik lub upuszczenie) z przesyłaniem na serwer i paskiem postępu. */
/** Pole na plik. W wersji pełnej ma własną wysokość: wcześniej był to pasek wysokości
 * stu kilkudziesięciu pikseli na środku pustego modułu, przez co ekran wyglądał na
 * niedokończony, a nie na „czekam na plik”. */
export function FileDrop({
  accept,
  hint,
  onUploaded,
  onError,
  compact = false,
  multiple = false,
}: {
  accept: string;
  hint: string;
  onUploaded: (file: FileInfo) => void;
  onError: (message: string) => void;
  compact?: boolean;
  /** Przyjmuje całą paczkę naraz – montaż filmu zaczyna się od kilkunastu zdjęć, nie od jednego. */
  multiple?: boolean;
}) {
  const input = useRef<HTMLInputElement>(null);
  const [progress, setProgress] = useState<number | null>(null);
  const [over, setOver] = useState(false);

  const upload = (wybrane: FileList | null | undefined) => {
    const lista = Array.from(wybrane ?? []).slice(0, multiple ? 40 : 1);
    if (!lista.length) return;
    setProgress(0);
    // Pliki idą po kolei, żeby kolejność ujęć odpowiadała kolejności wyboru.
    lista
      .reduce(
        (poprzedni, plik, numer) =>
          poprzedni.then(() =>
            uploadFile(plik, null, (ile) => setProgress((numer + ile) / lista.length))
              .promise.then(onUploaded)
              .then(() => undefined),
          ),
        Promise.resolve(),
      )
      .catch((failure: Error) => onError(failure.message))
      .finally(() => setProgress(null));
  };

  return (
    <div
      className={`relative flex flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed text-center transition-colors ${
        over ? "border-accent bg-accent-soft/60" : "border-line hover:border-line-strong"
      } ${compact ? "px-4 py-4" : "min-h-[min(44vh,380px)] px-6 py-10"}`}
      onDragOver={(event) => {
        event.preventDefault();
        setOver(true);
      }}
      onDragLeave={() => setOver(false)}
      onDrop={(event) => {
        event.preventDefault();
        setOver(false);
        upload(event.dataTransfer.files);
      }}
    >
      <UploadIcon size={compact ? 20 : 28} className="text-muted" />
      <p className="text-sm text-muted">{hint}</p>
      <button type="button" className={buttonSecondary} onClick={() => input.current?.click()} disabled={progress !== null}>
        {progress !== null ? `Przesyłanie… ${Math.round(progress * 100)}%` : multiple ? "Wybierz pliki" : "Wybierz plik"}
      </button>
      <input
        ref={input}
        type="file"
        accept={accept}
        multiple={multiple}
        className="hidden"
        aria-label={hint}
        onChange={(event) => {
          upload(event.target.files);
          event.target.value = "";
        }}
      />
      {progress !== null && (
        <div className="absolute inset-x-4 bottom-2 h-1 overflow-hidden rounded-full bg-line">
          <div className="h-full bg-accent-fill transition-all" style={{ width: `${Math.round(progress * 100)}%` }} />
        </div>
      )}
    </div>
  );
}

export function Spinner({ label }: { label: string }) {
  return (
    <span className="inline-flex items-center gap-2 text-sm text-muted" role="status">
      <span className="spinner" />
      {label}
    </span>
  );
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
