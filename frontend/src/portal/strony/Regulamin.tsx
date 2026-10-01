// Regulamin świadczenia usług: treść z tresc-prawna.ts, jeden nagłówek pierwszego stopnia, spis rozdziałów.

import { Markdown } from "../../components/Markdown";
import { okruszki, usePozycjonowanie } from "../seo";
import { REGULAMIN as DOKUMENT } from "../tresc-prawna";
import { sciezka } from "../trasy";
import { NaglowekStrony, Odsylacz } from "../ui";

export function Regulamin() {
  usePozycjonowanie({
    tytul: DOKUMENT.tytul,
    opis: DOKUMENT.opis,
    sciezka: "/portal/regulamin",
    dane: okruszki([
      { nazwa: "Portal", sciezka: sciezka("glowna") },
      { nazwa: DOKUMENT.tytul, sciezka: "/portal/regulamin" },
    ]),
  });

  return (
    <div>
      <NaglowekStrony okruszki={[
          { nazwa: "Portal", sciezka: sciezka("glowna") },
          { nazwa: DOKUMENT.tytul, sciezka: "/portal/regulamin" },
        ]} nad="Dokumenty" tytul={DOKUMENT.tytul} opis={DOKUMENT.opis}>
        <p className="text-sm text-subtle">
          Wersja {DOKUMENT.wersja} · obowiązuje od {DOKUMENT.obowiazujeOd}
        </p>
      </NaglowekStrony>

      {/* Spis rozdziałów przyklejony obok tekstu na szerokim ekranie; na telefonie nad tekstem. */}
      <div className="mt-8 grid grid-cols-[minmax(0,1fr)] gap-10 lg:grid-cols-[18rem_minmax(0,1fr)]">
        <nav aria-label="Spis rozdziałów" className="landing-karta self-start p-5 lg:sticky lg:top-24 lg:max-h-[calc(100dvh-7rem)] lg:overflow-y-auto">
          <h2 className="text-xs font-semibold tracking-[0.08em] text-accent uppercase">Spis rozdziałów</h2>
          <ol className="mt-3 grid gap-1.5">
            {DOKUMENT.sekcje.map((sekcja) => (
              <li key={sekcja.id}>
                <a href={`#${sekcja.id}`} className="stopka-odsylacz inline-flex text-sm text-muted pointer-coarse:min-h-11 pointer-coarse:items-center">
                  {sekcja.tytul}
                </a>
              </li>
            ))}
          </ol>
        </nav>

        <div className="max-w-prose">
          {DOKUMENT.sekcje.map((sekcja) => (
            <section key={sekcja.id} aria-labelledby={sekcja.id} className="mt-12 first:mt-0 scroll-mt-24">
              <h2 id={sekcja.id} className="font-heading text-2xl font-bold tracking-tight text-fg sm:text-3xl">
                {sekcja.tytul}
              </h2>
              <div className="mt-4">
                <Markdown text={sekcja.tresc} />
              </div>
            </section>
          ))}
        </div>
      </div>

      <nav aria-label="Powiązane dokumenty" className="mt-12 border-t border-line pt-6">
        <h2 className="text-sm font-semibold text-fg">Powiązane dokumenty</h2>
        <ul className="mt-3 flex flex-wrap gap-x-6 gap-y-2">
          <li>
            <Odsylacz adres="/portal/prywatnosc" className="text-sm text-accent hover:text-fg">
              Polityka prywatności
            </Odsylacz>
          </li>
          <li>
            <Odsylacz adres="/portal/cookies" className="text-sm text-accent hover:text-fg">
              Pliki cookie
            </Odsylacz>
          </li>
          <li>
            <Odsylacz adres={sciezka("cennik")} className="text-sm text-accent hover:text-fg">
              Cennik
            </Odsylacz>
          </li>
        </ul>
      </nav>
    </div>
  );
}
