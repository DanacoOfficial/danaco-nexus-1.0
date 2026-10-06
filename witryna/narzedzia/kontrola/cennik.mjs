// Bramka cen (Z25 planu SEO): src/dane/cennik.json musi mieć te same parametry planów co cennik
// aplikacji (GET /api/platnosci/cennik) — inaczej witryna i dane strukturalne podają inne ceny
// albo limity niż ekran płatności.
//
//   node narzedzia/kontrola/cennik.mjs               — cennik z aplikacji (aplikacja.adres z witryna.json)
//   node narzedzia/kontrola/cennik.mjs plik.json     — cennik zapisany wcześniej (np. przedsionek)
//   CENNIK_API=https://test.danaco-nexus.pl/api/platnosci/cennik node narzedzia/kontrola/cennik.mjs
//
// Kod wyjścia 1 przy różnicy albo gdy cennika aplikacji nie da się pobrać.
import { readFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const KORZEN = resolve(dirname(fileURLToPath(import.meta.url)), "../..");
const witryna = JSON.parse(readFileSync(join(KORZEN, "src/dane/cennik.json"), "utf8"));
const { aplikacja } = JSON.parse(readFileSync(join(KORZEN, "src/dane/witryna.json"), "utf8"));
// Kod planu w aplikacji, gdy różni się od kodu witryny.
const KODY_APLIKACJI = { grupa: "zespol" };

async function cennikAplikacji() {
  if (process.argv[2]) return JSON.parse(readFileSync(process.argv[2], "utf8"));
  const adres = process.env.CENNIK_API ?? `${aplikacja.adres}/api/platnosci/cennik`;
  const odpowiedz = await fetch(adres, { signal: AbortSignal.timeout(30000) });
  if (!odpowiedz.ok) throw new Error(`${adres}: HTTP ${odpowiedz.status}`);
  return odpowiedz.json();
}

let api;
try {
  api = await cennikAplikacji();
} catch (blad) {
  console.error(`Bramka cen: nie pobrano cennika aplikacji — ${blad.message}`);
  process.exit(1);
}

const bledy = [];
const porownaj = (plan, pole, naWitrynie, wAplikacji) => {
  if (naWitrynie !== wAplikacji) bledy.push(`${plan}: ${pole} — witryna ${naWitrynie}, aplikacja ${wAplikacji}`);
};

for (const plan of witryna.plany) {
  const kod = KODY_APLIKACJI[plan.kod] ?? plan.kod;
  const p = api.plany.find((x) => x.kod === kod);
  if (!p) {
    bledy.push(`${plan.kod}: brak planu ${kod} w cenniku aplikacji`);
    continue;
  }
  porownaj(plan.kod, "cena (gr)", plan.cena * 100, p.cena_miesiac_gr);
  porownaj(plan.kod, "zakres pracy (kredyty)", plan.kredyty, p.kredyty_okresowo);
  porownaj(plan.kod, "zadania naraz", plan.zadaniaNaraz, p.limity?.zadania_rownolegle);
  porownaj(plan.kod, "przestrzeń (MB)", plan.przestrzenGb * 1024, p.przestrzen_mb);
  if (plan.cenaZaUzytkownika !== undefined || p.oplata_za_miejsce) {
    porownaj(plan.kod, "cena za użytkownika (gr)", (plan.cenaZaUzytkownika ?? 0) * 100, p.cena_miejsca_miesiac_gr);
    porownaj(plan.kod, "najmniej użytkowników", plan.minUzytkownikow, p.miejsca_min);
  }
  const probny = plan.okresProbny ?? { dni: 0, kredyty: 0, przestrzenMb: 0 };
  porownaj(plan.kod, "dni próbne", probny.dni, p.okres_probny_dni);
  porownaj(plan.kod, "zakres próbny (kredyty)", probny.kredyty, p.probny?.kredyty ?? 0);
  porownaj(plan.kod, "przestrzeń próbna (MB)", probny.przestrzenMb, p.probny?.przestrzen_mb ?? 0);
}
const kodyWitryny = new Set(witryna.plany.map((p) => KODY_APLIKACJI[p.kod] ?? p.kod));
for (const p of api.plany) if (!p.bezplatny && !kodyWitryny.has(p.kod)) bledy.push(`${p.kod}: plan aplikacji bez wpisu w cenniku witryny`);

const kwotyWitryny = witryna.przedluzenie.kwoty.map((k) => k * 100).join(",");
porownaj("przedłużenie", "kwoty (gr)", kwotyWitryny, (api.doladowania_gr ?? []).join(","));

if (bledy.length) {
  console.error(`Bramka cen: ${bledy.length} różnic między src/dane/cennik.json a cennikiem aplikacji\n- ${bledy.join("\n- ")}`);
  process.exit(1);
}
console.log(`Bramka cen: ${witryna.plany.length} plany i kwoty przedłużenia zgodne z cennikiem aplikacji.`);
