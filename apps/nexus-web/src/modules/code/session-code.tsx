// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-web/src/modules/code/session-code.tsx
// Responsibility:   Implements session-code.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
// Panel sesji programistycznej w trybie „code” dla projektu (zwykłe API rozmów z meta trybu).

import { useCallback, useEffect, useRef, useState, type FormEvent, type KeyboardEvent } from "react";
import {
  adresLogowaniaZPowrotem,
  api,
  downloadUrl,
  FINAL_EVENTS,
  subscribeRun,
  UTRACONO_PODGLAD,
  ApiError,
  type FileInfo,
  type Turn,
} from "../../api";
import { AssistantMessage, UserMessage } from "../../components/turns";
import { SendIcon, StopIcon } from "../../components/icons";
import { wczytajPelnaHistorie } from "../../full-history";
import { applyRunEvent, emptyAssistantTurn } from "../../run-state";
import { Button, IconButton, Select } from "../../ui";
import { kodApi, zglosZmianeSesji, type CodeConversation, type TrybSesji, type WynikScalenia } from "./api";

const openFile = (file: FileInfo) => window.open(downloadUrl(file, true), "_blank", "noopener");

/** Zdania na start sesji: zakres, w jakim ten moduł naprawdę pracuje. */
const ZACZEPY = [
  "Przejrzyj projekt i powiedz, co tu jest i jak jest zbudowane.",
  "Uruchom testy i napraw to, co się nie zgadza.",
  "Dodaj walidację formularza razem z testami.",
];

