// Karty planów i kalkulator planu Grupa w sekcji cennika strony produktu.
//
// Kwoty, limity i dostępność zakupu biorą się wyłącznie z `GET /api/platnosci/cennik`
// (`landing/ceny.ts`); treść strony (`tresc.ts`, `PLANY`) mówi tylko, dla kogo jest plan
// i co z niego ma kupujący. Karta wyróżniona i kalkulator grupy niczego nie liczą „na oko”:
// koszt grupy to opłata za plan i cena miejsca razy liczba osób — dokładnie tak, jak kasa
// Stripe składa zamówienie w Nexus Home (`nexus_home/platnosci/uslugi.py`, `_pozycje_zakupu`).

import { useId, useState, type CSSProperties, type PointerEvent } from "react";

import { CheckIcon, ChevronIcon, SparkIcon } from "../components/icons";
import { ArrowRightIcon } from "../shell/icons";
import { kwota, opisPrzestrzeni, opisZakresuPracy, znanyLimitMb, type CennikPubliczny, type PlanInfo } from "../platnosci/api";
import { kaskada } from "../ruch";
import { useCennikPubliczny } from "./ceny";
import { obietnicaPrzelicznika, PLAN_JEDNOSTKI, planWedlugKodu, wierszePrzelicznika } from "./przelicznik";
import type { Plan } from "./tresc";
import { wezwanieDoPlanu } from "./wezwania";
import "./sekcje-dolne.css";

/** Plan wyróżniony na stronie: środkowy, dla osób pracujących z Nexusem codziennie. */
export const PLAN_POLECANY = "pro";

/** Najwięcej miejsc, jakie przyjmuje kasa (`MIEJSC_MAX` w `backend/nexus/platnosci/uslugi.py`).
 * Serwer nie podaje tej liczby w cenniku, więc suwak kalkulatora trzyma ją tutaj. */
export const MIEJSC_NAJWIECEJ = 20;

/** „1 osoba”, „3 osoby”, „5 osób”, „22 osoby” — liczebnik w polskiej odmianie. */
export function osoby(liczba: number): string {
  if (liczba === 1) return "1 osoba";
  const jednosci = liczba % 10;
  const setki = liczba % 100;
  const forma = jednosci >= 2 && jednosci <= 4 && (setki < 12 || setki > 14) ? "osoby" : "osób";
  return `${liczba} ${forma}`;
}

export interface KosztGrupy {
  /** Opłata za plan w groszach. */
  plan: number;
  /** Opłata za wszystkie miejsca w groszach. */
  miejsca: number;
  razem: number;
  /** Średnio na osobę, zaokrąglone do pełnego grosza. */
  naOsobe: number;
}

/** Miesięczny koszt planu z opłatą za miejsce dla `liczba` osób (razem z założycielem grupy). */
export function kosztGrupy(plan: PlanInfo, liczba: number): KosztGrupy {
  const zaPlan = plan.cena_miesiac_gr;
  const zaMiejsca = (plan.cena_miejsca_miesiac_gr ?? 0) * liczba;
  const razem = zaPlan + zaMiejsca;
  return { plan: zaPlan, miejsca: zaMiejsca, razem, naOsobe: Math.round(razem / Math.max(liczba, 1)) };
}

/** Czy plan ma cenę za miejsce, z której da się policzyć koszt grupy. */
export function maCeneMiejsca(plan: PlanInfo | undefined): plan is PlanInfo {
  return Boolean(plan?.oplata_za_miejsce && (plan.cena_miejsca_miesiac_gr ?? 0) > 0 && plan.cena_miesiac_gr > 0);
}

/** Światło pod kursorem: karta dostaje położenie wskaźnika jako zmienne CSS (`sekcje-dolne.css`). */
function sledzKursor(zdarzenie: PointerEvent<HTMLElement>) {
  const karta = zdarzenie.currentTarget;
  const obrys = karta.getBoundingClientRect();
  karta.style.setProperty("--kursor-x", `${zdarzenie.clientX - obrys.left}px`);
  karta.style.setProperty("--kursor-y", `${zdarzenie.clientY - obrys.top}px`);
}

