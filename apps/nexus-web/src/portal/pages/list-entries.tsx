// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-web/src/portal/pages/list-entries.tsx
// Responsibility:   Implements list-entries.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
// Lista treści portalu: blog i centrum wiedzy (strona z filtrem znaczników i stronicowaniem).

import { useState } from "react";
import { dataPolska, portalApi, type RodzajTresci, type SkrotTresci } from "../api";
import { useZasob } from "../data";
import { okruszki, seoStrony, usePozycjonowanie } from "../seo";
import { ADRES_ZALOZENIA_KONTA, DOKUMENTY_PLATFORMY } from "../../account-home";
import { sciezka, type PortalStrona } from "../routes";
import { Rozwijany } from "./expandable";
import { Komunikat, Ladowanie, NaglowekStrony, Odsylacz, Przycisk, Znacznik } from "../ui";
import { Karta } from "../../website";
import { okladkaKampanii, tematMaterialu } from "../okladki";

const NA_STRONIE = 9;

export function KartaWpisu({ pozycja, adres }: { pozycja: SkrotTresci; adres: string }) {
  const temat = tematMaterialu(pozycja.tags, pozycja.slug);
  return (
    <li className="flex h-full">
      <Karta
        okladka={
          <img
            src={okladkaKampanii(temat)}
            alt=""
            loading="lazy"
            decoding="async"
            width={1280}
            height={720}
            className="aspect-video w-full object-cover"
          />
        }
        nad={pozycja.published_at ? <time dateTime={pozycja.published_at}>{dataPolska(pozycja.published_at)}</time> : undefined}
        tytul={
          // Cała karta prowadzi do wpisu: odsyłacz tytułu rozciąga pole kliknięcia na kartę.
          <Odsylacz adres={adres} className="after:absolute after:inset-0 hover:text-accent">
            {pozycja.title}
          </Odsylacz>
        }
        opis={pozycja.excerpt}
        stopka={
          pozycja.tags.length > 0 ? (
            <ul className="flex flex-wrap gap-2">
              {pozycja.tags.map((znacznik) => (
                <li key={znacznik}>
                  <Znacznik tekst={znacznik} />
                </li>
              ))}
            </ul>
          ) : undefined
        }
      />
    </li>
  );
}

