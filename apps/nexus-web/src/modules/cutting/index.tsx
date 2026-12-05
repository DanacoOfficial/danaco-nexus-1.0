// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-web/src/modules/cutting/index.tsx
// Responsibility:   Implements index.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
// Moduł „Wycinanie”: zaznaczasz obiekt myszką na zdjęciu albo filmie, oglądasz maskę
// i piszesz do Nexusa, co z nią zrobić (rozmyć tło, wstawić na nowe, zmienić kolor).
//
// Maskę liczy program sam3 w piaskownicy (POST /api/wycinanie/maska — ta sama droga co
// run_program agenta). Rozmowa obok to zwykła rozmowa z agentem: dostaje plik i maskę
// jako załączniki i sam dobiera programy do dalszej pracy.

import { useEffect, useRef, useState } from "react";
import { downloadUrl, type FileInfo } from "../../api";
import { Composer } from "../../components/composer";
import { AssistantMessage, UserMessage } from "../../components/turns";
import { ZaznaczanieObrazu, type Zaznaczenie } from "../../components/selection-image";
import { useChat } from "../../shell/use-chat";
import type { ModulePageProps, NexusModule } from "../registry";
import { cancelJob, errorText, requestJson, waitForJob, type JobState } from "../_creative/http";
import { ScissorsIcon } from "../_creative/icons";
import { ErrorBanner, FileDrop, ModuleHeader, Spinner } from "../_creative/ui";

const BASE = "/api/wycinanie";
const AKCEPTOWANE = ".jpg,.jpeg,.png,.mp4,.webm,.mov,.m4v";

type Rodzaj = "zdjecie" | "film";

function rodzajPliku(plik: FileInfo): Rodzaj {
  return plik.mime.startsWith("video/") || /\.(mp4|webm|mov|m4v)$/i.test(plik.name) ? "film" : "zdjecie";
}

/** Wymiary oryginału — kliknięcia przeliczamy na piksele pliku, a nie ekranu. */
function useWymiary(plik: FileInfo | null): { szerokosc: number; wysokosc: number } | null {
  const [wymiary, setWymiary] = useState<{ szerokosc: number; wysokosc: number } | null>(null);
  useEffect(() => {
    setWymiary(null);
    if (!plik) return;
    const adres = downloadUrl(plik, true);
    if (rodzajPliku(plik) === "film") {
      const wideo = document.createElement("video");
      wideo.preload = "metadata";
      wideo.onloadedmetadata = () => setWymiary({ szerokosc: wideo.videoWidth, wysokosc: wideo.videoHeight });
      wideo.src = adres;
    } else {
      const obraz = new Image();
      obraz.onload = () => setWymiary({ szerokosc: obraz.naturalWidth, wysokosc: obraz.naturalHeight });
      obraz.src = adres;
    }
  }, [plik]);
  return wymiary;
}

