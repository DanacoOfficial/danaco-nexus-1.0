// Ekran wyboru planu: przełącznik okresu rozliczeniowego, kod rabatowy i przejście do zakupu.
// Przy opłaconym planie serwer kieruje zmianę do rozliczeń Stripe zamiast nowej płatności.
// Członek opłaconej grupy widzi cennik tylko do wglądu: jego plan opłaca założyciel grupy.
// Przełącznik „Rocznie” pojawia się dopiero, gdy któryś plan da się kupić rocznie — bez tego
// prowadził tylko do „Cena przy starcie” i „Wkrótce”. Pole kodu rabatowego jest zwinięte: widoczne
// bez kampanii skłaniało do opuszczenia zakupu w poszukiwaniu rabatu.

import { useRef, useState, type FormEvent, type ReactNode } from "react";
import { ApiError } from "../api";
import { AlertIcon, CheckIcon } from "../components/icons";
import { BLAD_ZGOD, ZgodyPrzedKasa } from "./ZgodyPrzedKasa";
import { ZmianaPlanuGrupy } from "./ZmianaPlanuGrupy";
import {
  dopisekMiejsc,
  opisZakresuPracy,
  cenaPlanu,
  kwota,
  opisOkresu,
  opisOkresuProbnego,
  opisPrzestrzeni,
  opisPublikacjiStron,
  oszczednoscRoczna,
  planBiezacy,
  platnosciApi,
  wGrupie,
  zalozycielGrupy,
  type CennikInfo,
  type KuponInfo,
  type Okres,
  type PlanGrupyInfo,
  type PlanInfo,
  type SubskrypcjaInfo,
  type ZgodyZakupu,
} from "./api";

const KARTA = "flex flex-col rounded-3xl border border-line bg-raised/40 p-5 md:p-6";
const PRZYCISK = "rounded-xl px-4 py-2.5 text-sm font-medium transition-colors";
const POLE =
  "w-full rounded-xl border border-line bg-app px-3.5 py-2.5 text-[15px] outline-none transition-colors focus:border-accent";

function Przelacznik({ okres, onZmiana }: { okres: Okres; onZmiana: (wartosc: Okres) => void }) {
  return (
    <div className="inline-flex rounded-xl border border-line bg-raised/40 p-1" role="group" aria-label="Okres rozliczeniowy">
      {(["miesiac", "rok"] as const).map((wartosc) => (
        <button
          key={wartosc}
          type="button"
          aria-pressed={okres === wartosc}
          onClick={() => onZmiana(wartosc)}
          className={`${PRZYCISK} ${okres === wartosc ? "bg-accent-fill text-on-accent" : "text-muted hover:text-fg"}`}
        >
          {wartosc === "miesiac" ? "Miesięcznie" : "Rocznie"}
        </button>
      ))}
    </div>
  );
}

function Cena({ plan, okres, waluta }: { plan: PlanInfo; okres: Okres; waluta: string }) {
  const groszy = cenaPlanu(plan, okres);
  // Plan bez oferty rocznej w widoku rocznym: zdanie o rozliczeniu, a nie obietnica ceny.
  if (okres === "rok" && !plan.do_kupienia.rok) {
    return <p className="text-sm text-muted">Ten plan rozliczamy tylko miesięcznie.</p>;
  }
  if (groszy <= 0) return <p className="font-heading text-3xl text-muted">Cena przy starcie</p>;
  const oszczednosc = okres === "rok" ? oszczednoscRoczna(plan) : 0;
  // Grupa: opłata za plan i osobno za każdego użytkownika (co najmniej dwóch) — tak jak w kasie.
  // Sama kwota planu czytałaby się jak cały rachunek grupy.
  const miejsca = dopisekMiejsc(plan, okres, waluta);
  return (
    <div>
      <p className="font-heading text-3xl">
        {kwota(groszy, waluta)}
        <span className="ml-1 text-base font-normal text-muted">{okres === "rok" ? "/ rok" : "/ miesiąc"}</span>
      </p>
      {miejsca && <p className="mt-1 text-sm text-muted">{miejsca}</p>}
      {oszczednosc > 0 && <p className="mt-1 text-sm text-success">Rocznie taniej o {oszczednosc}%</p>}
    </div>
  );
}

/** Napis na przycisku planu: zakup, zmiana planu albo powód, dla którego nie da się kupić. */
function etykietaZakupu(dostepny: boolean, biezacy: boolean, zmiana: boolean, okres: Okres): string {
  if (biezacy) return "Plan aktywny";
  if (!dostepny) return okres === "rok" ? "Tylko miesięcznie" : "Wkrótce";
  return zmiana ? "Zmień na ten plan" : "Wybierz plan";
}

