// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-web/src/components/file-card.tsx
// Responsibility:   Implements file-card.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
// Karta pliku: miniatura, nazwa, rozmiar, podgląd i pobieranie.

import { useState, type MouseEvent } from "react";
import { downloadUrl, thumbnailUrl, type FileInfo } from "../api";
import { formatSize } from "../run-state";
import { FolderIcon } from "../ui/icons";
import { useOtwieraniePaneli, zawartoscPlikuRozmowy } from "../shell/panels/context-panels";
import { DownloadIcon, EyeIcon, FileIcon } from "./icons";
import { rozpoznajTyp } from "./preview/sources";

const THUMBNAIL = /^(image\/(jpeg|png|webp|gif|tiff|bmp)|application\/pdf)/;

/** Od tej szerokości okna plik otwiera się w panelu obok rozmowy (poniżej – okno nakładkowe). */
export const SZEROKOSC_PANELU_PLIKU = 1024;

/** Adres modułu Pliki z zaznaczonym plikiem (parametr `plik` = identyfikator pliku konta). */
export function adresWPlikach(file: FileInfo): string {
  return `/m/pliki?plik=${encodeURIComponent(file.id)}`;
}

/** Przejście w aplikacji bez przeładowania (App nasłuchuje `popstate`); z modyfikatorem – zwykły odsyłacz. */
function przejdzWAplikacji(zdarzenie: MouseEvent<HTMLAnchorElement>, adres: string) {
  if (zdarzenie.button !== 0 || zdarzenie.metaKey || zdarzenie.ctrlKey || zdarzenie.shiftKey || zdarzenie.altKey) return;
  zdarzenie.preventDefault();
  window.history.pushState(null, "", adres);
  window.dispatchEvent(new PopStateEvent("popstate"));
}

/** Podgląd mają typy rozpoznane przez wspólny podgląd plików; SVG tylko do pobrania (aktywna treść). */
export function canPreview(file: FileInfo): boolean {
  if (file.mime === "image/svg+xml" || file.name.toLowerCase().endsWith(".svg")) return false;
  return rozpoznajTyp(file.name, file.mime).rodzaj !== "inny";
}

function extension(name: string): string {
  const dot = name.lastIndexOf(".");
  return dot > 0 ? name.slice(dot + 1).toUpperCase().slice(0, 4) : "PLIK";
}

export function FileCard({
  file,
  onPreview,
  compact = false,
}: {
  file: FileInfo;
  onPreview: (file: FileInfo) => void;
  compact?: boolean;
}) {
  const [thumbnailFailed, setThumbnailFailed] = useState(false);
  const showThumbnail = THUMBNAIL.test(file.mime) && !thumbnailFailed;
  const panele = useOtwieraniePaneli();
  const preview = () => {
    if (panele && window.innerWidth >= SZEROKOSC_PANELU_PLIKU) panele.otworzObok(zawartoscPlikuRozmowy(file));
    else onPreview(file);
  };
  const open = () => (canPreview(file) ? preview() : window.open(downloadUrl(file), "_blank"));
  return (
    <div
      className={`group flex min-w-0 items-center gap-2.5 rounded-xl border border-line bg-app p-1.5 pr-1 ${
        compact ? "max-w-[260px]" : ""
      }`}
    >
      <button
        type="button"
        className="grid size-11 shrink-0 place-items-center overflow-hidden rounded-lg bg-raised text-muted"
        onClick={open}
        title={canPreview(file) ? "Podgląd" : "Pobierz"}
      >
        {showThumbnail ? (
          <img
            src={thumbnailUrl(file)}
            alt=""
            loading="lazy"
            className="size-full object-cover"
            onError={() => setThumbnailFailed(true)}
          />
        ) : (
          <span className="flex flex-col items-center text-[10px] leading-tight font-semibold">
            <FileIcon size={16} />
            {extension(file.name)}
          </span>
        )}
      </button>
      <button type="button" className="flex min-w-0 flex-1 flex-col text-left" onClick={open}>
        <span className="truncate text-sm font-medium" title={file.name}>
          {file.name}
        </span>
        <span className="text-xs whitespace-nowrap text-muted">{formatSize(file.size)}</span>
      </button>
      <div className="flex shrink-0">
        {canPreview(file) && !compact && (
          <button type="button" className="icon-btn size-8" onClick={preview} aria-label="Podgląd">
            <EyeIcon size={17} />
          </button>
        )}
        {!compact && (
          <a
            className="icon-btn size-8"
            href={adresWPlikach(file)}
            aria-label="Pokaż w Plikach"
            title="Pokaż w Plikach"
            onClick={(zdarzenie) => przejdzWAplikacji(zdarzenie, adresWPlikach(file))}
          >
            <FolderIcon size={17} />
          </a>
        )}
        <a className="icon-btn size-8" href={downloadUrl(file)} download={file.name} aria-label="Pobierz">
          <DownloadIcon size={17} />
        </a>
      </div>
    </div>
  );
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
