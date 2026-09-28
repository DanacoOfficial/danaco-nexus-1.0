// Kontrast tekstu nad gradientem, zorzą i poświatą — tam, gdzie axe zostawia pozycję „do przeglądu”.
//
//   node narzedzia/kontrola/kontrast.mjs <adres podglądu> <plik wynikowy.json>
//
// Dla każdego węzła, którego kontrastu axe nie umiał policzyć, skrypt robi dwa zrzuty obszaru
// elementu: z tekstem i z tekstem przezroczystym (samo tło, tak jak maluje je przeglądarka).
// Obrys glifów to piksele, które różnią się między zrzutami. Tekst jednolity: barwa z CSS (półprzezroczysta
// zmieszana z tłem) kontra tło spod glifów — bez pikseli krawędzi, które wygładzanie miesza z tłem.
// Tekst gradientowy: rdzeń glifów (piksele o różnicy od 90% największej) kontra tło w tym samym miejscu.
// Wynik: 5. percentyl i mediana stosunku kontrastu. Elementy ukryte przed czytnikami (aria-hidden: ilustracje, ozdobniki) pomija —
// tekst będący częścią ilustracji nie podlega progom WCAG 1.4.3. Próg AA: 4,5:1, duży tekst 3:1.
import { createRequire } from "node:module";
import { writeFileSync } from "node:fs";

const require = createRequire(import.meta.url);
process.env.PLAYWRIGHT_BROWSERS_PATH = process.env.WITRYNA_PRZEGLADARKI ?? "/danaco/programy/web/playwright";
const { chromium } = require(process.env.PLAYWRIGHT_MODUL ?? "/danaco/programy/kod/node/lib/node_modules/playwright");
const AXE = process.env.AXE_CORE ?? "/danaco/programy/zasoby/web-biblioteki/inne/node_modules/axe-core/axe.min.js";

const [adres, plik] = process.argv.slice(2);
if (!adres || !plik) throw new Error("Użycie: kontrast.mjs <adres podglądu> <plik wynikowy.json>");
const STRONY = ["/", "/nexus", "/cennik", "/kontakt", "/portal/blog", "/portal/dokumentacja/pierwsze-uruchomienie", "/regulamin"];

// Liczone w przeglądarce: kolory, luminancja, kontrast i analiza pikseli zrzutu.
const W_PRZEGLADARCE = () => {
  const lin = (c) => { c /= 255; return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; };
  const lum = ([r, g, b]) => 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
  window.__kontrast = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
  window.__rgb = (tekst) => {
    const k = document.createElement("canvas").getContext("2d");
    k.fillStyle = "#000"; k.fillStyle = tekst; k.fillRect(0, 0, 1, 1);
    const d = k.getImageData(0, 0, 1, 1).data;
    return [d[0], d[1], d[2], d[3] / 255];
  };
  window.__piksele = async (base64) => {
    const obraz = new Image();
    obraz.src = `data:image/png;base64,${base64}`;
    await obraz.decode();
    const p = document.createElement("canvas");
    p.width = obraz.width; p.height = obraz.height;
    const k = p.getContext("2d");
    k.drawImage(obraz, 0, 0);
    const d = k.getImageData(0, 0, p.width, p.height).data;
    const wynik = [];
    for (let i = 0; i < d.length; i += 4) wynik.push([d[i], d[i + 1], d[i + 2]]);
    return wynik;
  };
};