function WycinaniePage(_: ModulePageProps) {
  const [zrodlo, setZrodlo] = useState<FileInfo | null>(null);
  const [wyniki, setWyniki] = useState<FileInfo[]>([]);
  const [zadanie, setZadanie] = useState<JobState | null>(null);
  const [blad, setBlad] = useState("");
  const przerwij = useRef<AbortController | null>(null);
  const wymiary = useWymiary(zrodlo);
  const rodzaj = zrodlo ? rodzajPliku(zrodlo) : "zdjecie";
  const chat = useChat({ onUnauthorized: () => window.location.reload() });
  const [prefill, setPrefill] = useState("");

  useEffect(() => () => przerwij.current?.abort(), []);

  const policz = async (zaznaczenie: Zaznaczenie, klatki = 12) => {
    if (!zrodlo) return;
    setBlad("");
    przerwij.current?.abort();
    przerwij.current = new AbortController();
    try {
      const start = await requestJson<JobState>("POST", `${BASE}/maska`, {
        file_id: zrodlo.id,
        nazwa: zrodlo.name,
        film: rodzaj === "film",
        klatki,
        ...zaznaczenie,
      });
      setZadanie(start);
      const koniec = await waitForJob(BASE, start, setZadanie, przerwij.current.signal);
      setZadanie(koniec);
      if (koniec.status === "done" && koniec.result) setWyniki(koniec.result.files);
      else if (koniec.status === "failed") setBlad(koniec.error || "Nie udało się policzyć maski.");
    } catch (failure) {
      if (!przerwij.current?.signal.aborted) setBlad(errorText(failure));
    }
  };

  const podglad = wyniki.find((plik) => plik.name.startsWith("podglad"));
  const maska = wyniki.find((plik) => plik.name === "maska.png" || plik.name === "maski.zip");
  const liczy = zadanie?.status === "running";

  const wyslij = async (tekst: string, pliki: FileInfo[]) => {
    // Pierwsza wiadomość zabiera ze sobą plik i maskę — agent widzi je jako załączniki.
    const zalaczniki = chat.currentId ? pliki : [...(zrodlo ? [zrodlo] : []), ...(maska ? [maska] : []), ...pliki];
    const opis =
      !chat.currentId && maska
        ? `${tekst}\n\n(Maska obiektu: ${maska.name} – biały to zaznaczony obiekt, czarny to reszta.)`
        : tekst;
    return (await chat.send(opis, zalaczniki)) !== null;
  };

  return (
    <div className="flex h-full min-h-0 flex-col">
      <ModuleHeader title="Wycinanie" subtitle="Zaznacz obiekt myszką, obejrzyj maskę i powiedz, co dalej" />
      <div className="grid min-h-0 flex-1 gap-4 overflow-y-auto p-4 md:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)] md:p-6">
        <section className="min-w-0 space-y-3">
          <ErrorBanner text={blad} onClose={() => setBlad("")} />
          {!zrodlo ? (
            <FileDrop
              accept={AKCEPTOWANE}
              hint="Zdjęcie (JPG, PNG) albo film (MP4, WEBM, MOV)"
              onUploaded={(plik) => {
                setZrodlo(plik);
                setWyniki([]);
              }}
              onError={setBlad}
            />
          ) : !wymiary ? (
            <Spinner label="Wczytuję plik…" />
          ) : (
            <>
              <div className="flex items-center gap-2 text-sm text-muted">
                <span className="flex-1 truncate">{zrodlo.name}</span>
                <button
                  type="button"
                  className="rounded-lg border border-line px-2.5 py-1 hover:text-fg"
                  onClick={() => {
                    setZrodlo(null);
                    setWyniki([]);
                    setZadanie(null);
                  }}
                >
                  Inny plik
                </button>
              </div>
              <ZaznaczanieObrazu
                key={zrodlo.id}
                src={downloadUrl(zrodlo, true)}
                rodzaj={rodzaj}
                szerokosc={wymiary.szerokosc}
                wysokosc={wymiary.wysokosc}
                zatwierdz={rodzaj === "film" ? "Podgląd maski (12 klatek)" : "Pokaż maskę"}
                zajete={liczy}
                onZatwierdz={(zaznaczenie) => void policz(zaznaczenie)}
              />
              {liczy && (
                <div className="flex items-center gap-3">
                  <Spinner label={zadanie?.progress || "Liczę maskę…"} />
                  {zadanie && (
                    <button type="button" className="text-sm text-muted hover:text-fg" onClick={() => void cancelJob(BASE, zadanie.id)}>
                      Przerwij
                    </button>
                  )}
                </div>
              )}
              {podglad && (
                <div className="space-y-2">
                  {podglad.name.endsWith(".mp4") ? (
                    <video src={downloadUrl(podglad, true)} controls loop muted className="w-full rounded-xl border border-line" />
                  ) : (
                    <img src={downloadUrl(podglad, true)} alt="Podgląd maski" className="w-full rounded-xl border border-line" />
                  )}
                  <div className="flex flex-wrap gap-3 text-sm">
                    {wyniki.map((plik) => (
                      <a key={plik.id} href={downloadUrl(plik)} className="text-accent hover:underline">
                        Pobierz {plik.name}
                      </a>
                    ))}
                  </div>
                  <p className="text-xs text-muted">
                    Maska nie pasuje? Dodaj kliknięcia albo zmień ramkę i policz jeszcze raz. Pasuje – napisz obok, co dalej.
                  </p>
                </div>
              )}
            </>
          )}
        </section>
        <section className="flex min-h-[420px] min-w-0 flex-col rounded-2xl border border-line bg-raised">
          <div className="flex-1 space-y-5 overflow-y-auto p-4">
            {(chat.detail?.turns ?? []).length === 0 ? (
              <div className="space-y-2 text-sm text-muted">
                <p>Gdy maska pasuje, napisz, co z nią zrobić – Nexus dostanie plik i maskę.</p>
                {["Rozmyj tło, obiekt ma zostać ostry", "Wstaw obiekt na białe tło", "Zmień kolor obiektu na granatowy"].map((przyklad) => (
                  <button
                    key={przyklad}
                    type="button"
                    className="block rounded-lg border border-line px-2.5 py-1 text-left hover:text-fg"
                    onClick={() => setPrefill(przyklad)}
                  >
                    {przyklad}
                  </button>
                ))}
              </div>
            ) : (
              (chat.detail?.turns ?? []).map((turn, index) =>
                turn.type === "user" ? (
                  <UserMessage key={`u${turn.id}`} turn={turn} onPreview={(plik) => window.open(downloadUrl(plik, true), "_blank")} />
                ) : (
                  <AssistantMessage
                    key={`a${turn.run_id ?? index}-${index}`}
                    turn={turn}
                    onPreview={(plik) => window.open(downloadUrl(plik, true), "_blank")}
                    ostatnia={index === (chat.detail?.turns.length ?? 0) - 1}
                  />
                ),
              )
            )}
          </div>
          <div className="border-t border-line/60 p-2">
            <Composer
              conversationId={chat.currentId}
              running={chat.activeRun !== null}
              onSend={wyslij}
              onStop={chat.stop}
              droppedFiles={[]}
              onDroppedConsumed={() => undefined}
              prefill={prefill}
              onPrefillConsumed={() => setPrefill("")}
            />
          </div>
        </section>
      </div>
    </div>
  );
}

export const module: NexusModule = {
  id: "wycinanie",
  label: "Wycinanie",
  description: "Zaznacz obiekt myszką na zdjęciu albo filmie, obejrzyj maskę i powiedz Nexusowi, co z nią zrobić.",
  icon: ScissorsIcon,
  order: 63,
  Page: WycinaniePage,
};

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
