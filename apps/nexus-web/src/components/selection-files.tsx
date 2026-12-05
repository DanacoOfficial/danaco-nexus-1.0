// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-web/src/components/selection-files.tsx
// Responsibility:   Implements selection-files.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
// Okno wyboru plików z Plików konta: wybrane pliki są dołączane do wiadomości przez identyfikator,
// bez ponownego wgrania.

import { useEffect, useState } from "react";
import type { FileInfo } from "../api";
import { describe } from "../modules/_office/http";
import { plikiApi, type PlikPrzestrzeni } from "../modules/files/api";
import { formatSize } from "../run-state";
import { Checkbox, Dialog, Input, SearchIcon, Skeleton } from "../ui";

export interface WyborPlikowProps {
  /** Pliki już dołączone do wiadomości – nie pokazują się drugi raz jako wybór. */
  wykluczone: string[];
  onClose: () => void;
  onChoose: (pliki: FileInfo[]) => void;
}

export function naFileInfo(plik: PlikPrzestrzeni): FileInfo {
  return { id: plik.id, name: plik.name, mime: plik.mime, size: plik.size, created_at: plik.created_at };
}

export function WyborPlikow({ wykluczone, onClose, onChoose }: WyborPlikowProps) {
  const [szukaj, setSzukaj] = useState("");
  const [pliki, setPliki] = useState<PlikPrzestrzeni[] | null>(null);
  const [blad, setBlad] = useState("");
  // Zaznaczenia zostają przy zmianie wyszukiwania, więc trzymane są całe wpisy, nie tylko identyfikatory.
  const [wybrane, setWybrane] = useState<Map<string, PlikPrzestrzeni>>(new Map());

  useEffect(() => {
    let aktualne = true;
    const opoznienie = window.setTimeout(
      () => {
        setBlad("");
        plikiApi
          .zawartosc({ q: szukaj.trim() || undefined })
          .then((wynik) => aktualne && setPliki(wynik.pliki))
          .catch((awaria) => {
            if (!aktualne) return;
            setPliki([]);
            setBlad(describe(awaria));
          });
      },
      szukaj ? 250 : 0,
    );
    return () => {
      aktualne = false;
      window.clearTimeout(opoznienie);
    };
  }, [szukaj]);

  const widoczne = (pliki ?? []).filter((plik) => !wykluczone.includes(plik.id));
  const przelacz = (plik: PlikPrzestrzeni, zaznaczony: boolean) =>
    setWybrane((biezace) => {
      const nowe = new Map(biezace);
      if (zaznaczony) nowe.set(plik.id, plik);
      else nowe.delete(plik.id);
      return nowe;
    });

  const potwierdz = () => {
    if (wybrane.size) onChoose([...wybrane.values()].map(naFileInfo));
    onClose();
  };

  return (
    <Dialog
      open
      onOpenChange={(otwarte) => !otwarte && onClose()}
      variant="form"
      title="Dodaj z Plików"
      description="Wybrany plik trafi do wiadomości bez ponownego wgrania."
      confirmLabel="Dodaj wybrane"
      onConfirm={potwierdz}
      footerHint={wybrane.size ? `Wybrano: ${wybrane.size}` : undefined}
    >
      <Input
        label="Szukaj plików"
        hideLabel
        type="search"
        placeholder="Szukaj plików"
        iconStart={<SearchIcon />}
        value={szukaj}
        onChange={setSzukaj}
        data-ui-autofokus=""
      />
      {blad && (
        <p role="alert" className="text-sm text-danger">
          {blad}
        </p>
      )}
      {pliki === null ? (
        <Skeleton />
      ) : widoczne.length === 0 && !blad ? (
        <p className="text-sm text-muted">{szukaj ? "Brak pasujących plików." : "Nie ma jeszcze plików w Plikach."}</p>
      ) : (
        <ul className="grid max-h-[50vh] gap-1 overflow-auto" aria-label="Pliki konta">
          {widoczne.map((plik) => (
            <li key={plik.id}>
              <Checkbox
                checked={wybrane.has(plik.id)}
                onChange={(zaznaczony) => przelacz(plik, zaznaczony)}
                label={
                  <span className="flex min-w-0 items-baseline gap-2">
                    <span className="truncate">{plik.tytul || plik.name}</span>
                    <span className="shrink-0 text-xs text-muted">{formatSize(plik.size)}</span>
                  </span>
                }
              />
            </li>
          ))}
        </ul>
      )}
    </Dialog>
  );
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