const wyniki = [];
const przegladarka = await chromium.launch({ args: ["--no-sandbox"] });
try {
  for (const motyw of ["ciemny", "jasny"]) {
    for (const [szer, wys] of [[1440, 900], [390, 844]]) {
      const kontekst = await przegladarka.newContext({ viewport: { width: szer, height: wys }, locale: "pl-PL", reducedMotion: "reduce" });
      await kontekst.addInitScript(() => { try { sessionStorage.setItem("dn-ladowanie", "1"); } catch { /* brak pamięci */ } });
      const karta = await kontekst.newPage();
      for (const sciezka of STRONY) {
        await karta.goto(`${adres}${sciezka}?kadry${motyw === "jasny" ? "&jasny" : ""}`, { waitUntil: "networkidle" });
        await karta.waitForTimeout(1500);
        await karta.addScriptTag({ path: AXE });
        await karta.evaluate(W_PRZEGLADARCE);
        await karta.addStyleTag({ content: "[data-bez-tekstu], [data-bez-tekstu] * { color: transparent !important; -webkit-text-fill-color: transparent !important; text-shadow: none !important; } [data-bez-tekstu=gradient] { background-image: none !important; } [data-bez-tekstu] svg, [data-bez-tekstu] img { visibility: hidden !important; }" });
        const wezly = await karta.evaluate(async () => {
          const w = await window.axe.run(document, { runOnly: ["color-contrast"], resultTypes: ["incomplete"] });
          return w.incomplete.flatMap((r) => r.nodes.map((n) => ({ cel: n.target[0], powod: n.any[0]?.data?.messageKey ?? "", prog: parseFloat(n.any[0]?.data?.expectedContrastRatio ?? "4.5") })));
        });
        for (const wezel of wezly) {
          const el = await karta.$(wezel.cel);
          if (!el) continue;
          const opis = await el.evaluate((e) => {
            e.scrollIntoView({ block: "center" });
            const s = getComputedStyle(e);
            const gradient = s.backgroundClip === "text" || s.webkitBackgroundClip === "text";
            return { ozdobnik: Boolean(e.closest('[aria-hidden="true"]')), gradient, kolor: s.color, tekst: e.textContent.trim().slice(0, 60) };
          });
          if (opis.ozdobnik) continue;
          const pudelko = await el.boundingBox();
          if (!pudelko || pudelko.width < 2 || pudelko.height < 2) continue;
          await karta.waitForTimeout(120);
          const zTekstem = await el.screenshot({ animations: "disabled" });
          // Samo tło: tekst elementu i potomków przezroczysty (gradient tekstu także zdjęty).
          await el.evaluate((e, gradient) => { e.dataset.bezTekstu = gradient ? "gradient" : ""; }, opis.gradient);
          const bezTekstu = await el.screenshot({ animations: "disabled" });
          await el.evaluate((e) => { delete e.dataset.bezTekstu; });
          const ocena = await karta.evaluate(async ({ a, b, opis }) => {
            const [pa, pb] = [await window.__piksele(a), await window.__piksele(b)];
            const n = Math.min(pa.length, pb.length);
            const roznice = new Array(n);
            let maks = 0;
            for (let i = 0; i < n; i += 1) {
              roznice[i] = Math.abs(pa[i][0] - pb[i][0]) + Math.abs(pa[i][1] - pb[i][1]) + Math.abs(pa[i][2] - pb[i][2]);
              if (roznice[i] > maks) maks = roznice[i];
            }
            if (maks < 30) return { p5: null, mediana: null, glify: 0 };
            const [r, g, bl, alfa] = window.__rgb(opis.kolor);
            const stosunki = [];
            for (let i = 0; i < n; i += 1) {
              if (opis.gradient) {
                if (roznice[i] >= 0.9 * maks) stosunki.push(window.__kontrast(pa[i], pb[i]));
              } else if (roznice[i] >= 0.25 * maks) {
                const tlo = pb[i];
                const tekst = [r * alfa + tlo[0] * (1 - alfa), g * alfa + tlo[1] * (1 - alfa), bl * alfa + tlo[2] * (1 - alfa)];
                stosunki.push(window.__kontrast(tekst, tlo));
              }
            }
            stosunki.sort((x, y) => x - y);
            return { p5: stosunki[Math.floor(stosunki.length * 0.05)], mediana: stosunki[Math.floor(stosunki.length / 2)], glify: stosunki.length };
          }, { a: zTekstem.toString("base64"), b: bezTekstu.toString("base64"), opis });
          if (ocena.p5 === null) continue;
          wyniki.push({ sciezka, motyw, szerokosc: szer, ...wezel, ...opis, ...ocena, spelnia: ocena.p5 >= wezel.prog });
        }
        const tu = wyniki.filter((w) => w.sciezka === sciezka && w.motyw === motyw && w.szerokosc === szer);
        const zle = tu.filter((w) => !w.spelnia);
        console.log(`${motyw.padEnd(6)} ${String(szer).padStart(4)} ${sciezka.padEnd(44)} zmierzone: ${String(tu.length).padStart(3)}  poniżej progu: ${zle.length}${zle.length ? "  ← " + zle.map((z) => `${z.cel} ${z.p5.toFixed(2)}:1`).join("; ") : ""}`);
      }
      await kontekst.close();
    }
  }
} finally {
  await przegladarka.close();
}
writeFileSync(plik, JSON.stringify(wyniki, null, 2));
const zle = wyniki.filter((w) => !w.spelnia);
const najgorszy = [...wyniki].sort((a, b) => a.p5 / a.prog - b.p5 / b.prog)[0];
console.log(`kontrast: zmierzono ${wyniki.length} węzłów, poniżej progu AA: ${zle.length}; najniższy zapas: ${najgorszy ? `${najgorszy.cel} (${najgorszy.sciezka}, ${najgorszy.motyw}) ${najgorszy.p5.toFixed(2)}:1 przy progu ${najgorszy.prog}:1` : "—"}`);
process.exitCode = zle.length ? 1 : 0;
