// Kontakt: formularz zapytania (zapisywany w bazie i widoczny w panelu administratora).

import { useState } from "react";
import { komunikat, portalApi } from "../api";
import { okruszki, seoStrony, usePozycjonowanie } from "../seo";
import { adresSiedziby, oznaczeniaRejestrowe, SPRZEDAWCA } from "../sprzedawca";
import { KONTAKT } from "../tresc";
import { sciezka } from "../trasy";
import { Komunikat, NaglowekStrony, Odsylacz, Pole, Przycisk, Sekcja } from "../ui";
import { BlokMedium, Karta, SiatkaKart } from "../../witryna";
import { petlaStanu } from "../okladki";
import { useTlo } from "../../landing/uzyj";
import { SCIEZKA } from "../../shell/route";
import type { IdStanu } from "../../ruch";

/** Trzy wyjścia dla kogoś, kto chce działać od razu. */
const ZANIM_NAPISZESZ: { tytul: string; opis: string; adres: string; petla: IdStanu }[] = [
  { tytul: "Wypróbuj na własnym pliku", opis: "Konto próbne bez rejestracji i bez karty – wynik w tej samej rozmowie.", adres: SCIEZKA.piaskownica, petla: "upuszczanie" },
  { tytul: "Dokumentacja", opis: "Pierwsze uruchomienie i opis każdego ekranu krok po kroku.", adres: sciezka("dokumentacja"), petla: "widoki" },
  { tytul: "Centrum wiedzy", opis: "Poradniki i odpowiedzi na pytania, które padają najczęściej.", adres: sciezka("wiedza"), petla: "wiedza" },
];

const OPIS =
  "Napisz, co chcesz załatwiać w Nexusie. Odpowiadamy na wskazany adres w dni robocze; wiadomość z weekendu odbieramy w poniedziałek.";

/** Adres musi dać się odpisać: znak małpy, kropka w domenie, bez spacji. */
const ADRES_POCZTY = /^[^\s@]+@[^\s@.]+\.[^\s@]+$/;

/** Pierwszy brak w formularzu albo pusty napis, gdy komplet. Komunikat wskazuje jedno pole. */
export function sprawdzPola(imie: string, adres: string, wiadomosc: string): string {
  if (imie.trim().length < 2) return "Wpisz imię i nazwisko – co najmniej dwa znaki. Tak wiemy, do kogo piszemy.";
  if (!ADRES_POCZTY.test(adres.trim())) return "Popraw adres e-mail – potrzebujemy postaci nazwa@domena.pl, bo na ten adres idzie odpowiedź.";
  if (wiadomosc.trim().length < 10) return "Opisz sprawę w co najmniej 10 znakach – napisz, co masz do zrobienia i w jakich plikach.";
  return "";
}

