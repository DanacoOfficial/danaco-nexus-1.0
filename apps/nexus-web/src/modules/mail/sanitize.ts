// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-web/src/modules/mail/sanitize.ts
// Responsibility:   Implements sanitize.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
// Bezpieczne wyświetlanie treści HTML e-maili: DOMPurify (osobna instancja), bez zdalnych obrazów domyślnie.
//
// Zdalne obrazy (śledzące piksele) są domyślnie blokowane; po zgodzie użytkownika ładuje je
// Nexus (proxy /api/poczta/obraz), więc nadawca nie poznaje adresu IP ani chwili otwarcia.
// Obrazy osadzone (cid:) wskazują załączniki wiadomości.
//
// Dwie warstwy ochrony: ten moduł usuwa każde odwołanie do zasobu zdalnego i liczy je jako
// zablokowane, a nagłówek Content-Security-Policy aplikacji (img-src, media-src, style-src
// tylko 'self') zatrzymuje to, co by przeszło. Sanitizer ma działać sam — CSP jest zapasem,
// nie jedynym zabezpieczeniem.
//
// CSS czyścimy na tekście, który trafi do przeglądarki: najpierw odkodowane ucieczki (`\75 rl(`
// to `url(`) i usunięte komentarze, do skutku, żeby nic nie odkodowało się dopiero w przeglądarce.

import createDOMPurify from "dompurify";

export interface SanitizeOptions {
  showImages: boolean;
  /** Adres załącznika dla obrazu `cid:…` (null – brak takiego załącznika). */
  cidUrl: (contentId: string) => string | null;
  /** Adres proxy dla zdalnego obrazu. */
  proxyUrl: (url: string) => string;
}

export interface SanitizedEmail {
  html: string;
  blockedImages: number;
}

/** Multimedia pobierają zasoby (src, poster) same — w wiadomości nie ma ich po co odtwarzać. */
const MULTIMEDIA = ["video", "audio", "source", "track"];
const FORBID_TAGS = [
  "form",
  "input",
  "button",
  "textarea",
  "select",
  "option",
  "iframe",
  "frame",
  "object",
  "embed",
  "link",
  "meta",
  "base",
  "svg",
  "math",
  ...MULTIMEDIA,
];
const REMOTE = /^https?:\/\//i;

