// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-web/src/components/window-preview.tsx
// Responsibility:   Implements window-preview.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
// Okno nakładkowe z podglądem pliku rozmowy: telefon i miejsca poza oknem roboczym
// (w oknie roboczym od 1024 px plik otwiera się w panelu obok rozmowy).

import { useRef, useState } from "react";
import type { FileInfo } from "../api";
import { useOknoModalne } from "../ui/use-window-modal";
import { PodgladPliku } from "./preview/preview-file";

export interface OknoPodgladuProps {
  file: FileInfo;
  onClose: () => void;
  /** Dołączenie fragmentu pliku do pola wiadomości (gdy host ma taką rozmowę). */
  onAttachToChat?: (tekst: string) => void;
}

export function OknoPodgladu({ file, onClose, onAttachToChat }: OknoPodgladuProps) {
  const nakladka = useRef<HTMLDivElement>(null);
  const [zmieniony, setZmieniony] = useState(false);
  // Esc i kliknięcie w tło nie gubią niezapisanych zmian; zamknięcie przyciskiem pyta o nie.
  const zamknij = () => {
    if (!zmieniony) onClose();
  };
  useOknoModalne(nakladka, zamknij);

  return (
    <div
      ref={nakladka}
      tabIndex={-1}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-0 backdrop-blur-sm md:p-6"
      role="dialog"
      aria-modal="true"
      aria-label={file.name}
      onClick={zamknij}
    >
      <div
        className="safe-top flex size-full flex-col overflow-hidden bg-app shadow-2xl md:h-[90vh] md:max-w-5xl md:rounded-2xl"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="safe-bottom min-h-0 flex-1">
          <PodgladPliku
            zrodlo={{ rodzaj: "plikiRozmow", kontekst: file.id }}
            sciezka={file.name}
            nazwa={file.name}
            mime={file.mime}
            naZamknij={onClose}
            naZmiany={setZmieniony}
            naDolaczDoRozmowy={onAttachToChat ? (tekst) => onAttachToChat(tekst) : undefined}
          />
        </div>
      </div>
    </div>
  );
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