export function SesjaKodu({
  project,
  onRunFinished,
  openConversation,
  startOd = "ostatnia",
  sesja,
  wykluczone = [],
  onZmianaSesji,
  etykieta = "Sesja kodu",
}: {
  project: string;
  onRunFinished: () => void;
  openConversation: (id: string) => void;
  /** „ostatnia” – otwiera najnowszą sesję projektu; „nowa” – zaczyna od pustej sesji (druga połówka podziału). */
  startOd?: "ostatnia" | "nowa";
  /** Sesja do otwarcia na starcie (na przykład z panelu okna roboczego); brak takiej sesji – zachowanie według `startOd`. */
  sesja?: string;
  /** Sesje otwarte w drugiej połówce: nie są oferowane na liście wyboru i nie są wybierane na starcie. */
  wykluczone?: string[];
  /** Powiadomienie o zmianie otwartej sesji (null – jeszcze nie założona). */
  onZmianaSesji?: (id: string | null) => void;
  /** Nazwa obszaru dla czytników ekranu; w podziale okna każda połówka ma własną. */
  etykieta?: string;
}) {
  const [conversations, setConversations] = useState<CodeConversation[]>([]);
  const [conversationId, setConversationId] = useState<string | null>(null);
  const [turns, setTurns] = useState<Turn[]>([]);
  const [runId, setRunId] = useState<string | null>(null);
  const [text, setText] = useState("");
  const [error, setError] = useState("");
  const [wybor, setWybor] = useState<TrybSesji | null>(null);
  const [przeglad, setPrzeglad] = useState("");
  const [scalanie, setScalanie] = useState(false);
  const [wynikScalenia, setWynikScalenia] = useState<WynikScalenia | null>(null);
  const unsubscribe = useRef<(() => void) | null>(null);
  const fresh = useRef<string | null>(null);
  const wysylanie = useRef(false);
  const bottom = useRef<HTMLDivElement>(null);
  const finished = useRef(onRunFinished);
  finished.current = onRunFinished;
  const biezacaSesja = useRef<string | null>(null);
  biezacaSesja.current = conversationId;
  const zmiana = useRef(onZmianaSesji);
  zmiana.current = onZmianaSesji;
  const wykluczoneRef = useRef(wykluczone);
  wykluczoneRef.current = wykluczone;
  const projekt = useRef(project);
  projekt.current = project;

  useEffect(() => {
    zmiana.current?.(conversationId);
    setPrzeglad("");
    setWynikScalenia(null);
  }, [conversationId]);
  useEffect(() => () => zmiana.current?.(null), []);

  const follow = useCallback((id: string) => {
    unsubscribe.current?.();
    setRunId(id);
    unsubscribe.current = subscribeRun(
      id,
      (event) => {
        setTurns((current) =>
          current.map((turn) => (turn.type === "assistant" && turn.run_id === id ? applyRunEvent(turn, event) : turn)),
        );
        if (FINAL_EVENTS.has(event.type)) {
          setRunId(null);
          finished.current();
          // Po pierwszym poleceniu sesja dostaje tytuł i datę zmiany.
          zglosZmianeSesji(projekt.current);
        }
      },
      {
        onFatal: (status) => {
          unsubscribe.current = null;
          setRunId(null);
          if (status === 401) {
            window.location.assign(adresLogowaniaZPowrotem());
            return;
          }
          // Stan sesji z serwera bez ponownego śledzenia; wybranie sesji jeszcze raz je wznawia.
          setError(UTRACONO_PODGLAD);
          const sesja = biezacaSesja.current;
          if (sesja) {
            wczytajPelnaHistorie(sesja)
              .then((detail) => setTurns(detail.turns))
              .catch((reason) => setError(reason instanceof Error ? reason.message : String(reason)));
          }
        },
      },
    );
  }, []);

  const load = useCallback(
    async (id: string) => {
      unsubscribe.current?.();
      setRunId(null);
      const detail = await wczytajPelnaHistorie(id);
      let loaded = detail.turns;
      const active = detail.active_run;
      if (active) {
        if (!loaded.some((turn) => turn.type === "assistant" && turn.run_id === active.id)) {
          loaded = [...loaded, emptyAssistantTurn(active.id)];
        }
        // Zdarzenia trwającego zadania są odtwarzane od początku – pusta tura zamiast zapisanej.
        loaded = loaded.map((turn) =>
          turn.type === "assistant" && turn.run_id === active.id ? { ...turn, items: [], status: "running" } : turn,
        );
      }
      setTurns(loaded);
      if (active) follow(active.id);
    },
    [follow],
  );

  useEffect(() => {
    let cancelled = false;
    setTurns([]);
    setConversationId(null);
    kodApi
      .conversations(project)
      .then((items) => {
        if (cancelled) return;
        setConversations(items);
        const wskazana = sesja ? items.find((item) => item.id === sesja) : undefined;
        if (wskazana) {
          setConversationId(wskazana.id);
          return;
        }
        if (startOd === "nowa") return;
        const pierwsza = items.find((item) => !wykluczoneRef.current.includes(item.id));
        if (pierwsza) setConversationId(pierwsza.id);
      })
      .catch((reason) => setError(reason instanceof Error ? reason.message : String(reason)));
    return () => {
      cancelled = true;
    };
  }, [project, startOd, sesja]);

  useEffect(() => {
    if (!conversationId) return;
    if (fresh.current === conversationId) {
      fresh.current = null;
      return;
    }
    load(conversationId).catch((reason) => setError(reason instanceof Error ? reason.message : String(reason)));
  }, [conversationId, load]);

  useEffect(() => () => unsubscribe.current?.(), []);

  useEffect(() => {
    bottom.current?.scrollIntoView({ block: "end" });
  }, [turns]);

  const newSession = async (tryb?: TrybSesji) => {
    const created = tryb ? await kodApi.utworzSesje(project, tryb) : await kodApi.createConversation(project);
    setWybor(null);
    // Nowa sesja jest pusta – bez wczytywania (wczytanie mogłoby nadpisać wysłane już polecenie).
    fresh.current = created.id;
    unsubscribe.current?.();
    setRunId(null);
    setTurns([]);
    setConversations((current) => [created, ...current]);
    setConversationId(created.id);
    zglosZmianeSesji(project);
    return created.id;
  };

  const send = async (event?: FormEvent) => {
    event?.preventDefault();
    const message = text.trim();
    // Do odpowiedzi serwera runId jeszcze nie ma: drugie Enter założyłoby drugie płatne zadanie.
    if (!message || runId || wysylanie.current) return;
    wysylanie.current = true;
    setError("");
    try {
      const id = conversationId ?? (await newSession());
      const { run_id } = await api.sendMessage(id, message, []);
      setText("");
      setTurns((current) => [
        ...current,
        { type: "user", id: `lokalna-${run_id}`, text: message, files: [], run_id, created_at: new Date().toISOString() },
        emptyAssistantTurn(run_id),
      ]);
      follow(run_id);
    } catch (reason) {
      // 409 z blokady wspólnego drzewa: sesja przechodzi w tryb przeglądu (bez zapisu).
      if (reason instanceof ApiError && reason.status === 409 && reason.message.includes("W projekcie pracuje")) {
        setPrzeglad(reason.message);
        return;
      }
      setError(reason instanceof Error ? reason.message : "Nie udało się wysłać polecenia.");
    } finally {
      wysylanie.current = false;
    }
  };

  const scal = async () => {
    if (!conversationId || scalanie) return;
    setError("");
    setScalanie(true);
    try {
      setWynikScalenia(await kodApi.scalSesje(project, conversationId));
    } catch (reason) {
      setWynikScalenia(null);
      setError(reason instanceof Error ? reason.message : "Nie udało się scalić sesji.");
    } finally {
      setScalanie(false);
    }
  };

  const onKey = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing) {
      event.preventDefault();
      void send();
    }
  };

  // Sesja otwarta w drugiej połówce podziału nie jest oferowana – dwie połówki nie mogą pokazywać tej samej.
  const biezaca = conversations.find((item) => item.id === conversationId);
  const wOsobnymDrzewie = biezaca?.tryb === "drzewo";
  const dostepne = conversations.filter((item) => item.id === conversationId || !wykluczone.includes(item.id));

  return (
    <section className="flex min-h-0 min-w-0 flex-1 flex-col" aria-label={etykieta}>
      {/* Lista sesji szła dotąd natywnym `select`-em: szary prostokąt z systemową strzałką,
        jedyny taki element w całym produkcie. Tu jest lista wyboru z biblioteki — te same
        kroje, barwy i obsługa klawiaturą co wszędzie indziej. */}
      <div className="flex items-center gap-2 border-b border-line px-3 py-2">
        <Select
          label="Sesja"
          hideLabel
          size="sm"
          className="min-w-0 flex-1"
          value={conversationId ?? ""}
          onChange={(wybor) => setConversationId(wybor || null)}
          placeholder="Nowa sesja"
          options={
            dostepne.length === 0
              ? [{ value: "", label: "Nowa sesja" }]
              : dostepne.map((item) => ({
                  value: item.id,
                  label: item.title,
                  description: new Date(item.updated_at).toLocaleDateString("pl-PL"),
                }))
          }
        />
        <Button
          size="sm"
          variant="secondary"
          aria-expanded={wybor !== null}
          onClick={() => {
            // Pierwsza sesja projektu nie wymaga wyboru; druga i kolejne – tak.
            if (conversations.length === 0) void newSession().catch((reason) => setError(String(reason)));
            else setWybor(wybor ? null : "wspolne");
          }}
        >
          Nowa
        </Button>
        {conversationId && (
          <Button size="sm" variant="ghost" onClick={() => openConversation(conversationId)}>
            W czacie
          </Button>
        )}
      </div>
      {wybor && (
        <fieldset className="space-y-2 border-b border-line px-3 py-3 text-sm">
          <legend className="px-0 text-[13px] font-medium">Tryb nowej sesji</legend>
          {(
            [
              ["wspolne", "Jedna sesja na jednej gałęzi", "Wspólne drzewo projektu. Gdy pracuje inna sesja, ta działa w trybie przeglądu."],
              ["drzewo", "Nowe drzewo robocze", "Osobna gałąź i katalog sesji. Zmiany scala się do gałęzi głównej przyciskiem „Scal do main”."],
            ] as const
          ).map(([wartosc, nazwa, opis]) => (
            <label key={wartosc} className="flex cursor-pointer items-start gap-2">
              <input
                type="radio"
                name="tryb-sesji"
                className="mt-1"
                checked={wybor === wartosc}
                onChange={() => setWybor(wartosc)}
              />
              <span>
                <span className="block">{nazwa}</span>
                <span className="block text-[13px] text-muted">{opis}</span>
              </span>
            </label>
          ))}
          <div className="flex gap-2 pt-1">
            <Button
              size="sm"
              onClick={() => void newSession(wybor).catch((reason) => setError(reason instanceof Error ? reason.message : String(reason)))}
            >
              Załóż sesję
            </Button>
            <Button size="sm" variant="ghost" onClick={() => setWybor(null)}>
              Anuluj
            </Button>
          </div>
        </fieldset>
      )}
      {biezaca?.galaz && (
        <div className="flex flex-wrap items-center gap-2 border-b border-line px-3 py-1.5 text-[13px] text-muted">
          <span>
            Gałąź: <code className="text-fg">{biezaca.galaz}</code>
            {!wOsobnymDrzewie && " (wspólne drzewo)"}
          </span>
          {wOsobnymDrzewie && (
            <Button size="sm" variant="secondary" disabled={scalanie || !!runId} onClick={() => void scal()}>
              {scalanie ? "Scalanie…" : "Scal do main"}
            </Button>
          )}
        </div>
      )}
      {wynikScalenia && (
        <div role="status" className="border-b border-line px-3 py-2 text-sm">
          {wynikScalenia.scalono ? (
            <p>
              Scalono gałąź <code>{wynikScalenia.galaz}</code> do <code>{wynikScalenia.galaz_bazowa}</code>.
            </p>
          ) : (
            <>
              <p className="text-danger">
                {wynikScalenia.konflikty.length > 0
                  ? "Scalenie wstrzymane – konflikty w plikach:"
                  : (wynikScalenia.komunikat ?? "Scalenie się nie powiodło.")}
              </p>
              {wynikScalenia.konflikty.length > 0 && (
                <>
                  <ul className="list-disc pl-5">
                    {wynikScalenia.konflikty.map((sciezka) => (
                      <li key={sciezka}>
                        <code>{sciezka}</code>
                      </li>
                    ))}
                  </ul>
                  <p className="text-muted">Projekt pozostał bez zmian. Konflikty można rozstrzygnąć z Nexusem w tej sesji, a potem scalić ponownie.</p>
                </>
              )}
            </>
          )}
        </div>
      )}
      <div className="min-h-0 flex-1 space-y-4 overflow-y-auto px-3 py-4">
        {turns.length === 0 && (
          // Akapit z przykładem w cudzysłowie trzeba było przepisać ręcznie do pola.
          // Gotowe zdania wstawiają się kliknięciem — a przy okazji pokazują, w jakiej
          // skali warto zlecać pracę w tym module.
          <div className="space-y-3">
            <p className="text-sm text-muted">
              Nexus pracuje w katalogu projektu: czyta i zmienia pliki, uruchamia testy i polecenia git.
            </p>
            <div className="flex flex-col gap-1.5">
              {ZACZEPY.map((zdanie) => (
                <button
                  key={zdanie}
                  type="button"
                  onClick={() => setText(zdanie)}
                  className="ui-nacisk rounded-xl border border-line px-3 py-2 text-left text-[13px] text-muted transition-colors hover:border-line-strong hover:bg-raised hover:text-fg"
                >
                  {zdanie}
                </button>
              ))}
            </div>
          </div>
        )}
        {turns.map((turn) =>
          turn.type === "user" ? (
            <UserMessage key={`u-${turn.id}`} turn={turn} onPreview={openFile} />
          ) : (
            <AssistantMessage key={`a-${turn.run_id}`} turn={turn} onPreview={openFile} />
          ),
        )}
        <div ref={bottom} />
      </div>
      {error && <p className="px-3 pb-1 text-sm text-danger">{error}</p>}
      {przeglad && (
        <div role="status" className="flex flex-wrap items-center gap-2 border-t border-line px-3 py-2 text-sm">
          <p className="min-w-0 flex-1">
            <strong>Tryb przeglądu.</strong> {przeglad}
          </p>
          <Button size="sm" variant="secondary" onClick={() => setPrzeglad("")}>
            Spróbuj ponownie
          </Button>
        </div>
      )}
      <form onSubmit={send} className="flex items-end gap-2 border-t border-line p-3">
        <textarea
          value={text}
          onChange={(event) => setText(event.target.value)}
          onKeyDown={onKey}
          rows={2}
          placeholder="Polecenie dla Nexusa…"
          className="min-h-10 flex-1 resize-none rounded-xl border border-line bg-app px-3 py-2 text-sm outline-none focus:border-accent"
          aria-label="Polecenie"
          disabled={!!przeglad}
        />
        {runId ? (
          <IconButton
            icon={<StopIcon size={16} />}
            label="Zatrzymaj"
            variant="secondary"
            onClick={() => void api.cancelRun(runId)}
          />
        ) : (
          <IconButton
            icon={<SendIcon size={18} />}
            label="Wyślij"
            variant="primary"
            type="submit"
            disabled={!text.trim() || !!przeglad}
          />
        )}
      </form>
    </section>
  );
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
