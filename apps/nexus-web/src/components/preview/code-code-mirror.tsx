// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-web/src/components/preview/code-code-mirror.tsx
// Responsibility:   Implements code-code-mirror.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
// Lekki widok kodu na CodeMirror 6: numeracja wierszy, wyszukiwanie Ctrl+F, zawijanie, języki na żądanie.
// Ładowany dynamicznie (osobna paczka) przez WidokKodu.

import { defaultKeymap, history, historyKeymap } from "@codemirror/commands";
import { HighlightStyle, syntaxHighlighting, bracketMatching, foldGutter, foldKeymap, indentOnInput, type LanguageSupport } from "@codemirror/language";
import { highlightSelectionMatches, search, searchKeymap } from "@codemirror/search";
import { Compartment, EditorState } from "@codemirror/state";
import {
  drawSelection,
  EditorView,
  highlightActiveLine,
  highlightActiveLineGutter,
  keymap,
  lineNumbers,
} from "@codemirror/view";
import { tags } from "@lezer/highlight";
import { useEffect, useRef } from "react";
import type { JezykKodu } from "./sources";
import type { WlasciwosciWidokuKodu } from "./view-code";

async function wczytajJezyk(jezyk: JezykKodu): Promise<LanguageSupport | null> {
  switch (jezyk) {
    case "python":
      return (await import("@codemirror/lang-python")).python();
    case "javascript":
      return (await import("@codemirror/lang-javascript")).javascript({ jsx: true });
    case "typescript":
      return (await import("@codemirror/lang-javascript")).javascript({ jsx: true, typescript: true });
    case "json":
      return (await import("@codemirror/lang-json")).json();
    case "markdown":
      return (await import("@codemirror/lang-markdown")).markdown();
    case "html":
      return (await import("@codemirror/lang-html")).html();
    case "css":
      return (await import("@codemirror/lang-css")).css();
    case "sql":
      return (await import("@codemirror/lang-sql")).sql();
    case "yaml":
      return (await import("@codemirror/lang-yaml")).yaml();
    default:
      return null;
  }
}

// Kolory z tokenów motywu (kontrast sprawdzany w obu motywach razem z resztą interfejsu).
const stylSkladni = HighlightStyle.define([
  { tag: [tags.keyword, tags.operatorKeyword, tags.modifier], color: "var(--accent)" },
  { tag: [tags.string, tags.special(tags.string)], color: "var(--success)" },
  { tag: [tags.number, tags.bool, tags.null, tags.atom], color: "var(--warning)" },
  { tag: [tags.comment, tags.lineComment, tags.blockComment], color: "var(--muted)", fontStyle: "italic" },
  { tag: [tags.function(tags.variableName), tags.propertyName, tags.definition(tags.variableName)], color: "var(--info)" },
  { tag: [tags.typeName, tags.className, tags.tagName], color: "var(--info)" },
  { tag: [tags.heading, tags.strong], fontWeight: "bold" },
  { tag: tags.emphasis, fontStyle: "italic" },
  { tag: tags.link, color: "var(--accent)", textDecoration: "underline" },
  { tag: tags.invalid, color: "var(--danger)" },
]);

const motyw = EditorView.theme({
  "&": { height: "100%", backgroundColor: "var(--raised)", color: "var(--fg)", fontSize: "13px" },
  ".cm-scroller": { fontFamily: "var(--font-family-code, ui-monospace, monospace)", lineHeight: "1.55" },
  ".cm-content": { caretColor: "var(--fg)" },
  ".cm-gutters": { backgroundColor: "var(--side)", color: "var(--muted)", border: "none" },
  ".cm-activeLine": { backgroundColor: "var(--hover)" },
  ".cm-activeLineGutter": { backgroundColor: "var(--hover)", color: "var(--fg)" },
  ".cm-selectionBackground, &.cm-focused .cm-selectionBackground": { backgroundColor: "var(--accent-soft)" },
  ".cm-cursor": { borderLeftColor: "var(--fg)" },
  ".cm-panels": { backgroundColor: "var(--side)", color: "var(--fg)", borderColor: "var(--line)" },
  ".cm-panels input, .cm-panels button": { color: "var(--fg)" },
  ".cm-panels input[type=text]": { backgroundColor: "var(--raised)", border: "1px solid var(--line-control)" },
  ".cm-searchMatch": { backgroundColor: "var(--warning-soft)", outline: "1px solid var(--warning)" },
  "&.cm-focused": { outline: "2px solid var(--focus-ring)", outlineOffset: "-2px" },
});

