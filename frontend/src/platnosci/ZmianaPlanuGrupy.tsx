// Zmiana planu na Grupę albo z Grupy w aplikacji (S52), za przełącznikiem serwera.
//
// Grupa ma w subskrypcji dwie pozycje (plan i miejsca), a portal Stripe zmienia tylko jedną, więc
// dotąd takie przejście kończyło się prośbą o kontakt. Tu klient najpierw widzi koszt — ile dopłaci
// albo ile odliczymy za pozostałe dni okresu i ile zapłaci od odnowienia — a zmiana idzie dopiero po
// potwierdzeniu, z tą samą chwilą rozliczenia co podgląd, więc faktura zgadza się z tym, co widział.
// Przy wyjściu z Grupy podgląd mówi wprost, że grupa zostanie rozwiązana.

import { useState } from "react";
import { ApiError } from "../api";
import { AlertIcon, CheckIcon } from "../components/icons";
import { data, dopisekMiejsc, kwota, platnosciApi, type Okres, type PlanInfo, type PodgladZmiany } from "./api";

const PRZYCISK = "rounded-xl px-4 py-2.5 text-sm font-medium transition-colors";
const POLE =
  "w-24 rounded-xl border border-line bg-app px-3.5 py-2.5 text-[15px] outline-none transition-colors focus:border-accent";

/** Tyle osób mieści plan Grupa — tak samo jak `MIEJSC_MAX` na serwerze, który i tak pilnuje granic. */
const MIEJSC_MAX = 20;

/** „1 osoba wróci”, „3 osoby wrócą”, „5 osób wróci” — liczebnik z orzeczeniem w polskiej odmianie. */
export function osobyWroca(liczba: number): string {
  const jednosci = liczba % 10;
  const setki = liczba % 100;
  if (liczba === 1) return "1 osoba wróci";
  if (jednosci >= 2 && jednosci <= 4 && (setki < 12 || setki > 14)) return `${liczba} osoby wrócą`;
  return `${liczba} osób wróci`;
}

/** Zdania podglądu: rozliczenie pozostałych dni, opłata od odnowienia i skutek dla grupy. */
export function opisPodgladu(podglad: PodgladZmiany): string[] {
  const kiedy = podglad.data_rozliczenia ? data(podglad.data_rozliczenia) : "";
  const faktura = kiedy ? ` z ${kiedy}` : "";
  const zdania: string[] = [];
  if (podglad.kwota_zmiany_gr > 0) {
    zdania.push(
      `Za pozostałe dni tego okresu dopłacisz ${kwota(podglad.kwota_zmiany_gr, podglad.waluta)}. Doliczymy to do najbliższej faktury${faktura}.`,
    );
  } else if (podglad.kwota_zmiany_gr < 0) {
    zdania.push(
      `Za niewykorzystane dni obecnego planu odliczymy ${kwota(-podglad.kwota_zmiany_gr, podglad.waluta)} od najbliższej faktury${faktura}.`,
    );
  } else {
    zdania.push("Zmiana nie zmienia opłaty za bieżący okres.");
  }
  if (podglad.kwota_odnowienia_gr > 0) {
    const od = kiedy ? `Od ${kiedy} plan` : "Po odnowieniu plan";
    zdania.push(`${od} ${podglad.nazwa_planu} będzie kosztować ${kwota(podglad.kwota_odnowienia_gr, podglad.waluta)} miesięcznie.`);
  }
  if (podglad.odlaczeni_czlonkowie > 0) {
    zdania.push(`Grupa zostanie rozwiązana: ${osobyWroca(podglad.odlaczeni_czlonkowie)} do własnych planów.`);
  }
  return zdania;
}