export function ListaWpisow({
  strona,
  rodzaj,
  tytul,
  opis,
  wstep,
}: {
  strona: PortalStrona;
  rodzaj: RodzajTresci;
  tytul: string;
  opis: string;
  /** Wstęp 80–120 słów pod nagłówkiem. */
  wstep?: string;
}) {
  const [numer, setNumer] = useState(1);
  const [tag, setTag] = useState("");
  const adresListy = sciezka(strona);
  const lista = useZasob(
    () => portalApi.lista({ typ: rodzaj, tag, strona: numer, na_stronie: NA_STRONIE }),
    `${rodzaj}:${tag}:${numer}`,
  );
  const znaczniki = useZasob(() => portalApi.znaczniki(rodzaj), `znaczniki:${rodzaj}`);

  // Tytuł i opis w znacznikach idą ze wspólnego pliku z serwerem; propsy opisują nagłówek strony.
  usePozycjonowanie({
    ...seoStrony(adresListy, { tytul, opis }),
    sciezka: adresListy,
    dane: okruszki([
      { nazwa: "Portal", sciezka: sciezka("glowna") },
      { nazwa: tytul, sciezka: adresListy },
    ]),
  });

  const pozycje = lista.dane?.items ?? [];
  return (
    <>
      <NaglowekStrony
        okruszki={[
          { nazwa: "Portal", sciezka: sciezka("glowna") },
          { nazwa: tytul, sciezka: adresListy },
        ]}
        nad={rodzaj === "blog" ? "Blog" : "Poradniki"}
        tytul={tytul}
        opis={opis}
      >
        {wstep && <p className="max-w-4xl text-base leading-relaxed text-muted">{wstep}</p>}
      </NaglowekStrony>
      {(znaczniki.dane?.length ?? 0) > 0 && (
        // Na telefonie dziesięć przycisków zajmowało pierwszy ekran przed pierwszym wpisem
        //: znaczniki są zwinięte pod nagłówkiem „Znaczniki”, a od 640 px widoczne.
        <div className="mt-6">
          <Rozwijany etykieta="Znaczniki" otwartyDomyslnie={false} odSzerokosci={640}>
            <nav aria-label="Filtr znaczników" className="flex flex-wrap gap-2">
              <Przycisk
                wariant={tag === "" ? "glowny" : "drugorzedny"}
                aria-pressed={tag === ""}
                onClick={() => {
                  setTag("");
                  setNumer(1);
                }}
              >
                Wszystkie
              </Przycisk>
              {(znaczniki.dane ?? []).slice(0, 10).map((pozycja) => (
                <Przycisk
                  key={pozycja.tag}
                  wariant={tag === pozycja.tag ? "glowny" : "drugorzedny"}
                  aria-pressed={tag === pozycja.tag}
                  onClick={() => {
                    setTag(pozycja.tag);
                    setNumer(1);
                  }}
                >
                  {pozycja.tag} ({pozycja.count})
                </Przycisk>
              ))}
            </nav>
          </Rozwijany>
        </div>
      )}
      <div className={`mt-8 ${lista.ladowanie ? "min-h-[24rem]" : ""}`}>
        {lista.ladowanie && <Ladowanie wierszy={3} etykieta="Wczytywanie listy" />}
        {!lista.ladowanie && lista.blad && <Komunikat tekst={lista.blad} rodzaj="blad" />}
        {!lista.ladowanie && !lista.blad && pozycje.length === 0 && (
          tag ? (
            <Komunikat tekst={`Nic nie pasuje do znacznika „${tag}”. Wybierz „Wszystkie”, aby zobaczyć całą listę.`} />
          ) : (
            // Pusta sekcja nie odsyła do dokumentacji, bo ta też bywa pusta. Te dwa wyjścia
            // działają niezależnie od tego, czy redakcja zdążyła cokolwiek opublikować.
            <div className="max-w-prose">
              <Komunikat tekst="Ta sekcja czeka na pierwsze materiały." />
              <p className="mt-4 text-sm text-muted">
                Zanim się zapełni:{" "}
                <Odsylacz adres={ADRES_ZALOZENIA_KONTA} className="odsylacz-w-tekscie">
                  załóż konto i sprawdź Nexusa na własnym zadaniu
                </Odsylacz>{" "}
                albo{" "}
                <Odsylacz adres={DOKUMENTY_PLATFORMY.kontakt} className="odsylacz-w-tekscie">
                  napisz, czego potrzebujesz
                </Odsylacz>
                .
              </p>
            </div>
          )
        )}
        {pozycje.length > 0 && (
          <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {pozycje.map((pozycja) => (
              <KartaWpisu key={pozycja.id} pozycja={pozycja} adres={sciezka(strona, pozycja.slug)} />
            ))}
          </ul>
        )}
      </div>
      {(lista.dane?.pages ?? 1) > 1 && (
        <nav aria-label="Stronicowanie" className="mt-8 flex items-center justify-center gap-3">
          <Przycisk wariant="drugorzedny" disabled={numer <= 1} onClick={() => setNumer(numer - 1)}>
            Poprzednia
          </Przycisk>
          <p aria-live="polite" className="text-sm text-muted">
            Strona {lista.dane?.page} z {lista.dane?.pages}
          </p>
          <Przycisk
            wariant="drugorzedny"
            disabled={numer >= (lista.dane?.pages ?? 1)}
            onClick={() => setNumer(numer + 1)}
          >
            Następna
          </Przycisk>
        </nav>
      )}
    </>
  );
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
