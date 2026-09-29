// Wykorzystanie dostępu: pasek zamiast liczb i przedłużenie dostępu kwotą.
//
// Kredyt jest jednostką rozliczeniową między nami a dostawcą modelu, nie towarem dla
// użytkownika. Pokazywanie salda w sztukach zmuszałoby go do liczenia, ile „kosztuje”
// jedno zdanie, i robiłoby z rozmowy licznik taksówki. Dlatego widać wyłącznie pasek
// wykorzystania — tyle, żeby dało się ocenić wzrokiem, ile zostało.
//
// Z tego samego powodu nie kupuje się tu „kredytów”, tylko przedłużenie dostępu: wpisujesz
// kwotę, za jaką chcesz dalej pracować. Ile pracy z tego wyjdzie, przelicza serwer.
//
// Członek opłaconej grupy widzi wspólny zakres całej grupy i nie przedłuża go sam: robi to
// założyciel, a wpłata członka trafiłaby na jego konto, z którego w grupie nic nie schodzi.

import { useEffect, useState } from "react";
import { ApiError } from "../api";
import { kwota, platnosciApi, POWODY, wGrupie, zalozycielGrupy, type KredytyInfo } from "./api";

function data(iso: string): string {
  const kiedy = new Date(iso);
  return Number.isNaN(kiedy.getTime())
    ? ""
    : kiedy.toLocaleString("pl-PL", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
}

/** Barwa paska i komunikatu zależnie od tego, ile dostępu zostało. */
const BARWY: Record<KredytyInfo["stan"], { pasek: string; tekst: string }> = {
  w_porzadku: { pasek: "bg-accent-fill", tekst: "text-muted" },
  konczy_sie: { pasek: "bg-warning", tekst: "text-warning" },
  wyczerpany: { pasek: "bg-danger", tekst: "text-danger" },
};

const OPISY: Record<KredytyInfo["stan"], string> = {
  w_porzadku: "Dostęp w tym okresie rozliczeniowym.",
  konczy_sie: "Dostęp w tym okresie dobiega końca — warto go przedłużyć, zanim zadania staną.",
  wyczerpany: "Dostęp w tym okresie się wyczerpał. Nowe zadania ruszą po przedłużeniu.",
};

const OPISY_GRUPY: Record<KredytyInfo["stan"], string> = {
  w_porzadku: "Wspólny dostęp grupy w tym okresie rozliczeniowym.",
  konczy_sie: "Wspólny dostęp grupy w tym okresie dobiega końca.",
  wyczerpany: "Wspólny dostęp grupy w tym okresie się wyczerpał. Nowe zadania ruszą po przedłużeniu.",
};

/** Świeże konto: przydział startowy przychodzi z pierwszym zadaniem, pasek jest jeszcze pusty. */
const OPIS_STARTU = "Zacznij od pierwszego zadania — dostęp startowy włączy się przy pierwszym zleceniu.";

function Pasek({ stan }: { stan: KredytyInfo }) {
  const opisy = stan.grupa ? OPISY_GRUPY : OPISY;
  const opis = stan.start_dostepny ? OPIS_STARTU : opisy[stan.stan];
  const procent = Math.round(Math.min(1, Math.max(0, stan.zuzycie)) * 100);
  return (
    <div className="mt-4">
      <div
        className="h-2.5 w-full overflow-hidden rounded-full bg-hover"
        role="meter"
        aria-valuenow={procent}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-label="Wykorzystanie dostępu"
      >
        <div
          className={`h-full rounded-full transition-[width] duration-(--duration-slower) ${BARWY[stan.stan].pasek}`}
          style={{ width: `${procent}%` }}
        />
      </div>
      <p className={`mt-2 text-sm ${BARWY[stan.stan].tekst}`} role={stan.stan === "w_porzadku" ? undefined : "status"}>
        {opis}
      </p>
    </div>
  );
}

/** Wybór kwoty przedłużenia: wyłącznie kwoty z cennika (20, 50, 100, 150, 200 zł). */
function Przedluzenie({
  stan,
  zajety,
  onKup,
}: {
  stan: KredytyInfo;
  zajety: boolean;
  onKup: (kwotaGr: number) => void;
}) {
  const { kwoty_szybkie_gr, sprzedaz } = stan.doladowanie;

  if (!sprzedaz) {
    return (
      <p className="mt-6 text-sm text-muted">
        Przedłużenie dostępu będzie możliwe, gdy ruszy sprzedaż. Do tego czasu dostęp przychodzi
        wraz z planem.
      </p>
    );
  }

  return (
    <>
      <h3 className="mt-6 text-xs font-semibold tracking-[0.08em] text-subtle uppercase">
        Przedłuż dostęp
      </h3>
      <p className="mt-2 text-sm text-muted">Jedna płatność poza abonamentem. Wybierz kwotę.</p>
      <ul className="mt-3 flex flex-wrap gap-2">
        {kwoty_szybkie_gr.map((gr) => (
          <li key={gr}>
            <button
              type="button"
              disabled={zajety}
              onClick={() => onKup(gr)}
              className="ui-nacisk rounded-xl border border-line-control px-4 py-2.5 text-sm font-medium transition-colors hover:bg-hover disabled:opacity-60"
            >
              {kwota(gr)}
            </button>
          </li>
        ))}
      </ul>
    </>
  );
}

export function Kredyty() {
  const [stan, setStan] = useState<KredytyInfo | null>(null);
  const [zajety, setZajety] = useState(false);
  const [blad, setBlad] = useState("");
  const [bladZakupu, setBladZakupu] = useState("");

  useEffect(() => {
    platnosciApi
      .kredyty()
      .then(setStan)
      .catch((awaria) =>
        setBlad(awaria instanceof ApiError ? awaria.message : "Nie udało się pobrać stanu dostępu."),
      );
  }, []);

  const kup = async (kwotaGr: number) => {
    setZajety(true);
    setBladZakupu("");
    try {
      const { url } = await platnosciApi.doladowanie(kwotaGr);
      window.location.assign(url);
    } catch (awaria) {
      setBladZakupu(
        awaria instanceof ApiError ? awaria.message : "Nie udało się rozpocząć płatności.",
      );
      setZajety(false);
    }
  };

  if (blad) {
    return (
      <section className="rounded-2xl border border-line bg-raised p-5">
        <p role="alert" className="text-sm text-danger">
          {blad}
        </p>
      </section>
    );
  }
  if (!stan) {
    return (
      <section className="rounded-2xl border border-line bg-raised p-5">
        <p className="text-sm text-muted">Wczytywanie…</p>
      </section>
    );
  }

  return (
    <section aria-labelledby="kredyty-naglowek" className="rounded-2xl border border-line bg-raised p-5">
      <h2 id="kredyty-naglowek" className="font-heading text-base font-semibold text-fg">
        Wykorzystanie
      </h2>
      <p className="mt-1 text-sm text-muted">
        {stan.grupa
          ? `Zakres pracy jest wspólny dla całej grupy — pasek pokazuje, ile wykorzystali wszyscy ${wGrupie(stan.grupa)}.`
          : "Pasek pokazuje, ile pracy Nexusa wykorzystałeś w tym okresie."}{" "}
        Dłuższe zadania i narzędzia, które liczą dłużej, zużywają go szybciej.
      </p>

      <Pasek stan={stan} />
      {stan.grupa ? (
        <p className="mt-6 text-sm text-muted">
          Wspólny zakres pracy przedłuża założyciel {zalozycielGrupy(stan.grupa)} — dopóki jesteś
          w grupie, nie przedłużasz go sam.
        </p>
      ) : (
        <Przedluzenie stan={stan} zajety={zajety} onKup={(gr) => void kup(gr)} />
      )}

      {bladZakupu && (
        <p role="alert" className="mt-3 rounded-lg border border-danger/40 bg-danger-soft px-3.5 py-2.5 text-sm text-danger">
          {bladZakupu}
        </p>
      )}

      {stan.historia.length > 0 && (
        <>
          <h3 className="mt-6 text-xs font-semibold tracking-[0.08em] text-subtle uppercase">
            Ostatnie zdarzenia
          </h3>
          <ul className="mt-2 divide-y divide-line/60">
            {stan.historia.map((ruch, indeks) => (
              <li key={`${ruch.kiedy}-${indeks}`} className="py-2 text-sm">
                <span className="block truncate text-fg">{POWODY[ruch.powod] ?? (ruch.opis || ruch.powod)}</span>
                <span className="text-xs text-subtle">{data(ruch.kiedy)}</span>
              </li>
            ))}
          </ul>
        </>
      )}
    </section>
  );
}
