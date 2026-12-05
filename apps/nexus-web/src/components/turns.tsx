// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-web/src/components/turns.tsx
// Responsibility:   Implements turns.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
// Wyświetlanie tur rozmowy: wiadomości użytkownika, odpowiedzi, przemyślenia, działania narzędzi
// i podagentów (zwijane bloki z własnym tekstem i narzędziami).

import { useEffect, useRef, useState } from "react";
import { api, type AssistantTurn, type FileInfo, type TurnItem, type UserTurn } from "../api";
import { agentInfo, agentStats, toolDetail, toolLabel, type AgentInfo } from "../run-state";
import { KartaZaznaczenia } from "./card-selection";
import { NagranieKroku } from "./recording-step";
import { ograniczonyRuch, ZnakRuchu, type MomentZnaku } from "../motion";
import { adresNaZywo, useOtwieraniePaneli } from "../shell/panels/context-panels";
import { FileCard } from "./file-card";
import { AlertIcon, CheckIcon, ChevronIcon, Logo, MicIcon, ToolIcon } from "./icons";
import { useNexusOne } from "../nexus-one";
import { Markdown } from "./markdown";
import { ogloszenie } from "../ui/area-announcements";
import { Button } from "../ui";
import { jestOdmowaWizerunku, OknoZgodyWizerunku } from "../modules/likeness/consent-likeness";

/**
 * Zgłasza oczekiwanie na pierwsze słowo odpowiedzi do stałego obszaru „status” powłoki.
 * Region istnieje przed turą, więc sam wpis treści wystarcza do ogłoszenia (WCAG 2.2, 4.1.3).
 */
function useOgloszenieOczekiwania(czekanie: boolean): void {
  useEffect(() => {
    if (!czekanie) return;
    ogloszenie("Pracuję nad odpowiedzią.");
    return () => ogloszenie("");
  }, [czekanie]);
}

/**
 * Czy zadanie stoi w kolejce dłużej, niż powinno.
 *
 * Zadanie czeka w stanie „queued”, dopóki nie weźmie go proces roboczy — zwykle ułamek
 * sekundy. Gdy procesu nie ma albo jest zajęty, tura wygląda dokładnie tak samo jak praca
 * w toku: kropki migają w nieskończoność i nic tego nie prostuje. Po progu mówimy wprost,
 * że zadanie czeka, zamiast udawać, że agent myśli.
 */
const PROG_KOLEJKI_MS = 45_000;

function useDlugaKolejka(wKolejce: boolean): boolean {
  const [dlugo, setDlugo] = useState(false);
  useEffect(() => {
    if (!wKolejce) {
      setDlugo(false);
      return;
    }
    const czasomierz = window.setTimeout(() => setDlugo(true), PROG_KOLEJKI_MS);
    return () => window.clearTimeout(czasomierz);
  }, [wKolejce]);
  return dlugo;
}

/**
 * Miejsce zadania w kolejce, gdy wszystkie miejsca procesu roboczego są zajęte.
 *
 * Plan obiecuje kilka zadań naraz, ale miejsca serwera są wspólne dla wszystkich kont. Zadanie,
 * które nie ruszyło od razu, mówi, ile przed nim czeka — zamiast migać kropkami bez końca.
 * Pierwsze pytanie idzie po kilku sekundach: zwykle zadanie rusza szybciej i nic się nie pokazuje.
 */
const OPOZNIENIE_POZYCJI_MS = 5_000;
const ODSWIEZANIE_POZYCJI_MS = 10_000;

function usePozycjaWKolejce(runId: string | null, wKolejce: boolean): number | null {
  const [pozycja, setPozycja] = useState<number | null>(null);
  useEffect(() => {
    if (!wKolejce || !runId) {
      setPozycja(null);
      return;
    }
    let aktualne = true;
    let odswiezanie: number | undefined;
    const pobierz = () =>
      api
        .run(runId)
        .then((stan) => {
          if (aktualne) setPozycja(typeof stan.pozycja === "number" ? stan.pozycja : null);
        })
        .catch(() => undefined);
    const start = window.setTimeout(() => {
      void pobierz();
      odswiezanie = window.setInterval(() => void pobierz(), ODSWIEZANIE_POZYCJI_MS);
    }, OPOZNIENIE_POZYCJI_MS);
    return () => {
      aktualne = false;
      window.clearTimeout(start);
      if (odswiezanie !== undefined) window.clearInterval(odswiezanie);
    };
  }, [runId, wKolejce]);
  return pozycja;
}

