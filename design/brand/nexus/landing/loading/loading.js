// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           design/brand/nexus/landing/loading/loading.js
// Responsibility:   Implements loading.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0
// License:          see the LICENSE file or https://www.danaco-group.pl
/*! Danaco Nexus — ekran ładowania strony 1.0.0.
    Wstaw jako pierwszy element <body> (synchronicznie, najlepiej wbudowany w HTML). Znak buduje się z charakterem:
    iskra rysuje łuk pociągnięciem światła, punkt opada ze ściśnięciem, Aurora rozlewa się z punktu, po czym łuk
    znaku przelatuje w łuk hero ([data-dn-luk]). Ekran pojawia się tylko wtedy, gdy zasoby się ładują. */
(function () {
  "use strict";
  const KLUCZ = "dn-ladowanie";
  const skrypt = document.currentScript;
  const opcje = Object.assign(
    {
      prog: 150,
      maks: 10000,
      postepPo: 1400,
      raz: "sesja",
      lukHero: "[data-dn-luk]",
      czekajNa: "krytyczne",
      czekaj: [],
      nagranie: null,
    },
    window.DanacoLadowanieOpcje || {},
    skrypt && skrypt.dataset.raz ? { raz: skrypt.dataset.raz } : {},
    skrypt && skrypt.dataset.czekajNa ? { czekajNa: skrypt.dataset.czekajNa } : {},
  );
  const html = document.documentElement;
  const nagranie = opcje.nagranie;

  function oglos(nazwa, szczegoly) {
    window.dispatchEvent(new CustomEvent(nazwa, { detail: szczegoly }));
  }
  let widziane = false;
  try {
    widziane = opcje.raz === "sesja" && sessionStorage.getItem(KLUCZ) === "1";
    if (opcje.raz === "sesja") sessionStorage.setItem(KLUCZ, "1");
  } catch (e) {
    widziane = false;
  }
  if (!nagranie && (widziane || !document.body)) {
    html.classList.add("dn-ladowanie-koniec");
    window.DanacoLadowanie = { koniec: Promise.resolve({ pominiete: true }) };
    queueMicrotask(() => {
      oglos("dn:ladowanie-przejscie", { pominiete: true, czas: 0 });
      oglos("dn:ladowanie-koniec", { pominiete: true, czas: 0 });
    });
    return;
  }

  // Przełącznik „Wycisz animacje” (kopia preferencji w localStorage, `src/preferences.ts`) ma
  // tu tę samą moc co ustawienie systemu.
  let wyciszone = false;
  try {
    wyciszone = JSON.parse(localStorage.getItem("nexus:preferencje") || "{}").ograniczony_ruch === true;
  } catch {
    wyciszone = false;
  }
  const ograniczony = !nagranie && (wyciszone || matchMedia("(prefers-reduced-motion: reduce)").matches);
  const NS = "http://www.w3.org/2000/svg";

  // Opis obejmuje: geometria znaku w jednostkach sygnetu 84 × 84 (logo/LOGO_CONCEPTS.md, rozdz. Opis obejmuje: 4.1, siatka 96 minus 6).
  const LUK = { lx: 23, px: 61, cx: 42, cy: 41, r: 19, dol: 63, grubosc: 12 };
  const DL_NOGI = LUK.dol - LUK.cy;
  const DL_LUKU = Math.PI * LUK.r;
  const DL = 2 * DL_NOGI + DL_LUKU;

  // Opis obejmuje: czasy (ms) i krzywe własne intra ładowania; opis w landing/backgrounds/README.md, rozdz. 9.
  const T = { iskra: 0, rysuj: 90, rysujDl: 380, punkt: 300, uderzenie: 590, rozlanie: 580, zbudowany: 880, przejscie: 320 };
  const bez = (x1, y1, x2, y2) => {
    const bx = (t) => 3 * (1 - t) * (1 - t) * t * x1 + 3 * (1 - t) * t * t * x2 + t * t * t;
    const by = (t) => 3 * (1 - t) * (1 - t) * t * y1 + 3 * (1 - t) * t * t * y2 + t * t * t;
    return (x) => {
      if (x <= 0) return 0;
      if (x >= 1) return 1;
      let a = 0, b = 1;
      for (let i = 0; i < 24; i++) { const m = (a + b) / 2; if (bx(m) < x) a = m; else b = m; }
      return by((a + b) / 2);
    };
  };
  const K = {
    standard: bez(0.2, 0, 0, 1),
    wejscie: bez(0, 0, 0, 1),
    wyjscie: bez(0.3, 0, 1, 1),
    pociagniecie: bez(0.55, 0, 0.15, 1),
    przelot: bez(0.65, 0, 0.25, 1),
    grawitacja: (x) => x * x,
  };
  const og = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
  const faza = (t, od, dl) => og((t - od) / dl);
  const mix = (a, b, x) => a + (b - a) * x;

  function el(nazwa, atrybuty, rodzic) {
    const e = document.createElementNS(NS, nazwa);
    for (const k in atrybuty) e.setAttribute(k, atrybuty[k]);
    if (rodzic) rodzic.appendChild(e);
    return e;
  }
  function superelipsa() {
    const n = 4.6, p = [];
    for (let i = 0; i < 96; i++) {
      const a = (i / 96) * Math.PI * 2;
      const c = Math.cos(a), s = Math.sin(a);
      p.push(`${(42 + 42 * Math.sign(c) * Math.pow(Math.abs(c), 2 / n)).toFixed(2)} ${(42 + 42 * Math.sign(s) * Math.pow(Math.abs(s), 2 / n)).toFixed(2)}`);
    }
    return "M" + p.join("L") + "Z";
  }
  const sciezkaLuku = (cx, cy, r, dol) => `M${cx - r} ${dol}V${cy}A${r} ${r} 0 0 1 ${cx + r} ${cy}V${dol}`;

  // Opis obejmuje: budowa warstwy.
  const warstwa = document.createElement("div");
  warstwa.className = "dn-ladowanie";
  warstwa.innerHTML =
    '<div class="dn-ladowanie__tlo"></div><div class="dn-ladowanie__poswiata"></div>' +
    '<div class="dn-ladowanie__postep" role="progressbar" aria-label="Wczytywanie strony" aria-valuemin="0" aria-valuemax="100" aria-valuenow="0" hidden><div class="dn-ladowanie__pasek"></div></div>';
  const svg = el("svg", { class: "dn-ladowanie__svg", "aria-hidden": "true", focusable: "false" });
  warstwa.insertBefore(svg, warstwa.querySelector(".dn-ladowanie__postep"));
  const defs = el("defs", {}, svg);
  const gradient = (id, stopy, atr) => {
    const g = el("linearGradient", Object.assign({ id }, atr), defs);
    stopy.forEach(([o, c, a]) => el("stop", { offset: o, "stop-color": c, "stop-opacity": a ?? 1 }, g));
  };
  gradient("dnl-aurora", [[0, "#FF8A5B"], [0.38, "#F2528F"], [0.72, "#7B5CFF"], [1, "#3BA7FF"]], { x1: 0, y1: 0, x2: 1, y2: 1 });
  gradient("dnl-smuga", [[0, "#FF8A5B"], [0.38, "#F2528F"], [0.72, "#7B5CFF"], [1, "#3BA7FF"]], { x1: 17, y1: 0, x2: 67, y2: 0, gradientUnits: "userSpaceOnUse" });
  gradient("dnl-luk-hero", [[0, "#A298FE", 0.55], [0.55, "#7B5CFF", 0.18], [1, "#7B5CFF", 0]], { x1: 0, y1: 0, x2: 0, y2: 1 });
  const blask = el("radialGradient", { id: "dnl-blask", cx: 0.25, cy: 0.12, r: 0.75 }, defs);
  el("stop", { offset: 0, "stop-color": "#FFFFFF", "stop-opacity": 0.3 }, blask);
  el("stop", { offset: 1, "stop-color": "#FFFFFF", "stop-opacity": 0 }, blask);
  const iskraG = el("radialGradient", { id: "dnl-iskra" }, defs);
  el("stop", { offset: 0, "stop-color": "#FFFFFF" }, iskraG);
  el("stop", { offset: 0.45, "stop-color": "#FFE3D6", "stop-opacity": 0.9 }, iskraG);
  el("stop", { offset: 1, "stop-color": "#FF8A5B", "stop-opacity": 0 }, iskraG);
  const rozmyj = el("filter", { id: "dnl-rozmycie", x: "-50%", y: "-50%", width: "200%", height: "200%" }, defs);
  el("feGaussianBlur", { stdDeviation: 2.6 }, rozmyj);
  const klip = el("clipPath", { id: "dnl-odkrycie" }, defs);
  const klipKolo = el("circle", { cx: LUK.cx, cy: LUK.cy, r: 0 }, klip);

  const znak = el("g", {}, svg);
  const skala = el("g", {}, znak);
  const kafel = el("g", { "clip-path": "url(#dnl-odkrycie)" }, skala);
  const ksztalt = superelipsa();
  el("path", { d: ksztalt, fill: "url(#dnl-aurora)" }, kafel);
  el("path", { d: ksztalt, fill: "url(#dnl-blask)" }, kafel);
  const d84 = sciezkaLuku(LUK.cx, LUK.cy, LUK.r, LUK.dol);
  const lukPoswiata = el("path", { d: d84, fill: "none", stroke: "url(#dnl-smuga)", "stroke-width": 16, "stroke-linecap": "round", filter: "url(#dnl-rozmycie)", "stroke-dasharray": `${DL} ${DL}` }, skala);
  const lukSwiatlo = el("path", { d: d84, fill: "none", stroke: "url(#dnl-smuga)", "stroke-width": LUK.grubosc, "stroke-linecap": "round", "stroke-dasharray": `${DL} ${DL}` }, skala);
  const lukBialy = el("path", { d: d84, fill: "none", stroke: "#FFFFFF", "stroke-width": LUK.grubosc, "stroke-linecap": "round", opacity: 0 }, skala);
  const fala = el("circle", { cx: LUK.cx, cy: LUK.cy, r: 6.5, fill: "none", stroke: "#FFFFFF", opacity: 0 }, skala);
  const punktPoswiata = el("circle", { cx: LUK.cx, cy: LUK.cy, r: 9, fill: "#FFFFFF", filter: "url(#dnl-rozmycie)", opacity: 0 }, skala);
  const punkt = el("circle", { cx: LUK.cx, cy: LUK.cy, r: 6.5, fill: "#FFFFFF", opacity: 0 }, skala);
  const iskraHalo = el("circle", { r: 14, fill: "url(#dnl-iskra)", opacity: 0 }, skala);
  const iskra = el("circle", { r: 5.2, fill: "#FFFFFF", opacity: 0 }, skala);
  const lukHero = el("path", { fill: "none", stroke: "url(#dnl-luk-hero)", "stroke-linecap": "round", opacity: 0 }, svg);
  const lukHeroBialy = el("path", { fill: "none", stroke: "#FFFFFF", "stroke-linecap": "round", opacity: 0 }, svg);

  const tlo = warstwa.querySelector(".dn-ladowanie__tlo");
  const poswiata = warstwa.querySelector(".dn-ladowanie__poswiata");
  const postep = warstwa.querySelector(".dn-ladowanie__postep");
  const pasek = warstwa.querySelector(".dn-ladowanie__pasek");
  document.body.insertBefore(warstwa, document.body.firstChild);
  html.classList.add("dn-ladowanie-trwa");

  // Opis obejmuje: układ: kafel na środku, lekko nad środkiem optycznym; rozmiar zależny od krótszego boku ekranu.
  let W = 0, H = 0, S = 0, X0 = 0, Y0 = 0, k = 1;
  function uklad() {
    W = window.innerWidth;
    H = window.innerHeight;
    S = Math.round(Math.min(128, Math.max(88, Math.min(W, H) * 0.12)));
    k = S / 84;
    X0 = W / 2 - S / 2;
    Y0 = H / 2 - S / 2 - H * 0.02;
    svg.setAttribute("viewBox", `0 0 ${W} ${H}`);
    znak.setAttribute("transform", `translate(${X0} ${Y0}) scale(${k})`);
    poswiata.style.left = `${X0 + LUK.cx * k}px`;
    poswiata.style.top = `${Y0 + LUK.cy * k}px`;
    poswiata.style.width = poswiata.style.height = `${S * 5}px`;
    postep.style.top = `${Y0 + S + 40}px`;
  }
  uklad();
  window.addEventListener("resize", uklad);

  // Opis obejmuje: położenie iskry na łuku dla postępu rysowania u ∈ [0, 1] (od lewej podstawy przez szczyt do prawej).
  function naLuku(u) {
    const s = u * DL;
    if (s <= DL_NOGI) return [LUK.lx, LUK.dol - s];
    if (s <= DL_NOGI + DL_LUKU) {
      const a = Math.PI - ((s - DL_NOGI) / DL_LUKU) * Math.PI;
      return [LUK.cx + LUK.r * Math.cos(a), LUK.cy - LUK.r * Math.sin(a)];
    }
    return [LUK.px, LUK.cy + (s - DL_NOGI - DL_LUKU)];
  }
  // Profil prędkości pociągnięcia: rozpęd na lewej nodze, stała prędkość na łuku, hamowanie na prawej nodze.
  function postepRysowania(x) {
    const a = DL_NOGI / DL;
    if (x < 0.3) return a * Math.pow(x / 0.3, 1.6);
    if (x < 0.72) return a + (1 - 2 * a) * ((x - 0.3) / 0.42);
    const s = (x - 0.72) / 0.28;
    return 1 - a * (1 - s) * (1 - s);
  }

  // Punkt: kropla nabrzmiewa, lekko unosi się (antycypacja), spada z przyspieszeniem, rozpłaszcza się
  // przy uderzeniu i dochodzi do spoczynku tłumionym drganiem.
  function stanPunktu(t) {
    const start = T.punkt;
    const unies = start + 40;
    const y0 = LUK.cy - 58;
    if (t < start) return { y: y0, sx: 0, sy: 0, a: 0 };
    if (t < unies) {
      const f = faza(t, start, 40);
      return { y: y0 - 3 * K.standard(f), sx: 0.6 + 0.4 * f, sy: 0.6 + 0.4 * f, a: f };
    }
    if (t < T.uderzenie) {
      const f = faza(t, unies, T.uderzenie - unies);
      const g = K.grawitacja(f);
      return { y: mix(y0 - 3, LUK.cy, g), sx: 1 - 0.16 * f, sy: 1 + 0.34 * f, a: 1 };
    }
    const tau = (t - T.uderzenie) / 1000;
    const tl = Math.exp(-tau / 0.055);
    const drg = Math.cos((tau / 0.15) * Math.PI * 2);
    const odbicie = Math.max(0, Math.sin(Math.min(tau / 0.16, 1) * Math.PI)) * 2.4 * Math.exp(-tau / 0.08);
    return { y: LUK.cy - odbicie, sx: 1 + 0.28 * tl * drg, sy: 1 - 0.3 * tl * drg, a: 1 };
  }

  const gotowosc = { gotowe: null, postep: 0, cel: 0 };
  let start = performance.now();
  let przejscieOd = null;
  let cel = null;
  let koniecObietnica;
  const koniec = new Promise((ok) => (koniecObietnica = ok));
  window.DanacoLadowanie = { koniec, pomin: () => zakoncz(true) };

  // Oś czasu jako czysta funkcja czasu rzeczywistego r i chwili gotowości g: po wcześniejszej gotowości
  // budowa przyspiesza 1,6×, przejście zaczyna się, gdy znak jest zbudowany i strona gotowa.
  function os(r, g) {
    if (g === null) return { t: r, tp: null, rp: null };
    let rp, tp;
    if (g >= T.zbudowany) { rp = g; tp = g; }
    else { rp = g + (T.zbudowany - g) / 1.6; tp = T.zbudowany; }
    if (r >= rp) return { t: tp + (r - rp), tp, rp };
    return { t: r <= g ? r : g + (r - g) * 1.6, tp: null, rp };
  }

  function mierzLukHero() {
    const b = document.querySelector(opcje.lukHero);
    const pr = b && b.getBoundingClientRect();
    if (pr && pr.width > 4 && pr.bottom > 0 && pr.top < H) {
      const r = pr.width / 2;
      return { cx: pr.left + r, cy: pr.top + r, r, dol: pr.bottom, grubosc: 1.5 };
    }
    // Bez łuku hero nie ma dokąd lecieć — i nie wolno wtedy udawać przelotu. Wcześniej
    // zapasowy cel miał promień 0,7 szerokości ekranu: na stronie produktu łuku hero nie
    // brakuje nigdy, ale na logowaniu i w oknie aplikacji jej nie ma, więc łuk znaku
    // rozdymał się w biały pałąk przez cały ekran i szedł **przez** kartę logowania.
    // Wyglądało to dokładnie na to, czym było: animację, która trafiła nie tam, gdzie
    // powinna. Bez łuku hero cel jest więc tożsamy ze znakiem: nic nie leci, znak gaśnie
    // w miejscu (`brak: true` przestawia krycie łuku z narastania na wygaszanie).
    return {
      cx: X0 + LUK.cx * k,
      cy: Y0 + LUK.cy * k,
      r: LUK.r * k,
      dol: Y0 + LUK.dol * k,
      grubosc: LUK.grubosc * k,
      brak: true,
    };
  }

  function klatka(t) {
    // Iskra: nabrzmiewa na lewej podstawie z lekkim przysiadem (antycypacja), potem prowadzi pociągnięcie.
    const fIskra = faza(t, T.iskra, 110);
    const fRys = faza(t, T.rysuj, T.rysujDl);
    const u = postepRysowania(fRys);
    const [ix, iy] = naLuku(u);
    const gasnie = 1 - faza(t, T.rysuj + T.rysujDl - 10, 100);
    const napiecie = K.wejscie(fIskra) * 1.25 - 0.25 * og((fIskra - 0.6) / 0.4);
    const iskraSkala = napiecie * mix(0.6, 1, gasnie);
    const przysiad = fRys === 0 ? 1.6 * Math.sin(fIskra * Math.PI) : 0;
    iskra.setAttribute("cx", ix);
    iskra.setAttribute("cy", iy + przysiad);
    iskra.setAttribute("r", (5.2 * iskraSkala).toFixed(3));
    iskra.setAttribute("opacity", (og(fIskra * 3) * gasnie).toFixed(3));
    iskraHalo.setAttribute("cx", ix);
    iskraHalo.setAttribute("cy", iy + przysiad);
    iskraHalo.setAttribute("r", (14 * iskraSkala * (1 + 0.25 * Math.sin(t / 60))).toFixed(3));
    iskraHalo.setAttribute("opacity", (og(fIskra * 2) * gasnie * 0.95).toFixed(3));

    const przes = (DL * (1 - u)).toFixed(3);
    lukSwiatlo.setAttribute("stroke-dashoffset", przes);
    lukPoswiata.setAttribute("stroke-dashoffset", przes);
    const bialosc = K.standard(faza(t, 620, 200));
    lukSwiatlo.setAttribute("opacity", fRys > 0 ? (1 - bialosc).toFixed(3) : 0);
    lukPoswiata.setAttribute("opacity", fRys > 0 ? ((0.85 + 0.15 * Math.sin(t / 45)) * (1 - K.standard(faza(t, 560, 320)))).toFixed(3) : 0);
    lukBialy.setAttribute("opacity", bialosc.toFixed(3));

    const p = stanPunktu(t);
    const ogon = stanPunktu(t - 45);
    const dolPunktu = 6.5;
    punkt.setAttribute("opacity", p.a.toFixed(3));
    punkt.setAttribute(
      "transform",
      `translate(${LUK.cx} ${p.y + dolPunktu}) scale(${p.sx.toFixed(4)} ${p.sy.toFixed(4)}) translate(${-LUK.cx} ${-LUK.cy - dolPunktu})`,
    );
    punktPoswiata.setAttribute("cy", ogon.y);
    punktPoswiata.setAttribute("opacity", (0.35 * ogon.a * (1 - 0.5 * faza(t, 700, 300))).toFixed(3));

    const fFala = faza(t, T.uderzenie, 260);
    fala.setAttribute("r", mix(6.5, 26, K.wejscie(fFala)).toFixed(3));
    fala.setAttribute("stroke-width", mix(1.6, 0.3, fFala).toFixed(3));
    fala.setAttribute("opacity", fFala > 0 && fFala < 1 ? (0.6 * (1 - fFala)).toFixed(3) : 0);

    const fRozl = K.wejscie(faza(t, T.rozlanie, 300));
    klipKolo.setAttribute("r", (62 * fRozl).toFixed(3));
    const fPosw = faza(t, T.rozlanie + 20, 320);
    let poswSkala = mix(0.4, 1, K.wejscie(fPosw));
    let poswKrycie = 0.5 * K.standard(fPosw);

    // Opis obejmuje: spoczynek do gotowości: oddech punktu jak we wskaźniku pracy agenta (1 i 1,12, 2400 ms).
    if (t > T.zbudowany && przejscieOd === null) {
      const o = 0.5 - 0.5 * Math.cos(((t - T.zbudowany) / 2400) * Math.PI * 2);
      punkt.setAttribute("transform", `translate(${LUK.cx} ${LUK.cy}) scale(${1 + 0.12 * o}) translate(${-LUK.cx} ${-LUK.cy})`);
      punktPoswiata.setAttribute("opacity", (0.18 + 0.2 * o).toFixed(3));
      poswKrycie = 0.5 + 0.08 * o;
    }

    // Opis obejmuje: przejście: antycypacja (skurcz 0,965), przelot łuku znaku w łuk hero, rozpłynięcie kafla i tła.
    let tloKrycie = 1;
    if (przejscieOd !== null) {
      const tp = t - przejscieOd;
      const fA = faza(tp, 0, 70);
      const fL = K.przelot(faza(tp, 70, T.przejscie - 70));
      const skurcz = 1 - 0.035 * Math.sin(fA * Math.PI * 0.5) * (1 - fL);
      const m = { cx: X0 + LUK.cx * k, cy: Y0 + LUK.cy * k, r: LUK.r * k, dol: Y0 + LUK.dol * k, grubosc: LUK.grubosc * k };
      const c = cel || m;
      const r = Math.exp(mix(Math.log(m.r), Math.log(c.r), fL));
      const s = (r / m.r) * skurcz;
      const cx = mix(m.cx, c.cx, fL);
      const cy = mix(m.cy, c.cy, fL);
      const dol = cy + mix(m.dol - m.cy, c.dol - c.cy, fL);
      const grubosc = Math.exp(mix(Math.log(m.grubosc), Math.log(c.grubosc), fL)) * (fL === 0 ? skurcz : 1);
      const d = sciezkaLuku(cx, cy, r * (fL === 0 ? skurcz : 1), fL === 0 ? m.cy + (m.dol - m.cy) * skurcz : dol);
      skala.setAttribute(
        "transform",
        `translate(${LUK.cx} ${LUK.cy}) translate(${(cx - m.cx) / k} ${(cy - m.cy) / k}) scale(${s}) translate(${-LUK.cx} ${-LUK.cy})`,
      );
      lukHeroBialy.setAttribute("d", d);
      lukHero.setAttribute("d", d);
      lukHeroBialy.setAttribute("stroke-width", grubosc.toFixed(3));
      lukHero.setAttribute("stroke-width", grubosc.toFixed(3));
      const pokazLuk = tp > 0 ? 1 : 0;
      lukBialy.setAttribute("opacity", 1 - pokazLuk);
      lukHeroBialy.setAttribute("opacity", (pokazLuk * (1 - faza(fL, 0.3, 0.7))).toFixed(3));
      lukHero.setAttribute("opacity", (pokazLuk * (c.brak ? 1 - fL : faza(fL, 0.2, 0.6))).toFixed(3));
      kafel.setAttribute("opacity", (1 - K.standard(faza(fL, 0, 0.32))).toFixed(3));
      punkt.setAttribute("opacity", (1 - faza(fL, 0, 0.25)).toFixed(3));
      punktPoswiata.setAttribute("opacity", (0.35 * (1 - faza(fL, 0, 0.4))).toFixed(3));
      poswSkala = mix(1, 3.2, fL);
      poswKrycie = 0.5 * (1 - faza(fL, 0.1, 0.8));
      tloKrycie = 1 - K.standard(faza(fL, 0.12, 0.78));
      postep.style.opacity = String(1 - faza(tp, 0, 120));
    } else {
      skala.removeAttribute("transform");
      kafel.setAttribute("opacity", 1);
      lukHero.setAttribute("opacity", 0);
      lukHeroBialy.setAttribute("opacity", 0);
      postep.style.opacity = "";
    }
    poswiata.style.opacity = poswKrycie.toFixed(3);
    poswiata.style.transform = `translate(-50%, -50%) scale(${poswSkala.toFixed(4)})`;
    tlo.style.opacity = tloKrycie.toFixed(3);
  }

  function klatkaOgraniczona(r) {
    const wejscie = faza(r, 0, 140);
    skala.style.opacity = wejscie;
    klipKolo.setAttribute("r", 62);
    lukSwiatlo.setAttribute("opacity", 0);
    lukPoswiata.setAttribute("opacity", 0);
    lukBialy.setAttribute("opacity", 1);
    punkt.setAttribute("opacity", 1);
    poswiata.style.opacity = String(0.4 * wejscie);
    poswiata.style.transform = "translate(-50%, -50%)";
    if (przejscieOd !== null) warstwa.style.opacity = String(1 - faza(r - przejscieOd, 0, 200));
  }

  let raf = 0;
  let zakonczone = false;
  function zakoncz(pominiete) {
    if (zakonczone) return;
    zakonczone = true;
    cancelAnimationFrame(raf);
    window.removeEventListener("resize", uklad);
    warstwa.remove();
    html.classList.remove("dn-ladowanie-trwa");
    html.classList.add("dn-ladowanie-koniec");
    const szczegoly = { pominiete: !!pominiete, czas: Math.round(performance.now() - start) };
    if (przejscieOd === null) oglos("dn:ladowanie-przejscie", szczegoly);
    oglos("dn:ladowanie-koniec", szczegoly);
    koniecObietnica(szczegoly);
  }

  function rozpocznijPrzejscie(r, t) {
    przejscieOd = ograniczony ? r : t;
    cel = mierzLukHero();
    warstwa.classList.add("dn-ladowanie--przejscie");
    oglos("dn:ladowanie-przejscie", { pominiete: false, czas: Math.round(r) });
  }

  function petla() {
    raf = requestAnimationFrame(petla);
    const r = performance.now() - start;
    if (gotowosc.gotowe === null && r > opcje.maks) gotowosc.gotowe = r;
    const g = gotowosc.gotowe;
    if (g !== null && g <= opcje.prog && przejscieOd === null) {
      warstwa.classList.add("dn-ladowanie--pomin");
      if (r > g + 160) zakoncz(true);
      return;
    }
    if (ograniczony) {
      if (g !== null && przejscieOd === null) rozpocznijPrzejscie(r, r);
      klatkaOgraniczona(r);
      if (przejscieOd !== null && r - przejscieOd > 200) zakoncz(false);
    } else {
      const o = os(r, g);
      if (o.tp !== null && przejscieOd === null) rozpocznijPrzejscie(r, o.tp);
      klatka(o.t);
      if (o.tp !== null && o.t - o.tp >= T.przejscie) zakoncz(false);
    }
    if (g === null && r > opcje.postepPo) {
      postep.hidden = false;
      gotowosc.postep += (Math.max(gotowosc.cel, Math.min(0.9, r / 8000)) - gotowosc.postep) * 0.08;
      pasek.style.transform = `scaleX(${gotowosc.postep.toFixed(4)})`;
      postep.setAttribute("aria-valuenow", String(Math.round(gotowosc.postep * 100)));
    }
  }

  // Opis obejmuje: gotowość: DOM, kroje pisma i obrazy oznaczone data-dn-krytyczne (albo zdarzenie load).
  function sledzGotowosc() {
    const zadania = [];
    const dom = new Promise((ok) => (document.readyState === "loading" ? document.addEventListener("DOMContentLoaded", ok, { once: true }) : ok()));
    zadania.push(dom);
    zadania.push(dom.then(() => (document.fonts ? document.fonts.ready : null)));
    zadania.push(
      dom.then(() =>
        Promise.all(
          Array.from(document.querySelectorAll("img[data-dn-krytyczne]")).map((img) =>
            img.complete ? null : new Promise((ok) => { img.addEventListener("load", ok, { once: true }); img.addEventListener("error", ok, { once: true }); }),
          ),
        ),
      ),
    );
    if (opcje.czekajNa === "load") zadania.push(new Promise((ok) => (document.readyState === "complete" ? ok() : window.addEventListener("load", ok, { once: true }))));
    // Opis obejmuje: dodatkowe zadania strony: opcja czekaj (tablica obietnic) albo DanacoLadowanie.czekaj(obietnica).
    let wszystkie = zadania.length;
    let zrobione = 0;
    let bazaGotowa = false;
    const sprawdz = () => {
      gotowosc.cel = zrobione / wszystkie;
      if (bazaGotowa && zrobione === wszystkie && gotowosc.gotowe === null) gotowosc.gotowe = performance.now() - start;
    };
    const dodaj = (z) => {
      wszystkie++;
      Promise.resolve(z).catch(() => null).then(() => { zrobione++; sprawdz(); });
    };
    zadania.forEach((z) => z.then(() => { zrobione++; sprawdz(); }));
    (opcje.czekaj || []).forEach(dodaj);
    window.DanacoLadowanie.czekaj = dodaj;
    Promise.all(zadania).then(() => { bazaGotowa = true; sprawdz(); });
  }

  const pomin = (e) => {
    if (e.type === "keydown" && e.key !== "Escape") return;
    zakoncz(true);
  };
  warstwa.addEventListener("click", pomin);
  window.addEventListener("keydown", pomin, { once: false });
  koniec.then(() => window.removeEventListener("keydown", pomin));

  if (nagranie) {
    // Opis obejmuje: tryb nagrania: czas ustawiany z zewnątrz (window.__seek), gotowość w chwili nagranie.gotowe.
    gotowosc.gotowe = nagranie.gotowe;
    window.__ladowanieKlatka = (r) => {
      const o = os(r, gotowosc.gotowe);
      if (o.tp !== null && przejscieOd === null) cel = mierzLukHero();
      przejscieOd = o.tp;
      klatka(o.t);
      warstwa.style.display = o.tp !== null && o.t - o.tp >= T.przejscie ? "none" : "";
      const wolne = nagranie.gotowe > opcje.postepPo && r > opcje.postepPo && o.tp === null;
      postep.hidden = !wolne;
      if (wolne) {
        const p = Math.min(0.92, (r - opcje.postepPo) / (nagranie.gotowe - opcje.postepPo));
        pasek.style.transform = `scaleX(${p.toFixed(4)})`;
      }
    };
    window.__ladowanieCzasCalkowity = () => os(0, nagranie.gotowe).rp + T.przejscie;
    return;
  }
  sledzGotowosc();
  raf = requestAnimationFrame(petla);
})();

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
