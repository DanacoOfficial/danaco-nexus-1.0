// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-web/src/modules/_office/ui.tsx
// Responsibility:   Implements ui.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
// Wspólne elementy interfejsu modułów biura: okno dialogowe, potwierdzenie, komunikaty, pusty stan.

import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { CloseIcon } from "../../components/icons";
import { BrakKredytow } from "../../payments/missing-credits";
import { czyBrakSrodkow } from "../../payments/missing-funds";
import { Button, Input } from "../../ui";
import { useOknoModalne } from "../../ui/use-window-modal";

export function Modal({
  title,
  onClose,
  children,
  footer,
  wide = false,
}: {
  title: string;
  onClose: () => void;
  children: ReactNode;
  footer?: ReactNode;
  wide?: boolean;
}) {
  const panel = useRef<HTMLDivElement>(null);
  // Esc, uwięzienie tabulacji w oknie i powrót fokusu do wyzwalacza.
  useOknoModalne(panel, onClose);
  // Pierwsze pole formularza jest lepszym celem niż przycisk zamknięcia, więc fokus
  // ustawiony przez hook przesuwa się tutaj (ten efekt działa po tamtym).
  useEffect(() => {
    panel.current?.querySelector<HTMLElement>("input, textarea, select, button[data-autofocus]")?.focus();
  }, []);

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/60 backdrop-blur-sm sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label={title}
      onMouseDown={(event) => event.target === event.currentTarget && onClose()}
    >
      <div
        ref={panel}
        tabIndex={-1}
        className={`safe-bottom flex max-h-[92dvh] w-full animate-rise flex-col overflow-hidden rounded-t-2xl border border-line bg-app shadow-2xl sm:rounded-2xl ${
          wide ? "sm:max-w-2xl" : "sm:max-w-md"
        }`}
      >
        <div className="flex items-center gap-2 border-b border-line px-4 py-3">
          <h2 className="min-w-0 flex-1 truncate text-[15px] font-semibold">{title}</h2>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Zamknij">
            <CloseIcon />
          </button>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto px-4 py-4">{children}</div>
        {footer && <div className="flex flex-wrap justify-end gap-2 border-t border-line px-4 py-3">{footer}</div>}
      </div>
    </div>
  );
}

/** Klasy przycisku identyczne z `ui/button` w rozmiarze `md` (36 px, promień `md`, pismo 14 px).
 *
 * Nowy kod używa komponentu `<Button>`. Te klasy zostały dla miejsc, które nie mogą go użyć
 * (np. odsyłacz `<a>` wyglądający jak przycisk) i dla modułów jeszcze niemigrowanych – dzięki
 * nim cała aplikacja ma dwa warianty przycisku głównego (`sm` i `md`), a nie jedenaście.
 */
const PRZYCISK =
  "ui-kontrolka ui-przejscie ui-nacisk inline-flex h-(--control-md) shrink-0 items-center justify-center gap-(--space-2) rounded-md px-(--space-4) text-(length:--font-size-sm) font-medium disabled:opacity-50";

export const buttonClass = {
  primary: `${PRZYCISK} bg-accent-fill text-on-accent shadow-soft hover:bg-accent-fill-hover`,
  secondary: `${PRZYCISK} border border-line-strong bg-raised text-fg shadow-soft hover:bg-hover`,
  // Wypełnienie „danger-fill”, nie „danger”: biel na barwie tekstowej błędu w motywie
  // ciemnym daje 2,58:1 zamiast wymaganych 4,5:1 (DESIGN_SYSTEM, sekcja „Tabela kontrastów”).
  danger: `${PRZYCISK} bg-danger-fill text-on-accent shadow-soft hover:bg-danger-fill-hover`,
  ghost: `${PRZYCISK} text-muted hover:bg-hover hover:text-fg`,
};

export const inputClass =
  "w-full rounded-xl border border-line bg-raised px-3 py-2 text-sm text-fg outline-none transition-colors placeholder:text-muted focus:border-accent";

export function Field({ label, children, hint }: { label: string; children: ReactNode; hint?: string }) {
  return (
    <label className="block space-y-1.5">
      <span className="block text-xs font-medium text-muted">{label}</span>
      {children}
      {hint && <span className="block text-xs text-muted">{hint}</span>}
    </label>
  );
}