/** Znak planu: jedna osoba, osoba z błyskiem pracy, grupa osób. */
function IkonaPlanu({ kod }: { kod: string }) {
  const wspolne = {
    width: 26,
    height: 26,
    viewBox: "0 0 24 24",
    fill: "none",
    stroke: "currentColor",
    strokeWidth: 1.7,
    strokeLinecap: "round" as const,
    strokeLinejoin: "round" as const,
    "aria-hidden": true,
  };
  if (kod === "zespol") {
    return (
      <svg {...wspolne}>
        <circle cx="9" cy="8" r="3.2" />
        <path d="M3 19.5c.6-3.3 3-5.3 6-5.3s5.4 2 6 5.3" />
        <circle cx="16.8" cy="9" r="2.6" />
        <path d="M16.2 14.3c2.6-.2 4.4 1.5 4.9 4.4" />
      </svg>
    );
  }
  if (kod === "pro") {
    return (
      <svg {...wspolne}>
        <circle cx="10" cy="8" r="3.4" />
        <path d="M3.5 19.5c.7-3.4 3.2-5.4 6.5-5.4 1.2 0 2.3.3 3.2.8" />
        <path d="M18.5 12.5l-2.6 3.8h3.2l-2.6 3.9" />
      </svg>
    );
  }
  return (
    <svg {...wspolne}>
      <circle cx="12" cy="8" r="3.6" />
      <path d="M5 19.5c.8-3.6 3.6-5.6 7-5.6s6.2 2 7 5.6" />
    </svg>
  );
}

/** Barwa kafla z ikoną — trzy plany, trzy odcienie marki. */
const BARWA_PLANU: Record<string, string> = {
  osobisty: "var(--color-brand-apricot)",
  pro: "var(--color-brand-iris)",
  zespol: "var(--color-brand-sky)",
};

