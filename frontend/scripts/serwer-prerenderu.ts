// Prosty serwer do prób prerenderu (do czasu, aż plik poda serwer aplikacji): podaje
// `dist/prerender/<ścieżka>/index.html`, pliki statyczne z `dist/`, a `/api`, `/sitemap.xml`
// i pozostałe adresy przekazuje do instancji z `--baza`. Tylko GET i HEAD.
//
//   node scripts/serwer-prerenderu.ts --dist dist --port 19144 --baza http://127.0.0.1:19044

import { createServer } from "node:http";
import { gzipSync } from "node:zlib";
import { readFile } from "node:fs/promises";
import { extname, join, normalize, resolve } from "node:path";

function argument(nazwa: string, domyslna: string): string {
  const indeks = process.argv.indexOf(`--${nazwa}`);
  return indeks >= 0 ? process.argv[indeks + 1] : domyslna;
}

const dist = resolve(argument("dist", "dist"));
const port = Number(argument("port", "19144"));
const baza = argument("baza", "http://127.0.0.1:19044").replace(/\/+$/, "");
const bezPowloki = process.argv.includes("--bez-prerenderu");
// Do prób wydajności: adresy pasujące do wzorca dostają pustą odpowiedź 204 (np. `--pomin "^/(tla|film)/"`).
const pominiete = process.argv.includes("--pomin") ? new RegExp(argument("pomin", "$^")) : null;

const TYPY: Record<string, string> = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".webp": "image/webp",
  ".avif": "image/avif",
  ".woff2": "font/woff2",
  ".mp4": "video/mp4",
  ".webm": "video/webm",
};

async function plik(sciezka: string): Promise<Buffer | null> {
  const pelna = normalize(join(dist, sciezka));
  if (!pelna.startsWith(dist)) return null;
  try {
    return await readFile(pelna);
  } catch {
    return null;
  }
}

createServer(async (zadanie, odpowiedz) => {
  const url = new URL(zadanie.url ?? "/", "http://lokalnie");
  const sciezka = url.pathname.replace(/\/+$/, "") || "/";
  const wyslij = (kod: number, typ: string, tresc: Buffer | string) => {
    // Jak za serwerem produkcyjnym: tekst skompresowany, pliki z `assets/` (nazwy z sumą) w pamięci podręcznej.
    const naglowki: Record<string, string> = {
      "content-type": typ,
      "cache-control": url.pathname.startsWith("/assets/") ? "public, max-age=31536000, immutable" : "no-cache",
    };
    let cialo = typeof tresc === "string" ? Buffer.from(tresc) : tresc;
    if (/^(text|application\/json|image\/svg)/.test(typ) && (zadanie.headers["accept-encoding"] ?? "").includes("gzip")) {
      cialo = gzipSync(cialo);
      naglowki["content-encoding"] = "gzip";
    }
    odpowiedz.writeHead(kod, naglowki);
    odpowiedz.end(zadanie.method === "HEAD" ? undefined : cialo);
  };
  if (zadanie.method !== "GET" && zadanie.method !== "HEAD") return wyslij(405, "text/plain", "tylko GET i HEAD");

  if (pominiete?.test(url.pathname)) return wyslij(204, "text/plain", "");
  if (!bezPowloki) {
    const wstepny = await plik(join("prerender", sciezka === "/" ? "" : sciezka, "index.html"));
    if (wstepny && !url.pathname.startsWith("/assets/")) return wyslij(200, TYPY[".html"], wstepny);
  }
  const statyczny = sciezka !== "/" ? await plik(sciezka) : null;
  if (statyczny && extname(sciezka)) return wyslij(200, TYPY[extname(sciezka)] ?? "application/octet-stream", statyczny);

  if (sciezka.startsWith("/api/") || /\.(xml|txt)$/.test(sciezka)) {
    const wynik = await fetch(`${baza}${url.pathname}${url.search}`);
    return wyslij(wynik.status, wynik.headers.get("content-type") ?? "text/plain", Buffer.from(await wynik.arrayBuffer()));
  }
  const powloka = await plik("index.html");
  return powloka ? wyslij(200, TYPY[".html"], powloka) : wyslij(404, "text/plain", "brak dist/index.html");
}).listen(port, "127.0.0.1", () => console.log(`serwer prerenderu: http://127.0.0.1:${port} (dist=${dist}, baza=${baza})`));
