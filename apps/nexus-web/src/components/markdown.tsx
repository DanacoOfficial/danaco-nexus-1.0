// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-web/src/components/markdown.tsx
// Responsibility:   Implements markdown.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0
// License:          see the LICENSE file or https://www.danaco-group.pl
// Renderowanie Markdown odpowiedzi asystenta (marked + oczyszczanie DOMPurify).

import DOMPurify from "dompurify";
import { marked } from "marked";
import { useMemo } from "react";

import { adresWNexusOne } from "../nexus-one";

// `breaks: true` zamienia pojedynczy znak końca wiersza na `<br>`. Tak ma być w **rozmowie**:
// użytkownik naciska Enter, żeby przejść do nowej linii, i oczekuje, że ją zobaczy.
// W **artykule** jest odwrotnie — plik źródłowy jest zawijany na ok. 95 znakach dla czytelności
// w repozytorium, a czytelnik dostawał wtedy tekst połamany w środku zdań (zmierzone na
// wydaniu 21.09.2026, wpis bloga „Dzień z Nexusem”). CommonMark traktuje pojedynczy koniec
// wiersza jako spację i tak właśnie ma wyglądać proza.
marked.setOptions({ gfm: true, breaks: true });

/** Odnośnik w obrębie serwisu: ścieżka od korzenia (bez „//”) albo kotwica na stronie. */
function wewnetrzny(adres: string): boolean {
  return (adres.startsWith("/") && !adres.startsWith("//")) || adres.startsWith("#");
}

DOMPurify.addHook("afterSanitizeAttributes", (node) => {
  // Odnośniki kontekstowe artykułów portalu (do cennika, poradników, zakładania konta) zostają
  // w tej samej karcie; nowa karta tylko dla adresów zewnętrznych.
  if (node.tagName === "A" && !wewnetrzny(node.getAttribute("href") ?? "")) {
    node.setAttribute("target", "_blank");
    node.setAttribute("rel", "noopener noreferrer");
  }
});

/** Nazwa tabeli dla czytnika ekranu: nagłówek poprzedzający ją w tym samym kontenerze albo nagłówki kolumn z pierwszą komórką treści. */
function nazwaTabeli(tabela: Element, indeks: number): string {
  for (let brat = tabela.previousElementSibling; brat; brat = brat.previousElementSibling) {
    if (/^H[1-6]$/.test(brat.tagName)) {
      const tekst = (brat.textContent ?? "").trim();
      if (tekst) return `Tabela: ${tekst}`;
    }
  }
  const kolumny = [...tabela.querySelectorAll("th")]
    .slice(0, 3)
    .map((komorka) => (komorka.textContent ?? "").trim())
    .filter(Boolean);
  if (kolumny.length === 0) return `Tabela ${indeks + 1}`;
  // Pierwsza komórka treści odróżnia tabele o tych samych kolumnach.
  const pierwsza = (tabela.querySelector("tbody td, tbody th")?.textContent ?? "").trim();
  const skrot = pierwsza.length > 40 ? `${pierwsza.slice(0, 40).trimEnd()}…` : pierwsza;
  return `Tabela: ${kolumny.join(", ")}${skrot ? ` – ${skrot}` : ""}`;
}

/**
 * Przewijane poziomo elementy mają być dostępne z klawiatury: tabela trafia do obszaru z fokusem
 * (`role="region"` z nazwą), blok kodu dostaje fokus wprost.
 */
function dostepnePrzewijanie(fragment: DocumentFragment): string {
  const dokument = fragment.ownerDocument;
  const uzyte = new Map<string, number>();
  fragment.querySelectorAll("table").forEach((tabela, indeks) => {
    const obszar = dokument.createElement("div");
    const podstawa = nazwaTabeli(tabela, indeks);
    const kolejna = (uzyte.get(podstawa) ?? 0) + 1;
    uzyte.set(podstawa, kolejna);
    obszar.className = "tabela-przewijana";
    obszar.tabIndex = 0;
    obszar.setAttribute("role", "region");
    obszar.setAttribute("aria-label", kolejna > 1 ? `${podstawa} (${kolejna})` : podstawa);
    tabela.replaceWith(obszar);
    obszar.appendChild(tabela);
  });
  fragment.querySelectorAll("pre").forEach((blok) => blok.setAttribute("tabindex", "0"));
  const kontener = dokument.createElement("div");
  kontener.appendChild(fragment);
  return kontener.innerHTML;
}

function dodajOtworzWNexusOne(fragment: DocumentFragment): void {
  fragment.querySelectorAll("a[href]").forEach((odnosnik) => {
    const adres = adresWNexusOne(odnosnik.getAttribute("href") ?? "");
    if (!adres) return;
    const akcja = fragment.ownerDocument.createElement("a");
    akcja.href = adres;
    akcja.className = "markdown-nexus-one";
    akcja.rel = "noopener noreferrer";
    akcja.textContent = "Otwórz w Nexus One";
    odnosnik.after(" ", akcja);
  });
}

export function renderMarkdown(source: string, lamiWiersze = true, nexusOne = false): string {
  const html = marked.parse(source, { async: false, breaks: lamiWiersze }) as string;
  const czyste = DOMPurify.sanitize(html, {
    USE_PROFILES: { html: true },
    FORBID_TAGS: ["style", "form", "input"],
    RETURN_DOM_FRAGMENT: true,
  });
  // DOMPurify od 3.5 zwraca null, gdy nie zbuduje fragmentu (brak DOM w środowisku): wtedy nie ma czego pokazać.
  if (!czyste) return "";
  if (nexusOne) dodajOtworzWNexusOne(czyste);
  return dostepnePrzewijanie(czyste);
}

export function Markdown({ text, proza = false, nexusOne = false }: { text: string; proza?: boolean; nexusOne?: boolean }) {
  const html = useMemo(() => renderMarkdown(text, !proza, nexusOne), [text, proza, nexusOne]);
  return <div className="markdown" dangerouslySetInnerHTML={{ __html: html }} />;
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