/** Karta planu. Z `grupa` (członek opłaconej grupy) tylko do wglądu: bez zakupu i jego warunków.
 * `panel` (zmiana planu z Grupą) zajmuje miejsce przycisku zakupu na tej karcie. */
function Karta({
  plan,
  okres,
  waluta,
  subskrypcja,
  grupa,
  zajety,
  onKup,
  panel = null,
}: {
  plan: PlanInfo;
  okres: Okres;
  waluta: string;
  subskrypcja: SubskrypcjaInfo;
  grupa: PlanGrupyInfo | null;
  zajety: boolean;
  onKup: (plan: PlanInfo) => void;
  panel?: ReactNode;
}) {
  const dostepny = plan.do_kupienia[okres];
  // Członek pracuje na planie grupy, nie na własnym rekordzie (ten mówi zwykle „Osobisty”).
  const biezacy = grupa ? plan.kod === grupa.plan : planBiezacy(plan, subskrypcja, okres);
  const zmiana = subskrypcja.ma_platny_plan;
  return (
    <section className={`${KARTA} ${biezacy ? "border-accent" : ""}`}>
      <header className="flex items-start justify-between gap-3">
        <h2 className="font-heading text-xl">{plan.nazwa}</h2>
        {biezacy ? (
          <span className="rounded-lg bg-success-soft px-2.5 py-1 text-xs font-medium text-success">Twój plan</span>
        ) : (
          plan.znacznik && (
            <span className="rounded-lg bg-accent-soft px-2.5 py-1 text-xs font-medium text-accent">{plan.znacznik}</span>
          )
        )}
      </header>
      <p className="mt-2 text-sm text-muted">{plan.opis}</p>
      <div className="mt-5">
        <Cena plan={plan} okres={okres} waluta={waluta} />
      </div>
      <ul className="mt-5 flex-1 space-y-2 text-sm">
        {plan.zawartosc.map((pozycja) => (
          <li key={pozycja} className="flex items-start gap-2">
            <CheckIcon size={16} className="mt-0.5 shrink-0 text-accent" />
            <span>{pozycja}</span>
          </li>
        ))}
      </ul>
      {/* Liczby kredytów nie pokazujemy: to jednostka rozliczeniowa między nami
          a dostawcą modelu, nie miara, którą kupujący ma porównywać między planami.
          Różnicę między planami widać po tym, ile pracy się nimi wykona. */}
      <p className="mt-5 text-sm text-muted">{opisZakresuPracy(plan)}</p>
      <p className="mt-1 text-xs text-muted">Plik do {opisPrzestrzeni(plan.limity.plik_mb)}</p>
      {opisPublikacjiStron(plan.strony) && (
        <p className="mt-1 text-xs text-muted">{opisPublikacjiStron(plan.strony)}</p>
      )}
      {!grupa && panel}
      {!grupa && !panel && (
        <>
          {opisOkresuProbnego(plan) && !biezacy && (
            <p className="mt-3 text-xs text-muted">
              {subskrypcja.probny_wykorzystany
                ? "Okres próbny został już wykorzystany — plan zaczyna się od okresu płatnego."
                : opisOkresuProbnego(plan)}
            </p>
          )}
          <button
            type="button"
            disabled={!dostepny || zajety || biezacy}
            onClick={() => onKup(plan)}
            className={`${PRZYCISK} mt-5 w-full ${
              dostepny && !biezacy
                ? "bg-accent-fill text-on-accent hover:bg-accent-fill-hover"
                : "border border-line text-muted"
            } disabled:cursor-default`}
          >
            {etykietaZakupu(dostepny, biezacy, zmiana, okres)}
          </button>
          {!dostepny && !biezacy && okres === "miesiac" && (
            <p className="mt-2 text-xs text-muted">
              Ten plan nie jest jeszcze w sprzedaży. Damy znać, gdy ruszy.
            </p>
          )}
        </>
      )}
    </section>
  );
}

/** Zamiast zakupu: kto opłaca plan członka i kiedy znów wybierze plan sam. */
function PlanOplacaZalozyciel({ grupa }: { grupa: PlanGrupyInfo }) {
  return (
    <section className="rounded-3xl border border-line bg-raised/40 p-5 md:p-6">
      <h2 className="font-heading text-lg">Plan opłaca założyciel grupy</h2>
      <p className="mt-2 text-sm text-muted">
        Pracujesz {wGrupie(grupa)} na planie {grupa.nazwa_planu}, który opłaca założyciel{" "}
        {zalozycielGrupy(grupa)}. Dopóki jesteś w grupie, nie kupujesz ani nie zmieniasz własnego
        planu — cennik jest tu do wglądu, a plan wybierzesz po wyjściu z grupy.
      </p>
    </section>
  );
}

