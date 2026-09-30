// Cennik portalu: plany i kwoty prosto z serwera (ta sama definicja co w module Płatności)
// oraz najczęstsze pytania jako dane strukturalne FAQPage.

import { useEffect, useState } from "react";
import { ApiError } from "../../api";
import {
  dopisekMiejsc,
  cenaPlanu,
  kwota,
  opisOkresuProbnego,
  opisPrzestrzeni,
  opisZakresuPracy,
  oszczednoscRoczna,
  platnosciApi,
  wyliczenieKwot,
  type CennikPubliczny,
  type PlanInfo,
} from "../../platnosci/api";
import { CheckIcon, SparkIcon } from "../../components/icons";
import { KLUCZ_CENNIKA, ODESLANIE_DO_CENNIKA, zdanieOCenach } from "../../landing/ceny";
import { useDanePoczatkowe } from "../../prerender/kontekst";
import { PLAN_POLECANY, PrzelicznikZakresu } from "../../landing/PlanyCennika";
import { PLAN_JEDNOSTKI, planWedlugKodu } from "../../landing/przelicznik";
import { wezwanieDoPlanu } from "../../landing/wezwania";
import { adresZakupu } from "../../rejestracja";
import { dolaczOferteAplikacji, okruszki, seoStrony, usePozycjonowanie } from "../seo";
import { PYTANIA, PYTANIE_O_CENE_PORTALU } from "../tresc";
import { sciezka } from "../trasy";
import { Karta, Komunikat, Ladowanie, NaglowekStrony, OdsylaczPrzycisk, Znacznik } from "../ui";

const OPIS =
  "Trzy plany Danaco Nexusa. Przy każdym widać, co obejmuje i co dokłada względem niższego.";
const BLAD = "Cennik nie wczytał się z serwera. Odśwież stronę za chwilę albo napisz do nas.";

/** Pytania cennika z odpowiedzią o cenie uzupełnioną kwotami z serwera — ta sama funkcja co na
 * stronie produktu, więc kwota w pytaniach nie rozjedzie się z kwotą na kartach planów. */
export function pytaniaZCenami(cennik: CennikPubliczny | null): typeof PYTANIA {
  const ceny = zdanieOCenach(cennik);
  if (!ceny) return PYTANIA;
  return PYTANIA.map((pozycja) =>
    pozycja.pytanie === PYTANIE_O_CENE_PORTALU
      ? { ...pozycja, odpowiedz: pozycja.odpowiedz.replace(ODESLANIE_DO_CENNIKA, ceny) }
      : pozycja,
  );
}

function pytaniaSchema(pytania: typeof PYTANIA): Record<string, unknown> {
  return {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: pytania.map((pozycja) => ({
      "@type": "Question",
      name: pozycja.pytanie,
      acceptedAnswer: { "@type": "Answer", text: pozycja.odpowiedz },
    })),
  };
}

/** Kwota planu z podziałem na okres; plan bez ceny czeka na start sprzedaży. */
function Cena({ plan, waluta }: { plan: PlanInfo; waluta: string }) {
  const miesiac = cenaPlanu(plan, "miesiac");
  if (miesiac <= 0) {
    return (
      <p>
        <span className="font-heading text-2xl font-semibold text-fg">Cena przy starcie</span>{" "}
        <span className="text-sm text-subtle">wkrótce</span>
      </p>
    );
  }
  const rok = cenaPlanu(plan, "rok");
  const oszczednosc = oszczednoscRoczna(plan);
  // Grupa: opłata za plan i osobno za każdego użytkownika (co najmniej dwóch) — tak jak w kasie.
  const miejsca = dopisekMiejsc(plan, "miesiac", waluta);
  return (
    <div>
      <p>
        <span className="font-heading text-2xl font-semibold text-fg">{kwota(miesiac, waluta)}</span>{" "}
        <span className="text-sm text-subtle">miesięcznie</span>
      </p>
      {miejsca && <p className="mt-1 text-sm text-muted">{miejsca}, miesięcznie</p>}
      {/* Bez „brutto (z VAT)”: spółka nie figuruje jako czynny podatnik VAT (biała lista MF).
          Kwota z cennika to kwota, którą klient płaci. */}
      <p className="mt-1 text-xs text-subtle">Ceny końcowe</p>
      {rok > 0 && (
        <p className="mt-1 text-sm text-muted">
          Rocznie {kwota(rok, waluta)}
          {oszczednosc > 0 ? ` – taniej o ${oszczednosc}%` : ""}
        </p>
      )}
    </div>
  );
}

/** „Plik do 2 GB, w granicach przestrzeni planu (w okresie próbnym 100 MB).” — jak mówi człowiek, nie „2048 MB”. */
export function limitPliku(plan: PlanInfo): string {
  const probny =
    plan.okres_probny_dni > 0 ? ` (w okresie próbnym ${opisPrzestrzeni(plan.probny.przestrzen_mb)})` : "";
  return `Plik do ${opisPrzestrzeni(plan.limity.plik_mb)}, w granicach przestrzeni planu${probny}.`;
}

