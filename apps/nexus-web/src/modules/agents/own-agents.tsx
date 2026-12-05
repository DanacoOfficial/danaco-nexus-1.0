// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-web/src/modules/agents/own-agents.tsx
// Responsibility:   Implements own-agents.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
// Własni agenci: zapisane specjalizacje, które uruchamia się jednym kliknięciem.
//
// Moduł nazywał się „Agenci”, a nie dało się w nim utworzyć żadnego agenta — były tylko
// zadania w tle. Tu użytkownik opisuje raz, jak ma pracować „redaktor” albo „księgowy”,
// i potem zleca mu robotę bez powtarzania instrukcji. Agent jest zapisanym poleceniem,
// nie osobnym silnikiem: uruchomienie dokleja jego instrukcję do zadania i zleca je
// tak samo jak każde inne, więc działa w nim wszystko, co działa w rozmowie.

import { useCallback, useEffect, useState, type FormEvent } from "react";
import { Button, Select } from "../../ui";
import { MODE_LABELS, agenciApi, request, type Mode, type SzkicAgenta, type WlasnyAgent } from "./api";

/** Zestaw startowy: gotowe role do podejrzenia i przerobienia po swojemu. */
const WZORY: SzkicAgenta[] = [
  {
    nazwa: "Redaktor",
    opis: "Poprawia teksty przed wysłaniem.",
    instrukcja:
      "Poprawiasz styl, gramatykę i interpunkcję. Nie zmieniasz sensu ani faktów. " +
      "Oddajesz sam poprawiony tekst, bez komentarza o tym, co zmieniłeś.",
    tryb: "chat",
    projekt: "",
    ikona: "iskra",
  },
  {
    nazwa: "Analityk",
    opis: "Bada temat i oddaje raport ze źródłami.",
    instrukcja:
      "Badasz temat w sieci i w publikacjach naukowych. Oddajesz raport z przypisami do " +
      "źródeł. Rozdzielasz to, co potwierdzone, od tego, co jest opinią.",
    tryb: "research",
    projekt: "",
    ikona: "iskra",
  },
  {
    nazwa: "Sekretarz",
    opis: "Przegląda pocztę i pilnuje terminów.",
    instrukcja:
      "Przeglądasz pocztę, wyławiasz sprawy pilne i przygotowujesz odpowiedzi do " +
      "zatwierdzenia. Terminy, które padną w wiadomościach, wpisujesz do kalendarza.",
    tryb: "chat",
    projekt: "",
    ikona: "iskra",
  },
];

const PUSTY: SzkicAgenta = {
  nazwa: "",
  opis: "",
  instrukcja: "",
  tryb: "chat",
  projekt: "",
  ikona: "iskra",
};

const POLE = "w-full rounded-lg border border-line bg-app px-3 py-2 text-sm outline-none focus:border-accent";