export function ZmianaPlanuGrupy({
  plan,
  okres,
  waluta,
  onAnuluj,
  onZmieniono,
}: {
  plan: PlanInfo;
  okres: Okres;
  waluta: string;
  onAnuluj: () => void;
  onZmieniono: () => void;
}) {
  const najmniej = plan.miejsca_min ?? 2;
  const [miejsca, setMiejsca] = useState(najmniej);
  const [podglad, setPodglad] = useState<PodgladZmiany | null>(null);
  const [zajety, setZajety] = useState(false);
  const [blad, setBlad] = useState("");
  const [gotowe, setGotowe] = useState(false);

  const sprawdz = async () => {
    setZajety(true);
    setBlad("");
    setPodglad(null);
    try {
      setPodglad(await platnosciApi.podgladZmiany(plan.kod, okres, miejsca));
    } catch (awaria) {
      setBlad(awaria instanceof ApiError ? awaria.message : "Nie udało się sprawdzić kosztu zmiany.");
    } finally {
      setZajety(false);
    }
  };

  const potwierdz = async () => {
    if (!podglad) return;
    setZajety(true);
    setBlad("");
    try {
      await platnosciApi.zmianaPlanu(podglad.plan, podglad.okres, podglad.miejsca, podglad.znacznik);
      setGotowe(true);
      onZmieniono();
    } catch (awaria) {
      setBlad(awaria instanceof ApiError ? awaria.message : "Nie udało się zmienić planu.");
    } finally {
      setZajety(false);
    }
  };

  // Panel stoi na karcie planu w miejscu przycisku „Zmień na ten plan”: klient widzi koszt tam,
  // gdzie kliknął, bez przewijania strony.
  if (gotowe && podglad) {
    return (
      <section className="mt-5 rounded-2xl border border-success/40 p-4">
        <h3 className="flex items-center gap-2 font-heading text-base text-success">
          <CheckIcon size={16} /> Zmiana przyjęta
        </h3>
        <p className="mt-2 text-sm text-muted">
          Plan {podglad.nazwa_planu} włączy się w ciągu kilku sekund. Rozliczenie zmiany znajdziesz na najbliższej
          fakturze.
        </p>
      </section>
    );
  }

  return (
    <section aria-labelledby={`zmiana-planu-${plan.kod}`} className="mt-5 rounded-2xl border border-accent/50 p-4">
      <h3 id={`zmiana-planu-${plan.kod}`} className="font-heading text-base">
        Zmiana na plan {plan.nazwa}
      </h3>
      {plan.oplata_za_miejsce && (
        <div className="mt-3 flex flex-wrap items-center gap-3">
          <label className="text-sm text-muted" htmlFor="zmiana-miejsca">
            Liczba osób w grupie
          </label>
          <input
            id="zmiana-miejsca"
            type="number"
            min={najmniej}
            max={MIEJSC_MAX}
            value={miejsca}
            onChange={(zdarzenie) => {
              setMiejsca(Math.max(najmniej, Math.min(MIEJSC_MAX, Number(zdarzenie.target.value) || najmniej)));
              setPodglad(null);
            }}
            className={POLE}
          />
          <span className="text-sm text-muted">{dopisekMiejsc(plan, okres, waluta)}</span>
        </div>
      )}
      {podglad ? (
        <div className="mt-4 space-y-2 text-sm text-fg">
          {opisPodgladu(podglad).map((zdanie) => (
            <p key={zdanie}>{zdanie}</p>
          ))}
        </div>
      ) : (
        <p className="mt-3 text-sm text-muted">
          Najpierw pokażemy koszt zmiany. Plan zmieni się dopiero po Twoim potwierdzeniu.
        </p>
      )}
      {blad && (
        <p
          role="alert"
          className="mt-3 flex items-center gap-2 rounded-xl border border-danger/40 bg-danger-soft px-3.5 py-2.5 text-sm text-danger"
        >
          <AlertIcon size={16} /> {blad}
        </p>
      )}
      <div className="mt-4 flex flex-wrap gap-2">
        {podglad ? (
          <button
            type="button"
            disabled={zajety}
            onClick={() => void potwierdz()}
            className={`${PRZYCISK} bg-accent-fill text-on-accent hover:bg-accent-fill-hover disabled:opacity-60`}
          >
            Potwierdź zmianę planu
          </button>
        ) : (
          <button
            type="button"
            disabled={zajety}
            onClick={() => void sprawdz()}
            className={`${PRZYCISK} bg-accent-fill text-on-accent hover:bg-accent-fill-hover disabled:opacity-60`}
          >
            Sprawdź koszt zmiany
          </button>
        )}
        <button type="button" onClick={onAnuluj} className={`${PRZYCISK} border border-line text-muted hover:text-fg`}>
          Anuluj
        </button>
      </div>
    </section>
  );
}
