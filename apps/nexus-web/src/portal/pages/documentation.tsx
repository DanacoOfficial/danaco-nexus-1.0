// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-web/src/portal/pages/documentation.tsx
// Responsibility:   Implements documentation.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
// Dokumentacja: spis stron po lewej, treść wybranej strony po prawej.

import { BlokMedium, Karta, NaglowekSekcji, SiatkaKart } from "../../website";
import { PETLA_DOKUMENTACJI, petlaStanu } from "../okladki";
import type { IdStanu } from "../../motion";
import { Markdown } from "../../components/markdown";
import { dataPolska, portalApi, type SkrotTresci } from "../api";
import { useZasob } from "../data";
import { artykul, okruszki, seoStrony, usePozycjonowanie } from "../seo";
import { ADRES_ZALOZENIA_KONTA, DOKUMENTY_PLATFORMY } from "../../account-home";
import { sciezka } from "../routes";
import { WSTEP_DOKUMENTACJI } from "./intros";
import { Rozwijany } from "./expandable";
import { Komunikat, Ladowanie, Odsylacz, Okruszki } from "../ui";

const OPIS =
  "Jak uruchomić Nexusa, zlecać zadania, podłączyć pocztę, kalendarz i chmurę oraz pracować z każdym modułem.";

function SpisTresci({ aktywny, pozycje, ladowanie }: { aktywny: string | null; pozycje: SkrotTresci[]; ladowanie: boolean }) {
  if (ladowanie) return <Ladowanie wierszy={4} etykieta="Wczytywanie spisu dokumentacji" />;
  if (pozycje.length === 0)
    return <p className="text-sm text-muted">Spis jest jeszcze pusty. Napisz, czego szukasz – odpiszemy i dopiszemy opis tego zagadnienia.</p>;
  return (
    <nav aria-label="Spis dokumentacji">
      <ul className="flex flex-col gap-1">
        {pozycje.map((pozycja) => {
          const wybrana = pozycja.slug === aktywny;
          return (
            <li key={pozycja.id}>
              <Odsylacz
                adres={sciezka("dokumentacja", pozycja.slug)}
                aria-current={wybrana ? "page" : undefined}
                className={`block rounded-md px-3 py-2 text-sm transition-colors ${
                  wybrana ? "bg-accent-soft text-accent" : "text-muted hover:bg-raised hover:text-fg"
                }`}
              >
                {pozycja.title}
              </Odsylacz>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

function TrescStrony({ slug }: { slug: string }) {
  const zasob = useZasob(() => portalApi.szczegoly("dokumentacja", slug), `dokumentacja:${slug}`);
  const pozycja = zasob.dane;
  usePozycjonowanie({
    tytul: pozycja?.seo?.meta_title || pozycja?.title || "Dokumentacja",
    opis: pozycja?.seo?.meta_description || pozycja?.excerpt || OPIS,
    sciezka: pozycja?.seo?.canonical || sciezka("dokumentacja", slug),
    // „noindex” tylko po 404 z serwera albo z decyzji redakcji (jak w `entry.tsx`).
    noindex: Boolean(pozycja?.seo?.noindex) || zasob.brak,
    dane: pozycja
      ? [
          artykul({
            tytul: pozycja.title,
            opis: pozycja.excerpt,
            sciezka: sciezka("dokumentacja", slug),
            opublikowano: pozycja.published_at,
            zmieniono: pozycja.updated_at,
            typ: "TechArticle",
          }),
          okruszki([
            { nazwa: "Portal", sciezka: sciezka("glowna") },
            { nazwa: "Dokumentacja", sciezka: sciezka("dokumentacja") },
            { nazwa: pozycja.title, sciezka: sciezka("dokumentacja", slug) },
          ]),
        ]
      : undefined,
  });

  if (zasob.ladowanie) {
    // Wysokość ekranu, jak we wpisach: stopka portalu nie podskakuje po wczytaniu treści.
    return (
      <div className="min-h-[100svh]">
        <Ladowanie wierszy={4} etykieta="Wczytywanie strony dokumentacji" />
      </div>
    );
  }
  if (zasob.blad || !pozycja) {
    return (
      <>
        <h1 tabIndex={-1} id="portal-tytul" className="font-heading text-3xl font-semibold text-fg outline-none focus-visible:outline-none">
          Nie znaleziono strony
        </h1>
        <p className="mt-4 text-muted">{zasob.blad || "Tej strony dokumentacji nie ma pod tym adresem. Wybierz zagadnienie ze spisu treści albo poszukaj go w wyszukiwarce portalu."}</p>
      </>
    );
  }
  return (
    <article>
      <p className="inline-flex items-center gap-3 text-xs font-semibold tracking-[0.08em] text-accent uppercase">
        <span aria-hidden="true" className="h-px w-8 bg-current" />
        Dokumentacja
      </p>
      <h1
        tabIndex={-1}
        id="portal-tytul"
        className="mt-4 font-heading text-4xl leading-[1.05] font-bold tracking-tighter text-balance text-fg outline-none focus-visible:outline-none md:text-5xl"
      >
        {pozycja.title}
      </h1>
      {pozycja.excerpt && <p className="mt-5 max-w-3xl text-lg leading-relaxed text-muted">{pozycja.excerpt}</p>}
      {/* Data zmiany treści (import bez zmian jej nie przesuwa): czytelnik widzi, czy opis
          odpowiada obecnej wersji – audyt SEO, raport 02, ustalenie 14. */}
      <p className="mt-2 text-xs text-subtle">
        <time dateTime={pozycja.updated_at}>Zaktualizowano {dataPolska(pozycja.updated_at)}</time>
      </p>
      {PETLA_DOKUMENTACJI[slug] && (
        <div className="mt-8 max-w-3xl">
          <BlokMedium zrodla={petlaStanu(PETLA_DOKUMENTACJI[slug])} opis={`Nagranie: ${pozycja.title}`} />
        </div>
      )}
      <div className="mt-8 max-w-prose">
        {pozycja.body ? <Markdown text={pozycja.body} proza /> : <Komunikat tekst="Ta strona powstaje. Zanim się ukaże, odpowiemy na pytanie pocztą: support@danaco-nexus.pl." />}
      </div>
    </article>
  );
}

/** Trzy materiały na start – z pętlą ekranu, którego dotyczą. */
const ZACZNIJ_OD: { slug: string; tytul: string; opis: string; petla: IdStanu }[] = [
  { slug: "pierwsze-uruchomienie", tytul: "Pierwsze uruchomienie", opis: "Od wejścia na stronę do pierwszego gotowego pliku.", petla: "widoki" },
  { slug: "jak-zlecac-zadania", tytul: "Jak zlecać zadania", opis: "Co napisać, żeby od razu dostać właściwy plik.", petla: "podglad-pliku" },
  { slug: "mapa-modulow", tytul: "Co gdzie znajdziesz", opis: "Pasek modułów i to, co kryje się pod każdą ikoną.", petla: "szuflada" },
];

function Wprowadzenie({ pusty }: { pusty: boolean }) {
  usePozycjonowanie({
    ...seoStrony("/portal/dokumentacja"),
    sciezka: sciezka("dokumentacja"),
    dane: okruszki([
      { nazwa: "Portal", sciezka: sciezka("glowna") },
      { nazwa: "Dokumentacja", sciezka: sciezka("dokumentacja") },
    ]),
  });
  return (
    <>
      <NaglowekSekcji poziom="h1" nad="Dokumentacja" tytul="Uruchom Nexusa i podłącz swoje konta" akapit={OPIS} />
      {!pusty && (
        <div className="mt-10">
          <SiatkaKart kolumny={3}>
            {ZACZNIJ_OD.map((pozycja) => (
              <Karta
                key={pozycja.slug}
                nad="Zacznij od"
                tytul={
                  <Odsylacz adres={sciezka("dokumentacja", pozycja.slug)} className="after:absolute after:inset-0 hover:text-accent">
                    {pozycja.tytul}
                  </Odsylacz>
                }
                opis={pozycja.opis}
                okladka={<BlokMedium zrodla={petlaStanu(pozycja.petla)} opis={`Nagranie: ${pozycja.tytul}`} ramka={false} />}
              />
            ))}
          </SiatkaKart>
        </div>
      )}
      {/* Spis bywa pusty (dokumentacja jest redagowana w panelu), a wtedy „wybierz zagadnienie
          ze spisu treści” każe zrobić coś niewykonalnego. W takim stanie strona mówi, co jest,
          i podaje dwa wyjścia, które działają już teraz. */}
      {pusty ? (
        <p className="mt-4 max-w-prose text-muted">
          Spis dokumentacji jeszcze powstaje. Zanim się zapełni:{" "}
          <Odsylacz adres={ADRES_ZALOZENIA_KONTA} className="odsylacz-w-tekscie">
            załóż konto i sprawdź Nexusa na własnym zadaniu
          </Odsylacz>{" "}
          albo{" "}
          <Odsylacz adres={DOKUMENTY_PLATFORMY.kontakt} className="odsylacz-w-tekscie">
            napisz, czego potrzebujesz
          </Odsylacz>{" "}
          – podeślemy opis zagadnienia.
        </p>
      ) : (
        // Strona dokumentacji bez wybranego zagadnienia była jednym zdaniem obok spisu —
        // najuboższą stroną w całym serwisie (299 znaków przy 2300 na blogu). Wejście do
        // dokumentacji ma powiedzieć, co tu jest i od czego zacząć, zamiast odsyłać dalej.
        // „ze spisu treści”, a nie „obok”: spis stoi obok tekstu dopiero na szerokim
        // ekranie. Na telefonie jest **nad** tekstem, więc „obok” kazało szukać czegoś,
        // czego tam nie ma.
        <div className="mt-10 max-w-prose space-y-4 text-muted">
          <p>{WSTEP_DOKUMENTACJI}</p>
          {/* Tytuły materiałów w cudzysłowie: bez niego zdanie „Pasek modułów opisuje Co
              gdzie znajdziesz” czyta się jak dwa orzeczenia bez spójnika. */}
          <p>
            Zacznij od trzech materiałów. „
            <Odsylacz
              adres={sciezka("dokumentacja", "pierwsze-uruchomienie")}
              className="font-medium odsylacz-w-tekscie"
            >
              Pierwsze uruchomienie
            </Odsylacz>
            ” prowadzi od wejścia na stronę do pierwszego gotowego pliku. „
            <Odsylacz
              adres={sciezka("dokumentacja", "jak-zlecac-zadania")}
              className="font-medium odsylacz-w-tekscie"
            >
              Jak zlecać zadania
            </Odsylacz>
            ” mówi, co napisać, żeby dostać właściwy plik. Pasek modułów opisuje „
            <Odsylacz
              adres={sciezka("dokumentacja", "mapa-modulow")}
              className="font-medium odsylacz-w-tekscie"
            >
              Co gdzie znajdziesz
            </Odsylacz>
            ”.
          </p>
          <p>
            Dalej idą osobne części: poczta i kalendarz, pliki i chmura osobista, twórca stron,
            praca głosem oraz urządzenia i granice zgody.
          </p>
          <p>
            Poradniki i odpowiedzi na częste pytania stoją w{" "}
            <Odsylacz adres={sciezka("wiedza")} className="odsylacz-w-tekscie">
              centrum wiedzy
            </Odsylacz>
            , a&nbsp;o&nbsp;pracy z Nexusem piszemy na{" "}
            <Odsylacz adres={sciezka("blog")} className="odsylacz-w-tekscie">
              blogu
            </Odsylacz>
            .
          </p>
        </div>
      )}
    </>
  );
}

export function Dokumentacja({ slug }: { slug: string | null }) {
  const spis = useZasob(() => portalApi.lista({ typ: "dokumentacja", na_stronie: 50 }), "spis-dokumentacji");
  const pozycje = spis.dane?.items ?? [];
  return (
    <div className="pt-8 md:pt-12">
      <Okruszki
        pozycje={[
          { nazwa: "Portal", sciezka: sciezka("glowna") },
          { nazwa: "Dokumentacja", sciezka: sciezka("dokumentacja") },
        ]}
      />
      <div className="mt-8 grid grid-cols-[minmax(0,1fr)] gap-10 md:mt-10 lg:grid-cols-[16rem_minmax(0,1fr)]">
        <aside className="lg:sticky lg:top-24 lg:self-start">
          <Rozwijany etykieta="Spis treści" otwartyDomyslnie={!slug}>
            <SpisTresci aktywny={slug} pozycje={pozycje} ladowanie={spis.ladowanie} />
          </Rozwijany>
        </aside>
        <div className="min-h-[24rem]">{slug ? <TrescStrony slug={slug} /> : <Wprowadzenie pusty={!spis.ladowanie && pozycje.length === 0} />}</div>
      </div>
    </div>
  );
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
