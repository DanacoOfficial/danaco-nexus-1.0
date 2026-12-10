// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-web/src/motion/states/motion.js
// Responsibility:   Implements motion.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0
// License:          see the LICENSE file or https://www.danaco-group.pl
// Kopia 1:1 z design/brand/nexus/motion/states/code/motion.js (pakiet ruchu, specyfikacja docelowa z kodem
// referencyjnym). Jedyna zmiana: eksport modułu na końcu. Zgodność z oryginałem pilnuje
// services/nexus-api/tests/test_motion_backup.py.

// NexusRuch — rdzeń animacji stanów Danaco Nexus.
// Web Animations API na tokenach z design-tokens/dist/tokens.css, bez zewnętrznych bibliotek.
// Każdy komponent to zbiór animacji o wspólnym zegarze: wszystkie mają długość komponentu,
// więc przewinięcie (ustaw), odtworzenie i pętla pozostają zsynchronizowane.
const NexusRuch = (() => {
  const NS = "http://www.w3.org/2000/svg";
  const styl = () => getComputedStyle(document.documentElement);
  const token = (n) => styl().getPropertyValue(n).trim();
  const czas = (n) => (typeof n === "number" ? n : parseFloat(token(`--duration-${n}`)));
  const krzywaCss = (n) => (n.includes("(") ? n : token(`--easing-${n}`));
  const odl = (n) => parseFloat(token(`--distance-${n}`));
  const skala = (n) => parseFloat(token(`--scale-${n}`));
  const opoznienie = (n) => parseFloat(token(`--delay-${n}`));
  const krok = () => parseFloat(token("--stagger-step"));
  const ograniczonyRuch = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
  let licznik = 0;
  const uid = (p = "nr") => `${p}${++licznik}`;

  // Opis obejmuje: krzywa Béziera jako funkcja postępu (potrzebna do ruchu po ścieżce i sprężyny).
  const pamiec = new Map();
  function funkcjaKrzywej(n) {
    const css = krzywaCss(n);
    if (pamiec.has(css)) return pamiec.get(css);
    const [x1, y1, x2, y2] = css.match(/-?[\d.]+/g).map(Number);
    const b = (t, a, c) => 3 * (1 - t) * (1 - t) * t * a + 3 * (1 - t) * t * t * c + t * t * t;
    const f = (x) => {
      if (x <= 0) return 0;
      if (x >= 1) return 1;
      let lo = 0;
      let hi = 1;
      for (let i = 0; i < 32; i++) {
        const m = (lo + hi) / 2;
        if (b(m, x1, x2) < x) lo = m;
        else hi = m;
      }
      return b((lo + hi) / 2, y1, y2);
    };
    pamiec.set(css, f);
    return f;
  }

  // Opis obejmuje: tworzenie elementów SVG i HTML. Wartości z var() trafiają do stylu (atrybut ich nie rozwiązuje).
  function el(tag, atrybuty = {}, rodzic = null, svg = true) {
    const e = svg ? document.createElementNS(NS, tag) : document.createElement(tag);
    for (const [k, v] of Object.entries(atrybuty)) {
      if (v === undefined || v === null) continue;
      if (k === "text") e.textContent = v;
      else if (k === "html") e.innerHTML = v;
      else if (k === "class") e.setAttribute("class", v);
      else if (typeof v === "string" && v.includes("var(")) e.style.setProperty(k, v);
      else e.setAttribute(k, v);
    }
    if (rodzic) rodzic.appendChild(e);
    return e;
  }
  const s = (tag, a, r) => el(tag, a, r, true);
  const h = (tag, a, r) => el(tag, a, r, false);

  // Opis obejmuje: płótno SVG komponentu: viewBox w jednostkach projektu, obrys 2 px niezależnie od rozmiaru.
  function plotno(kontener, { vb = 24, vbh, rozmiar = 24, wysokosc, klasa = "" } = {}) {
    const w = vb;
    const hh = vbh ?? vb;
    const svg = s("svg", {
      viewBox: `0 0 ${w} ${hh}`,
      width: rozmiar,
      height: wysokosc ?? (rozmiar * hh) / w,
      class: `nr-plotno ${klasa}`.trim(),
      "aria-hidden": "true",
    });
    svg.style.setProperty("--k", String(w / rozmiar));
    kontener.appendChild(svg);
    return svg;
  }

  // Opis obejmuje: gradienty marki: Aurora chłodna (od Iris do Sky), Aurora pełna, blask punktu.
  function gradienty(svg) {
    const defs = s("defs", {}, svg);
    const id = uid("g");
    const cool = s("linearGradient", { id: `${id}c`, x1: "0", y1: "0", x2: "1", y2: "1" }, defs);
    s("stop", { offset: "0", "stop-color": "var(--color-brand-iris)" }, cool);
    s("stop", { offset: "1", "stop-color": "var(--color-brand-sky)" }, cool);
    // Wariant dla obrysów: w układzie płótna (gradient obiektowy znika na prostej linii bez wysokości).
    const vb = svg.viewBox.baseVal;
    const coolL = s("linearGradient", { id: `${id}l`, gradientUnits: "userSpaceOnUse", x1: 0, y1: 0, x2: vb.width, y2: vb.height }, defs);
    s("stop", { offset: "0", "stop-color": "var(--color-brand-iris)" }, coolL);
    s("stop", { offset: "1", "stop-color": "var(--color-brand-sky)" }, coolL);
    const au = s("linearGradient", { id: `${id}a`, x1: "0", y1: "0", x2: "1", y2: "1" }, defs);
    [["0", "apricot"], ["0.38", "rose"], ["0.72", "iris"], ["1", "sky"]].forEach(([o, c]) =>
      s("stop", { offset: o, "stop-color": `var(--color-brand-${c})` }, au),
    );
    const blask = s("radialGradient", { id: `${id}b` }, defs);
    s("stop", { offset: "0", "stop-color": "var(--color-brand-iris)", "stop-opacity": "0.9" }, blask);
    s("stop", { offset: "0.55", "stop-color": "var(--color-brand-sky)", "stop-opacity": "0.25" }, blask);
    s("stop", { offset: "1", "stop-color": "var(--color-brand-sky)", "stop-opacity": "0" }, blask);
    const szklo = s("linearGradient", { id: `${id}s`, x1: "0", y1: "0", x2: "0.4", y2: "1" }, defs);
    s("stop", { offset: "0", "stop-color": "var(--nr-szklo-a)" }, szklo);
    s("stop", { offset: "1", "stop-color": "var(--nr-szklo-b)" }, szklo);
    return { defs, cool: `url(#${id}c)`, coolL: `url(#${id}l)`, aurora: `url(#${id}a)`, blask: `url(#${id}b)`, szklo: `url(#${id}s)`, id };
  }

  // Punkt marki z poświatą: kula w chłodnym wycinku Aurory i miękki blask pod nią.
  function punkt(svg, g, { cx, cy, r, poswiata = 2.4 }) {
    const grupa = s("g", { class: "nr-punkt" }, svg);
    const blask = s("circle", { cx, cy, r: r * poswiata, fill: g.blask, class: "nr-blask" }, grupa);
    const kula = s("circle", { cx, cy, r, fill: g.cool, class: "nr-kula" }, grupa);
    return { grupa, blask, kula };
  }

  // Opis obejmuje: zamiana skrótów na właściwości CSS: o, x, y, s, sx, sy, r, d (stroke-dashoffset).
  function wlasnosci(v) {
    const w = {};
    if ("o" in v) w.opacity = v.o;
    if ("x" in v || "y" in v) w.translate = `${v.x ?? 0}px ${v.y ?? 0}px`;
    if ("s" in v || "sx" in v || "sy" in v) w.scale = `${v.sx ?? v.s ?? 1} ${v.sy ?? v.s ?? 1}`;
    if ("r" in v) w.rotate = `${v.r}deg`;
    if ("d" in v) w.strokeDashoffset = Math.min(v.d, 1) * 1.15;
    return w;
  }
  const DOMYSLNE = { o: 1, x: 0, y: 0, sx: 1, sy: 1, r: 0, d: 0 };
  const GRUPY = { o: "opacity", x: "translate", y: "translate", s: "scale", sx: "scale", sy: "scale", r: "rotate", d: "dash" };

  class Komponent {
    // Dlugosc: czas całości w ms; petla: odtwarzanie bez końca (tylko stan ciągły);
    // poza: chwila, która przy ograniczonym ruchu zastępuje animację statycznym kadrem.
    constructor(korzen, { dlugosc, petla = false, poza = null } = {}) {
      this.korzen = korzen;
      this.dlugosc = dlugosc;
      this.petla = petla;
      this.poza = poza ?? (petla ? dlugosc * 0.5 : dlugosc);
      this.animacje = [];
      this.haki = [];
    }

    // Opis obejmuje: tor elementu: punkty [t, wartości, krzywa dojścia do punktu]. Brakujące wartości
    // przenoszą się z poprzedniego punktu; przed pierwszym i po ostatnim wartość stoi.
    tor(e, punkty, { origin, box } = {}) {
      // Punkt odniesienia ustawia pierwsze wywołanie, które go podaje; kolejne tory go nie nadpisują.
      if (e instanceof SVGElement && (box || !e.style.transformBox)) e.style.transformBox = box ?? "fill-box";
      if (origin || !e.style.transformOrigin) e.style.transformOrigin = origin ?? "50% 50%";
      // Każda właściwość CSS ma własny przebieg. Punkt zmienia tylko wymienione właściwości;
      // krzywa punktu opisuje dojście od poprzedniego punktu na liście (właściwość do tej chwili
      // stoi), a punkt bez krzywej jest skokiem w chwili t.
      const grupyPunktu = (v) => [...new Set(Object.keys(v).map((kl) => GRUPY[kl]))];
      const stan = { ...DOMYSLNE };
      for (const kl of Object.keys(DOMYSLNE)) {
        const p = punkty.find(([, v]) => kl in v || ((kl === "sx" || kl === "sy") && "s" in v));
        if (p) stan[kl] = p[1][kl] ?? p[1].s;
      }
      const wartosc = (g) => wlasnosci(Object.fromEntries(Object.entries(stan).filter(([kl]) => GRUPY[kl] === g)));
      const L = this.dlugosc;
      const tory = {};
      const ostatni = {};
      for (const g of new Set(punkty.flatMap(([, v]) => grupyPunktu(v)))) {
        tory[g] = [{ offset: 0, easing: "linear", ...wartosc(g) }];
        ostatni[g] = 0;
      }
      let poprzedni = 0;
      for (const [t, v, k] of punkty) {
        const przed = {};
        const grupy = grupyPunktu(v);
        grupy.forEach((g) => (przed[g] = wartosc(g)));
        Object.assign(stan, v);
        if ("s" in v) Object.assign(stan, { sx: v.sx ?? v.s, sy: v.sy ?? v.s });
        for (const g of grupy) {
          const tor = tory[g];
          const od = k ? Math.min(Math.max(poprzedni, ostatni[g]), t) : t;
          if (od > ostatni[g]) tor.push({ offset: od / L, easing: krzywaCss(k ?? "linear"), ...przed[g] });
          else tor[tor.length - 1].easing = krzywaCss(k ?? "linear");
          if (!k && od === ostatni[g]) tor.push({ offset: t / L, easing: "linear", ...przed[g] });
          tor.push({ offset: t / L, easing: "linear", ...wartosc(g) });
          ostatni[g] = t;
        }
        poprzedni = t;
      }
      const klatki = [];
      for (const [g, tor] of Object.entries(tory)) {
        tor.push({ offset: 1, ...wartosc(g) });
        tor.forEach((kl, i) => klatki.push({ ...kl, offset: Math.min(1, Math.max(0, kl.offset)), _g: g, _i: i }));
      }
      klatki.sort((a, b) => a.offset - b.offset || (a._g === b._g ? a._i - b._i : 0));
      klatki.forEach((kl) => { delete kl._g; delete kl._i; });
      const a = e.animate(klatki, {
        duration: this.dlugosc,
        iterations: this.petla ? Infinity : 1,
        fill: "both",
      });
      a.pause();
      this.animacje.push(a);
      return a;
    }

    // Opis obejmuje: ruch po ścieżce SVG (łuk ruchu): próbki co 1/40 czasu, postęp według krzywej z tokenów.
    sciezka(e, d, { od, czas: dl, krzywa = "standard", odwrot = false, dx = 0, dy = 0, obrot = false }) {
      const p = s("path", { d });
      const miara = document.createElementNS(NS, "svg");
      miara.style.cssText = "position:absolute;width:0;height:0;visibility:hidden";
      miara.appendChild(p);
      document.body.appendChild(miara);
      const L = p.getTotalLength();
      const f = funkcjaKrzywej(krzywa);
      const n = 40;
      const punkty = [];
      for (let i = 0; i <= n; i++) {
        const u = f(i / n);
        const q = p.getPointAtLength((odwrot ? 1 - u : u) * L);
        const v = { x: q.x - dx, y: q.y - dy };
        if (obrot) {
          const q2 = p.getPointAtLength(Math.min(L, (odwrot ? 1 - u : u) * L + 0.5));
          v.r = (Math.atan2(q2.y - q.y, q2.x - q.x) * 180) / Math.PI;
        }
        punkty.push([od + (i / n) * czas(dl), v, "linear"]);
      }
      miara.remove();
      return punkty;
    }

    // Opis obejmuje: pętla wewnątrz komponentu jednorazowego (na przykład oddech po wejściu): osobny zegar z opóźnieniem.
    oddech(e, { od = 0, okres = "ambient", wlasnosc = "s", zakres = [skala("dot-min"), 1], origin = "50% 50%" } = {}) {
      if (e instanceof SVGElement) {
        e.style.transformBox = "fill-box";
        e.style.transformOrigin = origin;
      }
      const klatki = [];
      for (let i = 0; i <= 24; i++) {
        const f = (1 - Math.cos((i / 24) * 2 * Math.PI)) / 2;
        klatki.push(wlasnosci({ [wlasnosc]: zakres[0] + (zakres[1] - zakres[0]) * f }));
      }
      // Wypełnienie tylko „do przodu”: przed startem oddechu obowiązuje tor wejścia tego elementu.
      const a = e.animate(klatki, { duration: czas(okres), delay: od, iterations: Infinity, easing: "linear", fill: "forwards" });
      a.pause();
      this.animacje.push(a);
      return a;
    }

    // Opis obejmuje: hak klatki: funkcja wołana przy każdym ustawieniu czasu (tylko treść tekstowa, nie ruch).
    hak(fn) {
      this.haki.push(fn);
    }

    ustaw(t) {
      for (const a of this.animacje) a.currentTime = t;
      for (const fn of this.haki) fn(t);
      this._t = t;
    }

    odtworz() {
      if (ograniczonyRuch()) return this.statyczny();
      for (const a of this.animacje) {
        a.currentTime = 0;
        a.play();
      }
      if (this.haki.length) {
        const t0 = performance.now();
        cancelAnimationFrame(this._raf);
        const petla = (teraz) => {
          const t = teraz - t0;
          this.haki.forEach((fn) => fn(this.petla ? t % this.dlugosc : Math.min(t, this.dlugosc)));
          if (this.petla || t < this.dlugosc) this._raf = requestAnimationFrame(petla);
        };
        this._raf = requestAnimationFrame(petla);
      }
      return this;
    }

    // Opis obejmuje: ograniczony ruch: kadr pozy statycznej i jedno przejście krycia w --duration-fast.
    statyczny() {
      this.pauza();
      this.ustaw(this.poza);
      this.korzen.animate([{ opacity: 0 }, { opacity: 1 }], { duration: czas("fast"), easing: krzywaCss("enter") });
      return this;
    }

    pauza() {
      this.animacje.forEach((a) => a.pause());
      cancelAnimationFrame(this._raf);
      return this;
    }

    zniszcz() {
      this.pauza();
      this.animacje.forEach((a) => a.cancel());
      this.korzen.remove();
    }
  }

  // Opis obejmuje: sprężyna z tokenów --spring-default-*: próbki położenia co 1 ms, do wyliczenia klatek gestu.
  function sprezyna(x0, x1, v0 = 0) {
    const k = Number(token("--spring-default-stiffness"));
    const c = Number(token("--spring-default-damping"));
    const m = Number(token("--spring-default-mass"));
    let x = x0;
    let v = v0;
    const probki = [x];
    for (let i = 0; i < 3000; i++) {
      v += ((-k * (x - x1) - c * v) / m) * 0.001;
      x += v * 0.001;
      probki.push(x);
      if (Math.abs(x - x1) < 0.05 && Math.abs(v) < 2) break;
    }
    probki.push(x1);
    return { czas: probki.length - 1, wartosc: (ms) => probki[Math.round(Math.min(Math.max(ms, 0), probki.length - 1))] };
  }

  // Opis obejmuje: rejestr komponentów: rodzina: identyfikator: { nazwa, opis, utworz(kontener, opcje) }.
  const rejestr = {};
  function zarejestruj(rodzina, id, opis) {
    (rejestr[rodzina] ??= {})[id] = { id, rodzina, ...opis };
  }
  function utworz(id, kontener, opcje = {}) {
    for (const r of Object.values(rejestr)) if (r[id]) return r[id].utworz(kontener, opcje);
    throw new Error(`Nieznana animacja: ${id}`);
  }
  function opis(id) {
    for (const r of Object.values(rejestr)) if (r[id]) return r[id];
    return null;
  }

  return {
    NS, token, czas, krzywaCss, funkcjaKrzywej, odl, skala, opoznienie, krok, ograniczonyRuch, uid,
    el, s, h, plotno, gradienty, punkt, Komponent, sprezyna, rejestr, zarejestruj, utworz, opis,
  };
})();

export { NexusRuch };

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
