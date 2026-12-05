// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           design/brand/nexus/landing/backgrounds/seed/seed.js
// Responsibility:   Implements seed.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0
// License:          see the LICENSE file or https://www.danaco-group.pl
/*! Danaco Nexus — warstwa „ziarno” 1.0.0. Ziarno filmowe nad dowolnym elementem, bez pliku graficznego. */
(function () {
  "use strict";
  let kafel = null;

  // Opis obejmuje: kafel 160 × 160 px z szumem o rozkładzie zbliżonym do Gaussa (średnia z trzech losowań), generowany raz.
  function obrazKafla() {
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

  function mount(el, opcjeUzytkownika) {
    const opcje = Object.assign({ krycie: 0.06, tryb: "overlay", ruch: null }, opcjeUzytkownika || {});
    const warstwa = document.createElement("div");
    warstwa.className = "dn-ziarno__warstwa";
    warstwa.setAttribute("aria-hidden", "true");
    el.classList.add("dn-ziarno");
    if (opcje.ruch === false) el.classList.add("dn-ziarno--stale");
    el.style.setProperty("--dn-ziarno-obraz", `url("${obrazKafla()}")`);
    el.style.setProperty("--dn-ziarno-krycie", String(opcje.krycie));
    el.style.setProperty("--dn-ziarno-tryb", opcje.tryb);
    el.appendChild(warstwa);
    const io = new IntersectionObserver((w) => el.classList.toggle("dn-ziarno--pauza", !w[w.length - 1].isIntersecting));
    io.observe(el);
    return {
      element: el,
      zatrzymaj() { el.classList.add("dn-ziarno--stale"); },
      wznow() { el.classList.remove("dn-ziarno--stale"); },
      ustawCzas() {},
      zniszcz() {
        io.disconnect();
        warstwa.remove();
        el.classList.remove("dn-ziarno", "dn-ziarno--pauza", "dn-ziarno--stale");
        ["--dn-ziarno-obraz", "--dn-ziarno-krycie", "--dn-ziarno-tryb"].forEach((z) => el.style.removeProperty(z));
      },
    };
  }

  const rejestr = (window.DanacoTla = window.DanacoTla || {});
  rejestr.ziarno = { mount, obrazKafla, wersja: "1.0.0" };
})();

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