/** Kod rabatowy z adresu kampanii (``?kod=…``) — wypełnia pole i od razu je pokazuje. */
export function kodZAdresu(zapytanie: string): string {
  return (new URLSearchParams(zapytanie).get("kod") ?? "").trim().slice(0, 64);
}

/**
 * `onZmieniono` — plan zmieniony w aplikacji (Pro ↔ Grupa): stan subskrypcji przyniesie webhook,
 * więc strona odświeża cennik chwilę później.
 */
export function Plany({ cennik, onZmieniono }: { cennik: CennikInfo; onZmieniono?: () => void }) {
  const grupa = cennik.subskrypcja?.grupa ?? null;
  const ofertaRoczna = cennik.plany.some((plan) => plan.do_kupienia.rok);
  const [okres, setOkres] = useState<Okres>(
    ofertaRoczna && cennik.subskrypcja.okres === "rok" ? "rok" : "miesiac",
  );
  const [kupon, setKupon] = useState(() => kodZAdresu(window.location.search));
  const [pokazKod, setPokazKod] = useState(() => kodZAdresu(window.location.search) !== "");
  const [rabat, setRabat] = useState<KuponInfo | null>(null);
  const [zajety, setZajety] = useState(false);
  const [przekierowanie, setPrzekierowanie] = useState("");
  const [blad, setBlad] = useState("");
  // Przejście na Grupę albo z Grupy przy opłaconym planie: podgląd kosztu i potwierdzenie w aplikacji
  // (przełącznik serwera). Bez przełącznika kasa odpowiada jak dotąd prośbą o kontakt.
  const [zmiana, setZmiana] = useState<PlanInfo | null>(null);
  const biezacyKatalog = cennik.plany.find((pozycja) => pozycja.kod === cennik.subskrypcja?.plan);
  // Pola przed kasą (S29) — tylko przy włączonym wymogu akceptacji regulaminu i poza grupą.
  const zgodyKasy = !grupa && cennik.zgody_kasy?.wymagana ? cennik.zgody_kasy : null;
  const [zgody, setZgody] = useState<ZgodyZakupu>({ akceptacja_regulaminu: false, natychmiastowe_wykonanie: false });
  const [bladZgod, setBladZgod] = useState("");
  const poleRegulaminu = useRef<HTMLInputElement>(null);
  const poleWykonania = useRef<HTMLInputElement>(null);

  const sprawdzKupon = async (event: FormEvent) => {
    event.preventDefault();
    setBlad("");
    setRabat(null);
    if (!kupon.trim()) {
      setBlad("Wpisz kod rabatowy albo kup plan bez kodu.");
      return;
    }
    try {
      setRabat(await platnosciApi.kupon(kupon.trim()));
    } catch (awaria) {
      setBlad(awaria instanceof ApiError ? awaria.message : "Nie udało się sprawdzić kodu. Spróbuj ponownie.");
    }
  };

  const usunKupon = () => {
    setKupon("");
    setRabat(null);
    setBlad("");
  };

  const kup = async (plan: PlanInfo) => {
    const zGrupa = Boolean(plan.oplata_za_miejsce || biezacyKatalog?.oplata_za_miejsce);
    if (cennik.zmiana_grupy && cennik.subskrypcja?.ma_platny_plan && zGrupa) {
      setBlad("");
      setZmiana(plan);
      return;
    }
    if (zgodyKasy && !(zgody.akceptacja_regulaminu && zgody.natychmiastowe_wykonanie)) {
      setBladZgod(BLAD_ZGOD);
      (zgody.akceptacja_regulaminu ? poleWykonania : poleRegulaminu).current?.focus();
      return;
    }
    setZajety(true);
    setBlad("");
    try {
      const kod = rabat ? rabat.kod : "";
      const wynik = zgodyKasy
        ? await platnosciApi.zakup(plan.kod, okres, kod, zgody)
        : await platnosciApi.zakup(plan.kod, okres, kod);
      const nazwa = cennik.plany.find((pozycja) => pozycja.kod === wynik.plan)?.nazwa ?? plan.nazwa;
      const rozliczenie = opisOkresu(wynik.okres);
      setPrzekierowanie(
        wynik.tryb === "portal"
          ? `Zmianę na plan ${nazwa} (${rozliczenie}) potwierdzisz w rozliczeniach Stripe — otwieram je…`
          : `Przechodzę do bezpiecznej płatności Stripe za plan ${nazwa} (${rozliczenie})…`,
      );
      window.location.assign(wynik.url);
    } catch (awaria) {
      setBlad(awaria instanceof ApiError ? awaria.message : "Nie udało się rozpocząć zakupu.");
      setPrzekierowanie("");
      setZajety(false);
    }
  };

  return (
    <div className="space-y-6">
      <header className="space-y-2">
        {/* Drugi stopień: cennik jest sekcją strony „Płatności”, a nie osobną stroną.
          Jako `h1` dawał na tym widoku dwa nagłówki pierwszego stopnia. */}
        <h2 className="font-heading text-2xl">{grupa ? "Plany i ceny" : "Wybierz plan"}</h2>
        <p className="text-sm text-muted">
          Każdy plan daje dostęp na okres rozliczeniowy — im wyższy, tym więcej pracy zdążysz
          zlecić i tym więcej zadań naraz.{grupa ? "" : " Plan zmienisz i zakończysz w każdej chwili."}{" "}
          Płatność obsługuje Stripe — Nexus nie przechowuje danych karty.
        </p>
      </header>

      {grupa ? (
        <PlanOplacaZalozyciel grupa={grupa} />
      ) : (
        !cennik.sprzedaz_aktywna && (
          <section className="rounded-3xl border border-line bg-raised/40 p-5 md:p-6">
            <h2 className="font-heading text-lg">Sprzedaż nie jest jeszcze włączona</h2>
            <p className="mt-2 text-sm text-muted">
              Planów nie da się dziś kupić. Konto pracuje na przydzielonym zakresie — jego wykorzystanie
              widzisz w zakładce „Twój plan”.
            </p>
          </section>
        )
      )}

      <div className="flex flex-wrap items-center justify-between gap-3">
        {ofertaRoczna ? <Przelacznik okres={okres} onZmiana={setOkres} /> : <span />}
        {!grupa &&
          (pokazKod ? (
            <form className="flex items-center gap-2" onSubmit={(event) => void sprawdzKupon(event)}>
              <label className="text-sm text-muted" htmlFor="kod-rabatowy">
                Kod rabatowy
              </label>
              <input
                id="kod-rabatowy"
                className={`${POLE} w-44`}
                value={kupon}
                maxLength={64}
                onChange={(event) => setKupon(event.target.value)}
              />
              <button type="submit" className={`${PRZYCISK} border border-line hover:bg-hover`}>
                Sprawdź
              </button>
              {rabat && (
                <button type="button" className={`${PRZYCISK} text-muted hover:text-fg`} onClick={usunKupon}>
                  Usuń kod
                </button>
              )}
            </form>
          ) : (
            <button
              type="button"
              className={`${PRZYCISK} text-muted underline-offset-4 hover:text-fg hover:underline`}
              onClick={() => setPokazKod(true)}
            >
              Mam kod rabatowy
            </button>
          ))}
      </div>

      {rabat && (
        <p className="flex items-center gap-2 rounded-xl bg-success-soft px-3.5 py-2.5 text-sm text-success">
          <CheckIcon size={16} />
          Kod {rabat.kod} działa:{" "}
          {rabat.rabat_procent > 0
            ? `${rabat.rabat_procent}% taniej`
            : `${kwota(rabat.rabat_gr, rabat.waluta || cennik.waluta)} rabatu`}
          {rabat.opis ? ` (${rabat.opis})` : ""}. Rabat doliczy się przy płatności.
        </p>
      )}
      {blad && (
        <p
          role="alert"
          className="flex items-center gap-2 rounded-xl border border-danger/40 bg-danger-soft px-3.5 py-2.5 text-sm text-danger"
        >
          <AlertIcon size={16} /> {blad}
        </p>
      )}
      {przekierowanie && (
        <p aria-live="polite" className="flex items-center gap-2 text-sm text-muted">
          <span className="spinner" /> {przekierowanie}
        </p>
      )}
      {zgodyKasy && (
        <ZgodyPrzedKasa
          zgody={zgodyKasy}
          wartosci={zgody}
          blad={bladZgod}
          poleRegulaminu={poleRegulaminu}
          poleWykonania={poleWykonania}
          onZmiana={(nowe) => {
            setZgody(nowe);
            if (nowe.akceptacja_regulaminu || nowe.natychmiastowe_wykonanie) setBladZgod("");
          }}
        />
      )}

      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {cennik.plany.map((plan) => (
          <Karta
            key={plan.kod}
            plan={plan}
            okres={okres}
            waluta={cennik.waluta}
            subskrypcja={cennik.subskrypcja}
            grupa={grupa}
            zajety={zajety}
            onKup={(wybrany) => void kup(wybrany)}
            panel={
              zmiana?.kod === plan.kod ? (
                <ZmianaPlanuGrupy
                  key={`${zmiana.kod}-${okres}`}
                  plan={zmiana}
                  okres={okres}
                  waluta={cennik.waluta}
                  onAnuluj={() => setZmiana(null)}
                  onZmieniono={() => onZmieniono?.()}
                />
              ) : null
            }
          />
        ))}
      </div>
    </div>
  );
}