function Formularz({
  poczatkowy,
  tytul,
  onZapisz,
  onAnuluj,
}: {
  poczatkowy: SzkicAgenta;
  tytul: string;
  onZapisz: (dane: SzkicAgenta) => Promise<void>;
  onAnuluj: () => void;
}) {
  const [dane, setDane] = useState<SzkicAgenta>(poczatkowy);
  const [projekty, setProjekty] = useState<string[]>([]);
  const [zajety, setZajety] = useState(false);
  const [blad, setBlad] = useState("");

  useEffect(() => {
    if (dane.tryb !== "code") return;
    request<{ name: string }[]>("GET", "/api/kod/projects")
      .then((pozycje) => {
        setProjekty(pozycje.map((pozycja) => pozycja.name));
        setDane((biezace) => ({ ...biezace, projekt: biezace.projekt || pozycje[0]?.name || "" }));
      })
      .catch(() => setProjekty([]));
  }, [dane.tryb]);

  const zapisz = async (zdarzenie: FormEvent) => {
    zdarzenie.preventDefault();
    if (!dane.nazwa.trim() || !dane.instrukcja.trim() || zajety) return;
    setZajety(true);
    setBlad("");
    try {
      await onZapisz(dane);
    } catch (powod) {
      setBlad(powod instanceof Error ? powod.message : "Nie udało się zapisać agenta.");
      setZajety(false);
    }
  };

  return (
    <form onSubmit={zapisz} className="rounded-2xl border border-accent/40 bg-raised p-4">
      <h3 className="font-heading text-base font-semibold text-fg">{tytul}</h3>
      <div className="mt-3 grid gap-3 sm:grid-cols-2">
        <label className="text-sm font-medium">
          Nazwa
          <input
            value={dane.nazwa}
            onChange={(z) => setDane({ ...dane, nazwa: z.target.value })}
            maxLength={80}
            placeholder="Np. Redaktor"
            className={`mt-1 ${POLE}`}
          />
        </label>
        <label className="text-sm font-medium">
          Kiedy go używasz
          <input
            value={dane.opis}
            onChange={(z) => setDane({ ...dane, opis: z.target.value })}
            maxLength={300}
            placeholder="Np. Poprawia teksty przed wysłaniem."
            className={`mt-1 ${POLE}`}
          />
        </label>
      </div>
      <label className="mt-3 block text-sm font-medium">
        Jak ma pracować
        <textarea
          value={dane.instrukcja}
          onChange={(z) => setDane({ ...dane, instrukcja: z.target.value })}
          rows={5}
          maxLength={8000}
          placeholder="Opisz zwykłymi zdaniami, czym ten agent ma się zajmować i czego ma unikać."
          className={`mt-1 resize-y ${POLE}`}
        />
        <span className="mt-1 block text-xs text-muted">
          To jest sedno agenta – im dokładniejszy opis sposobu pracy, tym mniej powtarzania
          przy każdym zadaniu.
        </span>
      </label>
      <div className="mt-3 flex flex-wrap items-center gap-2">
        <Select
          label="Tryb"
          size="sm"
          className="w-56"
          value={dane.tryb}
          onChange={(tryb) => setDane({ ...dane, tryb })}
          options={(Object.keys(MODE_LABELS) as Mode[]).map((klucz) => ({ value: klucz, label: MODE_LABELS[klucz] }))}
        />
        {dane.tryb === "code" && (
          <Select
            label="Projekt"
            size="sm"
            className="w-56"
            value={dane.projekt || null}
            onChange={(projekt) => setDane({ ...dane, projekt })}
            placeholder="Brak projektów"
            disabled={projekty.length === 0}
            options={projekty.map((nazwa) => ({ value: nazwa, label: nazwa }))}
          />
        )}
        <Button variant="ghost" size="sm" onClick={onAnuluj} className="ml-auto">
          Anuluj
        </Button>
        <Button
          variant="primary"
          size="sm"
          type="submit"
          disabled={!dane.nazwa.trim() || !dane.instrukcja.trim() || zajety}
        >
          {zajety ? "Zapisuję…" : "Zapisz agenta"}
        </Button>
      </div>
      {blad && <p className="mt-2 text-sm text-danger">{blad}</p>}
    </form>
  );
}

function KartaAgenta({
  agent,
  onUruchom,
  onEdytuj,
  onUsun,
}: {
  agent: WlasnyAgent;
  onUruchom: (tekst: string) => Promise<void>;
  onEdytuj: () => void;
  onUsun: () => void;
}) {
  const [zadanie, setZadanie] = useState("");
  const [otwarte, setOtwarte] = useState(false);
  const [zajety, setZajety] = useState(false);
  const [blad, setBlad] = useState("");

  const uruchom = async (zdarzenie: FormEvent) => {
    zdarzenie.preventDefault();
    if (!zadanie.trim() || zajety) return;
    setZajety(true);
    setBlad("");
    try {
      await onUruchom(zadanie.trim());
      setZadanie("");
      setOtwarte(false);
    } catch (powod) {
      setBlad(powod instanceof Error ? powod.message : "Nie udało się uruchomić agenta.");
    } finally {
      setZajety(false);
    }
  };

  return (
    <li className="rounded-2xl border border-line bg-raised/50 p-4">
      <div className="flex flex-wrap items-start gap-3">
        <div className="min-w-0 flex-1">
          <h3 className="font-heading text-base font-semibold text-fg">{agent.nazwa}</h3>
          {agent.opis && <p className="mt-0.5 text-sm text-muted">{agent.opis}</p>}
          <p className="mt-1 text-xs text-subtle">
            {MODE_LABELS[agent.tryb] ?? agent.tryb}
            {agent.projekt && ` · ${agent.projekt}`}
            {agent.uruchomienia > 0 && ` · uruchomiony ${agent.uruchomienia} ×`}
          </p>
        </div>
        <div className="flex shrink-0 items-center gap-1">
          <Button variant="ghost" size="sm" onClick={onEdytuj}>
            Zmień
          </Button>
          <Button variant="ghost" size="sm" onClick={onUsun}>
            Usuń
          </Button>
          <Button
            variant="primary"
            size="sm"
            onClick={() => setOtwarte((stan) => !stan)}
          >
            Zleć zadanie
          </Button>
        </div>
      </div>
      {otwarte && (
        <form onSubmit={uruchom} className="mt-3">
          <label className="sr-only" htmlFor={`zadanie-${agent.id}`}>
            Zadanie dla agenta {agent.nazwa}
          </label>
          <textarea
            id={`zadanie-${agent.id}`}
            value={zadanie}
            onChange={(z) => setZadanie(z.target.value)}
            rows={3}
            autoFocus
            placeholder="Co ma teraz zrobić?"
            className={`resize-y ${POLE}`}
          />
          <div className="mt-2 flex justify-end gap-2">
            <Button variant="ghost" size="sm" onClick={() => setOtwarte(false)}>
              Anuluj
            </Button>
            <Button
              variant="primary"
              size="sm"
              type="submit"
              disabled={!zadanie.trim() || zajety}
            >
              {zajety ? "Uruchamiam…" : "Uruchom"}
            </Button>
          </div>
          {blad && <p className="mt-2 text-sm text-danger">{blad}</p>}
        </form>
      )}
    </li>
  );
}

