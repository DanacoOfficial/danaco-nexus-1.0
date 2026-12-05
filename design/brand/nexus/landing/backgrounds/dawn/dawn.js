// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           design/brand/nexus/landing/backgrounds/dawn/dawn.js
// Responsibility:   Implements dawn.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
/*! Danaco Nexus — separator „świt” 1.0.0. Przejście między sekcjami: niebo od koloru sekcji wyższej
    do koloru niższej, ciepła poświata wschodząca przy przewijaniu, linia horyzontu i ziarno. */
(function () {
  "use strict";
  let kafel = null;
  function obrazKafla() {
    if (window.DanacoTla && window.DanacoTla.ziarno) return window.DanacoTla.ziarno.obrazKafla();
    if (kafel) return kafel;
    const bok = 160;
    const c = document.createElement("canvas");
    c.width = c.height = bok;
    const ctx = c.getContext("2d");
    const obraz = ctx.createImageData(bok, bok);
    let s = 20260919;
    const los = () => (s = (s * 16807) % 2147483647) / 2147483647;
    for (let i = 0; i < obraz.data.length; i += 4) {
      const v = Math.round(((los() + los() + los()) / 3) * 255);
      obraz.data[i] = obraz.data[i + 1] = obraz.data[i + 2] = v;
      obraz.data[i + 3] = 255;
    }
    ctx.putImageData(obraz, 0, 0);
    kafel = c.toDataURL("image/png");
    return kafel;
  }

  const oscrollu = typeof CSS !== "undefined" && CSS.supports && CSS.supports("animation-timeline: view()");

  function mount(el, opcjeUzytkownika) {
    const opcje = Object.assign(
      { od: null, do: null, barwa: "cieply", ziarno: true, sterowanie: "auto", postep: null },
      opcjeUzytkownika || {},
    );
    el.classList.add("dn-swit", `dn-swit--${opcje.barwa}`);
    if (opcje.od) el.style.setProperty("--dn-swit-od", opcje.od);
    if (opcje.do) el.style.setProperty("--dn-swit-do", opcje.do);
    const warstwa = (nazwa, rodzic) => {
      const w = document.createElement("div");
      w.className = `dn-swit__${nazwa}`;
      w.setAttribute("aria-hidden", "true");
      rodzic.appendChild(w);
      return w;
    };
    const niebo = warstwa("niebo", el);
    const scena = warstwa("scena", el);
    warstwa("mgla", scena);
    warstwa("slonce", warstwa("nad", scena));
    warstwa("horyzont", scena);
    const warstwy = [niebo, scena];
    if (opcje.ziarno) {
      const z = document.createElement("div");
      z.className = "dn-swit__ziarno";
      z.setAttribute("aria-hidden", "true");
      el.style.setProperty("--dn-ziarno-obraz", `url("${obrazKafla()}")`);
      el.appendChild(z);
      warstwy.push(z);
    }

    // Sterowanie: animacja CSS na osi przewijania (animation-timeline: view()), a gdy przeglądarka
    // jej nie zna — skrypt przewija tę samą animację przez ujemne animation-delay.
    const reczne = opcje.postep !== null || opcje.sterowanie === "js" || !oscrollu;
    el.classList.toggle("dn-swit--js", reczne);
    let raf = 0;
    let io = null;
    const ustawPostep = (p) => el.style.setProperty("--dn-swit-p", Math.min(1, Math.max(0, p)).toFixed(4));
    const policz = () => {
      raf = 0;
      const r = el.getBoundingClientRect();
      const vh = window.innerHeight || 1;
      ustawPostep((vh - r.top) / (vh + r.height));
    };
    const naPrzewiniecie = () => { if (!raf) raf = requestAnimationFrame(policz); };
    if (opcje.postep !== null) ustawPostep(opcje.postep);
    else if (reczne) {
      io = new IntersectionObserver((w) => {
        if (w[w.length - 1].isIntersecting) {
          window.addEventListener("scroll", naPrzewiniecie, { passive: true });
          policz();
        } else window.removeEventListener("scroll", naPrzewiniecie);
      });
      io.observe(el);
    }
    return {
      element: el,
      obsluguje: true,
      ustawPostep,
      ustawCzas(s) {
        el.classList.add("dn-swit--czas");
        el.style.setProperty("--dn-swit-t", String(s));
        ustawPostep(0.5 - 0.5 * Math.cos((s / 10) * Math.PI * 2));
      },
      zatrzymaj() {},
      wznow() {},
      zniszcz() {
        if (io) io.disconnect();
        window.removeEventListener("scroll", naPrzewiniecie);
        if (raf) cancelAnimationFrame(raf);
        warstwy.forEach((w) => w.remove());
        el.classList.remove("dn-swit", `dn-swit--${opcje.barwa}`, "dn-swit--js");
      },
    };
  }

  const rejestr = (window.DanacoTla = window.DanacoTla || {});
  rejestr.swit = { mount, wersja: "1.0.0" };
})();

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
