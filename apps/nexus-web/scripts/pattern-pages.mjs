// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-web/scripts/pattern-pages.mjs
// Responsibility:   Implements pattern-pages.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl

// Ochrona zaakceptowanej strony produktu (decyzja właściciela 07.10.2026): zrzut strony głównej
// zbudowanej wersji przy 1440 i 390 px porównany ze zrzutami wzorcowymi z deploy/strona-wzorzec.
//
//   node scripts/pattern-pages.mjs porownaj --dist dist   — kod 1 przy różnicy wyglądu
//   node scripts/pattern-pages.mjs zrob --dist dist       — nowy wzorzec (tylko po odbiorze właściciela)
//
// Strona jest podawana z dist (prerender strony głównej), a /api/* trafia do instancji z danymi
// (PRERENDER_BAZA, jak w prerenderze). Ruch jest ograniczony (prefers-reduced-motion), animacje CSS
// wyłączone, a filmy zatrzymane na pierwszej klatce: inaczej dwa zrzuty tej samej wersji się różnią.
import { createRequire } from "node:module";
import { spawnSync } from "node:child_process";
import { createReadStream, existsSync, mkdirSync, readdirSync, statSync } from "node:fs";
import http from "node:http";
import path from "node:path";

const require = createRequire(import.meta.url);
const { chromium } = require("playwright");

const SZEROKOSCI = [
  { nazwa: "1440", width: 1440, height: 900 },
  { nazwa: "390", width: 390, height: 844 },
];
// Część pikseli wolno zmienić (wygładzanie krojów, kodek obrazu); powyżej tego to zmiana wyglądu.
const PROG_ROZNICY = Number(process.env.WZORZEC_PROG ?? "0.002");
const WYSOKOSC_CZESCI = 4000;

const [tryb, ...reszta] = process.argv.slice(2);
const opcja = (nazwa, domyslna) => {
  const i = reszta.indexOf(nazwa);
  return i >= 0 ? reszta[i + 1] : domyslna;
};
const DIST = path.resolve(opcja("--dist", "dist"));
const WZORZEC = path.resolve(opcja("--wzorzec", path.join(import.meta.dirname, "../../../design/mockups/nexus-home-page-reference")));
const WYNIK = path.resolve(opcja("--wynik", path.join(process.env.TMPDIR ?? "/tmp", "wzorzec-strony")));
const BAZA = new URL(process.env.PRERENDER_BAZA ?? "http://127.0.0.1:8930");

if (tryb !== "porownaj" && tryb !== "zrob") {
  console.error("użycie: pattern-pages.mjs porownaj|zrob [--dist dist] [--wzorzec katalog] [--wynik katalog]");
  process.exit(2);
}

const TYPY = {
  ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".css": "text/css", ".json": "application/json",
  ".svg": "image/svg+xml", ".png": "image/png", ".jpg": "image/jpeg", ".webp": "image/webp", ".avif": "image/avif",
  ".woff2": "font/woff2", ".mp4": "video/mp4", ".webm": "video/webm", ".ico": "image/x-icon",
};

function plik(sciezka) {
  const pelna = path.join(DIST, decodeURIComponent(sciezka));
  if (!pelna.startsWith(DIST)) return null;
  return existsSync(pelna) && statSync(pelna).isFile() ? pelna : null;
}

const serwer = http.createServer((zadanie, odpowiedz) => {
  const adres = new URL(zadanie.url, "http://127.0.0.1");
  if (adres.pathname.startsWith("/api/")) {
    const przekaz = http.request(
      { hostname: BAZA.hostname, port: BAZA.port, path: adres.pathname + adres.search, method: zadanie.method,
        headers: { ...zadanie.headers, host: BAZA.host } },
      (z) => { odpowiedz.writeHead(z.statusCode ?? 502, z.headers); z.pipe(odpowiedz); },
    );
    przekaz.on("error", () => { odpowiedz.writeHead(502); odpowiedz.end(); });
    zadanie.pipe(przekaz);
    return;
  }
  const strona = adres.pathname === "/" ? plik("prerender/index.html") ?? plik("index.html") : plik(adres.pathname);
  const wybrany = strona ?? plik("index.html");
  if (!wybrany) { odpowiedz.writeHead(404); odpowiedz.end(); return; }
  odpowiedz.writeHead(200, { "content-type": TYPY[path.extname(wybrany)] ?? "application/octet-stream" });
  createReadStream(wybrany).pipe(odpowiedz);
});
await new Promise((gotowe) => serwer.listen(0, "127.0.0.1", gotowe));
const { port } = serwer.address();

mkdirSync(WYNIK, { recursive: true });
if (tryb === "zrob") mkdirSync(WZORZEC, { recursive: true });