export function KartaPlanu({
  plan,
  zywy,
  waluta,
  sprzedaz,
  adres,
  indeks,
  widoczne,
}: {
  plan: Plan;
  zywy: PlanInfo | undefined;
  waluta: string | undefined;
  sprzedaz: boolean;
  adres: string;
  indeks: number;
  widoczne: boolean;
}) {
  const polecany = plan.kod === PLAN_POLECANY;
  // Plan Osobisty jest jednostką krotności zakresu („5 razy więcej pracy”); bierzemy go z tego
  // samego cennika co sekcja, więc karta nie potrzebuje od rodzica dodatkowego argumentu.
  const jednostka = planWedlugKodu(useCennikPubliczny(), PLAN_JEDNOSTKI);
  const doKupienia = sprzedaz && Boolean(zywy?.do_kupienia.miesiac);
  const czynny = doKupienia || plan.dostepny;
  // Znacznik z treści strony jest wartością zastępczą na czas, gdy serwer milczy.
  // Kiedy plan da się kupić, „Wkrótce” z pliku byłoby po prostu nieprawdą.
  const znacznik = zywy?.znacznik || (doKupienia ? "Dostępny" : plan.znacznik);
  // Wezwanie opisuje skutek: plan z okresem próbnym (według serwera) otwiera próbę, pozostałe – wybór planu.
  const etykieta = doKupienia && zywy ? wezwanieDoPlanu(plan.nazwa, zywy.okres_probny_dni) : plan.przycisk;
  const cena = zywy && zywy.cena_miesiac_gr > 0 ? zywy.cena_miesiac_gr : 0;
  const grupa = maCeneMiejsca(zywy) ? zywy : undefined;
  const przyklad = grupa ? (grupa.miejsca_min ?? 2) + 1 : 0;

  return (
    <div
      className={`ui-ujawnij relative ${polecany ? "z-10 lg:-my-5" : ""}`}
      data-widoczny={widoczne ? "true" : "false"}
      style={kaskada(polecany ? 0 : indeks + 1)}
    >
      {polecany && <div aria-hidden="true" className="plan-poswiata" />}
      <article
        onPointerMove={sledzKursor}
        className={`landing-karta karta-planu group/karta flex h-full flex-col p-7 md:p-8 ${
          polecany ? "karta-planu--polecana lg:py-12" : ""
        }`}
        style={{ "--barwa-planu": BARWA_PLANU[plan.kod] ?? BARWA_PLANU.pro } as CSSProperties}
      >
        {polecany && (
          <p className="plan-znacznik-polecany absolute -top-3.5 left-1/2 inline-flex -translate-x-1/2 items-center gap-1.5 rounded-full px-3.5 py-1 text-xs font-semibold whitespace-nowrap text-white">
            <span className="plan-znacznik-iskra inline-flex" aria-hidden="true">
              <SparkIcon size={13} />
            </span>
            Polecany
          </p>
        )}
        <div className="flex items-start justify-between gap-4">
          <span className="plan-ikona grid size-12 shrink-0 place-items-center rounded-2xl">
            <IkonaPlanu kod={plan.kod} />
          </span>
          <span
            className={`rounded-full px-2.5 py-1 text-xs font-medium ${
              czynny ? "bg-success-soft text-success" : "bg-hover text-muted"
            }`}
          >
            {znacznik}
          </span>
        </div>
        <h3 className="mt-5 font-heading text-2xl font-bold tracking-tight">{plan.nazwa}</h3>
        <p className="mt-2 min-h-[4.5em] text-sm leading-relaxed text-muted">{plan.dlaKogo}</p>

        {/* Cena: jedna liczba na pierwszym planie, okres i dopłaty drobniej pod nią. */}
        <div className="mt-6 border-t border-line pt-6">
          {cena > 0 ? (
            <>
              <p className="flex items-baseline gap-2">
                <span className="font-heading text-5xl font-bold tracking-tighter tabular-nums">
                  {kwota(cena, waluta)}
                </span>
                <span className="text-sm text-muted">{grupa ? "/ mies. za plan" : "/ mies."}</span>
              </p>
              {grupa ? (
                <>
                  <p className="mt-2 text-sm font-medium">
                    + {kwota(grupa.cena_miejsca_miesiac_gr ?? 0, waluta)} / mies. za osobę
                    <span className="text-muted"> · min. {osoby(grupa.miejsca_min ?? 2)}</span>
                  </p>
                  <p className="mt-1 text-sm text-muted">
                    Np. {osoby(przyklad)} razem z Tobą: {kwota(kosztGrupy(grupa, przyklad).razem, waluta)} / mies.
                  </p>
                  <a
                    href="#kalkulator-grupy"
                    className="mt-2 inline-flex items-center gap-1 text-sm font-medium text-accent transition-colors hover:text-fg"
                  >
                    Policz koszt swojej grupy
                    <ChevronIcon size={14} className="rotate-90" />
                  </a>
                </>
              ) : (
                <p className="mt-2 text-sm text-muted">
                  {zywy && zywy.okres_probny_dni > 0
                    ? `Zaczynasz od ${zywy.okres_probny_dni} dni próbnych`
                    : "Rozliczenie co miesiąc"}
                </p>
              )}
            </>
          ) : (
            // Serwer nie podał cennika — zamiast kwoty wpisanej na sztywno odsyłacz do pełnego cennika.
            <a href="/portal/cennik" className="odsylacz-w-tekscie font-heading text-xl font-bold tracking-tight">
              {plan.cena}
            </a>
          )}
        </div>

        <ul className="mt-6 flex-1 space-y-3 text-sm">
          {plan.zawartosc.map((pozycja) => (
            <li key={pozycja} className="flex gap-2.5">
              <span className="plan-haczyk mt-0.5 grid size-5 shrink-0 place-items-center rounded-full">
                <CheckIcon size={12} />
              </span>
              <span>{pozycja}</span>
            </li>
          ))}
        </ul>

        {/* Szczegóły, których karta nie mieści: pełny zakres planu i limity prosto z serwera. */}
        {zywy && (
          <details className="group mt-6 border-t border-line pt-4">
            <summary className="flex cursor-pointer list-none items-center gap-2 text-sm font-medium text-muted transition-colors hover:text-fg [&::-webkit-details-marker]:hidden">
              Co dokładnie obejmuje
              <ChevronIcon size={15} className="transition-transform group-open:rotate-180" />
            </summary>
            <ul className="mt-3 space-y-2 text-sm text-muted">
              {zywy.zawartosc.map((pozycja) => (
                <li key={pozycja} className="flex gap-2.5">
                  <CheckIcon size={15} className="mt-0.5 shrink-0 text-accent/70" />
                  <span>{pozycja}</span>
                </li>
              ))}
            </ul>
            <p className="mt-3 text-xs text-subtle">
              {opisZakresuPracy(zywy, jednostka)}
              {znanyLimitMb(zywy.limity.plik_mb) && ` · plik do ${opisPrzestrzeni(zywy.limity.plik_mb)}`}
            </p>
          </details>
        )}

        <a
          href={adres}
          className={`ui-nacisk group/przycisk mt-7 inline-flex h-12 items-center justify-center gap-2 rounded-full px-5 font-medium transition-[background-color,color,border-color,box-shadow] duration-(--duration-base) ${
            polecany
              ? "bg-accent-fill text-on-accent shadow-(--shadow-glow-ai) hover:bg-accent-fill-hover"
              : czynny
                ? "border border-accent/45 text-fg hover:border-transparent hover:bg-accent-fill hover:text-on-accent"
                : "border border-line-strong hover:bg-hover"
          }`}
        >
          {etykieta}
          <ArrowRightIcon size={17} className="transition-transform duration-(--duration-base) group-hover/przycisk:translate-x-1" />
        </a>
      </article>
    </div>
  );
}