export function WlasniAgenci({ onOtworzRozmowe }: { onOtworzRozmowe: (id: string) => void }) {
  const [agenci, setAgenci] = useState<WlasnyAgent[] | null>(null);
  const [edytowany, setEdytowany] = useState<WlasnyAgent | null>(null);
  const [nowy, setNowy] = useState<SzkicAgenta | null>(null);
  const [blad, setBlad] = useState("");

  const odswiez = useCallback(async () => {
    try {
      setAgenci(await agenciApi.wlasni());
      setBlad("");
    } catch (powod) {
      setBlad(powod instanceof Error ? powod.message : "Nie udało się pobrać agentów.");
    }
  }, []);

  useEffect(() => {
    void odswiez();
  }, [odswiez]);

  const zapisz = async (dane: SzkicAgenta) => {
    if (edytowany) await agenciApi.zmienAgenta(edytowany.id, dane);
    else await agenciApi.utworzAgenta(dane);
    setEdytowany(null);
    setNowy(null);
    await odswiez();
  };

  const usun = async (agent: WlasnyAgent) => {
    try {
      await agenciApi.usunAgenta(agent.id);
    } catch (powod) {
      setBlad(powod instanceof Error ? powod.message : "Nie udało się usunąć agenta.");
      return;
    }
    await odswiez();
  };

  const uruchom = async (agent: WlasnyAgent, tekst: string) => {
    const wynik = await agenciApi.uruchomAgenta(agent.id, tekst);
    await odswiez();
    onOtworzRozmowe(wynik.conversation_id);
  };

  return (
    <section aria-labelledby="wlasni-agenci" className="space-y-3">
      <div className="flex flex-wrap items-end gap-3">
        <div className="min-w-0 flex-1">
          <h2 id="wlasni-agenci" className="font-heading text-lg font-semibold text-fg">
            Twoi agenci
          </h2>
          <p className="text-sm text-muted">
            Opisz raz, jak ma pracować, a potem zlecaj mu zadania bez powtarzania instrukcji.
          </p>
        </div>
        {!nowy && !edytowany && (
          <Button
            variant="secondary"
            size="sm"
            onClick={() => setNowy(PUSTY)}
          >
            Nowy agent
          </Button>
        )}
      </div>

      {blad && <p className="text-sm text-danger">{blad}</p>}

      {(nowy || edytowany) && (
        <Formularz
          poczatkowy={edytowany ?? nowy ?? PUSTY}
          tytul={edytowany ? `Zmień agenta „${edytowany.nazwa}”` : "Nowy agent"}
          onZapisz={zapisz}
          onAnuluj={() => {
            setNowy(null);
            setEdytowany(null);
          }}
        />
      )}

      {agenci && agenci.length > 0 && (
        <ul className="grid gap-2">
          {agenci.map((agent) => (
            <KartaAgenta
              key={agent.id}
              agent={agent}
              onUruchom={(tekst) => uruchom(agent, tekst)}
              onEdytuj={() => {
                setNowy(null);
                setEdytowany(agent);
              }}
              onUsun={() => void usun(agent)}
            />
          ))}
        </ul>
      )}

      {agenci && agenci.length === 0 && !nowy && (
        <div className="rounded-2xl border border-dashed border-line p-4">
          <p className="text-sm text-muted">
            Nie masz jeszcze żadnego agenta. Zacznij od gotowego wzoru – zmienisz go, kiedy zechcesz.
          </p>
          <ul className="mt-3 grid gap-2 sm:grid-cols-3">
            {WZORY.map((wzor) => (
              <li key={wzor.nazwa}>
                <button
                  type="button"
                  onClick={() => setNowy(wzor)}
                  className="ui-nacisk w-full rounded-xl border border-line-control px-3 py-2.5 text-left transition-colors hover:bg-hover"
                >
                  <span className="block text-sm font-medium text-fg">{wzor.nazwa}</span>
                  <span className="mt-0.5 block text-xs text-muted">{wzor.opis}</span>
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