function opisPozycji(pozycja: number): string {
  return pozycja <= 1
    ? "Twoje zadanie jest następne w kolejce – ruszy, gdy zwolni się miejsce na serwerze."
    : `Twoje zadanie jest ${pozycja}. w kolejce – ruszy samo, gdy zwolnią się miejsca na serwerze.`;
}

type Preview = (file: FileInfo) => void;
type ToolItemData = Extract<TurnItem, { kind: "tool" }>;

export function UserMessage({ turn, onPreview }: { turn: UserTurn; onPreview: Preview }) {
  return (
    <div className="flex animate-rise flex-col items-end gap-2">
      {turn.files.length > 0 && (
        <div className="flex max-w-[85%] flex-wrap justify-end gap-2">
          {turn.files.map((file) => (
            <FileCard key={file.id} file={file} onPreview={onPreview} compact />
          ))}
        </div>
      )}
      {turn.text && (
        <div className="max-w-[85%] rounded-2xl bg-bubble px-4 py-2.5 break-words whitespace-pre-wrap">
          {turn.voice && (
            <MicIcon size={14} className="mr-1.5 inline align-[-2px] text-muted" aria-label="Wypowiedź głosowa" />
          )}
          {turn.text}
        </div>
      )}
    </div>
  );
}

/**
 * Wiadomość wysłana w trakcie pracy agenta. Stoi w jego turze tam, gdzie padła, i mówi,
 * czy agent już ją przeczytał — dostaje ją dopiero po bieżącym kroku, a krok (np. generowanie
 * kilku obrazów) potrafi trwać minuty.
 */
function Dopisek({ item, onPreview }: { item: Extract<TurnItem, { kind: "dopisek" }>; onPreview: Preview }) {
  const odebrany = item.stan === "odebrana";
  return (
    <div className="flex animate-rise flex-col items-end gap-1.5">
      {item.files.length > 0 && (
        <div className="flex max-w-[85%] flex-wrap justify-end gap-2">
          {item.files.map((file) => (
            <FileCard key={file.id} file={file} onPreview={onPreview} compact />
          ))}
        </div>
      )}
      {item.text && (
        <div className="max-w-[85%] rounded-2xl bg-bubble px-4 py-2.5 break-words whitespace-pre-wrap">{item.text}</div>
      )}
      <span className="text-xs text-muted" role="status">
        {odebrany ? "Nexus przeczytał" : "Nexus przeczyta po bieżącym kroku"}
      </span>
    </div>
  );
}

function Thinking({ text, live }: { text: string; live: boolean }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="text-sm">
      <button
        type="button"
        className="inline-flex items-center gap-1.5 rounded-md py-1 text-muted transition-colors hover:text-fg"
        onClick={() => setOpen(!open)}
        aria-expanded={open}
      >
        <ChevronIcon size={15} className={`transition-transform ${open ? "rotate-90" : ""}`} />
        {live ? <span className="shimmer-text">Analizuję…</span> : "Przemyślenia"}
      </button>
      {open && <div className="mt-1 border-l-2 border-line pl-3 whitespace-pre-wrap text-muted">{text}</div>}
    </div>
  );
}

function StatusMark({ running, failed }: { running: boolean; failed: boolean }) {
  return (
    <span
      className={`grid size-5 shrink-0 place-items-center ${failed ? "text-danger" : running ? "text-accent" : "text-success"}`}
    >
      {running ? <span className="spinner size-3.5" /> : failed ? <AlertIcon size={16} /> : <CheckIcon size={16} />}
    </span>
  );
}

/** Czas kroku po polsku: przecinek dziesiętny, cyfry tabelaryczne w miejscu użycia. */
function sekundy(ms: number): string {
  return `${(ms / 1000).toLocaleString("pl-PL", { minimumFractionDigits: 1, maximumFractionDigits: 1 })} s`;
}

/** Narzędzia przeglądarki agenta (browser_open, browser_click, …). */
function jestKrokiemPrzegladarki(nazwa: string): boolean {
  return nazwa.startsWith("browser_");
}

/** Adres strony z kroku otwarcia; pozostałe kroki działają w bieżącej sesji przeglądarki. */
function adresStronyZKroku(item: ToolItemData): string {
  const adres = item.input?.adres;
  return typeof adres === "string" ? adres : "";
}