/** Kalkulator planu Grupa: suwak liczby osób i rozpisany koszt miesięczny. */
export function KalkulatorGrupy({
  plan,
  waluta,
  adres,
  doKupienia,
  widoczne,
}: {
  plan: PlanInfo;
  waluta: string | undefined;
  adres: string;
  doKupienia: boolean;
  widoczne: boolean;
}) {
  const najmniej = Math.max(plan.miejsca_min ?? 2, 1);
  const [liczba, setLiczba] = useState(najmniej + 1);
  const suwak = useId();
  const koszt = kosztGrupy(plan, liczba);
  const zmien = (nowa: number) => setLiczba(Math.min(MIEJSC_NAJWIECEJ, Math.max(najmniej, nowa)));
  const wypelnienie = ((liczba - najmniej) / (MIEJSC_NAJWIECEJ - najmniej)) * 100;

  return (
    <div
      id="kalkulator-grupy"
      className="ui-ujawnij mt-10 scroll-mt-28"
      data-widoczny={widoczne ? "true" : "false"}
      style={kaskada(4)}
    >
      <div
        onPointerMove={sledzKursor}
        className="landing-karta karta-planu grid gap-8 p-7 md:p-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)] lg:gap-14"
        style={{ "--barwa-planu": BARWA_PLANU.zespol } as CSSProperties}
      >
        <div>
          <div className="flex items-center gap-3">
            <span className="plan-ikona grid size-12 shrink-0 place-items-center rounded-2xl">
              <IkonaPlanu kod="zespol" />
            </span>
            <p className="text-xs font-semibold tracking-[0.08em] text-accent uppercase">Plan {plan.nazwa}</p>
          </div>
          <h3 className="mt-5 font-heading text-2xl leading-tight font-bold tracking-tight text-balance md:text-3xl">
            Ile zapłaci Twoja grupa?
          </h3>
          <p className="mt-4 leading-relaxed text-muted text-pretty">
            Koszt składa się z dwóch części. Przesuń suwak i sprawdź, ile zapłacicie razem.
          </p>
          <dl className="mt-6 grid grid-cols-2 gap-3 text-sm">
            <div className="rounded-xl border border-line bg-app/40 p-4">
              <dt className="text-muted">Opłata za plan</dt>
              <dd className="mt-1 font-heading text-xl font-bold tabular-nums">{kwota(plan.cena_miesiac_gr, waluta)}</dd>
              <dd className="mt-1 text-xs text-subtle">raz na całą grupę</dd>
            </div>
            <div className="rounded-xl border border-line bg-app/40 p-4">
              <dt className="text-muted">Za każdą osobę</dt>
              <dd className="mt-1 font-heading text-xl font-bold tabular-nums">
                {kwota(plan.cena_miejsca_miesiac_gr ?? 0, waluta)}
              </dd>
              <dd className="mt-1 text-xs text-subtle">także za Ciebie</dd>
            </div>
          </dl>
          <p className="mt-4 text-sm text-muted">Liczbę osób wybierasz przy zakupie i możesz ją później zmienić.</p>
        </div>

        <div className="rounded-2xl border border-line bg-app/50 p-6 md:p-8">
          <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-3">
            <label htmlFor={suwak} className="text-sm font-medium">
              Ile osób w grupie?
            </label>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => zmien(liczba - 1)}
                disabled={liczba <= najmniej}
                aria-label="Jedna osoba mniej"
                className="ui-nacisk grid size-9 place-items-center rounded-full border border-line-strong text-lg transition-colors hover:border-accent hover:bg-hover disabled:opacity-40"
              >
                −
              </button>
              <output htmlFor={suwak} aria-live="polite" className="min-w-[5.5rem] text-center font-heading text-lg font-bold tabular-nums">
                {osoby(liczba)}
              </output>
              <button
                type="button"
                onClick={() => zmien(liczba + 1)}
                disabled={liczba >= MIEJSC_NAJWIECEJ}
                aria-label="Jedna osoba więcej"
                className="ui-nacisk grid size-9 place-items-center rounded-full border border-line-strong text-lg transition-colors hover:border-accent hover:bg-hover disabled:opacity-40"
              >
                +
              </button>
            </div>
          </div>
          <input
            id={suwak}
            type="range"
            min={najmniej}
            max={MIEJSC_NAJWIECEJ}
            step={1}
            value={liczba}
            onChange={(zdarzenie) => zmien(Number(zdarzenie.target.value))}
            aria-valuetext={osoby(liczba)}
            className="suwak-grupy mt-5 w-full"
            style={{ "--wypelnienie": `${wypelnienie}%` } as CSSProperties}
          />
          <div className="mt-1 flex justify-between text-xs text-subtle">
            <span>{osoby(najmniej)}</span>
            <span>{osoby(MIEJSC_NAJWIECEJ)}</span>
          </div>

          <dl className="mt-6 space-y-2 text-sm">
            <div className="flex justify-between gap-4">
              <dt className="text-muted">Plan {plan.nazwa}</dt>
              <dd className="tabular-nums">{kwota(koszt.plan, waluta)}</dd>
            </div>
            <div className="flex justify-between gap-4">
              <dt className="text-muted">
                {osoby(liczba)} × {kwota(plan.cena_miejsca_miesiac_gr ?? 0, waluta)}
              </dt>
              <dd className="tabular-nums">{kwota(koszt.miejsca, waluta)}</dd>
            </div>
            <div className="flex items-end justify-between gap-4 border-t border-line pt-3">
              <dt className="font-medium">Razem miesięcznie</dt>
              <dd key={liczba} className="cena-skok font-heading text-3xl font-bold tracking-tighter tabular-nums">
                {kwota(koszt.razem, waluta)}
              </dd>
            </div>
          </dl>
          {/* Akapit poza `<dl>`: lista opisów dopuszcza wyłącznie pary dt/dd (WCAG 1.3.1). */}
          <p className="mt-2 text-right text-xs text-muted">średnio {kwota(koszt.naOsobe, waluta)} na osobę</p>
          {doKupienia && (
            <a
              href={adres}
              className="ui-nacisk group/przycisk mt-6 inline-flex h-12 w-full items-center justify-center gap-2 rounded-full bg-accent-fill px-5 font-medium text-on-accent transition-colors hover:bg-accent-fill-hover"
            >
              Wybierz plan {plan.nazwa}
              <ArrowRightIcon size={17} className="transition-transform duration-(--duration-base) group-hover/przycisk:translate-x-1" />
            </a>
          )}
        </div>
      </div>
    </div>
  );
}