export function ErrorBanner({ message, onClose }: { message: string; onClose?: () => void }) {
  if (!message) return null;
  if (czyBrakSrodkow(message)) return <BrakKredytow komunikat={message} onZamknij={onClose} />;
  return (
    <div
      role="alert"
      className="flex items-start gap-2 rounded-xl border border-danger/40 bg-danger-soft px-3 py-2.5 text-sm text-danger"
    >
      <span className="min-w-0 flex-1">{message}</span>
      {onClose && (
        <button type="button" className="shrink-0 opacity-70 hover:opacity-100" onClick={onClose} aria-label="Ukryj">
          <CloseIcon size={16} />
        </button>
      )}
    </div>
  );
}

/** Pusty stan modułu.
 *
 * Treść ma własne ograniczenie szerokości, bo wiersz przez cały ekran czyta się źle.
 * Stałe `max-w-sm` (384 px) było jednak za ciasne na wszystko poza jednym zdaniem:
 * w Poczcie mieścił się pod nim opis łamany na cztery wiersze, a lista czterech rzeczy,
 * które Nexus zrobi ze skrzynką, ściskała się w dwie wąskie kolumny pośrodku pustego
 * ekranu — moduł wyglądał na niedokończony. Domyślna szerokość jest więc na jeden
 * akapit, a stan z bogatszą treścią podaje własną.
 */
export function EmptyState({
  icon,
  title,
  children,
  szerokosc = "max-w-md",
  poziom = 3,
}: {
  icon: ReactNode;
  title: string;
  children?: ReactNode;
  szerokosc?: string;
  /** Poziom nagłówka: 3 wewnątrz sekcji z własnym `h2`, 2 gdy pustostan idzie wprost
   *  pod tytułem modułu. Bez tego czytnik ekranu słyszał skok z jedynki na trójkę. */
  poziom?: 2 | 3;
}) {
  const Naglowek = poziom === 2 ? "h2" : "h3";
  return (
    <div className="flex flex-col items-center justify-center px-6 py-14 text-center">
      <div className="mb-4 grid size-14 place-items-center rounded-2xl bg-raised text-muted">{icon}</div>
      <Naglowek className="text-base font-semibold">{title}</Naglowek>
      {children && <div className={`mt-1.5 w-full ${szerokosc} text-sm text-muted`}>{children}</div>}
    </div>
  );
}

export function Loading({ label = "Wczytywanie…" }: { label?: string }) {
  return (
    <div className="flex items-center justify-center gap-2 py-10 text-sm text-muted">
      <span className="spinner" /> {label}
    </div>
  );
}

interface ConfirmRequest {
  title: string;
  message: ReactNode;
  confirmLabel: string;
  danger?: boolean;
  resolve: (value: boolean) => void;
}

/** Okno potwierdzenia jako obietnica: `if (await confirm({...})) …`. */
export function useConfirm(): [
  (options: Omit<ConfirmRequest, "resolve">) => Promise<boolean>,
  ReactNode,
] {
  const [request, setRequest] = useState<ConfirmRequest | null>(null);
  const ask = useCallback(
    (options: Omit<ConfirmRequest, "resolve">) =>
      new Promise<boolean>((resolve) => setRequest({ ...options, resolve })),
    [],
  );
  const finish = (value: boolean) => {
    request?.resolve(value);
    setRequest(null);
  };
  const dialog = request ? (
    <Modal
      title={request.title}
      onClose={() => finish(false)}
      footer={
        <>
          <Button variant="secondary" onClick={() => finish(false)}>
            Anuluj
          </Button>
          <Button
            variant={request.danger ? "destructive" : "primary"}
            data-autofocus
            onClick={() => finish(true)}
          >
            {request.confirmLabel}
          </Button>
        </>
      }
    >
      <div className="text-sm leading-relaxed">{request.message}</div>
    </Modal>
  ) : null;
  return [ask, dialog];
}

interface PytanieOpcje {
  /** Tytuł okna, na przykład „Nowy katalog”. */
  tytul: string;
  /** Etykieta pola tekstowego, na przykład „Nazwa katalogu”. */
  etykieta: string;
  /** Wartość początkowa pola (na przykład dotychczasowa nazwa przy zmianie nazwy). */
  wartosc?: string;
  /** Zdanie pod polem. */
  opis?: string;
  /** Napis na przycisku zatwierdzającym; domyślnie „Zapisz”. */
  potwierdz?: string;
  /** Puste pole jest dozwolone (na przykład opcjonalny opis wersji); domyślnie nie. */
  dozwolonePuste?: boolean;
  /** Maksymalna długość wpisu; domyślnie 200 znaków. */
  maxDlugosc?: number;
  /** Walidacja wpisu (po obcięciu spacji): tekst błędu albo `null`, gdy wpis jest poprawny. */
  waliduj?: (wartosc: string) => string | null;
}

