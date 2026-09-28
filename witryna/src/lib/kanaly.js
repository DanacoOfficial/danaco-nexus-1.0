// Kanały dla wyszukiwarek i czytników: mapa witryny, Atom i robots.txt — wzorem aplikacji
// (backend/nexus/portal/kanaly.py), z adresami stron witryny.
import { ADRES, pelny } from "./seo.js";
import { RODZAJE, bezIndeksu, najnowsze, wszystkie } from "./tresci.js";
import witryna from "../dane/witryna.json" with { type: "json" };

/** Strony stałe witryny w mapie: ścieżka, priorytet, częstotliwość zmian. */
export const STRONY_STALE = [
  ["/", "1.0", "weekly"],
  ["/nexus", "0.9", "weekly"],
  ["/cennik", "0.9", "weekly"],
  ["/zastosowania", "0.8", "weekly"],
  ["/portal/narzedzia", "0.8", "weekly"],
  [RODZAJE.dokumentacja.sciezka, "0.8", "weekly"],
  [RODZAJE.wiedza.sciezka, "0.8", "weekly"],
  [RODZAJE.blog.sciezka, "0.8", "daily"],
  ["/kontakt", "0.5", "monthly"],
  ["/prywatnosc", "0.4", "yearly"],
  ["/regulamin", "0.4", "yearly"],
  ["/cookies", "0.4", "yearly"],
];

/** Ścieżki aplikacji na wspólnej domenie (etap 4 planu) — zamknięte dla robotów jak w aplikacji. */
export const ZAMKNIETE = ["/api/", "/c/", "/m/", "/pobierz/", "/share-target", "/zaloguj", "/portal/konto", "/portal/panel", "/portal/admin", "/portal/szukaj", "/s/"];
const ZAMKNIETE_WZORCE = ["/*?widok=panel"];
const ZAMKNIETE_DOKLADNE = ["/portal/s"];

const xml = (tekst) => String(tekst).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

export function mapaWitryny() {
  const wiersze = ['<?xml version="1.0" encoding="utf-8"?>', '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">'];
  for (const [sciezka, priorytet, czestotliwosc] of STRONY_STALE) {
    wiersze.push(`<url><loc>${xml(pelny(sciezka))}</loc><changefreq>${czestotliwosc}</changefreq><priority>${priorytet}</priority></url>`);
  }
  for (const p of wszystkie()) {
    if (bezIndeksu(p)) continue;
    wiersze.push(`<url><loc>${xml(pelny(p.sciezka))}</loc><lastmod>${xml(p.zmieniono)}</lastmod><changefreq>monthly</changefreq><priority>0.7</priority></url>`);
  }
  wiersze.push("</urlset>");
  return wiersze.join("\n") + "\n";
}

export function atom() {
  const wpisy = najnowsze("blog", 50);
  const zaktualizowano = wpisy.reduce((m, p) => (p.opublikowano > m ? p.opublikowano : m), wpisy[0]?.opublikowano ?? "1970-01-01T00:00:00+00:00");
  const blog = `${ADRES}${RODZAJE.blog.sciezka}`;
  const wiersze = [
    '<?xml version="1.0" encoding="utf-8"?>',
    '<feed xmlns="http://www.w3.org/2005/Atom" xml:lang="pl">',
    "<title>Danaco Nexus — blog</title>",
    `<subtitle>${xml(RODZAJE.blog.opis)}</subtitle>`,
    `<id>${xml(blog)}</id>`,
    `<link rel="alternate" type="text/html" href="${xml(blog)}"/>`,
    `<link rel="self" type="application/atom+xml" href="${xml(ADRES)}/portal/atom.xml"/>`,
    `<updated>${xml(zaktualizowano)}</updated>`,
    `<author><name>Danaco Nexus</name></author>`,
  ];
  for (const p of wpisy) {
    const adres = pelny(p.sciezka);
    wiersze.push(
      "<entry>",
      `<title>${xml(p.tytul)}</title>`,
      `<id>${xml(adres)}</id>`,
      `<link rel="alternate" type="text/html" href="${xml(adres)}"/>`,
      `<updated>${xml(p.zmieniono)}</updated>`,
      `<published>${xml(p.opublikowano)}</published>`,
      `<summary type="text">${xml(p.zajawka)}</summary>`,
      ...(p.autor ? [`<author><name>${xml(p.autor)}</name></author>`] : []),
      ...p.znaczniki.map((z) => `<category term="${xml(z)}"/>`),
      "</entry>",
    );
  }
  wiersze.push("</feed>");
  return wiersze.join("\n") + "\n";
}

/**
 * robots.txt według decyzji D2 planu SEO (witryna.json → roboty).
 *
 * Robot z grupą imienną ignoruje grupę „*”, więc każda grupa imienna dostaje pełny zestaw
 * „Disallow” (Z27) — inaczej nazwanie robota otwierałoby mu ścieżki aplikacji. Roboty
 * z listy „zablokowane” dostają „Disallow: /”.
 */
export function robots() {
  const { zablokowane = [], osobneGrupy = [] } = witryna.roboty ?? {};
  const zamkniete = [
    "Allow: /",
    ...ZAMKNIETE.map((s) => `Disallow: ${s}`),
    ...ZAMKNIETE_WZORCE.map((s) => `Disallow: ${s}`),
    ...ZAMKNIETE_DOKLADNE.map((s) => `Disallow: ${s}$`),
  ];
  return [
    "User-agent: *",
    ...zamkniete,
    "",
    ...osobneGrupy.flatMap((robot) => [`User-agent: ${robot}`, ...zamkniete, ""]),
    ...zablokowane.flatMap((robot) => [`User-agent: ${robot}`, "Disallow: /", ""]),
    `Sitemap: ${ADRES}/sitemap.xml`,
    "",
  ].join("\n");
}