/**
 * Przelicznik jako obietnica: ile więcej pracy daje wyższy plan i przedłużenie dostępu, względem
 * planu Osobistego; wszystkie liczby biorą się z cennika serwera (`landing/przelicznik.ts`), więc
 * zmiana cen albo przydziału zmienia tekst bez ręcznej poprawki. Bez cennika blok się nie pokazuje.
 */
export function PrzelicznikZakresu({ cennik, className = "" }: { cennik: CennikPubliczny | null; className?: string }) {
  const tytul = useId();
  const wiersze = wierszePrzelicznika(cennik);
  if (wiersze.length < 2) return null;
  return (
    <section aria-labelledby={tytul} className={className}>
      <h3 id={tytul} className="font-heading text-2xl leading-tight font-bold tracking-tight text-balance md:text-3xl">
        Więcej pracy za każdą złotówkę
      </h3>
      <p className="mt-3 max-w-prose leading-relaxed text-muted text-pretty">{obietnicaPrzelicznika(cennik)}</p>
      <dl className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {wiersze.map((wiersz) => (
          <div key={wiersz.klucz} className="landing-karta p-5">
            <dt className="text-sm text-muted">{wiersz.podpis}</dt>
            <dd className="mt-1 font-heading text-xl font-bold tabular-nums">{wiersz.cena}</dd>
            <dd className="mt-2 text-sm leading-relaxed">{wiersz.zakres}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}
