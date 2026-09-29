// Okna potwierdzenia i wpisania nazwy w module Kod – złożone z komponentów biblioteki ui
// (zamiast natywnych window.confirm i window.prompt).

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
