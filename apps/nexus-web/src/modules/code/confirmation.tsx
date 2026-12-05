// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-web/src/modules/code/confirmation.tsx
// Responsibility:   Implements confirmation.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
// Okna potwierdzenia i wpisania nazwy w module Kod – złożone z komponentów biblioteki ui
// (zamiast natywnych okien przeglądarki).

import { useEffect, useState, type ReactNode } from "react";
import { Dialog, Input } from "../../ui";

export function OknoPotwierdzenia({
  open,
  tytul,
  opis,
  etykieta,
  onPotwierdz,
  onZamknij,
}: {
  open: boolean;
  tytul: string;
  opis: ReactNode;
  etykieta: string;
  onPotwierdz: () => void | Promise<void>;
  onZamknij: () => void;
}) {
  return (
    <Dialog
      open={open}
      onOpenChange={(stan) => {
        if (!stan) onZamknij();
      }}
      variant="destructive"
      title={tytul}
      description={opis}
      confirmLabel={etykieta}
      onConfirm={async () => {
        await onPotwierdz();
        onZamknij();
      }}
    />
  );
}

/** Okno z jednym polem tekstowym i walidacją (nowy plik, zmiana nazwy). */
export function OknoNazwy({
  open,
  tytul,
  etykietaPola,
  poczatkowa = "",
  etykieta,
  waliduj,
  onPotwierdz,
  onZamknij,
}: {
  open: boolean;
  tytul: string;
  etykietaPola: string;
  poczatkowa?: string;
  etykieta: string;
  /** Zwraca komunikat błędu albo pusty tekst, gdy nazwa jest poprawna. */
  waliduj?: (nazwa: string) => string;
  onPotwierdz: (nazwa: string) => void | Promise<void>;
  onZamknij: () => void;
}) {
  const [nazwa, setNazwa] = useState(poczatkowa);
  const [blad, setBlad] = useState("");
  useEffect(() => {
    if (open) {
      setNazwa(poczatkowa);
      setBlad("");
    }
  }, [open, poczatkowa]);

  const zatwierdz = async () => {
    const czysta = nazwa.trim();
    const komunikat = !czysta ? "Podaj nazwę." : (waliduj?.(czysta) ?? "");
    if (komunikat) {
      setBlad(komunikat);
      return;
    }
    try {
      await onPotwierdz(czysta);
      onZamknij();
    } catch (powod) {
      setBlad(powod instanceof Error ? powod.message : String(powod));
    }
  };

  return (
    <Dialog
      open={open}
      onOpenChange={(stan) => {
        if (!stan) onZamknij();
      }}
      variant="form"
      title={tytul}
      confirmLabel={etykieta}
      onConfirm={zatwierdz}
    >
      <Input label={etykietaPola} value={nazwa} onChange={setNazwa} error={blad || undefined} autoComplete="off" data-ui-autofokus="" />
    </Dialog>
  );
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
