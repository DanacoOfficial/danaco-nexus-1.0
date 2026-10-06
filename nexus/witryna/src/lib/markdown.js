// Markdown treści (portal i dokumenty prawne) → HTML: marked (GFM) i sanitize-html.
//
// Treści pisze redakcja w panelu aplikacji, ale strona i tak przepuszcza wynik przez listę
// dozwolonych znaczników — tak samo jak interfejs aplikacji (DOMPurify). Nagłówki dostają
// kotwice z polskich liter, a tabele opakowanie przewijane w poziomie na wąskim ekranie.
import { Marked } from "marked";
import sanitizeHtml from "sanitize-html";
import mapaPrzekierowan from "../dane/przekierowania.json" with { type: "json" };
import witryna from "../dane/witryna.json" with { type: "json" };

// Treści portalu pisane są pod aplikację: odnośniki /portal/cennik, /wyprobuj… działają tam, ale nie
// w witrynie. Adres przeniesiony (src/dane/przekierowania.json) dostaje od razu stronę docelową —
// odnośnik wewnętrzny bez przekierowania — a ścieżka aplikacji pełny adres aplikacji z witryna.json.
const PRZENIESIONE = new Map(mapaPrzekierowan.przekierowania.map(({ z, do: cel }) => [z, cel]));
const SCIEZKI_APLIKACJI = ["/wyprobuj", "/zaloguj", "/czat", "/m/", "/c/", "/portal/konto", "/portal/panel", "/portal/admin", "/portal/szukaj", "/pobierz/"];
const ADRES_APLIKACJI = witryna.aplikacja.adres.replace(/\/+$/, "");

/** Odnośnik z treści aplikacji w postaci właściwej dla witryny. */
export function odnosnikWitryny(href) {
  if (!href?.startsWith("/") || href.startsWith("//")) return href;
  const [, sciezka, reszta] = href.match(/^([^?#]*)(.*)$/);
  const bez = sciezka.length > 1 ? sciezka.replace(/\/+$/, "") : sciezka;
  if (PRZENIESIONE.has(bez)) {
    const cel = PRZENIESIONE.get(bez);
    return cel.includes("#") ? cel : cel + reszta;
  }
  const aplikacji = SCIEZKI_APLIKACJI.some((s) => (s.endsWith("/") ? bez.startsWith(s) : bez === s || bez.startsWith(`${s}/`)));
  return aplikacji ? `${ADRES_APLIKACJI}${href}` : href;
}

const ZNAKI = { ą: "a", ć: "c", ę: "e", ł: "l", ń: "n", ó: "o", ś: "s", ź: "z", ż: "z" };

/** Kotwica z tekstu nagłówka: małe litery bez polskich znaków, słowa łączone łącznikiem. */
export function kotwica(tekst) {
  return tekst
    .toLowerCase()
    .replace(/[ąćęłńóśźż]/g, (z) => ZNAKI[z])
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/<[^>]+>/g, "")
    .replace(/&[a-z]+;/g, " ")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80);
}

const bezZnacznikow = (html) => html.replace(/<[^>]+>/g, "").replace(/&amp;/g, "&").replace(/&quot;/g, '"').replace(/&#39;/g, "'").trim();

function nowyParser(naglowki, uzyte) {
  return new Marked({
    gfm: true,
    breaks: false,
    renderer: {
      heading({ tokens, depth }) {
        const html = this.parser.parseInline(tokens);
        const tekst = bezZnacznikow(html);
        const baza = kotwica(tekst) || "sekcja";
        let id = baza;
        for (let n = 2; uzyte.has(id); n += 1) id = `${baza}-${n}`;
        uzyte.add(id);
        // Nagłówek strony (h1) stoi w układzie; treść zaczyna się od h2.
        const poziom = Math.min(6, Math.max(2, depth));
        if (poziom === 2) naglowki.push({ id, tekst });
        return `<h${poziom} id="${id}">${html}</h${poziom}>\n`;
      },
    },
  });
}

const OPCJE_CZYSZCZENIA = {
  allowedTags: [
    "h2", "h3", "h4", "h5", "h6", "p", "br", "hr", "ul", "ol", "li", "strong", "em", "b", "i", "del", "sup", "sub",
    "code", "pre", "blockquote", "a", "table", "thead", "tbody", "tr", "th", "td", "img", "div", "span",
  ],
  allowedAttributes: {
    a: ["href", "title", "rel"],
    img: ["src", "alt", "title", "width", "height", "loading", "decoding"],
    th: ["align", "colspan", "rowspan", "scope"],
    td: ["align", "colspan", "rowspan"],
    h2: ["id"], h3: ["id"], h4: ["id"], h5: ["id"], h6: ["id"],
    div: ["class", "tabindex"],
    code: ["class"],
    ol: ["start"],
  },
  allowedClasses: { div: ["tabela"], code: [/^language-[a-z0-9-]+$/] },
  allowedSchemes: ["http", "https", "mailto", "tel"],
  allowProtocolRelative: false,
  transformTags: {
    img: (tagName, attribs) => ({ tagName, attribs: { ...attribs, loading: "lazy", decoding: "async" } }),
    a: (tagName, { ...attribs }) => {
      attribs.href = odnosnikWitryny(attribs.href);
      const zewnetrzny = /^https?:\/\//.test(attribs.href ?? "") && !/^https:\/\/(www\.)?danaco-nexus\.pl(\/|$)/.test(attribs.href);
      return { tagName, attribs: zewnetrzny ? { ...attribs, rel: "noopener" } : attribs };
    },
    th: (tagName, attribs) => ({ tagName, attribs: { scope: "col", ...attribs } }),
  },
};

/**
 * Markdown → bezpieczny HTML oraz spis nagłówków drugiego stopnia (do spisu treści).
 * `zajete` to kotwice już użyte na stronie (np. rozdziały dokumentu prawnego).
 */
export function renderuj(markdown, zajete = new Set()) {
  const naglowki = [];
  const surowy = nowyParser(naglowki, zajete).parse(markdown ?? "");
  // Tabela w opakowaniu przewijanym w poziomie; opakowanie przyjmuje fokus, żeby dało się je przewinąć klawiaturą.
  const zTabelami = surowy.replace(/<table>/g, '<div class="tabela" tabindex="0"><table>').replace(/<\/table>/g, "</table></div>");
  return { html: sanitizeHtml(zTabelami, OPCJE_CZYSZCZENIA), naglowki };
}

/** Czysty tekst z Markdown (opisy, liczba słów). */
export function tekst(markdown) {
  return bezZnacznikow(new Marked({ gfm: true }).parse(markdown ?? "")).replace(/\s+/g, " ").trim();
}