function PokazNaZywo({ item }: { item: ToolItemData }) {
  const panele = useOtwieraniePaneli();
  if (!panele || !jestKrokiemPrzegladarki(item.name)) return null;
  return (
    <div className="mt-1.5 pl-7">
      <button
        type="button"
        className="rounded-md border border-line-control bg-raised px-2.5 py-1 text-xs font-medium text-fg hover:bg-hover"
        onClick={() => panele.otworzObok({ rodzaj: "preview-www", adres: adresNaZywo(adresStronyZKroku(item)) })}
      >
        Pokaż na żywo
      </button>
    </div>
  );
}

/** Krok narzędzia srodowisko ze strefą studia projektowego: ekran piaskownicy ogląda się w panelu Studio. */
function jestKrokiemStudia(item: ToolItemData): boolean {
  return item.name === "srodowisko" && item.input?.strefa === "design-studio";
}

function PokazStudio() {
  const panele = useOtwieraniePaneli();
  if (!panele) return null;
  return (
    <div className="mt-1.5 pl-7">
      <button
        type="button"
        className="rounded-md border border-line-control bg-raised px-2.5 py-1 text-xs font-medium text-fg hover:bg-hover"
        onClick={() => panele.otworzObok({ rodzaj: "podglad-studia" })}
      >
        Pokaż ekran studia
      </button>
    </div>
  );
}

function ToolItem({ item, onPreview }: { item: ToolItemData; onPreview: Preview }) {
  const running = item.status === "running";
  const failed = item.status === "error" || item.status === "cancelled";
  const detail = toolDetail(item);
  // Odmowa agenta z powodu braku zgody na wizerunek: okno zgody otwiera się samo, gdy krok kończy się
  // na naszych oczach, a przycisk pozwala wrócić do niego później (art. 9 ust. 2 lit. a RODO).
  const brakZgody = failed && jestOdmowaWizerunku(item.summary);
  const [oknoZgody, setOknoZgody] = useState(false);
  const bylWToku = useRef(running);
  useEffect(() => {
    if (running) bylWToku.current = true;
    else if (bylWToku.current && brakZgody) {
      bylWToku.current = false;
      setOknoZgody(true);
    }
  }, [running, brakZgody]);
  return (
    <div
      // Obrys w Aurorze i poświata tylko wtedy, gdy narzędzie pracuje (DESIGN_SYSTEM, sekcja „Aurora i delikatny neon”).
      className={`rounded-2xl border px-3.5 py-2.5 text-sm ${
        failed
          ? "border-danger/40 bg-danger-soft/60"
          : running
            ? "aurora-obrys glow-ai border-transparent bg-raised/60"
            : "border-line bg-raised/60"
      }`}
    >
      <div className="flex min-w-0 items-center gap-2">
        <StatusMark running={running} failed={failed} />
        <ToolIcon size={15} className="shrink-0 text-muted" />
        <span className={`shrink-0 font-medium ${running ? "shimmer-text" : ""}`}>{toolLabel(item.name)}</span>
        {detail && <span className="min-w-0 truncate font-mono text-xs text-muted">{detail}</span>}
        {!running && item.duration_ms ? (
          <span className="ml-auto shrink-0 text-xs text-muted tabular-nums">{sekundy(item.duration_ms)}</span>
        ) : null}
      </div>
      {jestKrokiemPrzegladarki(item.name) && <PokazNaZywo item={item} />}
      {jestKrokiemStudia(item) && <PokazStudio />}
      {(item.progress || item.summary) && (
        <div className={`mt-1 pl-7 break-words whitespace-pre-wrap ${failed ? "text-danger" : "text-muted"}`}>
          {running ? item.progress : item.summary}
        </div>
      )}
      {brakZgody && (
        <div className="mt-2 pl-7">
          <Button variant="secondary" onClick={() => setOknoZgody(true)}>
            Zobacz zgodę na wizerunek
          </Button>
        </div>
      )}
      {oknoZgody && <OknoZgodyWizerunku onClose={() => setOknoZgody(false)} />}
      {running && item.name === "ask_user_selection" && item.zaznaczenie && (
        <KartaZaznaczenia prosba={item.zaznaczenie} />
      )}
      {running && !(item.name === "ask_user_selection" && item.zaznaczenie) && (
        <NagranieKroku
          narzedzie={item.name}
          program={typeof item.input?.polecenie === "string" ? item.input.polecenie : undefined}
        />
      )}
      {item.files.length > 0 && (
        <div className="mt-2.5 grid grid-cols-[repeat(auto-fill,minmax(15rem,1fr))] gap-2 pl-7">
          {item.files.map((file) => (
            <FileCard key={file.id} file={file} onPreview={onPreview} />
          ))}
        </div>
      )}
    </div>
  );
}