const przegladarka = await chromium.launch();
const bledy = [];
try {
  for (const rozmiar of SZEROKOSCI) {
    const kontekst = await przegladarka.newContext({
      viewport: { width: rozmiar.width, height: rozmiar.height }, reducedMotion: "reduce", locale: "pl-PL",
      timezoneId: "Europe/Warsaw",
    });
    const strona = await kontekst.newPage();
    await strona.goto(`http://127.0.0.1:${port}/`, { waitUntil: "networkidle" });
    await strona.addStyleTag({
      content: "*,*::before,*::after{animation:none!important;transition:none!important;caret-color:transparent!important}",
    });
    // Elementy wchodzące przy przewijaniu pojawiają się dopiero, gdy były w oknie.
    await strona.evaluate(async () => {
      const czekaj = () => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
      for (let y = 0; y < document.documentElement.scrollHeight; y += window.innerHeight / 2) {
        window.scrollTo(0, y);
        await czekaj();
      }
      window.scrollTo(0, 0);
      for (const film of document.querySelectorAll("video")) { film.pause(); film.currentTime = 0; }
      await document.fonts.ready;
      await czekaj();
    });
    await strona.waitForLoadState("networkidle");
    // Strona ma na telefonie ponad 30 000 px wysokości, a ImageMagick nie czyta PNG powyżej
    // swojego limitu: zrzut idzie w częściach o stałej wysokości, porównywanych osobno.
    const wysokosc = await strona.evaluate(() => document.documentElement.scrollHeight);
    const katalog = tryb === "zrob" ? WZORZEC : WYNIK;
    const czesci = Math.ceil(wysokosc / WYSOKOSC_CZESCI);
    for (let n = 0; n < czesci; n++) {
      const y = n * WYSOKOSC_CZESCI;
      const nazwa = `strona-glowna-${rozmiar.nazwa}-${String(n).padStart(2, "0")}.png`;
      await strona.screenshot({
        path: path.join(katalog, nazwa), fullPage: true,
        clip: { x: 0, y, width: rozmiar.width, height: Math.min(WYSOKOSC_CZESCI, wysokosc - y) },
      });
    }
    await kontekst.close();

    if (tryb === "zrob") {
      console.log(`wzorzec strony: ${rozmiar.nazwa} px — ${czesci} części, wysokość ${wysokosc} px`);
      const nadmiarowe = readdirSync(WZORZEC)
        .filter((p) => p.startsWith(`strona-glowna-${rozmiar.nazwa}-`))
        .filter((p) => Number.parseInt(p.slice(-6, -4), 10) >= czesci);
      if (nadmiarowe.length) bledy.push(`${rozmiar.nazwa} px: usuń stare części wzorca: ${nadmiarowe.join(", ")}`);
      continue;
    }
    const wzorce = readdirSync(WZORZEC).filter((p) => p.startsWith(`strona-glowna-${rozmiar.nazwa}-`)).sort();
    if (!wzorce.length) { bledy.push(`${rozmiar.nazwa} px: brak wzorca w ${WZORZEC}`); continue; }
    if (wzorce.length !== czesci) {
      bledy.push(`${rozmiar.nazwa} px: inna wysokość strony (wzorzec ${wzorce.length} części, wersja ${czesci}; ${wysokosc} px)`);
      continue;
    }
    let rozne = 0;
    let wszystkie = 0;
    for (const nazwa of wzorce) {
      const [wzor, cel] = [path.join(WZORZEC, nazwa), path.join(WYNIK, nazwa)];
      const wymiar = (p) => spawnSync("magick", ["identify", "-format", "%wx%h", p], { encoding: "utf8" }).stdout.trim();
      const [w1, w2] = [wymiar(wzor), wymiar(cel)];
      if (w1 !== w2) { bledy.push(`${nazwa}: inny wymiar (wzorzec ${w1}, wersja ${w2})`); continue; }
      const wynik = spawnSync("magick", ["compare", "-metric", "AE", "-fuzz", "3%", wzor, cel, path.join(WYNIK, `roznica-${nazwa}`)], { encoding: "utf8" });
      const piksele = Number.parseFloat((wynik.stderr || "").trim().split(/\s+/)[0]);
      if (!Number.isFinite(piksele)) { bledy.push(`${nazwa}: porównanie nie powiodło się (${wynik.stderr.trim()})`); continue; }
      const [szer, wys] = w1.split("x").map(Number);
      rozne += piksele;
      wszystkie += szer * wys;
      if (piksele / (szer * wys) > PROG_ROZNICY) {
        bledy.push(`${nazwa}: wygląd różni się od wzorca (${((piksele / (szer * wys)) * 100).toFixed(2)}% pikseli, mapa: ${path.join(WYNIK, `roznica-${nazwa}`)})`);
      }
    }
    console.log(`wzorzec strony: ${rozmiar.nazwa} px różnica ${((rozne / Math.max(wszystkie, 1)) * 100).toFixed(3)}% pikseli w ${czesci} częściach`);
  }
} finally {
  await przegladarka.close();
  serwer.close();
}

if (bledy.length) {
  for (const b of bledy) console.error(`wzorzec strony: ${b}`);
  process.exit(1);
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