/** Wezwanie do działania zależne od tego, czy plan da się już kupić.
 *
 * Nowa osoba trafia z niego wprost do formularza rejestracji z powrotem do wybranego planu,
 * a zalogowana – do modułu Płatności (rozstrzyga okno aplikacji, `adresZakupu`). Przycisk opisuje
 * skutek jak na stronie produktu: „Zacznij 7 dni próbnych” przy planie z okresem próbnym,
 * „Wybierz plan Pro” przy pozostałych (`landing/wezwania.ts`). */
function Przejscie({ dostepny, plan }: { dostepny: boolean; plan: PlanInfo }) {
  if (dostepny) {
    return (
      <OdsylaczPrzycisk adres={adresZakupu(plan.kod, "cennik-portalu")} wariant="glowny" className="w-full">
        {wezwanieDoPlanu(plan.nazwa, plan.okres_probny_dni)}
      </OdsylaczPrzycisk>
    );
  }
  return (
    <OdsylaczPrzycisk adres={sciezka("kontakt")} wariant="drugorzedny" className="w-full">
      Powiadom mnie
    </OdsylaczPrzycisk>
  );
}

export function Cennik() {
  // Cennik z prerenderu jest od razu w pierwszym rysunku; przeglądarka odświeża go po hydratacji.
  const { dane: poczatkowy, zuzyj } = useDanePoczatkowe(KLUCZ_CENNIKA, () => platnosciApi.cennikPubliczny());
  const [cennik, setCennik] = useState<CennikPubliczny | null>(poczatkowy ?? null);
  const [blad, setBlad] = useState("");
  const pytania = pytaniaZCenami(cennik);

  usePozycjonowanie({
    ...seoStrony("/portal/cennik"),
    sciezka: sciezka("cennik"),
    dane: [
      pytaniaSchema(pytania),
      okruszki([
        { nazwa: "Portal", sciezka: sciezka("glowna") },
        { nazwa: "Cennik", sciezka: sciezka("cennik") },
      ]),
    ],
  });

  // Oferta aplikacji w danych strukturalnych z cennika serwera (kwoty nie stoją w index.html).
  useEffect(() => {
    if (cennik) dolaczOferteAplikacji(cennik);
  }, [cennik]);

  useEffect(() => {
    zuzyj();
    let aktualne = true;
    const wczytaj = async () => {
      try {
        const dane = await platnosciApi.cennikPubliczny();
        if (aktualne) setCennik(dane);
      } catch (awaria) {
        // Komunikat serwera **nie** trafia na stronę publiczną. Cennik czyta każdy, kto
        // wejdzie z wyszukiwarki, a treść błędu jest pisana do zalogowanego klienta albo
        // do administratora: przy 401 odwiedzający zobaczyłby „Wymagane logowanie.” na
        // stronie, na której nie ma czego logować. Zdanie jest więc jedno i nasze,
        // a szczegół idzie do konsoli — dla nas, nie dla niego.
        if (awaria instanceof ApiError) console.warn("Cennik publiczny:", awaria.message);
        if (aktualne) setBlad(BLAD);
      }
    };
    void wczytaj();
    return () => {
      aktualne = false;
    };
  }, []);

  return (
    <>
      <NaglowekStrony tytul="Cennik" opis={OPIS} />

      {blad && (
        <div className="mt-8">
          <Komunikat tekst={blad} rodzaj="blad" />
        </div>
      )}
      {!cennik && !blad && (
        <div className="mt-8">
          <Ladowanie wierszy={4} etykieta="Wczytywanie cennika" />
        </div>
      )}

      {cennik && !cennik.sprzedaz_aktywna && (
        <Karta className="mt-8">
          <h2 className="font-heading text-lg font-semibold text-fg">
            Sprzedaż rusza wkrótce
          </h2>
          <p className="mt-2 text-sm text-muted">
            Planów nie da się jeszcze kupić. Zostaw nam wiadomość, a napiszemy w dniu startu
            sprzedaży. Aplikację możesz sprawdzić już teraz pod adresem /wyprobuj.
          </p>
        </Karta>
      )}

      {cennik && (
        <ul className="mt-8 grid gap-6 lg:grid-cols-3">
          {cennik.plany.map((plan) => {
            const dostepny = plan.do_kupienia.miesiac || plan.do_kupienia.rok;
            const doladowania = wyliczenieKwot(cennik.doladowania_gr ?? [], cennik.waluta);
            // Plan polecany wyróżniony jak na stronie produktu — trzy równe bloki niczego nie podpowiadają.
            const polecany = plan.kod === PLAN_POLECANY;
            return (
              <li key={plan.kod}>
                <Karta
                  className={`flex h-full flex-col gap-4 ${
                    polecany ? "border-accent/60 shadow-(--shadow-glow-ai) ring-1 ring-accent/30" : ""
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <h2 className="flex items-center gap-2 font-heading text-xl font-semibold text-fg">
                      {plan.nazwa}
                      {polecany && (
                        // Ten sam znacznik co na stronie produktu: odblask i iskra (`landing/sekcje-dolne.css`).
                        <span className="plan-znacznik-polecany relative inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold text-white">
                          <span className="plan-znacznik-iskra inline-flex" aria-hidden="true">
                            <SparkIcon size={12} />
                          </span>
                          Polecany
                        </span>
                      )}
                    </h2>
                    {/* Znacznik jest tylko ostrzeżeniem („Wkrótce”): „Dostępny” przy każdym planie
                        nie niósł informacji, a okres próbny mówi przycisk pod kartą. */}
                    {!dostepny && <Znacznik tekst="Wkrótce" ton="cichy" />}
                  </div>
                  <Cena plan={plan} waluta={cennik.waluta} />
                  <p className="text-sm text-muted">{plan.opis}</p>
                  <ul className="flex flex-col gap-1.5 text-sm text-muted">
                    {plan.zawartosc.map((element) => (
                      <li key={element} className="flex gap-2">
                        <CheckIcon size={15} className="mt-0.5 shrink-0 text-accent" aria-hidden="true" />
                        {element}
                      </li>
                    ))}
                  </ul>
                  {/* Bez liczby kredytów – patrz `opisZakresuPracy` w module płatności. */}
                  <p className="text-sm text-muted">{opisZakresuPracy(plan, planWedlugKodu(cennik, PLAN_JEDNOSTKI))}</p>
                  {/* Bez słowa „kredyt”: jednostka rozliczeniowa jest nasza, nie
                    użytkownika. Klient ma wiedzieć, ile pracy mieści się w planie i jak
                    duży plik wgra, a nie przeliczać zdania na sztuki. */}
                  <p className="text-xs text-subtle">
                    Gdy zakres planu się wyczerpie, dostęp przedłużasz w aplikacji jedną płatnością
                    {doladowania ? `: ${doladowania}` : ""}. {limitPliku(plan)}
                  </p>
                  <div className="mt-auto space-y-2 pt-2">
                    {opisOkresuProbnego(plan) && (
                      <p className="text-xs text-muted">{opisOkresuProbnego(plan)}</p>
                    )}
                    <Przejscie dostepny={dostepny} plan={plan} />
                  </div>
                </Karta>
              </li>
            );
          })}
        </ul>
      )}

      <PrzelicznikZakresu cennik={cennik} className="mt-14" />

      <section aria-labelledby="wybor-planu" className="mt-14">
        <h2 id="wybor-planu" className="font-heading text-2xl font-semibold text-fg">
          Kiedy wyższy plan ma sens
        </h2>
        <dl className="mt-6 flex flex-col gap-5">
          <div className="rounded-xl border border-line bg-raised p-5">
            <dt className="font-heading text-base font-semibold text-fg">
              Z planu Osobistego na Pro
            </dt>
            <dd className="mt-2 text-sm text-muted">
              Gdy zaczynasz pracować w Nexusie codziennie. Pro dokłada wersje plików, czyli powrót
              do wczorajszej wersji dokumentu, synchronizację z komputerem i telefonem oraz osiem
              zadań naraz zamiast czterech. Zakres pracy rośnie pięciokrotnie, a przestrzeń
              do 2 GB. Adresów e-mail @nexus.mail.pl, gdy je
              uruchomimy, będzie do 10 zamiast jednego.
            </dd>
          </div>
          <div className="rounded-xl border border-line bg-raised p-5">
            <dt className="font-heading text-base font-semibold text-fg">Z planu Pro na Grupę</dt>
            <dd className="mt-2 text-sm text-muted">
              Gdy z Nexusa ma korzystać więcej niż jedna osoba. Każdy pracuje na własnym koncie
              i własnej skrzynce, a wspólny zakres pracy przedłuża założyciel grupy.
              Osiem zadań naraz pozwala pracować kilku osobom jednocześnie, każda osoba ma własne
              2 GB przestrzeni, a do opłaty za plan dochodzi opłata za każdego użytkownika.
            </dd>
          </div>
        </dl>
      </section>

      <section aria-labelledby="pytania" className="mt-14">
        <h2 id="pytania" className="font-heading text-2xl font-semibold text-fg">
          Najczęstsze pytania
        </h2>
        <dl className="mt-6 flex flex-col gap-5">
          {pytania.map((pozycja) => (
            <div key={pozycja.pytanie} className="rounded-xl border border-line bg-raised p-5">
              <dt className="font-heading text-base font-semibold text-fg">{pozycja.pytanie}</dt>
              <dd className="mt-2 text-sm text-muted">{pozycja.odpowiedz}</dd>
            </div>
          ))}
        </dl>
      </section>
    </>
  );
}