function AgentItem({
  item,
  agent,
  onPreview,
}: {
  item: ToolItemData;
  agent: AgentInfo;
  onPreview: Preview;
}) {
  const [open, setOpen] = useState(false);
  const running = item.status === "running";
  const failed = item.status === "error" || item.status === "cancelled";
  const stats = agentStats(agent);
  const description = agent.description || "zadanie";
  const status = running
    ? item.progress || (stats.running ? `Pracuje: ${stats.running} z ${stats.total} narzędzi` : "Pracuje…")
    : item.summary;
  return (
    <div
      className={`rounded-2xl border text-sm ${
        failed
          ? "border-danger/40 bg-danger-soft/60"
          : running
            ? "aurora-obrys glow-ai border-transparent bg-raised/40"
            : "border-line bg-raised/40"
      }`}
    >
      <button
        type="button"
        className="flex w-full min-w-0 items-center gap-2 rounded-2xl px-3.5 py-2.5 text-left transition-colors hover:bg-hover/50"
        onClick={() => setOpen(!open)}
        aria-expanded={open}
      >
        <StatusMark running={running} failed={failed} />
        <ChevronIcon size={15} className={`shrink-0 text-muted transition-transform ${open ? "rotate-90" : ""}`} />
        <span className={`min-w-0 truncate font-medium ${running ? "shimmer-text" : ""}`}>Podagent: {description}</span>
        <span className="ml-auto flex shrink-0 items-center gap-2 text-xs text-muted tabular-nums">
          {agent.background && <span className="rounded-md border border-line px-1.5 py-px">w tle</span>}
          {stats.total > 0 && <span>{stats.total} narz.</span>}
          {!running && item.duration_ms ? <span>{sekundy(item.duration_ms)}</span> : null}
        </span>
      </button>
      {status && !open && (
        <div className={`-mt-1 line-clamp-2 px-3.5 pb-2.5 pl-10 ${failed ? "text-danger" : "text-muted"}`}>{status}</div>
      )}
      {open && (
        <div className="space-y-2.5 border-t border-line px-3.5 py-3">
          {agent.items.length === 0 && !running && item.summary && (
            <div className={failed ? "text-danger" : "text-muted"}>{item.summary}</div>
          )}
          <TurnItems items={agent.items} live={running} onPreview={onPreview} />
          {running && agent.items.length === 0 && <div className="shimmer-text text-muted">Pracuje…</div>}
          {!running && agent.items.length > 0 && item.summary && (
            <div className="rounded-xl border border-line bg-app/60 px-3 py-2">
              <div className="mb-1 text-xs font-medium text-muted uppercase">Wynik</div>
              <div className="break-words whitespace-pre-wrap">{item.summary}</div>
            </div>
          )}
        </div>
      )}
      {!open && item.files.length > 0 && (
        <div className="grid grid-cols-[repeat(auto-fill,minmax(15rem,1fr))] gap-2 px-3.5 pb-3 pl-10">
          {item.files.map((file) => (
            <FileCard key={file.id} file={file} onPreview={onPreview} />
          ))}
        </div>
      )}
    </div>
  );
}

/** Elementy tury lub podagenta (rekurencyjnie – podagenci mogą mieć własne elementy). */
function TurnItems({ items, live, onPreview }: { items: TurnItem[]; live: boolean; onPreview: Preview }) {
  const lastIndex = items.length - 1;
  const nexusOne = useNexusOne();
  return (
    <>
      {items.map((item, index) => {
        if (item.kind === "text") {
          return item.text ? <Markdown key={index} text={item.text} nexusOne={nexusOne} /> : null;
        }
        if (item.kind === "thinking") {
          return <Thinking key={index} text={item.text} live={live && index === lastIndex} />;
        }
        if (item.kind === "notice") {
          return (
            <div key={index} className="rounded-xl border border-line bg-raised px-3.5 py-2 text-sm text-muted">
              {item.text}
            </div>
          );
        }
        if (item.kind === "dopisek") return <Dopisek key={`dopisek-${item.id}`} item={item} onPreview={onPreview} />;
        const agent = agentInfo(item);
        if (agent) return <AgentItem key={item.tool_use_id} item={item} agent={agent} onPreview={onPreview} />;
        return <ToolItem key={item.tool_use_id} item={item} onPreview={onPreview} />;
      })}
    </>
  );
}

