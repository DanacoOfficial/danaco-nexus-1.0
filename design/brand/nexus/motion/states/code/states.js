// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           design/brand/nexus/motion/states/code/states.js
// Responsibility:   Implements states.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0
// License:          see the LICENSE file or https://www.danaco-group.pl
// Stany aplikacji: sukces, błąd, ostrzeżenie, połączenie, synchronizacja, przesyłanie,
// upuszczanie, pusta rozmowa, brak wyników, pierwsze uruchomienie, powiadomienie,
// „Skopiowano”, przypięcie. Wymaga ruch.js; komponenty są od siebie niezależne.
(() => {
  const R = NexusRuch;
  const { s, h, czas } = R;
  const T = () => ({
    I: czas("instant"), F: czas("fast"), B: czas("base"), M: czas("moderate"),
    S: czas("slow"), SS: czas("slower"), A: czas("ambient"), K: R.krok(),
    pop: R.skala("pop"), press: R.skala("press"), wejscie: R.skala("enter"), dot: R.skala("dot-min"),
    small: R.odl("small"), medium: R.odl("medium"), nudge: R.odl("nudge"),
  });
  const ik = (d, klasa = "nr-ik", extra = "") => `<svg class="${klasa}" viewBox="0 0 24 24" aria-hidden="true" ${extra}>${d}</svg>`;
  const P = {
    plik: '<path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z"/><path d="M14 3v5h5"/>',
    wideo: '<path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8zM14 3v5h5M10 11.5v5l4-2.5z"/>',
    obraz: '<rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="9" cy="10" r="2"/><path d="M21 16l-5-5-9 9"/>',
    zamknij: '<path d="M7 7l10 10M17 7L7 17"/>',
    dzwonek: '<path d="M18 16v-5a6 6 0 0 0-12 0v5l-2 2h16zM10 21a2 2 0 0 0 4 0"/>',
    czytaj: '<path d="M3 6h10M3 11h7M3 16h5M15 9.5a3.5 3.5 0 0 1 0 5M18 7a7 7 0 0 1 0 10"/>',
    kopiuj: '<path d="M16 8V5a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h3"/>',
    kopiujPrzod: '<path d="M10 8h9a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2h-9a2 2 0 0 1-2-2v-9a2 2 0 0 1 2-2z"/>',
    pinezka: '<path d="M8 3h8M9 3v5.5L6 12v2h12v-2l-3-3.5V3M12 14v7"/>',
    szukaj: '<path d="M10.5 4a6.5 6.5 0 1 1 0 13 6.5 6.5 0 0 1 0-13zM15.5 15.5l5 5"/>',
    wyslij: '<path d="M12 19V5M5.5 11.5L12 5l6.5 6.5"/>',
    menu: '<path d="M4 7h16M4 12h16M4 17h16"/>',
    chmura: '<path d="M7 19h10.5a4.5 4.5 0 0 0 .5-8.97A6 6 0 0 0 6.34 11.1 4 4 0 0 0 7 19z"/>',
  };
  const zarejestruj = (id, opis) => R.zarejestruj("stany", id, opis);

  // Kursor demonstracyjny (nie należy do interfejsu): strzałka i pierścień kliknięcia.
  function kursor(rodzic) {
    const k = h("div", { class: "nr-kursor", html: `<svg viewBox="0 0 22 22" width="22" height="22"><path d="M3 2l14 8.5-6.2 1.3L7.6 18z" fill="#fff" stroke="#0D0F17" stroke-width="1.4" stroke-linejoin="round"/></svg><span class="nr-klik"></span>` }, rodzic);
    return { el: k, klik: k.querySelector(".nr-klik") };
  }
  const klikniecie = (k, klik, t0) => k.tor(klik, [[0, { o: 0, s: 0.5 }], [t0, { o: 0, s: 0.5 }], [t0 + R.czas("instant"), { o: 0.9, s: 0.8 }, "enter"], [t0 + R.czas("slow"), { o: 0, s: 1.4 }, "exit"]]);

  // Znaczniki stanu: kształt z ikony stanu rysuje się obrysem, wypełnienie wskakuje.
  function znacznik(kontener, o, rodzaj) {
    const t = T();
    const rozmiar = o.rozmiar ?? 20;
    const svg = R.plotno(kontener, { vb: 24, rozmiar, klasa: "nr-znacznik" });
    R.gradienty(svg);
    const kolor = { sukces: "var(--success)", blad: "var(--danger)", ostrzezenie: "var(--warning)" }[rodzaj];
    const tlo = { sukces: "var(--success-soft)", blad: "var(--danger-soft)", ostrzezenie: "var(--warning-soft)" }[rodzaj];
    const ksztalt = {
      sukces: "M12 3a9 9 0 1 1 0 18a9 9 0 1 1 0-18",
      blad: "M12 3.32H15.6L20.68 8.4V15.6L15.6 20.68H8.4L3.32 15.6V8.4L8.4 3.32Z",
      ostrzezenie: "M12 3.2c.6 0 1.2.3 1.7.8l7.4 13a2 2 0 0 1-1.7 3H4.6a2 2 0 0 1-1.7-3l7.4-13c.5-.5 1.1-.8 1.7-.8z",
    }[rodzaj];
    const L = 1000;
    const k = new R.Komponent(svg, { dlugosc: L });
    const grupa = s("g", {}, svg);
    const wyp = s("path", { d: ksztalt, fill: tlo }, grupa);
    const fala = s("path", { d: ksztalt, class: "ob" }, grupa);
    fala.style.stroke = kolor;
    const obrys = s("path", { d: ksztalt, pathLength: 1, class: "ob rys" }, grupa);
    obrys.style.stroke = kolor;
    if (rodzaj === "sukces") {
      // Kropla opada, spłaszcza się przy lądowaniu i rozlewa w tarczę; potem rysuje się ✓.
      const kropla = s("circle", { cx: 12, cy: 12, r: 2.4, fill: kolor }, grupa);
      const znak = s("path", { d: "M8 12.5l2.7 2.7L16 10", pathLength: 1, class: "ob rys" }, grupa);
      znak.style.stroke = kolor;
      const tl = t.B;
      k.tor(kropla, [[0, { o: 0, y: -10, sx: 1, sy: 1 }], [t.I, { o: 1 }, "linear"], [tl, { y: 0, sx: 0.85, sy: 1.2 }, "exit"],
        [tl + t.I, { sx: 1.35, sy: 0.7, y: 0.6 }, "standard"], [tl + t.I + t.B, { s: 4, o: 0, y: 0 }, "enter"]]);
      k.tor(wyp, [[0, { o: 0, s: t.pop }], [tl + t.I, { o: 0, s: t.pop }], [tl + t.I + t.B, { o: 1, s: 1 }, "emphasized"]]);
      k.tor(obrys, [[0, { d: 1 }], [tl + t.I, { d: 1 }], [tl + t.I + t.M, { d: 0 }, "standard"]]);
      k.tor(znak, [[0, { d: 1 }], [tl + t.I + t.F, { d: 1 }], [tl + t.I + t.F + t.M, { d: 0 }, "standard"]]);
      k.tor(fala, [[0, { o: 0, s: 1 }], [tl + t.I + t.F, { o: 0.55 }], [tl + t.I + t.F + t.S, { o: 0, s: 1.45 }, "exit"]]);
    } else {
      // Tarcza wskakuje, kształt się rysuje, kreska „!” opada z antycypacją, kropka dochodzi po niej.
      const kreska = s("path", { d: rodzaj === "blad" ? "M12 7.5v5.5" : "M12 9.5v4", class: "ob" }, grupa);
      kreska.style.stroke = kolor;
      const kropka = s("circle", { cx: 12, cy: rodzaj === "blad" ? 16.3 : 16.8, r: 1.25, fill: kolor }, grupa);
      k.tor(wyp, [[0, { o: 0, s: t.pop }], [t.B, { o: 1, s: 1 }, "emphasized"]]);
      k.tor(obrys, [[0, { d: 1 }], [t.M, { d: 0 }, "standard"]]);
      const tk = t.F;
      k.tor(kreska, [[0, { o: 0, y: -5, sy: 1 }], [tk, { o: 0, y: -6 }], [tk + t.I, { o: 1 }, "linear"], [tk + t.B, { y: 0, sy: 1.15 }, "exit"],
        [tk + t.B + t.I, { sy: 0.8 }, "standard"], [tk + t.B + t.I + t.F, { sy: 1 }, "emphasized"]], { origin: "50% 100%" });
      const td = tk + t.B + t.I;
      k.tor(kropka, [[0, { o: 0, s: t.pop }], [td, { o: 0, s: t.pop }], [td + t.B, { o: 1, s: 1 }, "emphasized"]]);
      if (rodzaj === "blad") {
        const n = t.nudge;
        const tt = td + t.B;
        k.tor(grupa, [[tt, { x: 0 }], ...[-n, n, -n, n, 0].map((x, i) => [tt + ((i + 1) * t.B) / 5, { x }, "linear"])]);
        k.tor(fala, [[0, { o: 0 }]]);
      } else {
        const tt = td + t.F;
        k.tor(fala, [[0, { o: 0, s: 1 }], [tt, { o: 0.6 }], [tt + t.SS, { o: 0, s: 1.3 }, "exit"]]);
      }
    }
    return k;
  }

  // Opis obejmuje: dymek powiadomienia ze znacznikiem stanu (Toast): wejście 16 px, emphasized.
  function toast(kontener, { tytul, opis, akcja, ikona }) {
    const t = T();
    const el = h("div", { class: "nr-toast" }, kontener);
    h("div", { class: "nr-cien" }, el);
    const slot = h("div", { style: "width:20px;height:20px;margin-top:1px;flex:none" }, el);
    const tresc = h("div", { class: "nr-toast-tresc" }, el);
    h("div", { class: "nr-toast-tytul", text: tytul }, tresc);
    if (opis) h("div", { class: "nr-toast-opis", text: opis }, tresc);
    if (akcja) h("span", { class: "nr-toast-akcja", text: akcja }, tresc);
    h("div", { class: "nr-zamknij", html: ik(P.zamknij, "nr-ik sm") }, el);
    const k = new R.Komponent(el, { dlugosc: 1300 });
    k.tor(el, [[0, { o: 0, y: t.medium }], [t.M, { o: 1, y: 0 }, "emphasized"]]);
    const zn = ikona(slot);
    zn.animacje.forEach((a) => {
      const ef = a.effect;
      ef.updateTiming({ delay: t.F, duration: ef.getTiming().duration });
    });
    k.animacje.push(...zn.animacje);
    return k;
  }

  const TOASTY = {
    sukces: { tytul: "Zdjęcie odnowione", opis: "wesele-dziadkow-1968.jpg · 4× większa rozdzielczość", akcja: "Otwórz" },
    blad: { tytul: "Nie udało się powiększyć obrazu", opis: "Za mało pamięci dla obrazu 12 000 × 16 000 px.", akcja: "Ponów z powiększeniem 2×" },
    ostrzezenie: { tytul: "3 strony są nieczytelne", opis: "Pominąć je czy poprawić skan?", akcja: "Popraw skan" },
  };
  for (const [id, nazwa, opis] of [
    ["sukces", "Sukces", "Kropla opada, spłaszcza się przy lądowaniu i rozlewa w tarczę; obrys koła i ✓ rysują się po sobie."],
    ["blad", "Błąd", "Ośmiokąt rysuje się obrysem, kreska „!” opada z antycypacją, całość wykonuje jedno drganie o 2 px."],
    ["ostrzezenie", "Ostrzeżenie", "Trójkąt rysuje się obrysem, kreska „!” opada i spłaszcza, jedna fala światła w barwie ostrzeżenia."],
  ])
    zarejestruj(id, {
      nazwa, opis, dlugosc: 1000,
      utworz: (kontener, o = {}) => (o.wariant === "toast" ? toast(kontener, { ...TOASTY[id], ikona: (slot) => znacznik(slot, { rozmiar: 20 }, id) }) : znacznik(kontener, o, id)),
    });

  // Połączenie: szary punkt pod przerywanym łukiem (Nexus niedostępny): punkt się podrywa,
  // łuk domyka się światłem Aurory. Opis obejmuje: wariant „pasek”: pasek offline pod paskiem górnym.
  function znakPolaczenia(kontener, o, t0 = 0) {
    const t = T();
    const rozmiar = o.rozmiar ?? 24;
    const svg = R.plotno(kontener, { vb: 24, rozmiar, klasa: "nr-znak-polaczenia" });
    const g = R.gradienty(svg);
    const L = o.dlugosc ?? 2800;
    const k = new R.Komponent(svg, { dlugosc: L });
    const lukD = "M6 19.5V11a6 6 0 0 1 12 0v8.5";
    const przerywany = s("path", { d: lukD, class: "ob" }, svg);
    przerywany.style.stroke = "var(--subtle)";
    przerywany.style.strokeDasharray = "calc(var(--k) * 2px) calc(var(--k) * 3px)";
    const pelny = s("path", { d: lukD, pathLength: 1, class: "ob rys" }, svg);
    pelny.style.stroke = g.coolL;
    const blask = s("circle", { cx: 12, cy: 13.5, r: 6, fill: g.blask, opacity: 0 }, svg);
    const pingi = [0, 1].map(() => { const c = s("circle", { cx: 12, cy: 13.5, r: 2.4, class: "ob-cienki" }, svg); c.style.stroke = "var(--subtle)"; return c; });
    const punkt = s("g", {}, svg);
    s("circle", { cx: 12, cy: 13.5, r: 2.4, fill: "var(--subtle)" }, punkt);
    const zywy = s("circle", { cx: 12, cy: 13.5, r: 2.4, fill: g.cool, opacity: 0 }, punkt);
    const R0 = t0 + (o.powrot ?? 1800);
    pingi.forEach((c, i) => {
      const od = t0 + 300 + i * (t.A / 2 - 200);
      k.tor(c, [[0, { o: 0, s: 1 }], [od, { o: 0.7, s: 1 }], [od + t.SS, { o: 0, s: 2.6 }, "exit"]]);
    });
    k.tor(punkt, [[0, { y: 1.5 }], [R0, { y: 1.5 }], [R0 + t.F, { y: 2.3 }, "standard"], [R0 + t.F + t.B, { y: -1.2 }, "emphasized"], [R0 + t.F + t.B + t.M, { y: 0 }, "standard"]]);
    k.tor(zywy, [[0, { o: 0 }], [R0 + t.F, { o: 0 }], [R0 + t.F + t.F, { o: 1 }, "enter"]]);
    k.tor(pelny, [[0, { d: 1 }], [R0 + t.F, { d: 1 }], [R0 + t.F + t.SS, { d: 0 }, "standard"]]);
    k.tor(przerywany, [[0, { o: 0.9 }], [R0 + t.F + t.M, { o: 0.9 }], [R0 + t.F + t.M + t.B, { o: 0 }, "exit"]]);
    k.tor(blask, [[0, { o: 0 }], [R0 + t.F + t.B, { o: 0 }], [R0 + t.F + t.B + t.M, { o: 0.9 }, "enter"], [R0 + t.F + t.B + t.M + t.S, { o: 0.45 }, "standard"]]);
    return k;
  }
  zarejestruj("polaczenie", {
    nazwa: "Offline → online",
    opis: "Szary punkt pod przerywanym łukiem ponawia próbę falą; po powrocie łączności punkt przysiada, podrywa się i nabiera światła, a łuk domyka się Aurorą.",
    dlugosc: 2800,
    utworz(kontener, o = {}) {
      if (o.wariant !== "pasek") return znakPolaczenia(kontener, o);
      const t = T();
      const L = 4600;
      const el = h("div", { class: "nr-okno-mini", style: "width:560px;height:300px" }, kontener);
      h("div", { class: "nr-gora", html: `<span>Plan wycieczki na Hel</span>` }, el);
      const pasek = h("div", { class: "nr-pasek-stanu" }, el);
      const warstwaOk = h("div", { class: "nr-pasek-ok" }, pasek);
      const slot = h("span", { style: "width:20px;height:20px;flex:none;position:relative" }, pasek);
      const t1 = h("span", { class: "nr-pasek-tekst", text: "Jesteś offline. Wiadomości wyślę po odzyskaniu połączenia." }, pasek);
      const t2 = h("span", { class: "nr-pasek-tekst", text: "Połączono ponownie · wysyłam 2 wiadomości" }, pasek);
      const tresc = h("div", { class: "nr-tresc-mini" }, el);
      tresc.innerHTML = '<div class="nr-dymek-mini">Ułóż plan na trzy dni na Helu.</div><div class="nr-paski"><i style="width:88%"></i><i style="width:72%"></i><i style="width:80%"></i><i style="width:46%"></i></div>';
      const k = new R.Komponent(el, { dlugosc: L });
      const zn = znakPolaczenia(slot, { rozmiar: 20, dlugosc: L, powrot: 1800 });
      k.animacje.push(...zn.animacje);
      const R0 = 1800 + t.F + t.B;
      k.tor(warstwaOk, [[0, { o: 0 }], [R0, { o: 0 }], [R0 + t.M, { o: 1 }, "standard"]]);
      k.tor(t1, [[0, { o: 1, y: 0 }], [R0, { o: 1 }], [R0 + t.F, { o: 0, y: -t.small }, "exit"]]);
      k.tor(t2, [[0, { o: 0, y: t.small }], [R0 + t.F, { o: 0 }], [R0 + t.F + t.B, { o: 1, y: 0 }, "enter"]]);
      const Z = R0 + 1400;
      k.tor(pasek, [[0, { o: 1, y: 0 }], [Z, { o: 1, y: 0 }], [Z + t.M, { o: 0, y: -36 }, "standard"]]);
      k.tor(tresc, [[0, { y: 0 }], [Z, { y: 0 }], [Z + t.M, { y: -36 }, "standard"]]);
      return k;
    },
  });

  // Synchronizacja chmury: cząstki wznoszą się łukiem do chmury i wracają drugim łukiem;
  // chmura „nabiera powietrza” przy każdym przyjęciu. Pętla trwa tyle, ile synchronizacja.
  function znakSynchronizacji(kontener, o) {
    const t = T();
    const rozmiar = o.rozmiar ?? 24;
    const svg = R.plotno(kontener, { vb: 24, rozmiar });
    const g = R.gradienty(svg);
    const C = t.A;
    const k = new R.Komponent(svg, { dlugosc: C, petla: true, poza: 0 });
    const chmura = s("g", {}, svg);
    s("path", { d: "M7 16.5h10.5a4.2 4.2 0 0 0 .5-8.4A5.6 5.6 0 0 0 6.7 9 3.8 3.8 0 0 0 7 16.5z", class: "ob" }, chmura);
    const tory = [["M7 23.5 Q5 18.5 10 13.5", 0], ["M14 13.5 Q19 18.5 17 23.5", C / 2]];
    tory.forEach(([d, od]) => {
      const c = s("circle", { cx: 0, cy: 0, r: 1.9, fill: g.cool }, svg);
      const sc = k.sciezka(c, d, { od, czas: t.S + t.B, krzywa: "standard" });
      k.tor(c, [[0, { o: 0 }], [od, { o: 0 }], [od + t.F, { o: 1 }, "enter"], ...sc, [od + t.S + t.B, { o: 0 }, "exit"]]);
    });
    const tp = t.S + t.B;
    k.tor(chmura, [[0, { s: 1 }], [tp - t.I, { s: 1 }], [tp, { s: 1.06 }, "standard"], [tp + t.M, { s: 1 }, "emphasized"],
      [C / 2, { s: 1 }], [C / 2 + t.I, { s: 0.96 }, "standard"], [C / 2 + t.I + t.M, { s: 1 }, "emphasized"]], { origin: "50% 100%" });
    return k;
  }
  zarejestruj("synchronizacja", {
    nazwa: "Synchronizacja chmury",
    opis: "Cząstka wznosi się łukiem do chmury, chmura nabiera powietrza; druga cząstka wraca łukiem po drugiej stronie. Bez obracających się strzałek.",
    dlugosc: 2400, petla: true,
    utworz(kontener, o = {}) {
      if (o.wariant !== "panel") return znakSynchronizacji(kontener, o);
      const el = h("div", { class: "nr-wiersz-chmury" }, kontener);
      const slot = h("span", { style: "width:24px;height:24px;flex:none;color:var(--muted)" }, el);
      h("span", { class: "nr-status", html: '<span class="nr-tekst"><span class="nr-tytul">Synchronizuję z chmurą…</span><span class="nr-szczegoly">/Zdjęcia/Hel 2026 · 2 z 3 pliki</span></span>' }, el);
      const k = znakSynchronizacji(slot, { rozmiar: 24 });
      k.korzen = el;
      return k;
    },
  });

  // Przesyłanie: postęp według rzeczywistych próbek, błysk na czole paska, strzałka w kaflu
  // podskakuje przy każdej paczce; po 100% pasek cofa się do kafla, który przyjmuje plik.
  zarejestruj("przesylanie", {
    nazwa: "Przesyłanie pliku",
    opis: "Pasek rośnie liniowo między próbkami postępu, błysk prowadzi czoło; po zakończeniu energia paska wraca łukiem do kafla, a strzałka ustępuje znacznikowi ✓.",
    dlugosc: 4200,
    utworz(kontener) {
      const t = T();
      const L = 4200;
      const el = h("div", { class: "nr-karta-przesylania" }, kontener);
      const kafel = h("div", { class: "nr-kafel-typu" }, el);
      const ok = h("div", { class: "nr-kafel-ok" }, kafel);
      const strz = h("div", { class: "nr-kafel-ikona", html: ik('<path d="M12 16V5M7.5 9.5 12 5l4.5 4.5"/>') }, kafel);
      const znOk = h("div", { class: "nr-kafel-ikona", html: ik('<path d="M5.5 12.5l4 4L18.5 7.5"/>', "nr-ik", 'style="color:var(--success)"') }, kafel);
      const kol = h("div", { class: "nr-kolumna" }, el);
      h("div", { class: "nr-nazwa", text: "wakacje-hel-2026.mp4" }, kol);
      const meta = h("div", { class: "nr-meta" }, kol);
      const tor = h("div", { class: "nr-tor" }, kol);
      const wyp = h("div", { class: "nr-wyp" }, tor);
      const cofka = h("div", { class: "nr-wyp nr-cofka" }, tor);
      const przycisk = h("div", { class: "nr-akcja-przes" }, el);
      const x = h("span", { html: ik(P.zamknij, "nr-ik sm") }, przycisk);
      const otworz = h("span", { class: "nr-otworz", text: "Otwórz" }, przycisk);
      const blysk = h("div", { class: "nr-blysk" }, el);
      const k = new R.Komponent(el, { dlugosc: L });
      const W = 268;
      const probki = [[0, 0], [300, 0], [700, 0.18], [1100, 0.24], [1500, 0.46], [1900, 0.5], [2300, 0.82], [2700, 1]];
      k.tor(wyp, probki.map(([tt, p], i) => [tt, { sx: p }, i ? "linear" : undefined]), { origin: "0% 50%" });
      const Tk = 2700;
      k.tor(wyp, [[0, { o: 1 }], [Tk, { o: 1 }], [Tk + 1, { o: 0 }]]);
      k.tor(cofka, [[0, { o: 0, sx: 1 }], [Tk, { o: 0 }], [Tk + 1, { o: 1 }], [Tk + t.I, { sx: 1 }], [Tk + t.I + t.M, { sx: 0 }, "exit"]], { origin: "0% 50%" });
      // Opis obejmuje: błysk: czoło paska, potem ta sama droga wstecz i łuk do kafla.
      const x0 = 64;
      const yb = 58;
      const bl = probki.map(([tt, p], i) => [tt, { x: x0 + p * W, y: yb }, i ? "linear" : undefined]);
      const powrot = k.sciezka(blysk, `M${x0 + W} ${yb} L${x0} ${yb} Q ${x0 - 14} ${yb - 30} 32 34`, { od: Tk + t.I, czas: t.M + t.S, krzywa: "exit" });
      k.tor(blysk, [[0, { o: 0, s: 1 }], [300, { o: 0 }], [300 + t.F, { o: 1 }, "enter"], ...bl.slice(1), ...powrot, [Tk + t.I + t.M + t.S + t.I, { o: 0, s: 1.8 }, "exit"]]);
      // Strzałka podskakuje przy każdej paczce danych (skok próbki).
      const skoki = [700, 1500, 2300];
      const ps = [[0, { y: 0 }]];
      skoki.forEach((tt) => ps.push([tt - t.F, { y: 0 }], [tt, { y: -3 }, "enter"], [tt + t.B, { y: 0 }, "standard"]));
      const tl = Tk + t.I + t.M + t.S;
      k.tor(strz, [[0, { o: 1 }], [tl, { o: 1 }], [tl + t.F, { o: 0 }, "exit"]]);
      k.tor(strz, [[0, { y: 0 }], ...ps.slice(1), [tl, { y: 0 }], [tl + t.F, { y: -10 }, "exit"]]);
      k.tor(znOk, [[0, { o: 0, s: t.pop }], [tl, { o: 0, s: t.pop }], [tl + t.B, { o: 1, s: 1 }, "emphasized"]]);
      k.tor(ok, [[0, { o: 0 }], [tl, { o: 0 }], [tl + t.M, { o: 1 }, "standard"]]);
      k.tor(kafel, [[tl, { s: 1 }], [tl + t.I, { s: 1.06 }, "standard"], [tl + t.I + t.M, { s: 1 }, "emphasized"]]);
      k.tor(x, [[0, { o: 1 }], [Tk, { o: 1 }], [Tk + t.F, { o: 0 }, "exit"]]);
      k.tor(otworz, [[0, { o: 0, x: t.small }], [tl, { o: 0 }], [tl + t.B, { o: 1, x: 0 }, "enter"]]);
      const mb = (p) => `${(48.2 * p).toFixed(1).replace(".", ",")} MB`;
      k.hak((tt) => {
        let p = 0;
        for (let i = 1; i < probki.length; i++) if (tt >= probki[i - 1][0]) p = tt >= probki[i][0] ? probki[i][1] : probki[i - 1][1] + ((probki[i][1] - probki[i - 1][1]) * (tt - probki[i - 1][0])) / (probki[i][0] - probki[i - 1][0]);
        const gotowe = tt >= tl;
        meta.classList.toggle("nr-gotowe", gotowe);
        meta.textContent = gotowe ? "Przesłano · 48,2 MB" : `${mb(p)} z 48,2 MB · ${Math.round(p * 100)}%`;
      });
      return k;
    },
  });

  // Upuszczanie pliku nad oknem: karta goni kursor z opóźnieniem i przechyłem, w polu
  // przyciągania przyspiesza do kafla, kafel ją „połyka” i odpowiada falą.
  zarejestruj("upuszczanie", {
    nazwa: "Upuszczanie pliku — przyciąganie",
    opis: "Karta-duch podąża za kursorem z opóźnieniem i przechyłem; w polu przyciągania prostuje się i przyspiesza do kafla, który rośnie, połyka kartę i odpowiada falą.",
    dlugosc: 2600,
    utworz(kontener) {
      const t = T();
      const L = 2600;
      const el = h("div", { class: "nr-okno-mini", style: "width:640px;height:400px" }, kontener);
      h("div", { class: "nr-tresc-mini", html: '<div class="nr-dymek-mini">Zrób z tych zdjęć album z wakacji.</div><div class="nr-paski"><i style="width:84%"></i><i style="width:70%"></i><i style="width:78%"></i><i style="width:40%"></i></div>' }, el);
      const nak = h("div", { class: "nr-nakladka" }, el);
      const ramkaP = h("div", { class: "nr-nakladka-ramka" }, nak);
      const ramkaC = h("div", { class: "nr-nakladka-ramka nr-ciagla" }, nak);
      const srodek = h("div", { class: "nr-nakladka-srodek" }, nak);
      const kafelG = h("div", { class: "nr-kafel-cel" }, srodek);
      const fala = h("div", { class: "nr-kafel-fala" }, kafelG);
      const kafel = h("div", { class: "nr-kafel-cel-wew", html: ik('<path d="M4 15v3a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-3M12 15V4M7.5 8.5 12 4l4.5 4.5"/>') }, kafelG);
      const tyt = h("div", { class: "nr-nakladka-tytuly" }, srodek);
      const ty1 = h("div", { class: "nr-nakladka-tytul", text: "Upuść pliki w dowolnym miejscu" }, tyt);
      const ty2 = h("div", { class: "nr-nakladka-tytul", text: "Dodaję 3 zdjęcia do rozmowy" }, tyt);
      h("div", { class: "nr-nakladka-opis", text: "Dołączymy je do bieżącej rozmowy" }, srodek);
      const karta = h("div", { class: "nr-karta-duch", html: `<span class="nr-kafel-mini">${ik(P.obraz, "nr-ik sm")}</span><span><b>hel-plaza.jpg</b><i>i 2 inne · 11,4 MB</i></span>` }, el);
      const kur = kursor(el);
      const k = new R.Komponent(el, { dlugosc: L });
      const cel = { x: 320, y: 168 };
      // Opis obejmuje: kursor: wejście z prawego dołu łukiem, wyhamowanie w polu przyciągania, kliknięcie (puszczenie).
      const drogaK = k.sciezka(kur.el, "M660 420 Q 560 250 452 262", { od: 0, czas: t.SS + t.S, krzywa: "standard" });
      const drogaK2 = k.sciezka(kur.el, "M452 262 Q 420 250 396 236", { od: t.SS + t.S, czas: t.S, krzywa: "standard" });
      k.tor(kur.el, [[0, { x: 660, y: 420 }], ...drogaK, ...drogaK2]);
      const Tu = t.SS + 2 * t.S;
      klikniecie(k, kur.klik, Tu);
      // Opis obejmuje: karta: te same punkty z opóźnieniem 80 ms i przesunięciem od kursora, przechył z prędkości.
      const dx = -30;
      const dy = -24;
      const kl = [[0, { x: 660 + dx, y: 420 + dy }]];
      drogaK.forEach(([tt, v]) => kl.push([tt + t.K, { x: v.x + dx, y: v.y + dy }, "linear"]));
      const Tm = t.SS + t.S + t.K;
      const przyc = k.sciezka(karta, `M${452 + dx} ${262 + dy} Q ${cel.x + 40} ${cel.y + 60} ${cel.x - 120} ${cel.y - 26}`, { od: Tm, czas: Tu - Tm, krzywa: "exit" });
      k.tor(karta, [...kl, ...przyc]);
      k.tor(karta, [[0, { r: -8 }], [t.SS, { r: -5 }, "standard"], [Tm, { r: -3 }, "standard"], [Tu, { r: 0 }, "standard"]]);
      k.tor(karta, [[0, { o: 0, s: 1 }], [t.F, { o: 0.96 }, "enter"], [Tm, { s: 1 }], [Tu, { s: 0.82 }, "exit"],
        [Tu + t.I, { sx: 0.9, sy: 0.7 }, "standard"], [Tu + t.I + t.F, { o: 0, s: 0.4 }, "exit"]]);
      karta.style.transformOrigin = "50% 50%";
      // Opis obejmuje: nakładka i kafel celu.
      k.tor(nak, [[0, { o: 0, s: t.wejscie }], [t.B, { o: 1, s: 1 }, "enter"], [Tu + t.S, { o: 1, s: 1 }], [Tu + t.S + t.B, { o: 0, s: t.wejscie }, "exit"]]);
      k.tor(kafelG, [[0, { o: 0, s: t.pop }], [t.B, { o: 0, s: t.pop }], [t.B + t.B, { o: 1, s: 1 }, "emphasized"], [Tm, { s: 1 }],
        [Tu, { s: 1.1 }, "standard"], [Tu + t.I, { s: 0.92 }, "standard"], [Tu + t.I + t.B, { s: 1 }, "emphasized"]]);
      k.tor(ramkaC, [[0, { o: 0 }], [Tm, { o: 0 }], [Tm + t.F, { o: 1 }, "standard"]]);
      k.tor(ramkaP, [[0, { o: 1 }], [Tm, { o: 1 }], [Tm + t.F, { o: 0 }, "standard"]]);
      k.tor(fala, [[0, { o: 0, s: 1 }], [Tu + t.I, { o: 0.7, s: 1 }], [Tu + t.I + t.S, { o: 0, s: 1.9 }, "exit"]]);
      k.tor(kafel, [[0, { o: 1 }]]);
      k.tor(ty1, [[0, { o: 1, y: 0 }], [Tu, { o: 1 }], [Tu + t.F, { o: 0, y: -t.small }, "exit"]]);
      k.tor(ty2, [[0, { o: 0, y: t.small }], [Tu + t.F / 2, { o: 0 }], [Tu + t.F / 2 + t.B, { o: 1, y: 0 }, "enter"]]);
      return k;
    },
  });

  // Opis obejmuje: ilustracje pustych stanów (księga marki, rozdz. Opis obejmuje: 6): wspólne elementy.
  function ilustracja(kontener, o, szer = 280) {
    const svg = R.plotno(kontener, { vb: 320, vbh: 240, rozmiar: o.rozmiar ?? szer, klasa: "nr-ilustracja" });
    const g = R.gradienty(svg);
    const idm = R.uid("m");
    const fade = s("radialGradient", { id: `${idm}f` }, g.defs);
    [["0", "1"], ["0.45", "0.45"], ["1", "0"]].forEach(([of, op]) => s("stop", { offset: of, "stop-color": "#fff", "stop-opacity": op }, fade));
    const maska = s("mask", { id: idm, maskContentUnits: "objectBoundingBox" }, g.defs);
    s("rect", { width: 1, height: 1, fill: `url(#${idm}f)` }, maska);
    const pol = s("radialGradient", { id: `${idm}h`, cx: "0.32", cy: "0.28", r: "0.6" }, g.defs);
    s("stop", { offset: "0", "stop-color": "#fff", "stop-opacity": "0.75" }, pol);
    s("stop", { offset: "1", "stop-color": "#fff", "stop-opacity": "0" }, pol);
    const idb = R.uid("f");
    const fb = s("filter", { id: idb, x: "-100%", y: "-100%", width: "300%", height: "300%" }, g.defs);
    s("feGaussianBlur", { stdDeviation: 7 }, fb);
    return { svg, g, maska: `url(#${idm})`, polysk: `url(#${idm}h)`, rozmycie: `url(#${idb})` };
  }
  // Kula światła (obecność AI): halo, kula w Aurorze, połysk.
  function kula(rodzic, il, { cx, cy, r }) {
    const gr = s("g", {}, rodzic);
    const halo = s("circle", { cx, cy, r: r * 1.8, fill: il.g.aurora, opacity: 0.55, filter: il.rozmycie }, gr);
    const kk = s("g", {}, gr);
    const oddech = s("g", {}, kk);
    s("circle", { cx, cy, r, fill: il.g.aurora }, oddech);
    s("circle", { cx, cy, r, fill: il.polysk }, oddech);
    return { gr, halo, kk, oddech };
  }
  function tekstPustego(kontener, { tytul, opis, akcja }) {
    const w = h("div", { class: "nr-pusty-tekst" }, kontener);
    const el = [h("div", { class: "nr-pusty-tytul", text: tytul }, w), h("div", { class: "nr-pusty-opis", text: opis }, w)];
    if (akcja) el.push(h("span", { class: "nr-przycisk", text: akcja }, w));
    return el;
  }

  // Pusta rozmowa: okno wynurza się, kula opada łukiem, spłaszcza się i odbija, potem oddycha.
  zarejestruj("pusta-rozmowa", {
    nazwa: "Pusta rozmowa",
    opis: "Okno wynurza się o 16 px, kula światła opada łukiem, spłaszcza przy lądowaniu i odbija się; paski i kompozytor wchodzą kaskadą; w spoczynku kula oddycha.",
    dlugosc: 1600,
    utworz(kontener, o = {}) {
      const t = T();
      const L = 1600;
      const w = h("div", { class: "nr-pusty" }, kontener);
      const il = ilustracja(w, o);
      const { svg, g } = il;
      const k = new R.Komponent(w, { dlugosc: L, poza: L });
      const pos = s("circle", { cx: 160, cy: 100, r: 110, fill: g.aurora, mask: il.maska, opacity: 0.42 }, svg);
      const okno = s("g", {}, svg);
      s("rect", { x: 52, y: 34, width: 216, height: 170, rx: 20, fill: g.szklo, class: "szklo" }, okno);
      s("line", { x1: 52, y1: 60, x2: 268, y2: 60, stroke: "var(--nr-krawedz)", "stroke-width": 1 }, okno);
      s("circle", { cx: 68, cy: 47, r: 3, fill: "var(--nr-linia)" }, okno);
      s("circle", { cx: 80, cy: 47, r: 3, fill: "var(--nr-linia)" }, okno);
      const p1 = s("rect", { x: 118, y: 124, width: 84, height: 6, rx: 3, fill: "var(--nr-wyrazna)" }, okno);
      const p2 = s("rect", { x: 132, y: 136, width: 56, height: 5, rx: 2.5, fill: "var(--nr-linia)" }, okno);
      const komp = s("g", {}, okno);
      s("rect", { x: 72, y: 160, width: 176, height: 28, rx: 14, fill: "none", stroke: "var(--nr-linia)", "stroke-width": 1.5 }, komp);
      s("rect", { x: 86, y: 172, width: 60, height: 4, rx: 2, fill: "var(--nr-linia)" }, komp);
      const wys = s("g", {}, okno);
      s("circle", { cx: 234, cy: 174, r: 9, fill: g.cool }, wys);
      s("path", { d: "M234 178.5V170M230.5 173.2L234 169.7L237.5 173.2", fill: "none", stroke: "#fff", "stroke-width": 1.8, "stroke-linecap": "round", "stroke-linejoin": "round" }, wys);
      const unos = s("g", {}, svg);
      const kl = kula(unos, il, { cx: 160, cy: 98, r: 11 });
      k.tor(okno, [[0, { o: 0, y: t.medium }], [t.S, { o: 1, y: 0 }, "enter"]]);
      k.tor(pos, [[0, { o: 0 }], [t.B, { o: 0 }], [t.B + t.SS, { o: 0.42 }, "standard"]]);
      const tl = t.B + t.S;
      const spad = k.sciezka(kl.gr, "M-26 -58 Q -18 -40 0 0", { od: t.B, czas: t.S, krzywa: "exit" });
      k.tor(kl.gr, [[0, { o: 0, x: -26, y: -58 }], [t.B, { o: 1 }, "enter"], ...spad, [tl + t.I, { y: 2 }, "standard"], [tl + t.I + t.B, { y: -6 }, "standard"], [tl + t.I + 2 * t.B, { y: 0 }, "emphasized"]]);
      k.tor(kl.kk, [[0, { sx: 1, sy: 1 }], [tl - t.I, { sx: 0.88, sy: 1.14 }, "exit"], [tl + t.I, { sx: 1.25, sy: 0.78 }, "standard"], [tl + t.I + t.B, { sx: 0.96, sy: 1.05 }, "standard"], [tl + t.I + 2 * t.B, { s: 1 }, "emphasized"]], { origin: "50% 100%" });
      k.tor(kl.halo, [[0, { o: 0 }], [tl, { o: 0 }], [tl + t.M, { o: 0.55 }, "enter"]]);
      const tc = tl + t.B;
      [p1, p2, komp, wys].forEach((e, i) => {
        const od = tc + Math.min(i, 3) * t.K;
        k.tor(e, [[0, { o: 0, y: t.small }], [od, { o: 0, y: t.small }], [od + t.B, { o: 1, y: 0 }, "enter"]]);
      });
      const tx = tekstPustego(w, { tytul: "Od czego zaczynamy?", opis: "Napisz, czego potrzebujesz, albo upuść plik." });
      tx.forEach((e, i) => k.tor(e, [[0, { o: 0, y: t.small }], [tc + (i + 1) * t.K, { o: 0, y: t.small }], [tc + (i + 1) * t.K + t.S, { o: 1, y: 0 }, "enter"]]));
      // Oddech w spoczynku: kula (skala) i unoszenie (przesunięcie) przesunięte w fazie; poświata.
      k.oddech(kl.oddech, { od: L, zakres: [1, 1.06] });
      k.oddech(unos, { od: L + t.A / 4, wlasnosc: "y", zakres: [0, -2] });
      k.oddech(kl.halo, { od: L, wlasnosc: "o", zakres: [0.55, 0.8] });
      k.oddech(pos, { od: L, wlasnosc: "o", zakres: [0.42, 0.52] });
      return k;
    },
  });

  // Brak wyników: lupa przeczesuje łukiem puste miejsca, „kręci głową” i zostawia kreskę.
  zarejestruj("brak-wynikow", {
    nazwa: "Brak wyników",
    opis: "Puste sloty wyników wchodzą kaskadą, lupa przeczesuje je łukiem, spokojnie „kręci głową” z malejącą amplitudą i zostawia w soczewce kreskę.",
    dlugosc: 3000,
    utworz(kontener, o = {}) {
      const t = T();
      const L = 3000;
      const w = h("div", { class: "nr-pusty" }, kontener);
      const il = ilustracja(w, o);
      const { svg, g } = il;
      const k = new R.Komponent(w, { dlugosc: L });
      const sloty = [[56, 70, 1], [90, 58, 0.65], [124, 46, 0.35]].map(([y, bw, op], i) => {
        const gr = s("g", {}, svg);
        s("rect", { x: 52, y, width: 156, height: 26, rx: 9, fill: g.szklo, stroke: "var(--nr-krawedz)", "stroke-width": 1, "stroke-dasharray": "4 4" }, gr);
        s("rect", { x: 66, y: y + 11, width: bw, height: 4, rx: 2, fill: "var(--nr-linia)" }, gr);
        k.tor(gr, [[0, { o: 0, y: t.small }], [i * t.K, { o: 0, y: t.small }], [i * t.K + t.B, { o: op, y: 0 }, "enter"], [1900, { o: op }], [1900 + t.M, { o: op * 0.6 }, "standard"]]);
        return gr;
      });
      const pos = s("circle", { cx: 214, cy: 130, r: 80, fill: g.cool, mask: il.maska, opacity: 0.39 }, svg);
      const lupa = s("g", {}, svg);
      const glowa = s("g", {}, lupa);
      glowa.appendChild(pos);
      s("circle", { cx: 214, cy: 130, r: 36, fill: g.szklo, stroke: "var(--nr-wyrazna)", "stroke-width": 3 }, glowa);
      s("path", { d: "M190 116A28 28 0 0 1 206 101", fill: "none", stroke: "#fff", "stroke-opacity": 0.35, "stroke-width": 2, "stroke-linecap": "round" }, glowa);
      s("line", { x1: 240, y1: 157, x2: 262, y2: 180, stroke: "var(--nr-wyrazna)", "stroke-width": 9, "stroke-linecap": "round" }, glowa);
      const kreska = s("line", { x1: 202, y1: 130, x2: 226, y2: 130, stroke: "var(--nr-wyrazna)", "stroke-width": 2.5, "stroke-linecap": "round" }, glowa);
      const punkcik = s("circle", { cx: 214, cy: 130, r: 3.5, fill: g.cool }, glowa);
      k.tor(lupa, [[0, { o: 0, x: 24 }], [t.K, { o: 0, x: 24 }], [t.K + t.M, { o: 1, x: 0 }, "enter"]]);
      const t0 = t.K + t.M + t.F;
      const d1 = k.sciezka(glowa, "M0 0 Q -60 -40 -130 -46", { od: t0, czas: t.SS + t.B, krzywa: "standard" });
      const d2 = k.sciezka(glowa, "M-130 -46 Q -70 -10 0 0", { od: t0 + t.SS + t.B, czas: t.SS, krzywa: "standard" });
      k.tor(glowa, [[0, { x: 0, y: 0 }], ...d1, ...d2]);
      const tg = t0 + 2 * t.SS + t.B + t.F;
      k.tor(glowa, [[0, { r: 0 }], [tg, { r: 0 }], [tg + t.B, { r: 9 }, "standard"], [tg + 2 * t.B, { r: -7 }, "standard"], [tg + 3 * t.B, { r: 3 }, "standard"], [tg + 4 * t.B, { r: 0 }, "emphasized"]], { origin: "214px 130px", box: "view-box" });
      const tk = tg + 4 * t.B;
      k.tor(punkcik, [[0, { o: 1, s: 1 }], [tk - t.B, { o: 1, s: 1 }], [tk, { o: 0, s: t.pop }, "exit"]]);
      k.tor(kreska, [[0, { o: 0, sx: 0 }], [tk - t.F, { o: 0, sx: 0 }], [tk - t.F + t.I, { o: 1 }, "linear"], [tk + t.B, { sx: 1 }, "enter"]]);
      k.tor(pos, [[0, { o: 0 }], [t.K, { o: 0 }], [t.K + t.SS, { o: 0.39 }, "standard"], [tk, { o: 0.39 }], [tk + t.S, { o: 0.2 }, "standard"]]);
      const tx = tekstPustego(w, { tytul: "Nic nie pasuje do »umowa najmu«", opis: "Spróbuj innych słów albo przeszukaj całą wiedzę.", akcja: "Szukaj wszędzie" });
      tx.forEach((e, i) => k.tor(e, [[0, { o: 0, y: t.small }], [tk + i * t.K, { o: 0, y: t.small }], [tk + i * t.K + t.S, { o: 1, y: 0 }, "enter"]]));
      return k;
    },
  });

  // Opis obejmuje: pierwsze uruchomienie: trzy kroki z animowanymi ilustracjami i wskaźnikiem strony.
  zarejestruj("pierwsze-uruchomienie", {
    nazwa: "Pierwsze uruchomienie — 3 kroki",
    opis: "Co potrafię (narzędzia wylatują łukami z kuli), Twoje dane (pliki chowają się pod dachem-łukiem), kontrola (punkt czeka przy szlabanie na zgodę). Wskaźnik strony rozciąga się w ruchu.",
    dlugosc: 8600,
    utworz(kontener, o = {}) {
      const t = T();
      const L = 8600;
      const el = h("div", { class: "nr-wdrozenie" }, kontener);
      const scena = h("div", { class: "nr-wdrozenie-scena" }, el);
      const il = ilustracja(scena, { rozmiar: 320 });
      const { svg, g } = il;
      const k = new R.Komponent(el, { dlugosc: L });
      s("circle", { cx: 160, cy: 120, r: 110, fill: g.aurora, mask: il.maska, opacity: 0.32 }, svg);
      const kroki = [0, 1, 2].map(() => s("g", {}, svg));
      const Tz = [0, 2800, 5600];
      // Krok 1: łuk-architektura, kula pod nim, cztery kafle narzędzi wylatują łukami.
      {
        const gr = kroki[0];
        s("path", { d: "M104 196V128a56 56 0 0 1 112 0v68", fill: "none", stroke: "var(--nr-wyrazna)", "stroke-width": 2.5, "stroke-linecap": "round" }, gr);
        s("line", { x1: 72, y1: 196, x2: 248, y2: 196, stroke: "var(--nr-linia)", "stroke-width": 1.5, "stroke-linecap": "round" }, gr);
        const kl = kula(gr, il, { cx: 160, cy: 150, r: 12 });
        const kafle = [[60, 60, "M-5 -4h10M-5 0h7M-5 4h9"], [260, 60, "M-6 5l4-4 3 3 2-2 3 3M3 -3a1.4 1.4 0 1 1 0 .1"], [52, 150, "M-6 -2v4M-3 -5v10M0 -3v6M3 -6v12M6 -2v4"], [268, 150, "M0 6s-5-4.5-5-8a5 5 0 0 1 10 0c0 3.5-5 8-5 8zM0 -2a1.2 1.2 0 1 1 0 .1"]];
        kafle.forEach(([x, y, d], i) => {
          const kf = s("g", {}, gr);
          s("rect", { x: x - 17, y: y - 17, width: 34, height: 34, rx: 10, fill: g.szklo, class: "szklo" }, kf);
          const gl = s("path", { d, transform: `translate(${x} ${y})`, class: "ob" }, kf);
          gl.style.stroke = g.coolL;
          const od = 500 + i * t.K * 2;
          const droga = k.sciezka(kf, `M${160 - x} ${150 - y} Q ${(160 - x) * 0.2} ${(150 - y) * 0.2 - 50} 0 0`, { od, czas: t.SS, krzywa: "standard" });
          k.tor(kf, [[0, { x: 160 - x, y: 150 - y }], ...droga]);
          k.tor(kf, [[0, { o: 0, s: 0.5 }], [od, { o: 0, s: 0.5 }], [od + t.B, { o: 1 }, "enter"], [od + t.SS, { s: 1 }, "emphasized"]]);
        });
        const pul = [[0, { s: 1 }]];
        kafle.forEach((_, i) => { const od = 500 + i * t.K * 2; pul.push([od, { s: 1.12 }, "enter"], [od + t.B, { s: 1 }, "standard"]); });
        k.tor(kl.kk, pul);
        k.tor(kl.gr, [[0, { o: 0, y: -20 }], [t.B, { o: 1, y: 0 }, "emphasized"]]);
      }
      // Krok 2: dach-łuk; pliki wsuwają się pod niego łukami, kula osiada nad nimi.
      {
        const gr = kroki[1];
        s("path", { d: "M92 200V136a68 68 0 0 1 136 0v64", fill: "none", stroke: "var(--nr-wyrazna)", "stroke-width": 2.5, "stroke-linecap": "round" }, gr);
        s("line", { x1: 60, y1: 200, x2: 260, y2: 200, stroke: "var(--nr-linia)", "stroke-width": 1.5, "stroke-linecap": "round" }, gr);
        const pliki = [[132, -110], [160, 0], [188, 110]].map(([x, z], i) => {
          const p = s("g", {}, gr);
          s("rect", { x: x - 20, y: 142, width: 40, height: 52, rx: 6, fill: g.szklo, class: "szklo" }, p);
          [[150, 22], [158, 16], [166, 26]].forEach(([y, w]) => s("rect", { x: x - 12, y, width: w, height: 4, rx: 2, fill: "var(--nr-linia)" }, p));
          const od = Tz[1] + 200 + i * t.K * 2;
          const start = x + z * 1.4;
          k.tor(p, [[0, { o: 0 }], [od, { o: 0 }], [od + t.B, { o: 1 }, "enter"]]);
          k.tor(p, [[0, { x: start - x, y: -40 }], ...k.sciezka(p, `M${start - x} -40 Q ${(start - x) * 0.3} -60 0 0`, { od, czas: t.SS, krzywa: "standard" })]);
          k.tor(p, [[0, { r: z > 0 ? 12 : z < 0 ? -12 : 0 }], [od, { r: z > 0 ? 12 : z < 0 ? -12 : 0 }], [od + t.SS, { r: 0 }, "emphasized"]]);
          return p;
        });
        const kl = kula(gr, il, { cx: 160, cy: 110, r: 11 });
        const tk = Tz[1] + 200 + 4 * t.K + t.SS;
        k.tor(kl.gr, [[0, { o: 0, y: -40 }], [tk, { o: 0, y: -40 }], [tk + t.F, { o: 1 }, "enter"], [tk + t.S, { y: 0 }, "exit"], [tk + t.S + t.I, { y: 1.5 }, "standard"], [tk + t.S + t.I + t.B, { y: 0 }, "emphasized"]]);
        k.tor(kl.kk, [[0, { s: 1 }], [tk + t.S, { sx: 1.25, sy: 0.78 }, "exit"], [tk + t.S + t.B, { s: 1 }, "emphasized"]], { origin: "50% 100%" });
      }
      // Krok 3: droga ze szlabanem — punkt dochodzi, szlaban pulsuje (czeka na zgodę), pojawia się ✓, punkt idzie dalej.
      {
        const gr = kroki[2];
        s("line", { x1: 56, y1: 150, x2: 264, y2: 150, stroke: "var(--nr-linia)", "stroke-width": 2, "stroke-linecap": "round", "stroke-dasharray": "5 6" }, gr);
        const jas = s("path", { d: "M64 150H256", pathLength: 1, class: "ob rys" }, gr);
        jas.style.stroke = g.coolL;
        [64, 256].forEach((x) => s("circle", { cx: x, cy: 150, r: 7, fill: "var(--raised)", stroke: "var(--nr-wyrazna)", "stroke-width": 2 }, gr));
        const szlaban = s("g", {}, gr);
        s("circle", { cx: 160, cy: 150, r: 22, fill: g.szklo, stroke: "var(--nr-wyrazna)", "stroke-width": 2.5 }, szlaban);
        const pauza = s("path", { d: "M155 142v16M165 142v16", fill: "none", stroke: "var(--nr-pasek-jasny)", "stroke-width": 3, "stroke-linecap": "round" }, szlaban);
        const ok = s("path", { d: "M150 150.5l6.5 6.5 13-13", pathLength: 1, class: "ob rys" }, szlaban);
        ok.style.stroke = "var(--success)";
        const puls = s("circle", { cx: 160, cy: 150, r: 22, fill: "none", stroke: g.cool, "stroke-width": 2 }, gr);
        const kl = kula(gr, il, { cx: 0, cy: 0, r: 9 });
        const t0 = Tz[2] + 300;
        const dojscie = t0 + t.SS + t.B;
        k.tor(kl.gr, [[0, { x: 64, y: 150, o: 0 }], [t0 - t.B, { o: 0 }], [t0, { o: 1 }, "enter"], [dojscie, { x: 128, y: 150 }, "standard"], [dojscie + 1100, { x: 128 }], [dojscie + 1100 + t.SS, { x: 256 }, "standard"]]);
        k.tor(jas, [[0, { d: 1 }], [t0, { d: 1 }], [dojscie, { d: 0.66 }, "standard"], [dojscie + 1100, { d: 0.66 }], [dojscie + 1100 + t.SS, { d: 0 }, "standard"]]);
        const pp = [[0, { o: 0, s: 1 }]];
        [0, 1].forEach((i) => { const od = dojscie + i * 420; pp.push([od, { o: 0.8, s: 1 }], [od + t.S, { o: 0, s: 1.5 }, "exit"]); });
        k.tor(puls, pp);
        k.tor(pauza, [[0, { o: 1 }], [dojscie + 900, { o: 1 }], [dojscie + 900 + t.F, { o: 0, s: t.pop }, "exit"]]);
        k.tor(ok, [[0, { d: 1 }], [dojscie + 900 + t.F, { d: 1 }], [dojscie + 900 + t.F + t.M, { d: 0 }, "standard"]]);
        k.tor(szlaban, [[0, { s: 1 }], [dojscie + 900, { s: 1 }], [dojscie + 900 + t.I, { s: t.press }, "standard"], [dojscie + 900 + t.I + t.M, { s: 1 }, "emphasized"]]);
      }
      // Przejścia między krokami: stara scena wychodzi w lewo (fast, exit), nowa wchodzi z prawej (slow, enter).
      kroki.forEach((gr, i) => {
        const wej = Tz[i];
        const wyj = Tz[i + 1];
        const kl = [[0, { o: i ? 0 : 1, x: i ? t.medium : 0 }]];
        if (i) kl.push([wej, { o: 0, x: t.medium }], [wej + t.S, { o: 1, x: 0 }, "enter"]);
        if (wyj) kl.push([wyj - t.F, { o: 1, x: 0 }], [wyj, { o: 0, x: -t.medium }, "exit"]);
        k.tor(gr, kl);
      });
      const TEKSTY = [
        ["Co potrafię", "Czytam dokumenty i skany, poprawiam zdjęcia, spisuję nagrania i planuję wyjazdy — w pracy i poza nią."],
        ["Twoje dane", "Pliki i rozmowy zostają na serwerze Danaco. To, co zapamiętam, zobaczysz w Ustawieniach."],
        ["Ty decydujesz", "Zanim zapiszę coś w chmurze albo usunę plik, zapytam. Pracę możesz wstrzymać w każdej chwili."],
      ];
      const teksty = h("div", { class: "nr-wdrozenie-teksty" }, el);
      TEKSTY.forEach(([ty, op], i) => {
        const b = h("div", { class: "nr-wdrozenie-blok", html: `<div class="nr-pusty-tytul">${ty}</div><div class="nr-pusty-opis">${op}</div>` }, teksty);
        const kl = [[0, { o: i ? 0 : 1, x: i ? t.medium : 0 }]];
        if (i) kl.push([Tz[i] + t.K, { o: 0, x: t.medium }], [Tz[i] + t.K + t.S, { o: 1, x: 0 }, "enter"]);
        if (Tz[i + 1]) kl.push([Tz[i + 1] - t.F, { o: 1, x: 0 }], [Tz[i + 1], { o: 0, x: -t.medium }, "exit"]);
        k.tor(b, kl);
      });
      const dol = h("div", { class: "nr-wdrozenie-dol" }, el);
      const kropki = h("div", { class: "nr-kropki", html: "<i></i><i></i><i></i>" }, dol);
      const aktywna = h("b", {}, kropki);
      const przyciski = h("div", { class: "nr-wdrozenie-przyciski", html: '<span class="nr-przycisk nr-duch">Pomiń</span>' }, dol);
      const dalej = h("span", { class: "nr-przycisk nr-glowny" }, przyciski);
      const d1 = h("span", { text: "Dalej" }, dalej);
      const d2 = h("span", { text: "Zaczynamy", style: "position:absolute" }, dalej);
      const kur = kursor(el);
      const kk = [[0, { x: 470, y: 600 }]];
      [Tz[1], Tz[2]].forEach((tz) => {
        kk.push([tz - t.SS - t.S, { x: 470, y: 600 }], [tz - t.S, { x: 380, y: 562 }, "standard"]);
        klikniecie(k, kur.klik, tz - t.S + t.F);
      });
      k.tor(kur.el, kk);
      const ak = [[0, { x: 0, sx: 1 }]];
      [Tz[1], Tz[2]].forEach((tz, i) => {
        ak.push([tz, { x: i * 16, sx: 1 }], [tz + t.M / 2, { x: i * 16 + 8, sx: 1.6 }, "standard"], [tz + t.M + t.B, { x: (i + 1) * 16, sx: 1 }, "emphasized"]);
      });
      k.tor(aktywna, ak, { origin: "50% 50%" });
      const kd = [[0, { s: 1 }]];
      [Tz[1], Tz[2]].forEach((tz) => kd.push([tz - t.S + t.F, { s: 1 }], [tz - t.S + t.F + t.I, { s: t.press }, "standard"], [tz - t.S + t.F + t.I + t.F, { s: 1 }, "standard"]));
      k.tor(dalej, kd);
      k.tor(d1, [[0, { o: 1 }], [Tz[2], { o: 1 }], [Tz[2] + t.F, { o: 0 }, "exit"]]);
      k.tor(d2, [[0, { o: 0 }], [Tz[2] + t.F, { o: 0 }], [Tz[2] + t.F + t.B, { o: 1 }, "enter"]]);
      return k;
    },
  });

  // Powiadomienie przychodzące: dymek wchodzi z dołu; po zniknięciu punkt leci łukiem do
  // dzwonka, siada jako znacznik, a dzwonek kołysze się z malejącą amplitudą.
  zarejestruj("powiadomienie", {
    nazwa: "Powiadomienie przychodzące",
    opis: "Dymek wchodzi o 16 px krzywą emphasized; po zniknięciu jego punkt leci łukiem do dzwonka, siada ze spłaszczeniem, a dzwonek kołysze się trzy razy z malejącą amplitudą.",
    dlugosc: 3400,
    utworz(kontener, o = {}) {
      const t = T();
      const L = 3400;
      const el = h("div", { class: "nr-okno-mini", style: "width:560px;height:320px" }, kontener);
      const gora = h("div", { class: "nr-gora", html: "<span>Bajka na dobranoc</span>" }, el);
      const dzw = h("span", { class: "nr-dzwonek", html: ik(P.dzwonek) }, gora);
      const znacz = h("i", { class: "nr-znacznik-dzw" }, dzw);
      h("div", { class: "nr-tresc-mini", html: '<div class="nr-paski"><i style="width:86%"></i><i style="width:74%"></i><i style="width:80%"></i><i style="width:52%"></i><i style="width:66%"></i></div>' }, el);
      const miejsce = h("div", { class: "nr-miejsce-toastu" }, el);
      const ts = h("div", { class: "nr-toast" }, miejsce);
      h("div", { class: "nr-cien" }, ts);
      const kaf = h("div", { class: "nr-kafel-ai", html: ik(P.czytaj, "nr-ik sm") }, ts);
      h("div", { class: "nr-toast-tresc", html: '<div class="nr-toast-tytul">Bajka na dobranoc gotowa</div><div class="nr-toast-opis">Smok, który bał się wody — 6 min 30 s.</div><span class="nr-toast-akcja">Odtwórz</span>' }, ts);
      h("div", { class: "nr-zamknij", html: ik(P.zamknij, "nr-ik sm") }, ts);
      const lot = h("i", { class: "nr-lecacy-punkt" }, el);
      const k = new R.Komponent(el, { dlugosc: L });
      k.tor(ts, [[0, { o: 0, y: t.medium }], [t.B, { o: 0, y: t.medium }], [t.B + t.M, { o: 1, y: 0 }, "emphasized"],
        [1800, { o: 1, y: 0 }], [1800 + t.B, { o: 0, y: t.small }, "exit"]]);
      k.tor(kaf, [[0, { o: 0, s: t.pop }], [t.B + t.K, { o: 0, s: t.pop }], [t.B + t.K + t.B, { o: 1, s: 1 }, "emphasized"]]);
      // Punkt z kafla dymka leci łukiem do dzwonka (współrzędne okna).
      const z = { x: 72, y: 250 };
      const d = { x: 519, y: 17 };
      const t0 = 1800;
      const droga = k.sciezka(lot, `M${z.x} ${z.y} Q ${z.x + 180} ${d.y - 70} ${d.x} ${d.y}`, { od: t0, czas: t.S + t.B, krzywa: "standard" });
      k.tor(lot, [[0, { o: 0, x: z.x, y: z.y, sx: 1, sy: 1 }], [t0, { o: 0 }], [t0 + t.F, { o: 1 }, "enter"], ...droga,
        [t0 + t.S + t.B + t.I, { o: 0 }, "linear"]]);
      const tl = t0 + t.S + t.B;
      k.tor(znacz, [[0, { o: 0, sx: 1, sy: 1 }], [tl, { o: 0 }], [tl + 1, { o: 1 }], [tl + t.I, { sx: 1.35, sy: 0.7 }, "standard"], [tl + t.I + t.B, { sx: 1, sy: 1 }, "emphasized"]]);
      const kl = [[0, { r: 0 }], [tl, { r: 0 }]];
      [14, -10, 6, -3, 0].forEach((r, i) => kl.push([tl + (i + 1) * t.F, { r }, "standard"]));
      k.tor(dzw.querySelector("svg"), kl, { origin: "50% 8%" });
      return k;
    },
  });

  // „Skopiowano”: przednia kartka nasuwa się na tylną, obie gasną w ✓, napis zmienia się w miejscu.
  zarejestruj("skopiowano", {
    nazwa: "Skopiowano",
    opis: "Po kliknięciu przednia kartka nasuwa się na tylną, obie zmniejszają się i gasną, a ✓ rysuje się obrysem; kopiowany fragment rozświetla się raz. Powrót po --delay-copied.",
    dlugosc: 3000,
    utworz(kontener) {
      const t = T();
      const L = 3000;
      const el = h("div", { class: "nr-blok-kodu" }, kontener);
      const pasek = h("div", { class: "nr-blok-pasek", html: "<span>bash</span>" }, el);
      const przycisk = h("span", { class: "nr-kopiuj" }, pasek);
      const ikony = h("span", { class: "nr-kopiuj-ikony" }, przycisk);
      const tyl = h("span", { class: "nr-warstwa", html: ik(P.kopiuj, "nr-ik sm") }, ikony);
      const przod = h("span", { class: "nr-warstwa", html: ik(P.kopiujPrzod, "nr-ik sm") }, ikony);
      const ok = h("span", { class: "nr-warstwa", html: ik('<path d="M5 12.5l4.5 4.5L19 7.5" pathLength="1" class="nr-rys"/>', "nr-ik sm", 'style="color:var(--success)"') }, ikony);
      const napisy = h("span", { class: "nr-kopiuj-napisy" }, przycisk);
      const n1 = h("span", { text: "Kopiuj" }, napisy);
      const n2 = h("span", { text: "Skopiowano", style: "color:var(--success)" }, napisy);
      const kod = h("div", { class: "nr-blok-tresc", html: '<div><span class="nr-kw">ffmpeg</span> -i hel-2026.mov -vf scale=1920:-2 \\</div><div>  -c:v libx264 -crf 18 hel-2026.mp4</div>' }, el);
      const swiatlo = h("div", { class: "nr-blok-swiatlo" }, kod);
      const kur = kursor(el);
      const k = new R.Komponent(el, { dlugosc: L });
      const tk = 500;
      k.tor(kur.el, [[0, { x: 360, y: 150 }], [tk - t.S, { x: 360, y: 150 }], [tk, { x: 548, y: 26 }, "standard"]]);
      klikniecie(k, kur.klik, tk);
      k.tor(przycisk, [[0, { s: 1 }], [tk, { s: 1 }], [tk + t.I, { s: t.press }, "standard"], [tk + t.I + t.F, { s: 1 }, "standard"]]);
      const tw = tk + t.I;
      const powrot = tw + R.opoznienie("copied");
      k.tor(przod, [[0, { x: 0, y: 0, o: 1, s: 1 }], [tw, { x: 0, y: 0 }], [tw + t.F, { x: -3.3, y: -3.3 }, "standard"], [tw + t.F + 40, { o: 1, s: 1 }], [tw + t.F + 40 + t.F, { o: 0, s: t.pop }, "exit"],
        [powrot, { x: 0, y: 0, s: t.pop }], [powrot + t.B, { o: 1, s: 1 }, "enter"]]);
      k.tor(tyl, [[0, { o: 1, s: 1 }], [tw + t.F + 40, { o: 1, s: 1 }], [tw + t.F + 40 + t.F, { o: 0, s: t.pop }, "exit"], [powrot, { s: t.pop }], [powrot + t.B, { o: 1, s: 1 }, "enter"]]);
      const rys = ok.querySelector("path");
      k.tor(ok, [[0, { o: 0 }], [tw + t.F + 100, { o: 0 }], [tw + t.F + 100 + t.I, { o: 1 }, "linear"], [powrot, { o: 1, s: 1 }], [powrot + t.F, { o: 0, s: t.pop }, "exit"]]);
      k.tor(rys, [[0, { d: 1 }], [tw + t.F + 100, { d: 1 }], [tw + t.F + 100 + t.B, { d: 0 }, "enter"]]);
      k.tor(n1, [[0, { o: 1, s: 1 }], [tw + 40, { o: 1, s: 1 }], [tw + 40 + t.F, { o: 0, s: 0.9 }, "exit"], [powrot + t.F, { o: 0 }], [powrot + t.F + t.B, { o: 1, s: 1 }, "enter"]]);
      k.tor(n2, [[0, { o: 0, s: 0.9 }], [tw + 100, { o: 0, s: 0.9 }], [tw + 100 + t.B, { o: 1, s: 1 }, "enter"], [powrot, { o: 1 }], [powrot + t.F, { o: 0 }, "exit"]]);
      k.tor(swiatlo, [[0, { o: 0 }], [tw, { o: 0 }], [tw + t.F, { o: 1 }, "enter"], [tw + t.F + t.S, { o: 0 }, "exit"]]);
      return k;
    },
  });

  // Przypięcie: pinezka unosi się z przechyłem (antycypacja), wbija ze spłaszczeniem,
  // a wiersz przelatuje do sekcji „Przypięte” (FLIP); pozostałe wiersze ustępują miejsca.
  zarejestruj("przypiecie", {
    nazwa: "Przypięcie",
    opis: "Pinezka unosi się z przechyłem −24°, wbija ze spłaszczeniem i drobną falą; wiersz przelatuje do sekcji „Przypięte”, pozostałe przesuwają się tą samą krzywą.",
    dlugosc: 2000,
    utworz(kontener) {
      const t = T();
      const L = 2000;
      const el = h("div", { class: "nr-lista-boczna" }, kontener);
      const nazwy = ["Plan wycieczki na Hel", "Bajka o smoku, który bał się wody", "Uwagi do umowy najmu", "Sernik na 12 osób"];
      const Y = { naglowek: 0, wiersz: 36, odstep: 8, sekcja: 28 };
      const nPrzyp = h("div", { class: "nr-sekcja", text: "Przypięte", style: "top:0" }, el);
      const nOst = h("div", { class: "nr-sekcja", text: "Ostatnie", style: "top:0" }, el);
      const wiersze = nazwy.map((n, i) => h("div", { class: "nr-wiersz", html: `<span class="nr-wiersz-nazwa">${n}</span>`, style: `top:${Y.sekcja + i * Y.wiersz}px` }, el));
      const cel = 2;
      const w = wiersze[cel];
      const pod = h("i", { class: "nr-wiersz-pod" }, w);
      w.insertBefore(pod, w.firstChild);
      const btn = h("span", { class: "nr-pin" }, w);
      const tloBtn = h("i", { class: "nr-pin-tlo" }, btn);
      const pin = h("span", { class: "nr-pin-ik", html: ik(P.pinezka, "nr-ik sm") }, btn);
      const fala = h("i", { class: "nr-pin-fala" }, btn);
      const kur = kursor(el);
      const k = new R.Komponent(el, { dlugosc: L });
      const tk = 400;
      k.tor(kur.el, [[0, { x: 150, y: 150 }], [tk - t.S, { x: 150, y: 150 }], [tk, { x: 246, y: 116 }, "standard"]]);
      klikniecie(k, kur.klik, tk);
      k.tor(pod, [[0, { o: 0 }], [tk - t.S, { o: 0 }], [tk - t.S + t.I, { o: 1 }, "linear"]]);
      k.tor(btn, [[0, { o: 0 }], [tk - t.S, { o: 0 }], [tk - t.S + t.F, { o: 1 }, "standard"]]);
      const tp = tk + t.I;
      k.tor(pin, [[0, { r: 0, y: 0, sx: 1, sy: 1 }], [tp, { r: 0, y: 0 }], [tp + t.F, { r: -24, y: -3 }, "standard"], [tp + t.F + t.B, { r: 0, y: 0.5 }, "exit"],
        [tp + t.F + t.B + t.I / 2, { sx: 1.12, sy: 0.84 }, "standard"], [tp + t.F + t.B + t.I + t.F, { s: 1, y: 0 }, "emphasized"]], { origin: "50% 100%" });
      pin.style.color = "var(--muted)";
      const ta = tp + t.F + t.B;
      k.tor(tloBtn, [[0, { o: 0 }], [ta, { o: 0 }], [ta + t.F, { o: 1 }, "standard"]]);
      k.tor(fala, [[0, { o: 0, s: 0.5 }], [ta, { o: 0.7, s: 0.5 }], [ta + t.S, { o: 0, s: 1.6 }, "exit"]]);
      k.hak((tt) => { pin.style.color = tt >= ta ? "var(--accent)" : "var(--muted)"; });
      // Opis obejmuje: zmiana układu (FLIP): wiersz do sekcji „Przypięte”, reszta pod nagłówkiem „Ostatnie”.
      const tf = ta + t.S;
      const nowy = [Y.sekcja + Y.wiersz + Y.odstep + Y.sekcja, Y.sekcja + Y.wiersz + Y.odstep + Y.sekcja + Y.wiersz, Y.sekcja, Y.sekcja + Y.wiersz + Y.odstep + Y.sekcja + 2 * Y.wiersz];
      wiersze.forEach((wi, i) => {
        const dy = nowy[i] - (Y.sekcja + i * Y.wiersz);
        const od = i === cel ? tf : tf + t.K / 2;
        k.tor(wi, [[0, { y: 0 }], [od, { y: 0 }], [od + t.M, { y: dy }, "standard"]]);
        if (i === cel) k.tor(wi, [[0, { s: 1 }], [od, { s: 1 }], [od + t.M / 2, { s: 1.02 }, "standard"], [od + t.M, { s: 1 }, "standard"]]);
      });
      k.tor(nOst, [[0, { y: 0 }], [tf + t.K / 2, { y: 0 }], [tf + t.K / 2 + t.M, { y: Y.sekcja + Y.wiersz + Y.odstep }, "standard"]]);
      k.tor(nPrzyp, [[0, { o: 0, y: -t.small }], [tf + t.M / 2, { o: 0, y: -t.small }], [tf + t.M / 2 + t.B, { o: 1, y: 0 }, "enter"]]);
      k.tor(kur.el, [[0, { o: 1 }], [tf, { o: 1 }], [tf + t.F, { o: 0 }, "exit"]]);
      return k;
    },
  });
})();

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
