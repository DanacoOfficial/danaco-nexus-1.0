// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-web/src/motion/states/tools.js
// Responsibility:   Implements tools.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0
// License:          see the LICENSE file or https://www.danaco-group.pl
// Kopia 1:1 z design/brand/nexus/motion/states/code/tools.js: dziesięć animacji pracy agenta (mikro i duża).
// Jedyna zmiana: import rdzenia. Zgodność z oryginałem pilnuje services/nexus-api/tests/test_motion_backup.py.
import { NexusRuch } from "./motion.js";

// Praca agenta według narzędzia: dziesięć czynności, każda w dwóch wersjach —
// „mikro” (24–48 px, głowa AgentStatus, pętla --duration-ambient) i „duza” (160–240 px,
// pusty obszar wyniku, pętla 2 × --duration-ambient). Wspólny język formy: łuk, punkt,
// światło Aurora chłodna, obrys 2 px. Wymaga ruch.js.
(() => {
  const R = NexusRuch;
  const { s, czas } = R;
  const T = () => ({
    I: czas("instant"), F: czas("fast"), B: czas("base"), M: czas("moderate"),
    S: czas("slow"), SS: czas("slower"), A: czas("ambient"), K: R.krok(),
    pop: R.skala("pop"), dot: R.skala("dot-min"),
  });

  // Opis obejmuje: wspólny początek komponentu: płótno, gradienty, komponent z pętlą.
  function start(kontener, o, { vb, mikro }) {
    const t = T();
    const rozmiar = o.rozmiar ?? (mikro ? 24 : 200);
    const svg = R.plotno(kontener, { vb, rozmiar, klasa: mikro ? "nr-mikro" : "nr-duza" });
    const g = R.gradienty(svg);
    const cykl = mikro ? t.A : 2 * t.A;
    const k = new R.Komponent(svg, { dlugosc: cykl, petla: true, poza: o.poza });
    return { t, svg, g, k, C: cykl };
  }
  function linia(svg, d, klasa = "ob", styl = {}) {
    const p = s("path", { d, class: klasa }, svg);
    Object.entries(styl).forEach(([a, b]) => p.style.setProperty(a, b));
    return p;
  }
  function rysowana(svg, d, kolor, klasa = "ob") {
    const p = s("path", { d, pathLength: 1, class: `${klasa} rys` }, svg);
    p.style.stroke = kolor;
    return p;
  }
  // Pasek tekstu (księga marki: tekst przedstawia się paskami o zaokrąglonych końcach).
  const pasek = (svg, x, y, w, hh, kolor, extra = {}) =>
    s("rect", { x, y: y - hh / 2, width: w, height: hh, rx: hh / 2, fill: kolor, ...extra }, svg);
  const szklo = (svg, g, x, y, w, hh, rx) => s("rect", { x, y, width: w, height: hh, rx, fill: g.szklo, class: "szklo" }, svg);
  const poswiataTla = (svg, g, cx, cy, r, o = 0.3) => s("circle", { cx, cy, r, fill: g.blask, opacity: o }, svg);
  const rozmycie = (g, sd) => {
    const id = R.uid("f");
    const f = s("filter", { id, x: "-50%", y: "-50%", width: "200%", height: "200%" }, g.defs);
    s("feGaussianBlur", { stdDeviation: sd }, f);
    return `url(#${id})`;
  };
  // Pojawienie „pop”: skala --scale-pop: 1 krzywą emphasized.
  const pop = (t, od, dl = "base") => [
    [od, { o: 0, s: t.pop }],
    [od + czas(dl), { o: 1, s: 1 }, "emphasized"],
  ];

  const NARZEDZIA = [];
  function narzedzie(id, opis) {
    NARZEDZIA.push(id);
    R.zarejestruj("narzedzia", id, {
      ...opis,
      utworz: (kontener, o = {}) => (o.wariant === "duza" ? opis.duza : opis.mikro)(kontener, o),
    });
  }

  // 1. OCR — linia skanu przesuwa się po stronie, litery „wskakują”.
  narzedzie("ocr", {
    nazwa: "Odczyt tekstu (OCR)",
    status: "Wykonuję OCR…",
    szczegoly: "tesseract · język polski · strona 2 z 3",
    opis: "Linia skanu przesuwa się po stronie; za nią paski tekstu wskakują na miejsce.",
    mikro(kontener, o) {
      const { t, svg, g, k, C } = start(kontener, { poza: 1700, ...o }, { vb: 24, mikro: true });
      linia(svg, "M7.5 3h9a2.5 2.5 0 0 1 2.5 2.5v13a2.5 2.5 0 0 1-2.5 2.5h-9A2.5 2.5 0 0 1 5 18.5v-13A2.5 2.5 0 0 1 7.5 3z");
      const wiersze = [[8.5, 7], [12.5, 7], [16.5, 4]];
      const y0 = 4;
      const y1 = 20;
      const jazda = C * 0.55;
      wiersze.forEach(([y, w]) => {
        const l = linia(svg, `M8.5 ${y}h${w}`);
        const tr = t.F + (jazda * (y - y0)) / (y1 - y0);
        k.tor(l, [[0, { sx: 0 }], [tr, { sx: 0 }], [tr + t.B, { sx: 1 }, "enter"],
          [C - t.S - t.B, { o: 1 }], [C - t.S, { o: 0 }, "exit"], [C - t.F, { sx: 0 }], [C - t.F + 1, { o: 1 }]], { origin: "0% 50%" });
      });
      const skan = s("g", {}, svg);
      linia(skan, "M3 0H21", "ob", { stroke: g.coolL });
      k.tor(skan, [[0, { o: 0, y: y0 + 0.5 }], [t.F, { o: 1, y: y0 }, "enter"], [t.F + jazda, { y: y1 }, "linear"],
        [t.F + jazda + t.F, { o: 0, y: y1 + 0.5 }, "exit"]]);
      return k;
    },
    duza(kontener, o) {
      const { t, svg, g, k, C } = start(kontener, { poza: 3400, ...o }, { vb: 240, mikro: false });
      poswiataTla(svg, g, 120, 120, 112, 0.28);
      szklo(svg, g, 62, 36, 116, 168, 12);
      const mgla = rozmycie(g, 1.3);
      const wiersze = [[60, [56], 6], [84, [22, 30, 20]], [100, [30, 18, 24]], [116, [16, 28, 28]], [132, [30, 22, 20]],
        [148, [26, 34]], [164, [20, 24, 28]], [180, [38, 20]]];
      const skanTlo = s("g", { filter: mgla }, svg);
      const tekst = s("g", {}, svg);
      const yStart = 40;
      const yKoniec = 196;
      const start0 = t.B + t.F;
      const jazda = t.A;
      wiersze.forEach(([y, slowa, hh = 5], wi) => {
        let x = 78;
        const tr = start0 + (jazda * (y - yStart)) / (yKoniec - yStart);
        slowa.forEach((w, j) => {
          const drg = ((wi * 7 + j * 3) % 5) - 2;
          const tlo = pasek(skanTlo, x + drg * 0.6, y + drg * 0.4, w, hh + 2, "var(--nr-wyrazna)");
          k.tor(tlo, [[0, { o: 0.6 }], [tr, { o: 0.6 }], [tr + t.F, { o: 0 }, "exit"],
            [C - t.S - t.F, { o: 0 }], [C - t.F, { o: 0.6 }, "enter"]]);
          const p = pasek(tekst, x, y, w, hh, wi === 0 ? "var(--muted)" : "var(--nr-pasek-jasny)");
          const tw = tr + 40 + j * t.K;
          k.tor(p, [[0, { o: 0, s: t.pop, y: 3 }], [tw, { o: 0, s: t.pop, y: 3 }],
            [tw + t.F, { o: 1, s: 1.06, y: -1.5 }, "enter"], [tw + t.F + t.F, { s: 1, y: 0 }, "standard"],
            [C - t.SS, { o: 1 }], [C - t.SS + t.B, { o: 0 }, "exit"]]);
          x += w + 6;
        });
      });
      const skan = s("g", {}, svg);
      const smuga = s("linearGradient", { id: `${g.id}sm`, x1: "0", y1: "0", x2: "0", y2: "1" }, g.defs);
      s("stop", { offset: "0", "stop-color": "var(--color-brand-iris)", "stop-opacity": "0" }, smuga);
      s("stop", { offset: "1", "stop-color": "var(--color-brand-sky)", "stop-opacity": "0.32" }, smuga);
      s("rect", { x: 56, y: -26, width: 128, height: 26, fill: `url(#${g.id}sm)` }, skan);
      linia(skan, "M54 0H186", "ob", { stroke: g.coolL });
      const pk = R.punkt(skan, g, { cx: 186, cy: 0, r: 4.5 });
      k.tor(skan, [[0, { o: 0, y: yStart + 4 }], [t.B, { o: 1, y: yStart - 2 }, "enter"], [start0, { y: yStart }, "standard"],
        [start0 + jazda, { y: yKoniec }, "linear"], [start0 + jazda + t.F, { y: yKoniec + 3 }, "enter"],
        [start0 + jazda + t.F + t.B, { o: 0, y: yKoniec }, "exit"]]);
      k.tor(pk.blask, [[0, { o: 0.6 }], [t.A / 2, { o: 1 }, "standard"], [t.A, { o: 0.6 }, "standard"]]);
      return k;
    },
  });

  // 2. Odnawianie zdjęcia — pędzel światła ujawnia ostry obraz spod rozmytego.
  function pejzaz(svg, g, { x, y, w, hh, ostry }) {
    const grupa = s("g", {}, svg);
    const sx = (v) => x + v * w;
    const sy = (v) => y + v * hh;
    s("rect", { x, y, width: w, height: hh, rx: 6, fill: ostry ? "var(--nr-wypelnienie-2)" : "var(--nr-linia)" }, grupa);
    s("circle", { cx: sx(0.72), cy: sy(0.3), r: w * 0.09, fill: ostry ? g.aurora : "var(--nr-pasek-jasny)", opacity: ostry ? 1 : 0.5 }, grupa);
    s("path", { d: `M${x} ${sy(0.78)} Q${sx(0.25)} ${sy(0.42)} ${sx(0.5)} ${sy(0.66)} T${x + w} ${sy(0.58)} V${y + hh} H${x}Z`,
      fill: ostry ? "var(--nr-wypelnienie)" : "var(--nr-wyrazna)" }, grupa);
    s("path", { d: `M${x} ${sy(0.9)} Q${sx(0.4)} ${sy(0.7)} ${sx(0.7)} ${sy(0.84)} T${x + w} ${sy(0.8)} V${y + hh} H${x}Z`,
      fill: ostry ? "var(--nr-wyrazna)" : "var(--nr-pasek-jasny)", opacity: ostry ? 1 : 0.45 }, grupa);
    if (ostry) {
      const g2 = s("path", { d: `M${x} ${sy(0.78)} Q${sx(0.25)} ${sy(0.42)} ${sx(0.5)} ${sy(0.66)} T${x + w} ${sy(0.58)}`, class: "ob" }, grupa);
      g2.style.stroke = "var(--nr-pasek-jasny)";
    }
    return grupa;
  }
  narzedzie("odnawianie", {
    nazwa: "Odnawianie zdjęcia",
    status: "Odnawiam zdjęcie…",
    szczegoly: "usuwanie rys · twarze GFPGAN · Real-ESRGAN ×4",
    opis: "Pędzel światła prowadzony łukiem ujawnia ostry obraz spod rozmytego i porysowanego.",
    mikro(kontener, o) {
      const { t, svg, g, k, C } = start(kontener, { poza: 1700, ...o }, { vb: 24, mikro: true });
      const ramka = "M5.5 4h13A2.5 2.5 0 0 1 21 6.5v11a2.5 2.5 0 0 1-2.5 2.5h-13A2.5 2.5 0 0 1 3 17.5v-11A2.5 2.5 0 0 1 5.5 4z";
      linia(svg, ramka);
      const tresc = "M3.5 17l4.5-5 3.5 3.5 2.5-2.5 5 5";
      const slonce = "M15.5 7.4a1.6 1.6 0 1 1 0 3.2 1.6 1.6 0 0 1 0-3.2z";
      const zatarta = s("g", { opacity: 0.45 }, svg);
      linia(zatarta, tresc, "ob", { "stroke-dasharray": "calc(var(--k) * 1.5px) calc(var(--k) * 2.5px)" });
      linia(zatarta, slonce, "ob", { "stroke-dasharray": "calc(var(--k) * 1.5px) calc(var(--k) * 2.5px)" });
      const id = R.uid("c");
      const clip = s("clipPath", { id }, g.defs);
      const odslona = s("rect", { x: 2, y: 2, width: 20, height: 20 }, clip);
      const ostra = s("g", { "clip-path": `url(#${id})` }, svg);
      linia(ostra, tresc, "ob", { stroke: "var(--fg)" });
      linia(ostra, slonce, "ob", { stroke: g.coolL });
      const jazda = C * 0.55;
      k.tor(odslona, [[0, { x: -20 }], [t.B, { x: -20 }], [t.B + jazda, { x: 0 }, "standard"],
        [C - t.S, { x: 0 }], [C - t.S + 1, { x: -20 }]], { box: "view-box" });
      k.tor(zatarta, [[t.B + jazda, { o: 1 }], [t.B + jazda + t.F, { o: 0 }, "exit"], [C - t.S, { o: 0 }], [C - t.F, { o: 1 }, "enter"]]);
      k.tor(ostra, [[C - t.S - t.B, { o: 1 }], [C - t.S, { o: 0 }, "exit"], [C - t.S + 1, { o: 1 }]]);
      const pk = R.punkt(svg, g, { cx: 0, cy: 0, r: 1.8, poswiata: 2.6 });
      const sc = k.sciezka(pk.grupa, "M2 15 Q12 7 22 11", { od: t.B, czas: jazda, krzywa: "standard" });
      k.tor(pk.grupa, [[0, { o: 0, x: 2, y: 15 }], [t.B, { o: 1 }, "enter"], ...sc,
        [t.B + jazda + t.F, { o: 0 }, "exit"]]);
      return k;
    },
    duza(kontener, o) {
      const { t, svg, g, k, C } = start(kontener, { poza: 3600, ...o }, { vb: 240, mikro: false });
      poswiataTla(svg, g, 120, 116, 112, 0.24);
      const odbitka = s("g", {}, svg);
      szklo(odbitka, g, 40, 44, 160, 156, 12);
      const pole = { x: 50, y: 54, w: 140, hh: 118 };
      const idc = R.uid("c");
      const clip = s("clipPath", { id: idc }, g.defs);
      s("rect", { x: pole.x, y: pole.y, width: pole.w, height: pole.hh, rx: 6 }, clip);
      const zdjecie = s("g", { "clip-path": `url(#${idc})` }, odbitka);
      const zniszczone = s("g", { filter: rozmycie(g, 2.6) }, zdjecie);
      pejzaz(zniszczone, g, { ...pole, ostry: false });
      s("rect", { x: pole.x, y: pole.y, width: pole.w, height: pole.hh, fill: "var(--color-brand-apricot)", opacity: 0.1 }, zdjecie);
      const rysy = s("g", { opacity: 0.55 }, zdjecie);
      ["M72 60 L96 150", "M150 58 Q140 110 170 168", "M52 118 L118 104"].forEach((d) => linia(rysy, d, "ob-cienki", { stroke: "var(--nr-pasek-jasny)" }));
      const idm = R.uid("m");
      const maska = s("mask", { id: idm, maskUnits: "userSpaceOnUse", x: 0, y: 0, width: 240, height: 240 }, g.defs);
      s("rect", { x: 0, y: 0, width: 240, height: 240, fill: "#000" }, maska);
      const droga = "M40 66 C 90 50 150 50 204 70 C 150 92 90 96 40 112 C 90 122 150 118 204 132 C 150 150 100 158 40 176";
      const pedzel = s("path", { d: droga, pathLength: 1, fill: "none", stroke: "#fff", "stroke-width": 54,
        "stroke-linecap": "round", "stroke-dasharray": "1 3", "stroke-dashoffset": 1.15, filter: rozmycie(g, 5) }, maska);
      const ostre = s("g", { mask: `url(#${idm})` }, zdjecie);
      pejzaz(ostre, g, { ...pole, ostry: true });
      pasek(odbitka, 56, 186, 44, 5, "var(--nr-pasek)");
      pasek(odbitka, 160, 186, 24, 5, "var(--nr-pasek)");
      const jazda = t.A + t.S;
      const t0 = t.S;
      k.tor(pedzel, [[0, { d: 1 }], [t0, { d: 1 }], [t0 + jazda, { d: 0 }, "linear"], [C - t.F, { d: 0 }], [C - t.F + 1, { d: 1 }]]);
      k.tor(ostre, [[C - t.SS, { o: 1 }], [C - t.SS + t.S, { o: 0 }, "exit"], [C - t.F + 1, { o: 1 }]]);
      k.tor(rysy, [[t0, { o: 0.55 }], [t0 + jazda, { o: 0 }, "linear"], [C - t.SS, { o: 0 }], [C - t.B, { o: 0.55 }, "enter"]]);
      // Pędzel: punkt ze smugą (wtórny ruch — smuga podąża 80 ms za punktem).
      const smuga = s("circle", { cx: 0, cy: 0, r: 16, fill: g.blask, opacity: 0.55 }, svg);
      const pk = R.punkt(svg, g, { cx: 0, cy: 0, r: 6, poswiata: 3.2 });
      const sc = k.sciezka(pk.grupa, droga, { od: t0, czas: jazda, krzywa: "linear" });
      const scS = k.sciezka(smuga, droga, { od: t0 + t.K, czas: jazda, krzywa: "linear" });
      k.tor(pk.grupa, [[0, { o: 0, x: 34, y: 60, s: t.pop }], [t0 - t.F, { o: 1, x: 36, y: 64, s: 1 }, "emphasized"], [t0, { x: 40, y: 66 }, "standard"],
        ...sc, [t0 + jazda + t.B, { o: 0, s: t.pop }, "exit"]]);
      k.tor(smuga, [[0, { o: 0, x: 40, y: 66 }], [t0 + t.K, { o: 0.55 }, "enter"], ...scS, [t0 + jazda + t.K + t.B, { o: 0 }, "exit"]]);
      // Opis obejmuje: iskra po odnowieniu i lekkie „odetchnięcie” odbitki.
      const iskra = s("path", { d: "M186 44 Q187.4 49.6 193 51 Q187.4 52.4 186 58 Q184.6 52.4 179 51 Q184.6 49.6 186 44Z", fill: g.cool }, svg);
      const tk = t0 + jazda;
      k.tor(iskra, [[0, { o: 0, s: t.pop, r: -30 }], [tk, { o: 0, s: t.pop, r: -30 }], [tk + t.M, { o: 1, s: 1, r: 0 }, "emphasized"],
        [C - t.SS, { o: 1 }], [C - t.SS + t.B, { o: 0 }, "exit"]]);
      k.tor(odbitka, [[tk, { s: 1 }], [tk + t.F, { s: 1.015 }, "standard"], [tk + t.F + t.M, { s: 1 }, "standard"]]);
      return k;
    },
  });

  // 3. Powiększanie — piksele składają się w gładki obraz.
  narzedzie("powiekszanie", {
    nazwa: "Powiększanie obrazu",
    status: "Powiększam obraz…",
    szczegoly: "Real-ESRGAN ×4 · kafel 6 z 16",
    opis: "Mały, pikselowy obraz rośnie z antycypacją, a fala światła stapia piksele w gładki kształt.",
    mikro(kontener, o) {
      const { t, svg, g, k, C } = start(kontener, { poza: 1500, ...o }, { vb: 24, mikro: true });
      const piksele = s("g", {}, svg);
      [[3.5, 13.5], [7.5, 13.5], [3.5, 17.5], [7.5, 17.5]].forEach(([x, y], i) =>
        s("rect", { x, y, width: 3, height: 3, rx: 0.8, fill: i === 1 ? g.cool : "currentColor" }, piksele));
      const maly = linia(svg, "M5.5 13h3A2.5 2.5 0 0 1 11 15.5v3A2.5 2.5 0 0 1 8.5 21h-3A2.5 2.5 0 0 1 3 18.5v-3A2.5 2.5 0 0 1 5.5 13z", "ob", { opacity: 0.35 });
      const gladki = linia(svg, "M5.5 3h13A2.5 2.5 0 0 1 21 5.5v13a2.5 2.5 0 0 1-2.5 2.5h-13A2.5 2.5 0 0 1 3 18.5v-13A2.5 2.5 0 0 1 5.5 3z");
      const grot = linia(svg, "M14 10l5-5M14.5 5H19v4.5", "ob", { stroke: g.coolL });
      const wzrost = 18 / 8;
      const tr = t.S + t.F;
      k.tor(piksele, [[t.S, { s: 1, o: 1 }], [tr, { s: 0.9 }, "standard"], [tr + t.SS, { s: wzrost }, "emphasized"],
        [tr + t.M, { o: 1 }], [tr + t.M + t.B, { o: 0 }, "exit"], [C - t.S, { s: 1 }], [C - t.F, { o: 1 }, "enter"]], { box: "view-box" });
      piksele.style.transformOrigin = "3px 21px";
      k.tor(maly, [[tr, { o: 0.35 }], [tr + t.F, { o: 0 }, "exit"], [C - t.S, { o: 0 }], [C - t.F, { o: 0.35 }, "enter"]]);
      // Gładki kadr rośnie z tego samego narożnika; obrys pozostaje 2 px, bo skaluje się ścieżka, nie grupa z obrysem.
      k.tor(gladki, [[0, { o: 0 }], [tr + t.M, { o: 0 }], [tr + t.M + t.B, { o: 1 }, "enter"], [C - t.S - t.B, { o: 1 }], [C - t.S, { o: 0 }, "exit"]]);
      const tg = tr + t.SS;
      k.tor(grot, [[0, { o: 0, x: -2, y: 2 }], [tg, { o: 0, x: -2, y: 2 }], [tg + t.B, { o: 1, x: 0, y: 0 }, "emphasized"],
        [C - t.S - t.B, { o: 1 }], [C - t.S, { o: 0 }, "exit"]]);
      return k;
    },
    duza(kontener, o) {
      const { t, svg, g, k, C } = start(kontener, { poza: 3400, ...o }, { vb: 240, mikro: false });
      poswiataTla(svg, g, 120, 120, 112, 0.24);
      const X = 40;
      const Y = 40;
      const W = 160;
      szklo(svg, g, X - 6, Y - 6, W + 12, W + 12, 16);
      // Opis obejmuje: gładki obraz: niebo, słońce w Aurorze, dwa wzgórza; odsłaniany kołem fali od lewego górnego rogu.
      const idm = R.uid("m");
      const maska = s("mask", { id: idm, maskUnits: "userSpaceOnUse", x: 0, y: 0, width: 240, height: 240 }, g.defs);
      const fala = s("circle", { cx: X, cy: Y, r: 240, fill: "#fff", filter: rozmycie(g, 6) }, maska);
      const idc = R.uid("c");
      const clip = s("clipPath", { id: idc }, g.defs);
      s("rect", { x: X, y: Y, width: W, height: W, rx: 10 }, clip);
      const gladki = s("g", { mask: `url(#${idm})`, "clip-path": `url(#${idc})` }, svg);
      const wz1 = (x) => Y + W * (0.66 - 0.16 * Math.sin(((x - X) / W) * Math.PI * 1.1));
      const wz2 = (x) => Y + W * (0.82 - 0.08 * Math.sin(((x - X) / W) * Math.PI * 2 + 1));
      const sl = { cx: X + W * 0.68, cy: Y + W * 0.3, r: W * 0.13 };
      s("rect", { x: X, y: Y, width: W, height: W, fill: "var(--nr-wypelnienie-2)" }, gladki);
      s("circle", { ...sl, fill: g.aurora }, gladki);
      const krzywa = (f) => {
        let d = `M${X} ${f(X)}`;
        for (let x = X + 4; x <= X + W; x += 4) d += ` L${x} ${f(x).toFixed(1)}`;
        return d;
      };
      s("path", { d: `${krzywa(wz1)} V${Y + W} H${X}Z`, fill: "var(--nr-wypelnienie)" }, gladki);
      s("path", { d: `${krzywa(wz2)} V${Y + W} H${X}Z`, fill: "var(--nr-wyrazna)" }, gladki);
      linia(gladki, krzywa(wz1), "ob", { stroke: "var(--nr-pasek-jasny)" });
      // Piksele: siatka 8 × 8 próbkuje ten sam obraz.
      const skalowana = s("g", {}, svg);
      const piks = s("g", {}, skalowana);
      const n = 8;
      const c = W / n;
      const tFala = t.SS + t.S + t.S;
      const jazda = t.A * 0.55;
      for (let i = 0; i < n; i++)
        for (let j = 0; j < n; j++) {
          const x = X + i * c;
          const y = Y + j * c;
          const sx = x + c / 2;
          const syy = y + c / 2;
          let kolor = "var(--nr-wypelnienie-2)";
          if (syy > wz2(sx)) kolor = "var(--nr-wyrazna)";
          else if (syy > wz1(sx)) kolor = "var(--nr-wypelnienie)";
          else if (Math.hypot(sx - sl.cx, syy - sl.cy) < sl.r + 4) kolor = (i + j) % 2 ? "var(--color-brand-rose)" : "var(--color-brand-iris)";
          const r = s("rect", { x: x + 1, y: y + 1, width: c - 2, height: c - 2, rx: 2, fill: kolor }, piks);
          const d = Math.hypot(x - X, y - Y) / (Math.SQRT2 * W);
          const tc = tFala + d * jazda;
          k.tor(r, [[tc, { o: 1, s: 1 }], [tc + t.B, { o: 0, s: t.pop }, "exit"], [C - t.S, { o: 1, s: 1 }]]);
        }
      const pocz = 0.42;
      k.tor(skalowana, [[0, { s: pocz, o: 1 }], [t.S, { s: pocz }], [t.S + t.F, { s: pocz * 0.94 }, "standard"],
        [t.S + t.F + t.SS, { s: 1 }, "emphasized"], [C - t.SS, { s: 1, o: 1 }], [C - t.SS + 1, { o: 0 }],
        [C - t.S, { s: pocz, o: 0 }], [C - t.B, { o: 1 }, "enter"]], { origin: "120px 120px", box: "view-box" });
      k.tor(fala, [[0, { s: 0 }], [tFala, { s: 0 }], [tFala + jazda + t.B, { s: 1 }, "linear"], [C - t.SS, { s: 1, o: 1 }],
        [C - t.S, { o: 0 }, "exit"], [C - t.S + 1, { s: 0 }], [C - t.B, { o: 1 }]], { origin: `${X}px ${Y}px`, box: "view-box" });
      // Opis obejmuje: narożniki docelowego kadru i grot powiększenia.
      const rogi = s("g", {}, svg);
      ["M36 56V44a8 8 0 0 1 8-8h12", "M184 36h12a8 8 0 0 1 8 8v12", "M204 184v12a8 8 0 0 1-8 8h-12", "M56 204H44a8 8 0 0 1-8-8v-12"]
        .forEach((d) => linia(rogi, d, "ob", { stroke: g.coolL }));
      const tr = t.S + t.F + t.SS;
      k.tor(rogi, [[0, { o: 0.25 }], [tr - t.F, { o: 0.25 }], [tr, { o: 1 }, "enter"], [C - t.SS, { o: 1 }], [C - t.S, { o: 0.25 }, "exit"]]);
      const pk = R.punkt(svg, g, { cx: 0, cy: 0, r: 5, poswiata: 3 });
      const sc = k.sciezka(pk.grupa, "M44 44 Q 150 70 196 196", { od: tFala, czas: jazda, krzywa: "linear" });
      k.tor(pk.grupa, [[0, { o: 0, x: 44, y: 44, s: t.pop }], [tFala - t.B, { o: 0, s: t.pop }], [tFala, { o: 1, s: 1 }, "emphasized"],
        ...sc, [tFala + jazda + t.B, { o: 0, s: t.pop }, "exit"]]);
      return k;
    },
  });

  // 4. Usuwanie tła — obrys obiektu, a tło odpływa jak mgła.
  narzedzie("tlo", {
    nazwa: "Usuwanie tła",
    status: "Wycinam tło…",
    szczegoly: "rembg · PNG z przezroczystością",
    opis: "Światło obiega kontur obiektu, po czym tło rozchodzi się na zewnątrz jak mgła, odsłaniając przezroczystość.",
    mikro(kontener, o) {
      const { t, svg, g, k, C } = start(kontener, { poza: 1500, ...o }, { vb: 24, mikro: true });
      const pelna = linia(svg, "M5.5 3h13A2.5 2.5 0 0 1 21 5.5v13a2.5 2.5 0 0 1-2.5 2.5h-13A2.5 2.5 0 0 1 3 18.5v-13A2.5 2.5 0 0 1 5.5 3z");
      const przerywana = linia(svg, "M3 7V5.5A2.5 2.5 0 0 1 5.5 3H7M11 3h2M17 3h1.5A2.5 2.5 0 0 1 21 5.5V7M21 11v2M3 11v2M3 17v1.5A2.5 2.5 0 0 0 5.5 21H7M11 21h2M17 21h1.5a2.5 2.5 0 0 0 2.5-2.5V17");
      const mgla = [[7, 8, -3, -3], [17, 8, 3, -3], [7.5, 16.5, -3, 3], [16.5, 16.5, 3, 3]].map(([cx, cy, dx, dy]) => [s("circle", { cx, cy, r: 1.6, fill: "currentColor" }, svg), dx, dy]);
      const obiekt = s("g", {}, svg);
      linia(obiekt, "M12 18.5c-3-1.8-3.8-5.3-1.7-8.6.7-1.1 1.7-2.4 1.7-2.4s1 1.3 1.7 2.4c2.1 3.3 1.3 6.8-1.7 8.6zM12 18.5v-6", "ob", { stroke: g.coolL });
      const t1 = t.B;
      mgla.forEach(([c, dx, dy], i) => {
        const od = t1 + i * t.K;
        k.tor(c, [[od, { o: 0.55, x: 0, y: 0, s: 1 }], [od + t.F, { x: -dx * 0.15, y: -dy * 0.15 }, "standard"],
          [od + t.F + t.SS, { o: 0, x: dx, y: dy, s: 1.6 }, "exit"], [C - t.S, { o: 0, x: 0, y: 0, s: 1 }], [C - t.F, { o: 0.55 }, "enter"]]);
      });
      const tp = t1 + t.S;
      k.tor(pelna, [[tp, { o: 1 }], [tp + t.B, { o: 0 }, "exit"], [C - t.S, { o: 0 }], [C - t.F, { o: 1 }, "enter"]]);
      k.tor(przerywana, [[0, { o: 0 }], [tp, { o: 0 }], [tp + t.B, { o: 1 }, "enter"], [C - t.S, { o: 1 }], [C - t.F, { o: 0 }, "exit"]]);
      const to = t1 + 3 * t.K + t.SS;
      k.tor(obiekt, [[to, { s: 1, y: 0 }], [to + t.F, { s: 1.08, y: -0.6 }, "enter"], [to + t.F + t.B, { s: 1, y: -0.6 }, "emphasized"],
        [C - t.S, { y: -0.6 }], [C - t.F, { y: 0 }, "standard"]]);
      return k;
    },
    duza(kontener, o) {
      const { t, svg, g, k, C } = start(kontener, { poza: 3500, ...o }, { vb: 240, mikro: false });
      const idc = R.uid("c");
      const clip = s("clipPath", { id: idc }, g.defs);
      s("rect", { x: 40, y: 40, width: 160, height: 160, rx: 12 }, clip);
      const idp = R.uid("p");
      const wzor = s("pattern", { id: idp, width: 16, height: 16, patternUnits: "userSpaceOnUse", x: 40, y: 40 }, g.defs);
      s("rect", { width: 16, height: 16, fill: "var(--nr-wypelnienie-2)" }, wzor);
      s("rect", { width: 8, height: 8, fill: "var(--nr-tor)" }, wzor);
      s("rect", { x: 8, y: 8, width: 8, height: 8, fill: "var(--nr-tor)" }, wzor);
      const kadr = s("g", { "clip-path": `url(#${idc})` }, svg);
      const krata = s("rect", { x: 40, y: 40, width: 160, height: 160, fill: `url(#${idp})` }, kadr);
      const tloGr = s("g", { filter: rozmycie(g, 9) }, kadr);
      const tlo = s("rect", { x: 40, y: 40, width: 160, height: 160, fill: "var(--nr-wypelnienie-2)" }, tloGr);
      const plamy = [[70, 76, 34, "var(--nr-wypelnienie)", -1, -1], [168, 70, 30, "var(--nr-wyrazna)", 1, -1],
        [60, 170, 36, "var(--nr-wyrazna)", -1, 1], [180, 172, 32, "var(--nr-wypelnienie)", 1, 1], [122, 60, 24, "var(--color-brand-apricot)", 0, -1]]
        .map(([cx, cy, r, f, dx, dy]) => [s("circle", { cx, cy, r, fill: f, "fill-opacity": f.includes("apricot") ? 0.35 : 1 }, tloGr), dx, dy]);
      const ramka = s("rect", { x: 40, y: 40, width: 160, height: 160, rx: 12, fill: "none", class: "szklo" }, svg);
      const rogi = linia(svg, "M40 60V52a12 12 0 0 1 12-12h8M180 40h8a12 12 0 0 1 12 12v8M200 180v8a12 12 0 0 1-12 12h-8M60 200h-8a12 12 0 0 1-12-12v-8M104 40h32M104 200h32M40 104v32M200 104v32",
        "ob", { stroke: "var(--nr-pasek-jasny)", "stroke-dasharray": "calc(var(--k) * 6px) calc(var(--k) * 6px)" });
      // Opis obejmuje: obiekt: roślina w donicy — prosta forma z życia (księga marki, rozdz. 6.7).
      const obiekt = s("g", {}, svg);
      const cien = s("ellipse", { cx: 120, cy: 186, rx: 30, ry: 4, fill: "#000", opacity: 0 }, obiekt);
      const roslina = s("g", {}, obiekt);
      [["M120 150 C 104 138 96 118 104 98 C 118 110 124 130 120 150 Z"], ["M120 150 C 136 138 146 116 138 94 C 124 108 118 130 120 150 Z"],
        ["M120 150 C 113 126 113 102 121 80 C 129 102 129 126 120 150 Z"]]
        .forEach(([d], i) => { const p = s("path", { d, fill: i === 2 ? "var(--nr-wyrazna)" : "var(--nr-wypelnienie)", class: "ob" }, roslina); p.style.stroke = "var(--nr-pasek-jasny)"; });
      const donica = s("path", { d: "M100 150 H140 L135 180 Q134 184 130 184 H110 Q106 184 105 180 Z", fill: "var(--nr-wyrazna)", class: "ob" }, roslina);
      donica.style.stroke = "var(--nr-pasek-jasny)";
      const kontur = "M120 80 C 129 102 129 116 128 124 C 132 114 136 104 138 94 C 147 118 142 140 137 150 L 135 180 Q 134 184 130 184 H 110 Q 106 184 105 180 L 103 150 C 97 140 94 118 104 98 C 108 104 111 112 113 122 C 112 110 114 96 120 80 Z";
      const obrys = rysowana(svg, kontur, g.coolL);
      const t0 = t.B;
      const obieg = t.A * 0.6;
      k.tor(obrys, [[0, { d: 1, o: 1 }], [t0, { d: 1 }], [t0 + obieg, { d: 0 }, "standard"],
        [t0 + obieg + t.A * 0.4, { o: 1 }], [t0 + obieg + t.A * 0.4 + t.M, { o: 0 }, "exit"], [C - 1, { d: 1 }]]);
      const pk = R.punkt(svg, g, { cx: 0, cy: 0, r: 4.5, poswiata: 3 });
      const sc = k.sciezka(pk.grupa, kontur, { od: t0, czas: obieg, krzywa: "standard" });
      k.tor(pk.grupa, [[0, { o: 0, x: 120, y: 80, s: t.pop }], [t0, { o: 1, s: 1 }, "emphasized"], ...sc,
        [t0 + obieg + t.F, { o: 0, s: t.pop }, "exit"]]);
      // Mgła: plamy cofają się o chwilę (antycypacja), potem odpływają na zewnątrz i rozpraszają się.
      const tm = t0 + obieg + t.B;
      plamy.forEach(([c, dx, dy], i) => {
        const od = tm + Math.min(i, 3) * t.K;
        k.tor(c, [[0, { o: 1 }], [od, { x: 0, y: 0, s: 1 }], [od + t.M, { x: -dx * 4, y: -dy * 4, s: 0.94 }, "standard"],
          [od + t.M + t.SS + t.S, { x: dx * 46, y: dy * 38 - 14, s: 1.5, o: 0 }, "exit"],
          [C - t.SS, { x: 0, y: 0, s: 1.1, o: 0 }], [C - t.B, { s: 1, o: 1 }, "enter"]]);
      });
      k.tor(tlo, [[tm + t.M, { o: 1 }], [tm + t.M + t.SS + t.S, { o: 0 }, "exit"], [C - t.SS, { o: 0 }], [C - t.B, { o: 1 }, "enter"]]);
      k.tor(krata, [[0, { o: 0 }], [tm + t.M + t.S, { o: 0 }], [tm + t.M + t.SS + t.S, { o: 1 }, "enter"], [C - t.SS, { o: 1 }], [C - t.B, { o: 0 }, "exit"]]);
      k.tor(ramka, [[tm + t.S, { o: 1 }], [tm + t.S + t.M, { o: 0 }, "exit"], [C - t.SS, { o: 0 }], [C - t.B, { o: 1 }]]);
      k.tor(rogi, [[0, { o: 0 }], [tm + t.S, { o: 0 }], [tm + t.S + t.M, { o: 1 }, "enter"], [C - t.SS, { o: 1 }], [C - t.B, { o: 0 }, "exit"]]);
      const tu = tm + t.M + t.SS;
      k.tor(roslina, [[tu, { y: 0 }], [tu + t.S, { y: -5 }, "emphasized"], [C - t.SS, { y: -5 }], [C - t.B, { y: 0 }, "standard"]]);
      k.tor(cien, [[tu, { o: 0 }], [tu + t.S, { o: 0.35 }, "enter"], [C - t.SS, { o: 0.35 }], [C - t.B, { o: 0 }, "exit"]]);
      return k;
    },
  });

  // Opis obejmuje: fala dźwięku: wysokości słupków (obwiednia) i drganie w pętli.
  const drganie = (i, n, C, faza = 0) => {
    const kl = [];
    const kroki = 12;
    for (let j = 0; j <= kroki; j++) {
      const t = (j / kroki) * C;
      const v = 0.55 + 0.45 * Math.abs(Math.sin((j / kroki) * Math.PI * 4 + i * 1.7 + faza));
      kl.push([t, { sy: v }, "linear"]);
    }
    return kl;
  };

  // 5. Transkrypcja i notatka głosowa — fala dźwięku zamienia się w linie tekstu.
  narzedzie("transkrypcja", {
    nazwa: "Transkrypcja i notatka głosowa",
    status: "Spisuję notatkę z nagrania…",
    szczegoly: "faster-whisper · 3:40 z 5:12",
    opis: "Głowica przesuwa się po fali; za nią słupki gasną, a ich cząstki łukiem wpadają w wiersze tekstu.",
    mikro(kontener, o) {
      const { t, svg, g, k, C } = start(kontener, { poza: 1700, ...o }, { vb: 24, mikro: true });
      const slupki = [[6, 12], [10, 9], [14, 12], [18, 6]];
      const tz = C * 0.38;
      slupki.forEach(([x, dl], i) => {
        const obr = s("g", {}, svg);
        const drg = s("g", {}, obr);
        const fala = linia(drg, `M${x} ${12 - dl / 2}v${dl}`, "ob", { stroke: g.coolL });
        const tekst = linia(drg, `M${x} ${12 - dl / 2}v${dl}`);
        const dx = 5 + dl / 2 - x;
        const dy = 6.5 + 4 * i - 12;
        const od = tz + i * t.K;
        k.tor(drg, [...drganie(i, 4, tz, 0), [od, { sy: 1 }, "standard"]], { origin: `${x}px 12px`, box: "view-box" });
        k.tor(obr, [[od, { x: 0, y: 0, r: 0, o: 1 }], [od + t.M, { x: dx, y: dy - 1, r: 90 }, "standard"], [od + t.M + t.F, { y: dy }, "standard"],
          [C - t.S, { o: 1 }], [C - t.S + t.B, { o: 0 }, "exit"], [C - t.F, { x: 0, y: 0, r: 0 }], [C, { o: 1 }, "enter"]], { origin: `${x}px 12px`, box: "view-box" });
        k.tor(fala, [[od, { o: 1 }], [od + t.M, { o: 0 }, "standard"], [C - t.F, { o: 1 }]]);
        k.tor(tekst, [[0, { o: 0 }], [od, { o: 0 }], [od + t.M, { o: 1 }, "standard"], [C - t.F, { o: 0 }]]);
      });
      return k;
    },
    duza(kontener, o) {
      const { t, svg, g, k, C } = start(kontener, { poza: 3400, ...o }, { vb: 240, mikro: false });
      poswiataTla(svg, g, 120, 110, 110, 0.22);
      szklo(svg, g, 32, 44, 176, 152, 16);
      const n = 13;
      const x0 = 54;
      const dxs = 11;
      const yf = 90;
      const teksty = [[132, [34, 44, 28]], [148, [26, 38, 40]], [164, [44, 30]]];
      const slowa = [];
      teksty.forEach(([y, ws]) => {
        let x = 52;
        ws.forEach((w) => {
          slowa.push({ x, y, w, el: pasek(svg, x, y, w, 5, "var(--nr-pasek-jasny)") });
          x += w + 6;
        });
      });
      const tStart = t.S;
      const jazda = t.A;
      const krokT = jazda / (n - 1);
      for (let i = 0; i < n; i++) {
        const x = x0 + i * dxs;
        const hh = 12 + 30 * Math.sin((i / (n - 1)) * Math.PI) * (0.6 + 0.4 * Math.abs(Math.sin(i * 1.3)));
        const zanik = s("g", {}, svg);
        const b = s("rect", { x: x - 2, y: yf - hh / 2, width: 4, height: hh, rx: 2, fill: g.cool }, zanik);
        k.tor(b, drganie(i, n, C, 0.4), { origin: "50% 50%" });
        const ti = tStart + i * krokT;
        k.tor(zanik, [[ti, { sy: 1, o: 1 }], [ti + t.B, { sy: 0.12, o: 0.45 }, "exit"], [C - t.SS, { sy: 0.12, o: 0.45 }],
          [C - t.SS + t.S + Math.min(i % 4, 3) * t.K, { sy: 1, o: 1 }, "enter"]], { origin: `${x}px ${yf}px`, box: "view-box" });
      }
      slowa.forEach((sl, j) => {
        const i = Math.round((j * (n - 1)) / (slowa.length - 1));
        const ti = tStart + i * krokT;
        const xs = x0 + i * dxs;
        const iskra = s("circle", { cx: 0, cy: 0, r: 2.6, fill: g.cool }, svg);
        const cel = [sl.x + 3, sl.y];
        const d = `M${xs} ${yf} Q ${(xs + cel[0]) / 2} ${yf + 4} ${cel[0]} ${cel[1]}`;
        const sc = k.sciezka(iskra, d, { od: ti, czas: "slow", krzywa: "standard" });
        k.tor(iskra, [[0, { o: 0, x: xs, y: yf }], [ti, { o: 0, x: xs, y: yf }], [ti + t.I, { o: 1 }, "enter"], ...sc, [ti + t.S + t.I, { o: 0 }, "exit"]]);
        const tw = ti + t.S - t.F;
        k.tor(sl.el, [[0, { sx: 0, o: 0 }], [tw, { sx: 0, o: 0 }], [tw + t.I, { o: 1 }, "linear"], [tw + t.M, { sx: 1 }, "enter"],
          [C - t.SS, { o: 1 }], [C - t.SS + t.B, { o: 0 }, "exit"]], { origin: "0% 50%" });
      });
      const pk = R.punkt(svg, g, { cx: 0, cy: 0, r: 4.5, poswiata: 3 });
      const linia0 = s("rect", { x: -1, y: -26, width: 2, height: 52, rx: 1, fill: g.cool, opacity: 0.6 }, pk.grupa);
      pk.grupa.insertBefore(linia0, pk.grupa.firstChild);
      k.tor(pk.grupa, [[0, { o: 0, x: x0 - 8, y: yf }], [tStart - t.F, { o: 1, x: x0 - 4 }, "enter"], [tStart, { x: x0 }, "standard"],
        [tStart + jazda, { x: x0 + (n - 1) * dxs }, "linear"], [tStart + jazda + t.B, { o: 0, x: x0 + (n - 1) * dxs + 6 }, "exit"]]);
      return k;
    },
  });

  // 6. Czytanie na głos — tekst zamienia się w falę.
  narzedzie("czytanie", {
    nazwa: "Czytanie na głos",
    status: "Czytam na głos…",
    szczegoly: "„Smok, który bał się wody” · 2:10 z 6:30 · Piper",
    opis: "Punkt przeskakuje łukami po słowach jak piłeczka karaoke; przeczytane wiersze obracają się w słupki fali.",
    mikro(kontener, o) {
      const { t, svg, g, k, C } = start(kontener, { poza: 1200, ...o }, { vb: 24, mikro: true });
      const wiersze = [[6, 10], [11, 7], [16, 5]];
      wiersze.forEach(([y, w], i) => {
        linia(svg, `M3 ${y}h${w}`);
        const swiatlo = linia(svg, `M3 ${y}h${w}`, "ob", { stroke: g.coolL });
        const od = t.B + i * (t.M + t.K);
        k.tor(swiatlo, [[0, { sx: 0, o: 1 }], [od, { sx: 0 }], [od + t.M, { sx: 1 }, "standard"], [C - t.S, { o: 1 }],
          [C - t.S + t.B, { o: 0 }, "exit"], [C - t.F, { sx: 0 }], [C, { o: 1 }]], { origin: "0% 50%" });
      });
      const luki = [linia(svg, "M15 9.5a3.5 3.5 0 0 1 0 5", "ob", { stroke: g.coolL }), linia(svg, "M18 7a7 7 0 0 1 0 10", "ob", { stroke: g.coolL })];
      luki.forEach((l, i) => {
        const okres = C / 2;
        const kl = [];
        [0, 1].forEach((q) => {
          const od = q * okres + i * t.K * 2;
          kl.push([od, { o: 0.25, x: -1 }], [od + t.B, { o: 1, x: 0 }, "enter"], [od + t.B + t.S, { o: 0.25, x: 0.6 }, "exit"]);
        });
        k.tor(l, kl, { origin: "0% 50%" });
      });
      return k;
    },
    duza(kontener, o) {
      const { t, svg, g, k, C } = start(kontener, { poza: 1900, ...o }, { vb: 240, mikro: false });
      poswiataTla(svg, g, 120, 120, 110, 0.22);
      szklo(svg, g, 28, 52, 184, 136, 16);
      const wiersze = [[92, [30, 22, 36]], [116, [24, 38, 26]], [140, [34, 28]]];
      const slowa = [];
      wiersze.forEach(([y, ws], wi) => {
        let x = 48;
        ws.forEach((w) => {
          const obr = s("g", {}, svg);
          const wew = s("g", {}, obr);
          const p = pasek(wew, x, y, w, 6, "var(--nr-pasek-jasny)");
          const jasny = pasek(wew, x, y, w, 6, g.cool, { opacity: 0 });
          slowa.push({ x, y, w, obr, wew, p, jasny, wi });
          x += w + 7;
        });
      });
      // Opis obejmuje: łuki dźwięku po prawej.
      const luki = [10, 18, 26].map((r) => {
        const l = linia(svg, `M182 ${120 - r}a${r} ${r} 0 0 1 0 ${2 * r}`, "ob", { stroke: g.coolL });
        return l;
      });
      const tCzyt = t.S;
      const skok = t.B;
      const pk = R.punkt(svg, g, { cx: 0, cy: 0, r: 3.6, poswiata: 2.6 });
      const pkt = [[0, { o: 0, x: slowa[0].x + slowa[0].w / 2, y: slowa[0].y - 14, s: t.pop }], [tCzyt - t.F, { o: 1, s: 1 }, "emphasized"]];
      slowa.forEach((sl, i) => {
        const tl = tCzyt + i * skok;
        const cx = sl.x + sl.w / 2;
        if (i > 0) {
          const pop = slowa[i - 1];
          const px = pop.x + pop.w / 2;
          const d = `M${px} ${pop.y - 10} Q ${(px + cx) / 2} ${Math.min(pop.y, sl.y) - 24} ${cx} ${sl.y - 10}`;
          pkt.push(...k.sciezka(pk.grupa, d, { od: tl - skok + t.I, czas: skok - t.I, krzywa: "standard" }).map(([tt, v]) => [tt, { ...v, sx: 1, sy: 1 }, "linear"]));
        } else pkt.push([tl, { x: cx, y: sl.y - 10 }, "standard"]);
        pkt.push([tl + t.I / 2, { sx: 1.3, sy: 0.75, y: sl.y - 9 }, "standard"], [tl + t.I, { sx: 1, sy: 1, y: sl.y - 10 }, "standard"]);
        k.tor(sl.jasny, [[0, { o: 0 }], [tl, { o: 0 }], [tl + t.F, { o: 1 }, "enter"], [tl + t.M + t.S, { o: 0.4 }, "standard"], [C - t.S, { o: 0.4 }], [C - t.B, { o: 0 }, "exit"]]);
        k.tor(sl.p, [[tl, { y: 0 }], [tl + t.F / 2, { y: -2 }, "enter"], [tl + t.F / 2 + t.B, { y: 0 }, "standard"]]);
      });
      const tKoniec = tCzyt + (slowa.length - 1) * skok + t.I;
      pkt.push([tKoniec + t.B, { o: 0, s: t.pop }, "exit"]);
      k.tor(pk.grupa, pkt);
      const tf = tKoniec + t.F;
      luki.forEach((l, i) => {
        const kl = [[0, { o: 0.2, s: 0.9 }]];
        for (let q = 0; q < slowa.length; q++) {
          const od = tCzyt + q * skok + i * t.K / 2;
          kl.push([od, { o: 0.25, s: 0.92 }], [od + t.F, { o: 1, s: 1 }, "enter"], [od + skok - 1, { o: 0.4, s: 1 }, "exit"]);
        }
        kl.push([tf, { o: 0.4 }], [tf + t.B, { o: 0 }, "exit"], [C - t.S, { o: 0 }], [C, { o: 0.2 }, "enter"]);
        k.tor(l, kl, { origin: "0% 50%" });
      });
      // Przemiana: słowa obracają się o 90° i ustawiają w falę; w pętli fala wraca w tekst.
      const Rt = C - t.SS - t.B;
      const xf0 = 64;
      const krokX = 112 / (slowa.length - 1);
      slowa.forEach((sl, i) => {
        const cx = sl.x + sl.w / 2;
        const dx = xf0 + i * krokX - cx;
        const dy = 120 - sl.y;
        const od = tf + sl.wi * t.K;
        k.tor(sl.obr, [[od, { x: 0, y: 0, r: 0 }], [od + t.SS, { x: dx, y: dy, r: 90 }, "standard"],
          [Rt + sl.wi * t.K, { x: dx, y: dy, r: 90 }], [Rt + sl.wi * t.K + t.SS, { x: 0, y: 0, r: 0 }, "standard"]], { origin: `${cx}px ${sl.y}px`, box: "view-box" });
        const okres = t.A / 4;
        const odF = od + t.SS;
        const fala = [[0, { sx: 1 }], [odF, { sx: 1 }]];
        for (let q = 1; odF + (q * okres) / 2 < Rt; q++) fala.push([odF + (q * okres) / 2, { sx: q % 2 ? 0.45 + 0.4 * Math.abs(Math.sin(i * 2.1)) : 1 }, "standard"]);
        fala.push([Rt, { sx: 1 }, "standard"]);
        k.tor(sl.wew, fala, { origin: `${cx}px ${sl.y}px`, box: "view-box" });
      });
      return k;
    },
  });

  // 7. Generowanie ilustracji — obraz „wywołuje się” jak fotografia w kuwecie.
  function kadrIlustracji(svg, g, { x, y, w, hh }, warstwa) {
    const grupa = s("g", {}, svg);
    const sx = (v) => x + v * w;
    const sy = (v) => y + v * hh;
    const ostry = warstwa === 3;
    const kol = (a, b) => (ostry ? a : b);
    s("circle", { cx: sx(0.7), cy: sy(0.3), r: w * 0.12, fill: kol(g.aurora, "var(--nr-pasek-jasny)") }, grupa);
    s("path", { d: `M${x} ${sy(0.8)} Q${sx(0.3)} ${sy(0.5)} ${sx(0.55)} ${sy(0.7)} T${x + w} ${sy(0.64)} V${y + hh} H${x}Z`, fill: kol("var(--nr-wypelnienie)", "var(--nr-wyrazna)") }, grupa);
    const lk = s("path", { d: `M${sx(0.2)} ${sy(0.72)} V${sy(0.6)} A${w * 0.08} ${w * 0.08} 0 0 1 ${sx(0.36)} ${sy(0.6)} V${sy(0.7)}`, class: "ob" }, grupa);
    lk.style.stroke = ostry ? g.coolL : "var(--nr-pasek-jasny)";
    s("path", { d: `M${x} ${sy(0.92)} Q${sx(0.45)} ${sy(0.78)} ${x + w} ${sy(0.9)} V${y + hh} H${x}Z`, fill: kol("var(--nr-wyrazna)", "var(--nr-pasek-jasny)"), opacity: ostry ? 1 : 0.6 }, grupa);
    return grupa;
  }
  narzedzie("ilustracja", {
    nazwa: "Generowanie ilustracji",
    status: "Rysuję ilustrację…",
    szczegoly: "SDXL-Turbo · wariant 1 z 2 · ok. 10 s",
    opis: "Odbitka kołysze się w kuwecie, a obraz wywołuje się w trzech warstwach — od cienia do barwy.",
    mikro(kontener, o) {
      const { t, svg, g, k, C } = start(kontener, { poza: 1600, ...o }, { vb: 24, mikro: true });
      linia(svg, "M12 4H5.5A2.5 2.5 0 0 0 3 6.5v11A2.5 2.5 0 0 0 5.5 20h13a2.5 2.5 0 0 0 2.5-2.5V12");
      const tresc = s("g", {}, svg);
      linia(tresc, "M3.5 17l5-5 4.5 4.5 2.5-2.5 5 5");
      s("circle", { cx: 9, cy: 8.5, r: 1.6, fill: g.cool }, tresc);
      const iskra = s("path", { d: "M18 2.5Q18.77 5.23 21.5 6Q18.77 6.77 18 9.5Q17.23 6.77 14.5 6Q17.23 5.23 18 2.5Z", class: "ob" }, svg);
      iskra.style.stroke = g.coolL;
      const st = [t.B, t.B + t.S, t.B + 2 * t.S];
      k.tor(tresc, [[0, { o: 0 }], [st[0], { o: 0 }], [st[0] + t.M, { o: 0.3 }, "standard"], [st[1] + t.M, { o: 0.65 }, "standard"],
        [st[2] + t.M, { o: 1 }, "standard"], [C - t.S, { o: 1 }], [C - t.S + t.B, { o: 0 }, "exit"]]);
      const ti = st[2] + t.M;
      k.tor(iskra, [[0, { o: 0.35, s: 0.8, r: 0 }], [ti, { o: 0.35, s: 0.8, r: 0 }], [ti + t.B, { o: 1, s: 1.15, r: 45 }, "emphasized"],
        [ti + t.B + t.M, { s: 1, r: 90 }, "standard"], [C - t.S, { o: 1 }], [C - t.S + t.B, { o: 0.35, s: 0.8 }, "exit"], [C, { r: 90 }]]);
      return k;
    },
    duza(kontener, o) {
      const { t, svg, g, k, C } = start(kontener, { poza: 3300, ...o }, { vb: 240, mikro: false });
      const blask = poswiataTla(svg, g, 120, 118, 110, 0.3);
      // Opis obejmuje: kuweta: płaska misa pod odbitką, łuk jako forma.
      linia(svg, "M44 186 Q120 204 196 186", "ob", { stroke: "var(--nr-wyrazna)" });
      const odbitka = s("g", {}, svg);
      s("rect", { x: 58, y: 40, width: 124, height: 146, rx: 6, fill: "var(--nr-wypelnienie-2)" }, odbitka);
      s("rect", { x: 58, y: 40, width: 124, height: 146, rx: 6, fill: "none", class: "szklo" }, odbitka);
      const pole = { x: 68, y: 50, w: 104, hh: 104 };
      const idc = R.uid("c");
      const clip = s("clipPath", { id: idc }, g.defs);
      s("rect", { x: pole.x, y: pole.y, width: pole.w, height: pole.hh, rx: 3 }, clip);
      const kadr = s("g", { "clip-path": `url(#${idc})` }, odbitka);
      s("rect", { x: pole.x, y: pole.y, width: pole.w, height: pole.hh, fill: "var(--app)" }, kadr);
      const w1 = s("g", { filter: rozmycie(g, 5) }, kadr);
      kadrIlustracji(w1, g, pole, 1);
      const w2 = s("g", { filter: rozmycie(g, 1.6) }, kadr);
      kadrIlustracji(w2, g, pole, 2);
      const w3 = kadrIlustracji(kadr, g, pole, 3);
      pasek(odbitka, 72, 170, 40, 5, "var(--nr-pasek)");
      const fazy = [t.S, t.S + t.SS + t.B, t.S + 2 * (t.SS + t.B)];
      [w1, w2, w3].forEach((w, i) => k.tor(w, [[0, { o: 0 }], [fazy[i], { o: 0 }], [fazy[i] + t.SS + t.B, { o: 1 }, "standard"],
        [C - t.SS, { o: 1 }], [C - t.SS + t.S, { o: 0 }, "exit"]]));
      k.tor(w3, [[fazy[2], { s: 1.03 }], [fazy[2] + t.SS + t.B, { s: 1 }, "standard"]]);
      // Opis obejmuje: kołysanie odbitki w kuwecie: oddech ±1,5° w okresie ambient, obrót wokół środka dna.
      const kol = [];
      for (let j = 0; j <= 16; j++) kol.push([(j / 16) * C, { r: 1.5 * Math.sin((j / 16) * Math.PI * 4), y: 1.2 * Math.sin((j / 16) * Math.PI * 4 + 1.2) }, "linear"]);
      k.tor(odbitka, kol, { origin: "120px 190px", box: "view-box" });
      k.tor(blask, [[0, { o: 0.12 }], [fazy[2], { o: 0.28 }, "standard"], [fazy[2] + t.SS, { o: 0.4 }, "standard"], [C - t.SS, { o: 0.32 }], [C, { o: 0.12 }, "exit"]]);
      const iskry = [[176, 42, 1], [194, 64, 0.6]].map(([x, y, sk]) => {
        const p = s("path", { d: `M${x} ${y - 8 * sk}Q${x + 1.2 * sk} ${y - 1.2 * sk} ${x + 8 * sk} ${y}Q${x + 1.2 * sk} ${y + 1.2 * sk} ${x} ${y + 8 * sk}Q${x - 1.2 * sk} ${y + 1.2 * sk} ${x - 8 * sk} ${y}Q${x - 1.2 * sk} ${y - 1.2 * sk} ${x} ${y - 8 * sk}Z`, fill: g.cool }, svg);
        return p;
      });
      const ti = fazy[2] + t.SS;
      iskry.forEach((p, i) => k.tor(p, [[0, { o: 0, s: t.pop, r: -45 }], [ti + i * t.K, { o: 0, s: t.pop, r: -45 }],
        [ti + i * t.K + t.M, { o: 1, s: 1, r: 0 }, "emphasized"], [ti + i * t.K + t.M + t.A / 4, { s: 0.85 }, "standard"],
        [C - t.SS, { o: 1, s: 1 }, "standard"], [C - t.SS + t.B, { o: 0 }, "exit"]]));
      return k;
    },
  });

  // 8. Opis obejmuje: wyszukiwanie w wiedzy — punkty-dokumenty przyciągane do lupy.
  narzedzie("wiedza", {
    nazwa: "Wyszukiwanie w wiedzy",
    status: "Szukam w Twojej wiedzy…",
    szczegoly: "wyszukiwanie po znaczeniu · wiedza: Dom",
    opis: "Lupa przeczesuje łukiem rozproszone dokumenty; trafienia zapalają się i zostają przyciągnięte do soczewki.",
    mikro(kontener, o) {
      const { t, svg, g, k, C } = start(kontener, { poza: 1500, ...o }, { vb: 24, mikro: true });
      const wnetrze = s("circle", { cx: 10.5, cy: 10.5, r: 5, fill: g.blask, opacity: 0 }, svg);
      linia(svg, "M10.5 4a6.5 6.5 0 1 1 0 13 6.5 6.5 0 0 1 0-13zM15.5 15.5l5 5");
      const pkt = [[21, 4], [3, 21], [21, 11]].map(([x, y]) => [s("circle", { cx: 0, cy: 0, r: 1.5, fill: g.cool }, svg), x, y]);
      pkt.forEach(([c, x, y], i) => {
        const od = t.B + i * (t.M + t.K);
        const d = `M${x} ${y} Q ${(x + 10.5) / 2 + (y - 10.5) * 0.4} ${(y + 10.5) / 2 - (x - 10.5) * 0.4} 10.5 10.5`;
        const sc = k.sciezka(c, d, { od: od + t.F, czas: "slow", krzywa: "exit" });
        k.tor(c, [[0, { o: 0, x, y, s: 1 }], [od - t.F, { o: 0, x, y }], [od, { o: 1 }, "enter"], [od + t.F, { x: x + (x - 10.5) * 0.08, y: y + (y - 10.5) * 0.08 }, "standard"],
          ...sc, [od + t.F + t.S + t.F, { o: 0, s: 0.6 }, "exit"]]);
      });
      const tk = t.B + 2 * (t.M + t.K) + t.F + t.S;
      k.tor(wnetrze, [[0, { o: 0 }], [t.B + t.F + t.S, { o: 0.5 }, "enter"], [tk, { o: 0.9 }, "standard"], [tk + t.S, { o: 0.5 }, "standard"], [C - t.S, { o: 0.5 }], [C, { o: 0 }, "exit"]]);
      return k;
    },
    duza(kontener, o) {
      const { t, svg, g, k, C } = start(kontener, { poza: 3000, ...o }, { vb: 240, mikro: false });
      poswiataTla(svg, g, 120, 116, 110, 0.18);
      const dok = [[46, 58, 4, 0], [84, 40, 3, 1], [176, 44, 4.5, 0], [206, 90, 3.5, 1], [34, 118, 3, 0], [200, 150, 4, 0],
        [58, 188, 4.5, 1], [150, 200, 3, 0], [100, 206, 3.5, 0], [196, 204, 3, 1], [30, 162, 3.5, 0], [142, 30, 3, 0]];
      const lupa = s("g", {}, svg);
      const soczewka = s("circle", { cx: 120, cy: 112, r: 34, fill: g.blask, opacity: 0.25 }, lupa);
      s("circle", { cx: 120, cy: 112, r: 34, fill: g.szklo }, lupa);
      linia(lupa, "M120 78a34 34 0 1 1 0 68 34 34 0 0 1 0-68z", "ob-gruby", { stroke: "var(--nr-pasek-jasny)" });
      linia(lupa, "M144 136l20 20", "ob", { stroke: "var(--nr-pasek-jasny)", "stroke-width": "calc(var(--k) * 8px)" });
      linia(lupa, "M96 100a26 26 0 0 1 14-14", "ob", { stroke: "#FFFFFF", opacity: 0.3 });
      const fala = s("circle", { cx: 120, cy: 112, r: 34, class: "ob" }, svg);
      fala.style.stroke = g.coolL;
      // Przeczesywanie: lupa przesuwa się łukiem w lewo i w prawo (łuk ruchu, nie linia prosta).
      const tsz = t.B;
      const pol = t.A * 0.3;
      k.tor(lupa, [[0, { x: 0, y: 0 }], ...k.sciezka(lupa, "M0 0 Q -14 -10 -22 2", { od: tsz, czas: pol, krzywa: "standard" }),
        ...k.sciezka(lupa, "M-22 2 Q 0 -14 22 2", { od: tsz + pol, czas: pol * 1.4, krzywa: "standard" }),
        ...k.sciezka(lupa, "M22 2 Q 12 -6 0 0", { od: tsz + pol * 2.4, czas: pol, krzywa: "standard" })]);
      const tTraf = tsz + pol * 3.4;
      const sloty = [[108, 104], [132, 104], [108, 120], [132, 120]];
      let nr = 0;
      dok.forEach(([x, y, r, traf], i) => {
        const c = s("circle", { cx: 0, cy: 0, r, fill: "var(--nr-wyrazna)" }, svg);
        const dx = 2 * Math.sin(i * 1.9);
        const dy = 2 * Math.cos(i * 1.3);
        const dryf = [];
        for (let j = 0; j <= 8; j++) dryf.push([(j / 8) * tTraf, { x: x + dx * Math.sin((j / 8) * Math.PI * 2 + i), y: y + dy * Math.cos((j / 8) * Math.PI * 2 + i) }, "linear"]);
        if (!traf) {
          k.tor(c, [...dryf.map(([tt, v]) => [tt, { ...v, o: 1 }, "linear"]), [tTraf + t.B, { o: 0.3 }, "standard"], [C - t.S, { o: 0.3 }], [C - t.F, { o: 1 }, "enter"]]);
          return;
        }
        const [sx, sy] = sloty[nr];
        const od = tTraf + t.B + nr * t.K;
        nr += 1;
        const ostatni = dryf[dryf.length - 1][1];
        const wx = ostatni.x + (ostatni.x - 120) * 0.08;
        const wy = ostatni.y + (ostatni.y - 112) * 0.08;
        const d = `M${wx} ${wy} Q ${(wx + sx) / 2 + (wy - sy) * 0.35} ${(wy + sy) / 2 - (wx - sx) * 0.35} ${sx} ${sy}`;
        const sc = k.sciezka(c, d, { od: od + t.F, czas: "slow", krzywa: "exit" });
        k.tor(c, [...dryf.map(([tt, v]) => [tt, { ...v, o: 1, s: 1 }, "linear"]), [tTraf + t.B, { s: 1.3 }, "emphasized"],
          [od + t.F, { x: wx, y: wy }, "standard"], ...sc, [od + t.F + t.S + t.F, { s: 0.85 }, "emphasized"],
          [C - t.S, { o: 1 }], [C - t.S + t.F, { o: 0 }, "exit"], [C - t.F, { x, y, s: 1 }], [C, { o: 1 }, "enter"]]);
        const jasna = s("circle", { cx: 0, cy: 0, r, fill: g.cool }, svg);
        k.tor(jasna, [...dryf.map(([tt, v]) => [tt, { ...v, o: 0, s: 1 }, "linear"]), [tTraf + t.B, { o: 1, s: 1.3 }, "emphasized"],
          [od + t.F, { x: wx, y: wy }, "standard"], ...sc, [od + t.F + t.S + t.F, { s: 0.85 }, "emphasized"],
          [C - t.S, { o: 1 }], [C - t.S + t.F, { o: 0 }, "exit"], [C - t.F, { x, y, s: 1 }]]);
      });
      const tp = tTraf + t.B + 3 * t.K + t.F + t.S;
      k.tor(fala, [[0, { o: 0, s: 1 }], [tp, { o: 0.8, s: 1 }], [tp + t.SS, { o: 0, s: 1.35 }, "exit"]], { origin: "50% 50%" });
      k.tor(soczewka, [[tp, { o: 0.25 }], [tp + t.B, { o: 0.6 }, "enter"], [C - t.S, { o: 0.6 }], [C, { o: 0.25 }, "exit"]]);
      return k;
    },
  });

  // 9. Plan wycieczki — trasa rysuje się między punktami.
  narzedzie("wycieczka", {
    nazwa: "Plan wycieczki",
    status: "Układam plan wycieczki…",
    szczegoly: "trasa · czas przejazdów · dzień 2 z 3",
    opis: "Punkty postoju opadają na mapę, a światło rysuje trasę od postoju do postoju, zatrzymując się na każdym.",
    mikro(kontener, o) {
      const { t, svg, g, k, C } = start(kontener, { poza: 1700, ...o }, { vb: 24, mikro: true });
      const pkt = [[4.5, 18.5], [12, 7.5], [19.5, 14.5]];
      const odc = ["M4.5 18.5C5 12 8 7.5 12 7.5", "M12 7.5C15 7.5 17 12 19.5 14.5"];
      const tr = odc.map((d) => rysowana(svg, d, g.coolL));
      const kropki = pkt.map(([cx, cy]) => s("circle", { cx, cy, r: 2, fill: "var(--app)", class: "ob" }, svg));
      kropki.forEach((c, i) => {
        c.style.stroke = "currentColor";
        k.tor(c, [[0, { o: 0, y: -2, s: 1 }], [i * t.K, { o: 0, y: -2 }], [i * t.K + t.F, { o: 1, y: 0, sx: 1.2, sy: 0.8 }, "exit"], [i * t.K + t.F + t.B, { sx: 1, sy: 1 }, "emphasized"],
          [C - t.S, { o: 1 }], [C - t.S + t.B, { o: 0 }, "exit"]]);
      });
      const t0 = 2 * t.K + t.M;
      const jazda = t.SS;
      tr.forEach((p, i) => {
        const od = t0 + i * (jazda + t.F);
        k.tor(p, [[0, { d: 1, o: 1 }], [od, { d: 1 }], [od + jazda, { d: 0 }, "standard"], [C - t.S, { o: 1 }], [C - t.S + t.B, { o: 0 }, "exit"], [C - 1, { d: 1 }]]);
      });
      const cel = s("circle", { cx: 19.5, cy: 14.5, r: 2, fill: g.cool }, svg);
      const tc = t0 + 2 * jazda + t.F;
      k.tor(cel, [...pop(t, tc), [C - t.S, { o: 1 }], [C - t.S + t.B, { o: 0 }, "exit"]]);
      return k;
    },
    duza(kontener, o) {
      const { t, svg, g, k, C } = start(kontener, { poza: 3500, ...o }, { vb: 240, mikro: false });
      poswiataTla(svg, g, 120, 120, 112, 0.2);
      szklo(svg, g, 28, 36, 184, 168, 16);
      ["M28 82 Q80 66 120 88 T212 76", "M28 150 Q70 128 118 150 T212 138", "M92 36 Q84 120 110 204"].forEach((d) =>
        linia(svg, d, "ob-cienki", { stroke: "var(--nr-linia)", "stroke-dasharray": "calc(var(--k) * 4px) calc(var(--k) * 5px)" }));
      const P = [[58, 168], [96, 100], [150, 140], [184, 66]];
      const odc = ["M58 168 C 62 136 74 108 96 100", "M96 100 C 118 92 132 150 150 140", "M150 140 C 166 130 166 86 184 66"];
      const trasy = odc.map((d) => {
        const p = rysowana(svg, d, g.coolL, "ob-gruby");
        return p;
      });
      const pinezki = P.map(([x, y], i) => {
        const gr = s("g", {}, svg);
        const fala = s("circle", { cx: x, cy: y, r: 7, class: "ob" }, gr);
        fala.style.stroke = g.coolL;
        const c = s("circle", { cx: x, cy: y, r: 7, fill: "var(--raised)", class: "ob" }, gr);
        c.style.stroke = "var(--nr-pasek-jasny)";
        const w = s("circle", { cx: x, cy: y, r: 3, fill: i === P.length - 1 ? g.cool : "var(--nr-pasek-jasny)" }, gr);
        const jasny = s("circle", { cx: x, cy: y, r: 3, fill: g.cool, opacity: 0 }, gr);
        return { gr, fala, c, w, jasny, x, y };
      });
      pinezki.forEach((p, i) => {
        const od = t.B + Math.min(i, 3) * t.K;
        k.tor(p.gr, [[0, { o: 0, y: -12 }], [od, { o: 0, y: -12 }], [od + t.B, { o: 1, y: 0, sx: 1.15, sy: 0.82 }, "exit"],
          [od + t.B + t.M, { sx: 1, sy: 1 }, "emphasized"], [C - t.SS, { o: 1 }], [C - t.SS + t.B, { o: 0 }, "exit"]], { origin: `${p.x}px ${p.y + 7}px`, box: "view-box" });
      });
      const t0 = t.B + 3 * t.K + t.B + t.M;
      const jazda = t.SS + t.B;
      const pauza = t.F;
      const pk = R.punkt(svg, g, { cx: 0, cy: 0, r: 5, poswiata: 3 });
      const pkt = [[0, { o: 0, x: P[0][0], y: P[0][1] }], [t0 - t.F, { o: 0 }], [t0, { o: 1 }, "enter"]];
      trasy.forEach((p, i) => {
        const od = t0 + i * (jazda + pauza);
        k.tor(p, [[0, { d: 1, o: 1 }], [od, { d: 1 }], [od + jazda, { d: 0 }, "standard"], [C - t.SS, { o: 1 }], [C - t.SS + t.B, { o: 0 }, "exit"], [C - 1, { d: 1 }]]);
        pkt.push(...k.sciezka(pk.grupa, odc[i], { od, czas: jazda, krzywa: "standard" }));
        const cel = pinezki[i + 1];
        const tc = od + jazda;
        k.tor(cel.fala, [[0, { o: 0, s: 1 }], [tc, { o: 0.9, s: 1 }], [tc + t.S, { o: 0, s: 2.2 }, "exit"]], { origin: "50% 50%" });
        k.tor(cel.jasny, [[0, { o: 0 }], [tc, { o: 0 }], [tc + t.F, { o: 1 }, "enter"], [C - t.SS, { o: 1 }], [C - t.SS + t.B, { o: 0 }, "exit"]]);
      });
      const tk = t0 + 3 * (jazda + pauza);
      pkt.push([tk, { o: 0 }, "exit"]);
      k.tor(pk.grupa, pkt);
      // Opis obejmuje: paski dni przy postojach.
      [[66, 176, 34], [104, 96, 28], [158, 150, 30], [150, 56, 26]].forEach(([x, y, w], i) => {
        const p = pasek(svg, x + 4, y, w, 5, "var(--nr-pasek-jasny)");
        const od = tk + Math.min(i, 3) * t.K;
        k.tor(p, [[0, { sx: 0, o: 1 }], [od, { sx: 0 }], [od + t.B, { sx: 1 }, "enter"], [C - t.SS, { o: 1 }], [C - t.SS + t.B, { o: 0 }, "exit"]], { origin: "0% 50%" });
      });
      return k;
    },
  });

  // 10. Opis obejmuje: automatyzacja — łańcuch kroków i powrót łukiem (bez kół zębatych).
  narzedzie("automatyzacja", {
    nazwa: "Automatyzacja",
    status: "Uruchamiam automatyzację »Poranne podsumowanie«…",
    szczegoly: "krok 2 z 4 · następne uruchomienie jutro 7:00",
    opis: "Punkt przeskakuje łukami między ogniwami łańcucha kroków, a po ostatnim wraca pod łukiem na początek.",
    mikro(kontener, o) {
      const { t, svg, g, k, C } = start(kontener, { poza: 1500, ...o }, { vb: 24, mikro: true });
      const X = [4.5, 12, 19.5];
      linia(svg, "M7 17h2.5M14.5 17h2.5");
      const luk = linia(svg, "M19.5 14V10.5a7.5 5.5 0 0 0-15 0V14", "ob", { opacity: 0.4, "stroke-dasharray": "calc(var(--k) * 1.5px) calc(var(--k) * 2.5px)" });
      const powrot = rysowana(svg, "M19.5 14V10.5a7.5 5.5 0 0 0-15 0V14", g.coolL);
      const ogniwa = X.map((x) => {
        const r = s("rect", { x: x - 2.5, y: 14.5, width: 5, height: 5, rx: 1.5, fill: "var(--app)", class: "ob" }, svg);
        const j = s("rect", { x: x - 2.5, y: 14.5, width: 5, height: 5, rx: 1.5, fill: g.cool, opacity: 0 }, svg);
        return { r, j, x };
      });
      const pk = R.punkt(svg, g, { cx: 0, cy: 0, r: 1.7, poswiata: 2.4 });
      const pobyt = t.B;
      const skok = t.M;
      const pkt = [[0, { x: X[0], y: 17, sx: 1, sy: 1 }]];
      ogniwa.forEach((og, i) => {
        const tp = i * (pobyt + skok);
        k.tor(og.j, [[0, { o: 0 }], [tp, { o: 0 }], [tp + t.F, { o: 1 }, "enter"], [C - t.S, { o: 1 }], [C - t.S + t.B, { o: 0 }, "exit"]]);
        k.tor(og.r, [[tp, { s: 1 }], [tp + t.I, { s: 0.9 }, "standard"], [tp + t.I + t.B, { s: 1 }, "emphasized"]]);
        if (i < 2) pkt.push(...k.sciezka(pk.grupa, `M${X[i]} 17 Q ${(X[i] + X[i + 1]) / 2} 11 ${X[i + 1]} 17`, { od: tp + pobyt, czas: skok, krzywa: "standard" }));
      });
      const tw = 2 * (pobyt + skok) + pobyt;
      pkt.push(...k.sciezka(pk.grupa, "M19.5 17V10.5a7.5 5.5 0 0 0-15 0V17", { od: tw, czas: "slower", krzywa: "standard" }));
      pkt.push([tw + t.SS + t.I / 2, { sx: 1.3, sy: 0.7 }, "standard"], [tw + t.SS + t.I, { sx: 1, sy: 1 }, "standard"]);
      k.tor(pk.grupa, pkt);
      k.tor(powrot, [[0, { d: 1, o: 1 }], [tw, { d: 1 }], [tw + t.SS, { d: 0 }, "standard"], [tw + t.SS + t.B, { o: 0 }, "exit"], [C - 1, { d: 1 }], [C, { o: 1 }]]);
      return k;
    },
    duza(kontener, o) {
      const { t, svg, g, k, C } = start(kontener, { poza: 2500, ...o }, { vb: 240, mikro: false });
      poswiataTla(svg, g, 120, 120, 112, 0.2);
      const X = [48, 96, 144, 192];
      const Y = 150;
      const lukD = `M192 ${Y - 18} V104 A72 56 0 0 0 48 104 V${Y - 18}`;
      linia(svg, lukD, "ob", { stroke: "var(--nr-linia)", "stroke-dasharray": "calc(var(--k) * 6px) calc(var(--k) * 6px)" });
      const powrot = rysowana(svg, lukD, g.coolL);
      const laczniki = [];
      for (let i = 0; i < 3; i++) {
        linia(svg, `M${X[i] + 20} ${Y}H${X[i + 1] - 20}`, "ob", { stroke: "var(--nr-linia)" });
        laczniki.push(rysowana(svg, `M${X[i] + 20} ${Y}H${X[i + 1] - 20}`, g.coolL));
      }
      const glify = [
        (x, y) => `M${x} ${y - 8}a8 8 0 1 1 0 16 8 8 0 0 1 0-16zM${x} ${y - 4}v4l3 2`,
        (x, y) => `M${x - 7} ${y - 5}h14M${x - 7} ${y}h10M${x - 7} ${y + 5}h12`,
        (x, y) => `M${x - 8} ${y - 6}h16v12h-16zM${x - 8} ${y - 5}l8 6 8-6`,
        (x, y) => `M${x - 6} ${y + 3}v-4a6 6 0 0 1 12 0v4l2 2h-16zM${x - 2} ${y + 8}h4`,
      ];
      const ogniwa = X.map((x, i) => {
        const gr = s("g", {}, svg);
        s("rect", { x: x - 18, y: Y - 18, width: 36, height: 36, rx: 10, fill: "var(--raised)", class: "szklo" }, gr);
        const jas = s("rect", { x: x - 18, y: Y - 18, width: 36, height: 36, rx: 10, fill: "none", class: "ob", opacity: 0 }, gr);
        jas.style.stroke = g.coolL;
        const gl = linia(gr, glify[i](x, Y), "ob", { stroke: "var(--nr-pasek-jasny)" });
        const glJ = linia(gr, glify[i](x, Y), "ob", { stroke: "var(--fg)", opacity: 0 });
        return { gr, jas, glJ, x };
      });
      const pobyt = t.S;
      const skok = t.M;
      const pk = R.punkt(svg, g, { cx: 0, cy: 0, r: 5, poswiata: 3 });
      const yp = Y - 28;
      const pkt = [[0, { x: X[0], y: yp, sx: 1, sy: 1, o: 1 }]];
      ogniwa.forEach((og, i) => {
        const tp = t.B + i * (pobyt + skok);
        k.tor(og.gr, [[tp, { s: 1 }], [tp + t.I, { s: R.skala("press") }, "standard"], [tp + t.I + t.M, { s: 1 }, "emphasized"]], { origin: `${og.x}px ${Y}px`, box: "view-box" });
        [og.jas, og.glJ].forEach((e) => k.tor(e, [[0, { o: 0 }], [tp, { o: 0 }], [tp + t.F, { o: 1 }, "enter"], [C - t.SS, { o: 1 }], [C - t.SS + t.B, { o: 0 }, "exit"]]));
        if (i < 3) {
          const od = tp + pobyt;
          pkt.push(...k.sciezka(pk.grupa, `M${X[i]} ${yp} Q ${(X[i] + X[i + 1]) / 2} ${yp - 26} ${X[i + 1]} ${yp}`, { od, czas: skok, krzywa: "standard" }));
          pkt.push([od + skok + t.I / 2, { sx: 1.3, sy: 0.72, y: yp + 1 }, "standard"], [od + skok + t.I, { sx: 1, sy: 1, y: yp }, "emphasized"]);
          k.tor(laczniki[i], [[0, { d: 1, o: 1 }], [od, { d: 1 }], [od + skok, { d: 0 }, "standard"], [C - t.SS, { o: 1 }], [C - t.SS + t.B, { o: 0 }, "exit"], [C - 1, { d: 1 }]]);
        }
      });
      const tw = t.B + 3 * (pobyt + skok) + pobyt;
      const lukP = `M192 ${yp} V104 A72 56 0 0 0 48 104 V${yp}`;
      pkt.push(...k.sciezka(pk.grupa, lukP, { od: tw, czas: t.SS + t.S, krzywa: "standard" }));
      const tl = tw + t.SS + t.S;
      pkt.push([tl + t.I / 2, { sx: 1.3, sy: 0.72, y: yp + 1 }, "standard"], [tl + t.I, { sx: 1, sy: 1, y: yp }, "emphasized"]);
      k.tor(pk.grupa, pkt);
      k.tor(powrot, [[0, { d: 1, o: 1 }], [tw, { d: 1 }], [tl, { d: 0 }, "standard"], [tl + t.S, { o: 0 }, "exit"], [C - 1, { d: 1 }], [C, { o: 1 }]]);
      k.oddech(pk.kula, { od: tl + t.S, zakres: [t.dot, 1] });
      return k;
    },
  });

  NexusRuch.NARZEDZIA = NARZEDZIA;
})();

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