/** Moment znaku dla stanu tury: to on niesie informację, czy praca trwa i jak się skończyła. */
function momentTury(turn: AssistantTurn): MomentZnaku {
  if (turn.status === "running" || turn.status === "queued") return "mysli";
  if (turn.status === "failed" || turn.status === "cancelled") return "blad";
  return "sukces";
}

export function AssistantMessage({
  turn,
  onPreview,
  ostatnia = false,
}: {
  turn: AssistantTurn;
  onPreview: Preview;
  /** Czy to ostatnia odpowiedź w rozmowie — tylko ona rozbłyska po skończonej pracy. */
  ostatnia?: boolean;
}) {
  const live = turn.status === "running" || turn.status === "queued";
  const czekanie = live && turn.items.length === 0;
  const dlugaKolejka = useDlugaKolejka(turn.status === "queued");
  const pozycja = usePozycjaWKolejce(turn.run_id, turn.status === "queued");
  useOgloszenieOczekiwania(czekanie);
  return (
    <div className="flex animate-rise gap-3">
      {/* Znak przy odpowiedzi nie jest ozdobą: pulsuje, gdy agent pracuje, rozbłyska po
        skończonej turze i gaśnie przy błędzie. Wcześniej stało tu płaskie logo, więc po
        oknie nie było widać, że cokolwiek się dzieje. */}
      {/* Historia rozmowy zostaje spokojna: rozbłysk „skończone” należy się ostatniej
        odpowiedzi, nie każdej z pięćdziesięciu przy przewijaniu wstecz. Praca w toku
        i niepowodzenie pokazują się zawsze — to informacja, nie ozdoba. */}
      {ograniczonyRuch() || (!ostatnia && momentTury(turn) === "sukces") ? (
        <Logo size={28} className="mt-0.5 shrink-0 rounded-lg" />
      ) : (
        <ZnakRuchu moment={momentTury(turn)} rozmiar={32} className="-mt-0.5 shrink-0" />
      )}
      <div className="min-w-0 flex-1 space-y-3">
        <TurnItems items={turn.items} live={live} onPreview={onPreview} />
        {czekanie && (
          // Sygnał pracy niesie znak przy odpowiedzi (moment „mysli”). Stało tu jeszcze
          // osobne ujęcie `moment-mysli` — dwa znaki obok siebie w tej samej chwili
          // czytały się jak podwojone logo, a każdy z osobna był za mały, żeby go
          // zauważyć. Zostają kropki: mówią „liczy”, nie udając drugiego znaku.
          <div className="flex h-9 items-center" aria-hidden="true">
            <span className="flex items-center gap-1.5">
              {[0, 1, 2].map((dot) => (
                <span
                  key={dot}
                  className="size-2 animate-blink rounded-full bg-muted"
                  style={{ animationDelay: `${dot * 0.18}s` }}
                />
              ))}
            </span>
          </div>
        )}
        {pozycja !== null && (
          <p className="text-sm text-muted" role="status">
            {opisPozycji(pozycja)}
          </p>
        )}
        {dlugaKolejka && (
          <p className="text-sm text-muted">
            Zadanie czeka w kolejce dłużej niż zwykle. Jeśli nic się nie ruszy, odśwież okno
            albo napisz jeszcze raz – nic z Twojej pracy nie przepadło.
          </p>
        )}
        {(turn.status === "failed" || turn.status === "cancelled") && turn.error && (
          // Ten komunikat pojawia się **po** wysłaniu wiadomości, czyli wtedy, gdy nikt
          // już na to miejsce nie patrzy. Bez roli czytnik ekranu go nie ogłosi i osoba
          // niewidoma zostaje z ciszą zamiast z informacją, że zadanie się nie udało.
          // Niepowodzenie ogłaszamy stanowczo (`alert`), anulowanie — spokojnie
          // (`status`), bo to użytkownik je wywołał i wie, co się stało.
          <div
            role={turn.status === "failed" ? "alert" : "status"}
            className={`rounded-xl border px-3.5 py-2 text-sm ${
              turn.status === "failed" ? "border-danger/40 bg-danger-soft text-danger" : "border-line bg-raised text-muted"
            }`}
          >
            {turn.error}
          </div>
        )}
      </div>
    </div>
  );
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
