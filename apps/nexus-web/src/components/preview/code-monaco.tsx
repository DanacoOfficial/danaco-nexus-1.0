// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-web/src/components/preview/code-monaco.tsx
// Responsibility:   Implements code-monaco.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
// Rozbudowany widok kodu na Monaco (komputer). Ładowany dynamicznie (osobna paczka) przez WidokKodu.
// Tylko podstawowy proces roboczy edytora – bez usług językowych, więc bez dodatkowych workerów;
// wszystko z własnych plików aplikacji (bez CDN, bez blob:).

import * as monaco from "monaco-editor/editor/editor.api.js";
import "monaco-editor/features/register.all.js";
import "monaco-editor/languages/definitions/python/register.js";
import "monaco-editor/languages/definitions/javascript/register.js";
import "monaco-editor/languages/definitions/typescript/register.js";
import "monaco-editor/languages/definitions/markdown/register.js";
import "monaco-editor/languages/definitions/html/register.js";
import "monaco-editor/languages/definitions/css/register.js";
import "monaco-editor/languages/definitions/sql/register.js";
import "monaco-editor/languages/definitions/yaml/register.js";
import EditorWorker from "monaco-editor/editor/editor.worker.js?worker";
import { useEffect, useRef } from "react";
import type { WlasciwosciWidokuKodu } from "./view-code";
import type { JezykKodu } from "./sources";

const globalne = self as unknown as { MonacoEnvironment?: { getWorker: () => Worker } };
globalne.MonacoEnvironment = { getWorker: () => new EditorWorker() };

// JSON: własna, lekka składnia (usługa JSON Monaco wymagałaby osobnego workera).
if (!monaco.languages.getLanguages().some((j) => j.id === "json")) {
  monaco.languages.register({ id: "json", extensions: [".json"] });
  monaco.languages.setMonarchTokensProvider("json", {
    tokenizer: {
      root: [
        [/"(?:[^"\\]|\\.)*"(?=\s*:)/, "type"],
        [/"(?:[^"\\]|\\.)*"/, "string"],
        [/-?\d+(?:\.\d+)?(?:[eE][+-]?\d+)?/, "number"],
        [/\b(?:true|false|null)\b/, "keyword"],
        [/[{}[\]]/, "delimiter.bracket"],
        [/[:,]/, "delimiter"],
      ],
    },
  });
}

const JEZYKI: Record<JezykKodu, string> = {
  python: "python",
  javascript: "javascript",
  typescript: "typescript",
  json: "json",
  markdown: "markdown",
  html: "html",
  css: "css",
  sql: "sql",
  yaml: "yaml",
  tekst: "plaintext",
};

function zmienna(nazwa: string, zapas: string): string {
  const wartosc = getComputedStyle(document.documentElement).getPropertyValue(nazwa).trim();
  return /^#[0-9a-f]{6}$/i.test(wartosc) ? wartosc : zapas;
}

function ustawMotyw(): string {
  const ciemny = document.documentElement.classList.contains("dark");
  const nazwa = ciemny ? "nexus-ciemny" : "nexus-jasny";
  monaco.editor.defineTheme(nazwa, {
    base: ciemny ? "vs-dark" : "vs",
    inherit: true,
    rules: [],
    colors: {
      "editor.background": zmienna("--raised", ciemny ? "#141722" : "#ffffff"),
      "editor.foreground": zmienna("--fg", ciemny ? "#f2f3f7" : "#12141c"),
      "editorLineNumber.foreground": zmienna("--muted", ciemny ? "#b6bac8" : "#4a4f60"),
      "editorLineNumber.dimmedForeground": zmienna("--muted", ciemny ? "#b6bac8" : "#4a4f60"),
      "editorLineNumber.activeForeground": zmienna("--fg", ciemny ? "#f2f3f7" : "#12141c"),
      "editorGutter.background": zmienna("--side", ciemny ? "#0d0f17" : "#f5f6fa"),
    },
  });
  monaco.editor.setTheme(nazwa);
  return nazwa;
}

export default function KodMonaco({ wartosc, jezyk, tylkoOdczyt, zawijanie, etykieta, naZmiane, naZaznaczenie, rewizja = 0 }: WlasciwosciWidokuKodu) {
  const korzen = useRef<HTMLDivElement>(null);
  const edytor = useRef<monaco.editor.IStandaloneCodeEditor | null>(null);
  const naZmianeRef = useRef(naZmiane);
  naZmianeRef.current = naZmiane;
  const naZaznaczenieRef = useRef(naZaznaczenie);
  naZaznaczenieRef.current = naZaznaczenie;
  const poczatkowa = useRef({ wartosc, jezyk, tylkoOdczyt, zawijanie, etykieta });

  useEffect(() => {
    const start = poczatkowa.current;
    ustawMotyw();
    const nowy = monaco.editor.create(korzen.current!, {
      value: start.wartosc,
      language: JEZYKI[start.jezyk],
      readOnly: start.tylkoOdczyt,
      wordWrap: start.zawijanie ? "on" : "off",
      automaticLayout: true,
      minimap: { enabled: false },
      lineNumbers: "on",
      scrollBeyondLastLine: false,
      fontSize: 13,
      tabFocusMode: true,
      ariaLabel: start.etykieta,
      accessibilitySupport: "auto",
    });
    edytor.current = nowy;
    const nasluch = nowy.onDidChangeModelContent(() => naZmianeRef.current?.(nowy.getValue()));
    const nasluchZaznaczenia = nowy.onDidChangeCursorSelection((zdarzenie) => {
      const zaznaczenie = zdarzenie.selection;
      const model = nowy.getModel();
      if (!model || zaznaczenie.isEmpty()) return naZaznaczenieRef.current?.(null);
      // Zaznaczenie kończące się na początku wiersza nie obejmuje tego wiersza.
      const doWiersza = zaznaczenie.endColumn === 1 && zaznaczenie.endLineNumber > zaznaczenie.startLineNumber ? zaznaczenie.endLineNumber - 1 : zaznaczenie.endLineNumber;
      naZaznaczenieRef.current?.({ tekst: model.getValueInRange(zaznaczenie), odWiersza: zaznaczenie.startLineNumber, doWiersza });
    });
    const obserwator = new MutationObserver(ustawMotyw);
    obserwator.observe(document.documentElement, { attributes: true, attributeFilter: ["class"] });
    return () => {
      obserwator.disconnect();
      nasluch.dispose();
      nasluchZaznaczenia.dispose();
      nowy.getModel()?.dispose();
      nowy.dispose();
      edytor.current = null;
    };
  }, []);

  useEffect(() => {
    const model = edytor.current?.getModel();
    if (model) monaco.editor.setModelLanguage(model, JEZYKI[jezyk]);
  }, [jezyk]);

  useEffect(() => {
    edytor.current?.updateOptions({ readOnly: tylkoOdczyt, wordWrap: zawijanie ? "on" : "off" });
  }, [tylkoOdczyt, zawijanie]);

  // Zmiana treści z zewnątrz: w edycji tylko przy nowej rewizji (patrz WidokKodu), w odczycie za `wartosc`.
  const wartoscRef = useRef(wartosc);
  wartoscRef.current = wartosc;
  const klucz = tylkoOdczyt ? wartosc : rewizja;
  useEffect(() => {
    const e = edytor.current;
    if (e && e.getValue() !== wartoscRef.current) e.setValue(wartoscRef.current);
  }, [klucz, tylkoOdczyt]);

  return <div ref={korzen} className="podglad-kod size-full min-h-0" data-silnik="monaco" />;
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