/** `url()` i `src()`: w cudzysłowie, bez niego, także niedomknięte na końcu (przeglądarka je pobiera). */
const ADRES_CSS = /\b(?:url|src)\(\s*(?:"([^"]*)"|'([^']*)'|([^)]*?))\s*(?:\)|$)/gi;
/** Funkcje obrazów przyjmujące adres także jako zwykły napis: `image-set('https://…' 1x)`. */
const FUNKCJA_OBRAZU = /(-webkit-)?(image-set|cross-fade|image|element)\(/gi;
const IMPORT = /@import\b[^;]*(?:;|$)/gi;

/** Ucieczki CSS na znaki i bez komentarzy — powtarzane, aż tekst przestanie się zmieniać. */
function odkodujCss(css: string): string {
  let tekst = css;
  for (let przebieg = 0; przebieg < 5; przebieg += 1) {
    const nastepny = tekst
      .replace(/\/\*[\s\S]*?\*\//g, "")
      .replace(/\\([0-9a-fA-F]{1,6})[ \t\n\r\f]?/g, (_calosc, hex: string) => {
        const kod = parseInt(hex, 16);
        return kod > 0 && kod <= 0x10ffff && !(kod >= 0xd800 && kod <= 0xdfff) ? String.fromCodePoint(kod) : "�";
      })
      .replace(/\\(?:\r\n|[\n\r\f])/g, "")
      .replace(/\\([^\n\r\f0-9a-fA-F])/g, "$1");
    if (nastepny === tekst) break;
    tekst = nastepny;
  }
  // Ukośnik, który został po pięciu przebiegach, mógłby jeszcze coś odkodować w przeglądarce.
  return tekst.replace(/\\/g, "");
}

/** Zastępuje funkcje obrazów (z nawiasami zagnieżdżonymi) słowem `none`. */
function usunFunkcjeObrazow(css: string, counter: { blocked: number }): string {
  let wynik = "";
  let od = 0;
  for (const trafienie of css.matchAll(FUNKCJA_OBRAZU)) {
    const poczatek = trafienie.index ?? 0;
    if (poczatek < od || /[\w-]/.test(css[poczatek - 1] ?? "")) continue;
    let glebokosc = 0;
    let koniec = css.length;
    for (let i = poczatek + trafienie[0].length - 1; i < css.length; i += 1) {
      if (css[i] === "(") glebokosc += 1;
      else if (css[i] === ")" && --glebokosc === 0) {
        koniec = i + 1;
        break;
      }
    }
    wynik += `${css.slice(od, poczatek)}none`;
    counter.blocked += 1;
    od = koniec;
  }
  return wynik + css.slice(od);
}

function cleanStyle(style: string, counter: { blocked: number }): string {
  // Obrazy z CSS nie przechodzą przez proxy — zdalne adresy są zawsze usuwane.
  const tekst = usunFunkcjeObrazow(
    odkodujCss(style).replace(IMPORT, () => {
      counter.blocked += 1;
      return "";
    }),
    counter,
  ).replace(ADRES_CSS, (calosc, podwojny?: string, pojedynczy?: string, bez?: string) => {
    const adres = (podwojny ?? pojedynczy ?? bez ?? "").trim();
    if (adres.toLowerCase().startsWith("data:image/")) return calosc;
    counter.blocked += 1;
    return "none";
  });
  // Po odkodowaniu `\3c /style\3e` byłoby prawdziwym `</style>` i zamknęłoby element przy
  // ponownym parsowaniu HTML. W CSS `<` stoi tylko w napisach, więc ucieczka nic nie zmienia.
  return tekst.replace(/</g, "\\3c ");
}

export function sanitizeEmailHtml(html: string, options: SanitizeOptions): SanitizedEmail {
  const purifier = createDOMPurify(window);
  const counter = { blocked: 0 };
  purifier.addHook("afterSanitizeAttributes", (node) => {
    const element = node as Element;
    if (element.tagName === "A") {
      const href = element.getAttribute("href") ?? "";
      if (href.startsWith("#")) element.removeAttribute("href");
      element.setAttribute("target", "_blank");
      element.setAttribute("rel", "noopener noreferrer nofollow");
    }
    if (element.tagName === "IMG") {
      element.removeAttribute("srcset");
      const src = (element.getAttribute("src") ?? "").trim();
      if (src.toLowerCase().startsWith("cid:")) {
        const url = options.cidUrl(src.slice(4).replace(/^<|>$/g, ""));
        if (url) element.setAttribute("src", url);
        else element.removeAttribute("src");
      } else if (REMOTE.test(src)) {
        if (options.showImages) {
          element.setAttribute("src", options.proxyUrl(src));
        } else {
          counter.blocked += 1;
          element.removeAttribute("src");
          element.setAttribute("data-nexus-blocked", "1");
          if (!element.getAttribute("alt")) element.setAttribute("alt", "");
        }
      } else if (!src.startsWith("data:image/")) {
        element.removeAttribute("src");
      }
    }
    if (element.hasAttribute("background")) {
      counter.blocked += 1;
      element.removeAttribute("background");
    }
    // Czyszczenie zawsze, nie tylko przy widocznym `url(` — ucieczki i image-set go nie mają.
    const style = element.getAttribute("style");
    if (style) element.setAttribute("style", cleanStyle(style, counter));
  });
  purifier.addHook("uponSanitizeElement", (node, data) => {
    if (data.tagName === "style" && node.textContent) {
      node.textContent = cleanStyle(node.textContent, counter);
    }
    if (MULTIMEDIA.includes(data.tagName)) {
      const element = node as Element;
      for (const atrybut of ["src", "poster"]) {
        if (REMOTE.test((element.getAttribute?.(atrybut) ?? "").trim())) counter.blocked += 1;
      }
    }
  });
  const clean = purifier.sanitize(html, {
    FORBID_TAGS,
    FORBID_ATTR: ["srcset", "formaction", "ping"],
    ADD_TAGS: ["style"],
    WHOLE_DOCUMENT: false,
    FORCE_BODY: true,
  });
  return { html: String(clean), blockedImages: counter.blocked };
}

/** Styl bazowy treści e-maila w izolowanym drzewie (Shadow DOM). */
export const EMAIL_BASE_STYLE = `
:host { all: initial; display: block; contain: content; }
.nexus-mail { background: #FFFFFF; color: #191B25; font: 14px/1.55 "Segoe UI", system-ui, -apple-system, Arial, sans-serif;
  padding: 16px; overflow-wrap: anywhere; overflow-x: auto; border-radius: 12px; }
.nexus-mail img { max-width: 100%; height: auto; }
.nexus-mail img[data-nexus-blocked] { display: inline-block; min-width: 24px; min-height: 16px; background: #EFF2FB;
  outline: 1px dashed #C8CCD6; }
.nexus-mail table { max-width: 100%; }
.nexus-mail a { color: #5F3ACD; }
.nexus-mail blockquote { margin: 0 0 0 8px; padding-left: 10px; border-left: 3px solid #C8CCD6; color: #595D69; }
.nexus-mail pre { white-space: pre-wrap; }
`;

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