export default function KodCodeMirror({
  wartosc,
  jezyk,
  tylkoOdczyt,
  zawijanie,
  etykieta,
  naZmiane,
  naZaznaczenie,
  rewizja = 0,
}: WlasciwosciWidokuKodu) {
  const korzen = useRef<HTMLDivElement>(null);
  const widok = useRef<EditorView | null>(null);
  const przedzialy = useRef({ jezyk: new Compartment(), zawijanie: new Compartment(), odczyt: new Compartment() });
  const naZmianeRef = useRef(naZmiane);
  naZmianeRef.current = naZmiane;
  const naZaznaczenieRef = useRef(naZaznaczenie);
  naZaznaczenieRef.current = naZaznaczenie;
  const poczatkowa = useRef({ wartosc, jezyk, tylkoOdczyt, zawijanie });

  useEffect(() => {
    const p = przedzialy.current;
    const start = poczatkowa.current;
    const stan = EditorState.create({
      doc: start.wartosc,
      extensions: [
        lineNumbers(),
        highlightActiveLineGutter(),
        foldGutter(),
        history(),
        drawSelection(),
        indentOnInput(),
        bracketMatching(),
        highlightActiveLine(),
        highlightSelectionMatches(),
        search({ top: true }),
        syntaxHighlighting(stylSkladni),
        keymap.of([...defaultKeymap, ...historyKeymap, ...searchKeymap, ...foldKeymap]),
        motyw,
        EditorView.contentAttributes.of({ "aria-label": etykieta, "aria-multiline": "true" }),
        p.jezyk.of([]),
        p.zawijanie.of(start.zawijanie ? EditorView.lineWrapping : []),
        p.odczyt.of(EditorState.readOnly.of(start.tylkoOdczyt)),
        EditorView.updateListener.of((zmiana) => {
          if (zmiana.docChanged) naZmianeRef.current?.(zmiana.state.doc.toString());
          if (zmiana.selectionSet || zmiana.docChanged) {
            const { from, to } = zmiana.state.selection.main;
            if (from === to) return naZaznaczenieRef.current?.(null);
            const doc = zmiana.state.doc;
            const koniec = doc.lineAt(to);
            naZaznaczenieRef.current?.({
              tekst: doc.sliceString(from, to),
              odWiersza: doc.lineAt(from).number,
              doWiersza: to === koniec.from && koniec.number > doc.lineAt(from).number ? koniec.number - 1 : koniec.number,
            });
          }
        }),
      ],
    });
    const nowy = new EditorView({ state: stan, parent: korzen.current! });
    widok.current = nowy;
    return () => {
      nowy.destroy();
      widok.current = null;
    };
    // Widok powstaje raz; zmiany właściwości obsługują poniższe efekty.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    let aktualny = true;
    void wczytajJezyk(jezyk).then((wsparcie) => {
      if (aktualny) widok.current?.dispatch({ effects: przedzialy.current.jezyk.reconfigure(wsparcie ?? []) });
    });
    return () => {
      aktualny = false;
    };
  }, [jezyk]);

  useEffect(() => {
    widok.current?.dispatch({
      effects: [
        przedzialy.current.zawijanie.reconfigure(zawijanie ? EditorView.lineWrapping : []),
        przedzialy.current.odczyt.reconfigure(EditorState.readOnly.of(tylkoOdczyt)),
      ],
    });
  }, [zawijanie, tylkoOdczyt]);

  // Zmiana treści z zewnątrz. W edycji tylko przy nowej rewizji – własne pisanie nie może być nadpisane
  // przez opóźniony render z poprzednią wartością.
  const wartoscRef = useRef(wartosc);
  wartoscRef.current = wartosc;
  const klucz = tylkoOdczyt ? wartosc : rewizja;
  useEffect(() => {
    const v = widok.current;
    if (v && v.state.doc.toString() !== wartoscRef.current) {
      v.dispatch({ changes: { from: 0, to: v.state.doc.length, insert: wartoscRef.current } });
    }
  }, [klucz, tylkoOdczyt]);

  return <div ref={korzen} className="podglad-kod size-full min-h-0 overflow-hidden" data-silnik="codemirror" />;
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