interface PytanieZadanie extends PytanieOpcje {
  resolve: (value: string | null) => void;
}

function PytanieOkno({ pytanie, koniec }: { pytanie: PytanieZadanie; koniec: (wartosc: string | null) => void }) {
  const [wartosc, setWartosc] = useState(pytanie.wartosc ?? "");
  const [blad, setBlad] = useState("");
  const zatwierdz = () => {
    const wpis = wartosc.trim();
    if (!wpis && !pytanie.dozwolonePuste) {
      setBlad("Wpisz wartość.");
      return;
    }
    const uwaga = wpis || !pytanie.dozwolonePuste ? pytanie.waliduj?.(wpis) : null;
    if (uwaga) {
      setBlad(uwaga);
      return;
    }
    koniec(wpis);
  };
  return (
    <Modal
      title={pytanie.tytul}
      onClose={() => koniec(null)}
      footer={
        <>
          <Button variant="secondary" onClick={() => koniec(null)}>
            Anuluj
          </Button>
          <Button variant="primary" onClick={zatwierdz}>
            {pytanie.potwierdz ?? "Zapisz"}
          </Button>
        </>
      }
    >
      <form
        onSubmit={(zdarzenie) => {
          zdarzenie.preventDefault();
          zatwierdz();
        }}
      >
        <Input
          label={pytanie.etykieta}
          value={wartosc}
          description={pytanie.opis}
          error={blad || undefined}
          maxLength={pytanie.maxDlugosc ?? 200}
          onChange={(nowa) => {
            setWartosc(nowa);
            setBlad("");
          }}
        />
      </form>
    </Modal>
  );
}

/** Okno z polem tekstowym i walidacją jako obietnica: zamiast `window.prompt`.
 *
 * `const nazwa = await zapytaj({ tytul: "Nowy katalog", etykieta: "Nazwa katalogu" }); if (nazwa === null) return;`
 * Anulowanie (przycisk, Esc, zasłona) daje `null`; zatwierdzony wpis jest obcięty ze spacji.
 * Okno pokazuje komunikat walidacji pod polem i nie zamyka się, dopóki wpis jest niepoprawny.
 */
export function useZapytaj(): [(opcje: PytanieOpcje) => Promise<string | null>, ReactNode] {
  const [pytanie, setPytanie] = useState<PytanieZadanie | null>(null);
  const zapytaj = useCallback(
    (opcje: PytanieOpcje) => new Promise<string | null>((resolve) => setPytanie({ ...opcje, resolve })),
    [],
  );
  const koniec = (wartosc: string | null) => {
    pytanie?.resolve(wartosc);
    setPytanie(null);
  };
  return [zapytaj, pytanie ? <PytanieOkno key={pytanie.tytul} pytanie={pytanie} koniec={koniec} /> : null];
}

/** Krótki komunikat u dołu ekranu (znika po kilku sekundach). */
export function useToast(): [(text: string) => void, ReactNode] {
  const [text, setText] = useState("");
  useEffect(() => {
    if (!text) return;
    const timer = window.setTimeout(() => setText(""), 3500);
    return () => window.clearTimeout(timer);
  }, [text]);
  const node = text ? (
    <div
      role="status"
      className="safe-bottom pointer-events-none fixed inset-x-0 bottom-4 z-[60] flex justify-center px-4"
    >
      <div className="animate-rise rounded-xl bg-fg px-4 py-2.5 text-sm text-app shadow-lg">{text}</div>
    </div>
  ) : null;
  return [setText, node];
}

/** Kopiuje tekst do schowka (z zapasową metodą dla starszych przeglądarek). */
export async function copyText(text: string): Promise<void> {
  if (navigator.clipboard?.writeText) {
    await navigator.clipboard.writeText(text);
    return;
  }
  const area = document.createElement("textarea");
  area.value = text;
  document.body.appendChild(area);
  area.select();
  document.execCommand("copy");
  area.remove();
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
