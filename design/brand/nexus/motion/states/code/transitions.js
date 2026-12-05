// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           design/brand/nexus/motion/states/code/transitions.js
// Responsibility:   Implements transitions.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0
// License:          see the LICENSE file or https://www.danaco-group.pl
// Przejścia widoków: Rozmowa i Pliki i Wiedza, otwarcie podglądu pliku z elementem
// współdzielonym, szuflada na telefonie prowadzona gestem. Wymaga ruch.js.
(() => {
  const R = NexusRuch;
  const { h, czas } = R;
  const T = () => ({
    I: czas("instant"), F: czas("fast"), B: czas("base"), M: czas("moderate"),
    S: czas("slow"), SS: czas("slower"), K: R.krok(), small: R.odl("small"), medium: R.odl("medium"), press: R.skala("press"),
  });
  const ik = (d, klasa = "nr-ik") => `<svg class="${klasa}" viewBox="0 0 24 24" aria-hidden="true">${d}</svg>`;
  const IK = {
    czat: '<path d="M20 12a8 8 0 0 1-11.6 7.1L4 20l1-4.2A8 8 0 1 1 20 12z"/>',
    pliki: '<path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>',
    wiedza: '<path d="M12 7a4 4 0 0 0-4-3H4a1 1 0 0 0-1 1v11a1 1 0 0 0 1 1h5a3 3 0 0 1 3 3M12 7a4 4 0 0 1 4-3h4a1 1 0 0 1 1 1v11a1 1 0 0 1-1 1h-5a3 3 0 0 0-3 3M12 7v13"/>',
    auto: '<path d="M5 3h4a2 2 0 0 1 2 2v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2zM15 13h4a2 2 0 0 1 2 2v4a2 2 0 0 1-2 2h-4a2 2 0 0 1-2-2v-4a2 2 0 0 1 2-2zM7 11v3a3 3 0 0 0 3 3h3"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    obraz: '<rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="9" cy="10" r="2"/><path d="M21 16l-5-5-9 9"/>',
    menu: '<path d="M4 7h16M4 12h16M4 17h16"/>',
    szukaj: '<path d="M10.5 4a6.5 6.5 0 1 1 0 13 6.5 6.5 0 0 1 0-13zM15.5 15.5l5 5"/>',
    zamknij: '<path d="M7 7l10 10M17 7L7 17"/>',
  };
  const zarejestruj = (id, opis) => R.zarejestruj("przejscia", id, opis);
  function kursor(rodzic) {
    const k = h("div", { class: "nr-kursor", html: `<svg viewBox="0 0 22 22" width="22" height="22"><path d="M3 2l14 8.5-6.2 1.3L7.6 18z" fill="#fff" stroke="#0D0F17" stroke-width="1.4" stroke-linejoin="round"/></svg><span class="nr-klik"></span>` }, rodzic);
    return { el: k, klik: k.querySelector(".nr-klik") };
  }
  const klik = (k, el, t0) => k.tor(el, [[0, { o: 0, s: 0.5 }], [t0, { o: 0, s: 0.5 }], [t0 + R.czas("instant"), { o: 0.9, s: 0.8 }, "enter"], [t0 + R.czas("slow"), { o: 0, s: 1.4 }, "exit"]]);

  // Opis obejmuje: miniatury „zdjęć”: płaskie kompozycje w barwach ilustracji (bez fotografii).
  const MINIATURY = [
    "radial-gradient(circle at 70% 30%, #FF8A5B 0 9%, transparent 9.5%), linear-gradient(180deg, #292C37 0 58%, #3F4350 58%)",
    "radial-gradient(circle at 72% 32%, #F2528F 0 9%, transparent 9.5%), linear-gradient(180deg, #292C37 0 55%, #3F4350 55%)",
    "radial-gradient(circle at 30% 35%, #3BA7FF 0 8%, transparent 8.5%), linear-gradient(200deg, #191B25, #3F4350)",
    "radial-gradient(circle at 60% 40%, #7B5CFF 0 10%, transparent 10.5%), linear-gradient(180deg, #292C37 0 62%, #595D69 62%)",
    "radial-gradient(circle at 40% 45%, #FF8A5B 0 8%, transparent 8.5%), linear-gradient(160deg, #191B25, #292C37)",
    "radial-gradient(circle at 75% 25%, #3BA7FF 0 7%, transparent 7.5%), linear-gradient(180deg, #3F4350 0 40%, #292C37 40%)",
  ];
  const PLIKI = [["hel-plaza.jpg", "4,2 MB"], ["latarnia-o-zmroku.jpg", "3,8 MB"], ["jastarnia-port.jpg", "5,1 MB"], ["wydmy.jpg", "2,9 MB"], ["zachod-slonca.jpg", "3,3 MB"], ["molo.jpg", "4,6 MB"]];

  // Opis obejmuje: powłoka aplikacji 1280 × 720: pasek boczny, pasek górny, obszar treści z trzema widokami.
  function powloka(kontener, aktywny = 1) {
    const el = h("div", { class: "nr-app" }, kontener);
    const bok = h("div", { class: "nr-app-bok" }, el);
    h("div", { class: "nr-app-marka", html: '<span class="nr-app-znak"></span><span><span style="color:var(--muted)">danaco </span><b>nexus</b></span>' }, bok);
    h("div", { class: "nr-app-nowa", html: `${ik(IK.plus, "nr-ik sm")}Nowa rozmowa` }, bok);
    const nav = h("div", { class: "nr-app-nav" }, bok);
    const pod = h("i", { class: "nr-app-pod" }, nav);
    [["Rozmowy", IK.czat], ["Pliki", IK.pliki], ["Wiedza", IK.wiedza], ["Automatyzacje", IK.auto]].forEach(([n, d]) => h("div", { class: "nr-app-poz", html: `${ik(d, "nr-ik sm")}${n}` }, nav));
    h("div", { class: "nr-app-sekcja", text: "Ostatnie" }, bok);
    ["Plan wycieczki na Hel", "Bajka o smoku", "Uwagi do umowy najmu", "Sernik na 12 osób"].forEach((n) => h("div", { class: "nr-app-poz nr-app-hist", text: n }, bok));
    const gl = h("div", { class: "nr-app-glowna" }, el);
    const gora = h("div", { class: "nr-app-gora" }, gl);
    const tytuly = ["Plan wycieczki na Hel", "Pliki", "Wiedza"].map((t) => h("span", { class: "nr-app-tytul", text: t }, gora));
    const tresc = h("div", { class: "nr-app-tresc" }, gl);
    const widoki = [];
    // Rozmowa.
    {
      const w = h("div", { class: "nr-widok nr-widok-rozmowa" }, tresc);
      const cz = [
        h("div", { class: "nr-dymek-mini", text: "Ułóż plan na trzy dni na Helu — z dziećmi, bez samochodu." }, w),
        h("div", { class: "nr-app-odp", html: "<p>Proponuję spokojny plan z krótkimi przejazdami koleją i rowerem.</p><div class='nr-paski'><i style='width:92%'></i><i style='width:80%'></i><i style='width:86%'></i><i style='width:54%'></i></div>" }, w),
        h("div", { class: "nr-app-kompozytor", html: `<span>Napisz wiadomość…</span><span class="nr-app-wyslij">${ik('<path d="M12 19V5M5.5 11.5L12 5l6.5 6.5"/>', "nr-ik sm")}</span>` }, w),
      ];
      widoki.push({ w, cz });
    }
    // Pliki.
    {
      const w = h("div", { class: "nr-widok" }, tresc);
      const cz = [h("div", { class: "nr-app-naglowek", html: "<b>Pliki</b><span>Zdjęcia · Hel 2026 · 6 plików</span>" }, w)];
      const siatka = h("div", { class: "nr-app-siatka" }, w);
      const karty = PLIKI.map(([n, m], i) => {
        const k = h("div", { class: "nr-app-karta", html: `<div class="nr-app-min" style="background:${MINIATURY[i]}"></div><div class="nr-app-karta-opis"><b>${n}</b><span>${m}</span></div>` }, siatka);
        return k;
      });
      cz.push(siatka);
      widoki.push({ w, cz, karty });
    }
    // Wiedza.
    {
      const w = h("div", { class: "nr-widok" }, tresc);
      const cz = [
        h("div", { class: "nr-app-naglowek", html: "<b>Wiedza</b><span>Szukaj w dokumentach po znaczeniu</span>" }, w),
        h("div", { class: "nr-app-szukaj", html: `${ik(IK.szukaj, "nr-ik sm")}<span>Czego szukasz w swoich dokumentach?</span>` }, w),
      ];
      [["Dom", "84 dokumenty · umowy, rachunki, gwarancje"], ["Rodzina", "36 dokumentów · przepisy, listy, wspomnienia"], ["Praca", "120 dokumentów · raporty, notatki ze spotkań"]].forEach(([n, m]) =>
        cz.push(h("div", { class: "nr-app-kolekcja", html: `<span class="nr-kafel-mini">${ik(IK.wiedza, "nr-ik sm")}</span><span><b>${n}</b><i>${m}</i></span>` }, w)));
      widoki.push({ w, cz });
    }
    return { el, nav, pod, tytuly, widoki, tresc, gl };
  }

  zarejestruj("widoki", {
    nazwa: "Rozmowa ↔ Pliki ↔ Wiedza",
    opis: "Podświetlenie w pasku bocznym przesuwa się i rozciąga w ruchu; stary widok gaśnie w 140 ms, nowy wchodzi po połowie wyjścia z 6 px i kaskadą treści co 80 ms. Bez karuzeli w bok — widoki są na tym samym poziomie.",
    dlugosc: 5600,
    utworz(kontener) {
      const t = T();
      const L = 5600;
      const app = powloka(kontener);
      const k = new R.Komponent(app.el, { dlugosc: L });
      const kur = kursor(app.el);
      const Y = (i) => 124 + i * 36;
      const sekw = [[0, 1, 700], [1, 2, 2500], [2, 0, 4300]];
      // Stan początkowy: widoczna rozmowa; stary widok gaśnie, nowy wchodzi po połowie wyjścia.
      const wid = { 0: [[0, { o: 1 }]], 1: [[0, { o: 0 }]], 2: [[0, { o: 0 }]] };
      const tyt = { 0: [[0, { o: 1, y: 0 }]], 1: [[0, { o: 0, y: 0 }]], 2: [[0, { o: 0, y: 0 }]] };
      const cz = {};
      const ruchPod = [[0, { y: 0, sy: 1 }]];
      const kk = [[0, { x: 520, y: 420 }]];
      let ost = { x: 520, y: 420 };
      sekw.forEach(([z, na, T0]) => {
        wid[z].push([T0, { o: 1 }], [T0 + t.F, { o: 0 }, "exit"]);
        tyt[z].push([T0, { o: 1 }], [T0 + t.F, { o: 0 }, "exit"]);
        const od = T0 + t.F / 2;
        tyt[na].push([od, { o: 0, y: t.small }], [od + t.B, { o: 1, y: 0 }, "enter"]);
        wid[na].push([od, { o: 0 }], [od + t.S, { o: 1 }, "enter"]);
        app.widoki[na].cz.forEach((c, i) => {
          (cz[`${na}-${i}`] ??= { el: c, p: [[0, { o: 1, y: 0 }]] }).p.push([od + Math.min(i, 3) * t.K, { o: 0, y: t.small }], [od + Math.min(i, 3) * t.K + t.S, { o: 1, y: 0 }, "enter"]);
        });
        const dy = (na - 0) * 36;
        ruchPod.push([T0, { y: (z - 0) * 36, sy: 1 }], [T0 + t.M / 2, { sy: 1.3 }, "standard"], [T0 + t.M, { y: dy }, "standard"], [T0 + t.M + t.B, { sy: 1 }, "emphasized"]);
        kk.push([T0 - t.S, { ...ost }], [T0, { x: 120, y: Y(na) + 8 }, "standard"]);
        ost = { x: 120, y: Y(na) + 8 };
        klik(k, kur.klik, T0);
      });
      Object.entries(wid).forEach(([i, p]) => k.tor(app.widoki[i].w, p));
      Object.entries(tyt).forEach(([i, p]) => k.tor(app.tytuly[i], p));
      Object.values(cz).forEach(({ el, p }) => k.tor(el, p));
      k.tor(app.pod, ruchPod);
      k.tor(kur.el, kk);
      return k;
    },
  });

  // Otwarcie podglądu pliku: miniatura karty przelatuje do panelu (FLIP) po łuku —
  // oś X krzywą standard, oś Y krzywą enter; treść panelu dochodzi kaskadą po lądowaniu.
  zarejestruj("podglad-pliku", {
    nazwa: "Otwarcie podglądu pliku",
    opis: "Miniatura z karty przelatuje po łuku do panelu podglądu (FLIP: przesunięcie i skala do zera), panel wsuwa się o 16 px z prawej, treść panelu wchodzi kaskadą po wylądowaniu. Zamknięcie odwraca lot, krócej.",
    dlugosc: 4000,
    utworz(kontener) {
      const t = T();
      const L = 4000;
      const app = powloka(kontener);
      app.widoki.forEach((w, i) => (w.w.style.opacity = i === 1 ? 1 : 0));
      app.tytuly.forEach((w, i) => (w.style.opacity = i === 1 ? 1 : 0));
      app.pod.style.translate = "0 36px";
      const k = new R.Komponent(app.el, { dlugosc: L });
      const karta = app.widoki[1].karty[1];
      const panel = h("div", { class: "nr-app-panel" }, app.gl);
      const hero = h("div", { class: "nr-app-hero-miejsce" }, panel);
      const opis = [
        h("div", { class: "nr-app-panel-tytul", html: `<b>latarnia-o-zmroku.jpg</b><span class="nr-app-x">${ik(IK.zamknij, "nr-ik sm")}</span>` }, panel),
        h("div", { class: "nr-app-panel-meta", text: "3,8 MB · 4032 × 3024 px · 14 lipca 2026, 21:12" }, panel),
        h("div", { class: "nr-app-panel-akcje", html: '<span class="nr-przycisk nr-glowny">Odnów zdjęcie</span><span class="nr-przycisk">Pobierz</span>' }, panel),
        h("div", { class: "nr-paski", html: "<i style='width:90%'></i><i style='width:76%'></i><i style='width:60%'></i>" }, panel),
      ];
      // Element współdzielony: stoi w miejscu docelowym, startuje z geometrii miniatury.
      const lotX = h("div", { class: "nr-lot" }, app.el);
      const lotY = h("div", {}, lotX);
      const lotS = h("div", { class: "nr-app-min nr-lot-obraz", style: `background:${MINIATURY[1]}` }, lotY);
      const kur = kursor(app.el);
      // Opis obejmuje: geometria w układzie powłoki bez skalowania (offset*, nie getBoundingClientRect — odporne na zoom rodzica).
      const rz = (e) => {
        let x = 0;
        let y = 0;
        for (let n = e; n && n !== app.el; n = n.offsetParent) { x += n.offsetLeft; y += n.offsetTop; }
        return { x, y, w: e.offsetWidth, h: e.offsetHeight };
      };
      const zr = rz(karta.querySelector(".nr-app-min"));
      const cel = { x: 1280 - 420 + 24, y: 52 + 24, w: 372, h: 248 };
      Object.assign(lotX.style, { left: `${cel.x}px`, top: `${cel.y}px`, width: `${cel.w}px`, height: `${cel.h}px` });
      const dx = zr.x - cel.x;
      const dy = zr.y - cel.y;
      const sx = zr.w / cel.w;
      const sy = zr.h / cel.h;
      const T0 = 700;
      const Tz = 2700;
      k.tor(kur.el, [[0, { x: 700, y: 560 }], [T0 - t.S, { x: 700, y: 560 }], [T0, { x: zr.x + zr.w / 2, y: zr.y + zr.h / 2 }, "standard"],
        [Tz - t.S, { x: zr.x + zr.w / 2, y: zr.y + zr.h / 2 }], [Tz, { x: 1210, y: 52 + 24 + 248 + 34 }, "standard"]]);
      klik(k, kur.klik, T0);
      klik(k, kur.klik, Tz);
      k.tor(karta, [[0, { s: 1 }], [T0, { s: 1 }], [T0 + t.I, { s: t.press }, "standard"], [T0 + t.I + t.F, { s: 1 }, "standard"]]);
      const Tl = T0 + t.I;
      k.tor(lotX, [[0, { x: dx, o: 0 }], [Tl, { x: dx, o: 0 }], [Tl + 1, { o: 1 }], [Tl + t.S, { x: 0 }, "standard"],
        [Tz, { x: 0 }], [Tz + t.M, { x: dx }, "standard"], [Tz + t.M + 1, { o: 0 }]], { origin: "0 0" });
      k.tor(lotY, [[0, { y: dy }], [Tl, { y: dy }], [Tl + t.S, { y: 0 }, "enter"], [Tz, { y: 0 }], [Tz + t.M, { y: dy }, "exit"]]);
      k.tor(lotS, [[0, { sx, sy }], [Tl, { sx, sy }], [Tl + t.S, { s: 1 }, "standard"], [Tz, { s: 1 }], [Tz + t.M, { sx, sy }, "standard"]], { origin: "0 0" });
      k.tor(karta.querySelector(".nr-app-min"), [[0, { o: 1 }], [Tl, { o: 1 }], [Tl + 1, { o: 0 }], [Tz + t.M, { o: 0 }], [Tz + t.M + 1, { o: 1 }]]);
      k.tor(panel, [[0, { o: 0, x: t.medium }], [Tl, { o: 0, x: t.medium }], [Tl + t.M, { o: 1, x: 0 }, "enter"], [Tz + t.F, { o: 1, x: 0 }], [Tz + t.F + t.B, { o: 0, x: t.medium }, "exit"]]);
      opis.forEach((e, i) => k.tor(e, [[0, { o: 0, y: t.small }], [Tl + t.S - t.K + i * t.K, { o: 0, y: t.small }], [Tl + t.S - t.K + i * t.K + t.B, { o: 1, y: 0 }, "enter"], [Tz, { o: 1 }], [Tz + t.F, { o: 0 }, "exit"]]));
      k.tor(hero, [[0, { o: 0 }]]);
      k.tor(app.widoki[1].cz[1], [[0, { o: 1 }], [Tl, { o: 1 }], [Tl + t.M, { o: 0.55 }, "standard"], [Tz + t.F, { o: 0.55 }], [Tz + t.F + t.M, { o: 1 }, "standard"]]);
      return k;
    },
  });

  // Szuflada na telefonie: palec prowadzi 1:1, po puszczeniu sprężyna z tokenów z prędkością
  // palca; pozycje menu podążają z opóźnieniem proporcjonalnym do odległości (nakładanie ruchów).
  zarejestruj("szuflada", {
    nazwa: "Szuflada na telefonie — gest",
    opis: "Palec prowadzi szufladę 1:1, zasłona gęstnieje proporcjonalnie; po puszczeniu powyżej progu 40% sprężyna 380/34/1 dojeżdża z prędkością palca, pozycje menu dochodzą z opóźnieniem. Stuknięcie w zasłonę zamyka w moderate + exit.",
    dlugosc: 3600,
    utworz(kontener) {
      const t = T();
      const L = 3600;
      const W = 272;
      const tel = h("div", { class: "nr-telefon" }, kontener);
      const ekr = h("div", { class: "nr-telefon-ekran" }, tel);
      h("div", { class: "nr-gora", html: `<span style="display:flex;gap:10px;align-items:center">${ik(IK.menu)}Plan wycieczki na Hel</span>` }, ekr);
      h("div", { class: "nr-tresc-mini", html: '<div class="nr-dymek-mini">Ułóż plan na trzy dni na Helu.</div><div class="nr-paski"><i style="width:90%"></i><i style="width:78%"></i><i style="width:84%"></i><i style="width:60%"></i><i style="width:72%"></i><i style="width:44%"></i></div>' }, ekr);
      const zas = h("div", { class: "nr-zaslona" }, ekr);
      const szu = h("div", { class: "nr-szuflada" }, ekr);
      const pozycje = [
        h("div", { class: "nr-app-marka", html: '<span class="nr-app-znak"></span><span><span style="color:var(--muted)">danaco </span><b>nexus</b></span>' }, szu),
        h("div", { class: "nr-app-nowa", html: `${ik(IK.plus, "nr-ik sm")}Nowa rozmowa` }, szu),
        ...[["Rozmowy", IK.czat], ["Pliki", IK.pliki], ["Wiedza", IK.wiedza], ["Automatyzacje", IK.auto]].map(([n, d]) => h("div", { class: "nr-app-poz", html: `${ik(d, "nr-ik sm")}${n}` }, szu)),
        h("div", { class: "nr-app-sekcja", text: "Ostatnie" }, szu),
        ...["Plan wycieczki na Hel", "Bajka o smoku", "Sernik na 12 osób"].map((n) => h("div", { class: "nr-app-poz nr-app-hist", text: n }, szu)),
      ];
      const palec = h("div", { class: "nr-palec" }, ekr);
      const k = new R.Komponent(tel, { dlugosc: L });
      // Opis obejmuje: palec: dotyk krawędzi, przeciągnięcie z prędkością ok. Opis obejmuje: 300 px/s w końcówce, puszczenie przy 48%.
      const T0 = 400;
      const Tp = T0 + 640;
      const droga = 0.48 * W;
      const pal = [[0, { o: 0, s: 0.6, x: 8, y: 470 }], [T0 - t.F, { o: 0, s: 0.6 }], [T0, { o: 1, s: 1 }, "enter"]];
      const fPal = R.funkcjaKrzywej("cubic-bezier(0.4, 0, 0.8, 0.6)");
      const probki = [];
      for (let i = 0; i <= 20; i++) {
        const u = i / 20;
        const x = droga * fPal(u);
        probki.push([T0 + u * (Tp - T0), x]);
        pal.push([T0 + u * (Tp - T0), { x: 8 + x, y: 470 - 10 * u }, "linear"]);
      }
      const v0 = ((probki[20][1] - probki[18][1]) / (probki[20][0] - probki[18][0])) * 1000;
      pal.push([Tp + t.F, { o: 0, s: 0.8 }, "exit"]);
      const sp = R.sprezyna(droga - W, 0, v0);
      const polozenia = [[0, -W]];
      probki.forEach(([tt, x]) => polozenia.push([tt, x - W]));
      for (let ms = 16; ms <= sp.czas; ms += 16) polozenia.push([Tp + ms, sp.wartosc(ms)]);
      polozenia.push([Tp + sp.czas, 0]);
      const Tz = 2600;
      const Tzk = Tz + t.I;
      const fz = R.funkcjaKrzywej("exit");
      for (let i = 1; i <= 18; i++) polozenia.push([Tzk + (i / 18) * t.M, -W * fz(i / 18)]);
      k.tor(szu, polozenia.map(([tt, x], i) => [tt, { x }, i ? "linear" : undefined]));
      k.tor(zas, polozenia.map(([tt, x], i) => [tt, { o: 1 + x / W }, i ? "linear" : undefined]));
      pozycje.forEach((p, i) => {
        const opoz = 1 + (i / pozycje.length) * 0.35;
        k.tor(p, polozenia.map(([tt, x], j) => [tt, { x: Math.max(x * opoz - x, -60) * (x < 0 ? 1 : 0) }, j ? "linear" : undefined]));
      });
      pal.push([Tz - t.S, { o: 0, s: 0.6, x: 330, y: 420 }], [Tz - t.I, { o: 1, s: 1 }, "enter"], [Tzk + t.F, { o: 0, s: 0.8 }, "exit"]);
      k.tor(palec, pal);
      return k;
    },
  });
})();

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