export function Kontakt() {
  const [imie, setImie] = useState("");
  const [adres, setAdres] = useState("");
  const [temat, setTemat] = useState("");
  const [wiadomosc, setWiadomosc] = useState("");
  const [blad, setBlad] = useState("");
  const [wyslano, setWyslano] = useState(false);
  const [trwa, setTrwa] = useState(false);
  // Pole-pułapka: niewidoczne i poza kolejnością klawisza Tab — wypełnia je tylko automat.
  const [pulapka, setPulapka] = useState("");

  usePozycjonowanie({
    ...seoStrony("/portal/kontakt"),
    sciezka: sciezka("kontakt"),
    dane: okruszki([
      { nazwa: "Portal", sciezka: sciezka("glowna") },
      { nazwa: "Kontakt", sciezka: sciezka("kontakt") },
    ]),
  });

  const wyslij = async () => {
    setBlad("");
    // Każdy brak osobno: formularz ma `noValidate`, więc to jedyny komunikat, jaki zobaczy piszący.
    const brak = sprawdzPola(imie, adres, wiadomosc);
    if (brak) {
      setBlad(brak);
      return;
    }
    setTrwa(true);
    try {
      await portalApi.kontakt({
        name: imie.trim(),
        email: adres.trim(),
        subject: temat.trim(),
        message: wiadomosc.trim(),
        strona: pulapka,
      });
      setWyslano(true);
      setImie("");
      setAdres("");
      setTemat("");
      setWiadomosc("");
    } catch (error) {
      setBlad(komunikat(error, "Nie udało się wysłać wiadomości. Spróbuj jeszcze raz albo napisz wprost na support@danaco-nexus.pl."));
    } finally {
      setTrwa(false);
    }
  };

  const tloPanelu = useTlo("noc-horyzont", 0.5);
  return (
    <>
      <NaglowekStrony
        okruszki={[
          { nazwa: "Portal", sciezka: sciezka("glowna") },
          { nazwa: "Kontakt", sciezka: sciezka("kontakt") },
        ]}
        nad="Kontakt"
        tytul="Napisz, co masz do zrobienia"
        opis={OPIS}
      />
      {/* items-start: bez tego karta obok formularza rozciąga się na jego wysokość
          i zostaje pod tekstem kilkaset pikseli pustego tła. */}
      <div className="mt-8 grid items-start gap-10 lg:grid-cols-[minmax(0,1fr)_24rem]">
        <form
          noValidate
          onSubmit={(zdarzenie) => {
            zdarzenie.preventDefault();
            void wyslij();
          }}
          className="flex flex-col gap-5"
        >
          <Pole etykieta="Imię i nazwisko" wartosc={imie} naZmiane={setImie} wymagane autoUzupelnianie="name" />
          <div aria-hidden="true" className="absolute -left-[9999px] h-px w-px overflow-hidden">
            <label>
              Strona internetowa
              <input
                type="text"
                name="strona"
                tabIndex={-1}
                autoComplete="off"
                value={pulapka}
                onChange={(zdarzenie) => setPulapka(zdarzenie.target.value)}
              />
            </label>
          </div>
          <Pole
            etykieta="Adres e-mail"
            typ="email"
            wartosc={adres}
            naZmiane={setAdres}
            wymagane
            autoUzupelnianie="email"
            podpowiedz="Na ten adres wyślemy odpowiedź. Nie trafi on do żadnej wysyłki reklamowej."
          />
          <Pole etykieta="Temat (opcjonalnie)" wartosc={temat} naZmiane={setTemat} />
          <Pole
            etykieta="Treść zapytania"
            wartosc={wiadomosc}
            naZmiane={setWiadomosc}
            wieloliniowe
            wymagane
            podpowiedz="Trzy rzeczy skracają drogę do odpowiedzi: co ma powstać, na jakich plikach pracujesz i ile osób będzie korzystać."
          />
          {blad && <Komunikat tekst={blad} rodzaj="blad" />}
          {wyslano && (
            <Komunikat
              tekst="Wiadomość przyjęta. Odpowiedź pójdzie na podany adres w dni robocze. Zanim odpiszemy, zrób własne zadanie na /wyprobuj – bez rejestracji."
              rodzaj="sukces"
            />
          )}
          <div>
            <Przycisk type="submit" disabled={trwa}>
              {trwa ? "Wysyłanie…" : "Wyślij zapytanie"}
            </Przycisk>
          </div>
        </form>
        <aside className="landing-karta landing-tlo overflow-hidden p-6 md:p-8" style={tloPanelu}>
          <h2 className="font-heading text-2xl font-bold tracking-tight text-fg">Napisz wprost</h2>
          <p className="mt-3 text-sm text-muted">{KONTAKT.opis}</p>
          <p className="mt-4 text-sm">
            <a href={`mailto:${KONTAKT.adresPoczty}`} className="odsylacz-w-tekscie">
              {KONTAKT.adresPoczty}
            </a>
          </p>
          <h2 className="mt-6 font-heading text-base font-semibold text-fg">Dane firmy</h2>
          <address className="mt-2 text-sm not-italic leading-relaxed text-muted">
            {SPRZEDAWCA.nazwa}
            <br />
            {adresSiedziby()}
            {oznaczeniaRejestrowe().map((oznaczenie) => (
              <span key={oznaczenie}>
                <br />
                {oznaczenie}
              </span>
            ))}
          </address>
        </aside>
      </div>

      <Sekcja nad="Zanim napiszesz" tytul="Może odpowiedź już czeka" opis="Najczęstsze sprawy załatwisz od ręki – bez czekania na odpowiedź.">
        <SiatkaKart kolumny={3}>
          {ZANIM_NAPISZESZ.map((pozycja) => (
            <Karta
              key={pozycja.adres}
              tytul={
                <Odsylacz adres={pozycja.adres} className="after:absolute after:inset-0 hover:text-accent">
                  {pozycja.tytul}
                </Odsylacz>
              }
              opis={pozycja.opis}
              okladka={<BlokMedium zrodla={petlaStanu(pozycja.petla)} opis={`Nagranie: ${pozycja.tytul}`} ramka={false} />}
            />
          ))}
        </SiatkaKart>
      </Sekcja>
    </>
  );
}
