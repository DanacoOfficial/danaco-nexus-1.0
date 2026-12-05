// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-web/public/preview/tools.js
// Responsibility:   Implements tools.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
/* Narzędzia inspekcji podglądu WWW (Danaco Nexus).
 *
 * Skrypt wstrzykuje serwer podglądu do dokumentów HTML wyłącznie w trybie podglądu (nigdy na
 * stronie opublikowanej). Działa w ramce z sandbox bez allow-same-origin (pochodzenie „null”):
 * nie ma dostępu do ciasteczek ani pamięci aplikacji, a z rodzicem rozmawia tylko przez
 * postMessage.
 *
 * Protokół, wersja 1. Każdy komunikat: { ns: "nexus-inspekcja", v: 1, typ, ... }.
 *   ramka -> rodzic: gotowe, konsola{wpis}, siec{wpis}, wskazano{wezel}, wezel{id,wezel},
 *                    dostepnosc{id,naruszenia|blad}, zrzut{id,dane|blad}
 *   rodzic -> ramka: wlacz-wskazywanie, wylacz-wskazywanie, pobierz-wezel{id,selektor},
 *                    dostepnosc{id}, zrzut{id,selektor?}
 * Ramka przyjmuje polecenia tylko od window.parent; rodzic – tylko od contentWindow ramki.
 */
(function () {
  "use strict";
  var NS = "nexus-inspekcja";
  var V = 1;
  var POLECENIA = {
    "wlacz-wskazywanie": 1,
    "wylacz-wskazywanie": 1,
    "pobierz-wezel": 1,
    dostepnosc: 1,
    zrzut: 1,
  };
  if (window.__nexusInspekcja) return;
  window.__nexusInspekcja = V;

  var skrypt = document.currentScript;
  var adresSkryptu = skrypt && skrypt.src ? skrypt.src : "";

  function wyslij(komunikat) {
    komunikat.ns = NS;
    komunikat.v = V;
    try {
      window.parent.postMessage(komunikat, "*");
    } catch (e) {
      /* rodzic niedostępny */
    }
  }

  // --- konsola -----------------------------------------------------------------------------

  function tekst(wartosc) {
    if (typeof wartosc === "string") return wartosc;
    if (wartosc instanceof Error) return wartosc.stack || wartosc.name + ": " + wartosc.message;
    if (wartosc === undefined) return "undefined";
    if (typeof wartosc === "function") return "ƒ " + (wartosc.name || "");
    if (wartosc && wartosc.nodeType === 1) return "<" + wartosc.localName + ">";
    try {
      var s = JSON.stringify(wartosc);
      return s === undefined ? String(wartosc) : s;
    } catch (e) {
      try {
        return String(wartosc);
      } catch (e2) {
        return "[obiekt]";
      }
    }
  }

  function wpisKonsoli(poziom, napis, zrodlo, wiersz, kolumna) {
    var wpis = { poziom: poziom, tekst: napis, czas: Date.now() };
    if (zrodlo) wpis.zrodlo = zrodlo;
    if (typeof wiersz === "number") wpis.wiersz = wiersz;
    if (typeof kolumna === "number") wpis.kolumna = kolumna;
    wyslij({ typ: "konsola", wpis: wpis });
  }

  ["log", "info", "warn", "error", "debug"].forEach(function (poziom) {
    var oryginal = console[poziom];
    console[poziom] = function () {
      try {
        wpisKonsoli(poziom, Array.prototype.map.call(arguments, tekst).join(" "));
      } catch (e) {
        /* przechwycenie nie może psuć strony */
      }
      if (oryginal) return oryginal.apply(console, arguments);
    };
  });

  window.addEventListener("error", function (zdarzenie) {
    if (zdarzenie.target && zdarzenie.target !== window && zdarzenie.target.localName) {
      var el = zdarzenie.target;
      wpisKonsoli(
        "error",
        "Nie wczytano zasobu <" + el.localName + "> " + (el.src || el.href || ""),
      );
      return;
    }
    var tresc = zdarzenie.message || (zdarzenie.error && zdarzenie.error.message) || "Błąd skryptu";
    wpisKonsoli(
      "error",
      /^Uncaught\b/.test(tresc)
        ? tresc
        : "Uncaught " + (zdarzenie.error && zdarzenie.error.name ? zdarzenie.error.name + ": " : "") + tresc,
      zdarzenie.filename ? plikZAdresu(zdarzenie.filename) : undefined,
      zdarzenie.lineno,
      zdarzenie.colno,
    );
  }, true);

  window.addEventListener("unhandledrejection", function (zdarzenie) {
    wpisKonsoli("error", "Uncaught (in promise) " + tekst(zdarzenie.reason));
  });

  function plikZAdresu(adres) {
    try {
      var u = new URL(adres, document.baseURI);
      var nazwa = u.pathname.split("/").filter(Boolean).pop();
      return nazwa || u.href;
    } catch (e) {
      return adres;
    }
  }

  // --- sieć --------------------------------------------------------------------------------

  function wpisSieci(metoda, adres, status, czasMs, rodzaj) {
    wyslij({
      typ: "siec",
      wpis: { metoda: metoda, adres: String(adres), status: status, czasMs: Math.round(czasMs), rodzaj: rodzaj },
    });
  }

  if (typeof window.fetch === "function") {
    var fetchOryginal = window.fetch;
    window.fetch = function (wejscie, opcje) {
      var start = performance.now();
      var metoda = (opcje && opcje.method) || (wejscie && wejscie.method) || "GET";
      var adres = typeof wejscie === "string" ? wejscie : (wejscie && (wejscie.url || String(wejscie))) || "";
      var obietnica = fetchOryginal.apply(this, arguments);
      obietnica.then(
        function (odpowiedz) {
          wpisSieci(String(metoda).toUpperCase(), adres, odpowiedz.status, performance.now() - start, "fetch");
        },
        function () {
          wpisSieci(String(metoda).toUpperCase(), adres, 0, performance.now() - start, "fetch");
        },
      );
      return obietnica;
    };
  }

  if (window.XMLHttpRequest) {
    var otworz = XMLHttpRequest.prototype.open;
    var wyslijXhr = XMLHttpRequest.prototype.send;
    XMLHttpRequest.prototype.open = function (metoda, adres) {
      this.__nexus = { metoda: String(metoda).toUpperCase(), adres: adres };
      return otworz.apply(this, arguments);
    };
    XMLHttpRequest.prototype.send = function () {
      var xhr = this;
      var start = performance.now();
      xhr.addEventListener("loadend", function () {
        var opis = xhr.__nexus || { metoda: "GET", adres: "" };
        wpisSieci(opis.metoda, opis.adres, xhr.status, performance.now() - start, "xhr");
      });
      return wyslijXhr.apply(this, arguments);
    };
  }

  try {
    new PerformanceObserver(function (lista) {
      lista.getEntries().forEach(function (wpis) {
        if (wpis.initiatorType === "fetch" || wpis.initiatorType === "xmlhttprequest") return;
        if (adresSkryptu && wpis.name === adresSkryptu) return;
        var status = typeof wpis.responseStatus === "number" ? wpis.responseStatus : 200;
        wpisSieci("GET", wpis.name, status, wpis.duration, "zasob");
      });
    }).observe({ type: "resource", buffered: true });
  } catch (e) {
    /* przeglądarka bez obsługi */
  }

  // --- opis elementów ----------------------------------------------------------------------

  function ucieknij(id) {
    return window.CSS && CSS.escape ? CSS.escape(id) : String(id).replace(/[^\w-]/g, "\\$&");
  }

  function selektorElementu(el) {
    if (!el || el.nodeType !== 1) return "";
    var czesci = [];
    while (el && el.nodeType === 1 && el !== document.documentElement) {
      if (el.id && document.querySelectorAll("#" + ucieknij(el.id)).length === 1) {
        czesci.unshift("#" + ucieknij(el.id));
        return czesci.join(" > ");
      }
      var nazwa = el.localName;
      var rodzic = el.parentElement;
      if (rodzic) {
        var rodzenstwo = Array.prototype.filter.call(rodzic.children, function (d) {
          return d.localName === el.localName;
        });
        if (rodzenstwo.length > 1) nazwa += ":nth-of-type(" + (rodzenstwo.indexOf(el) + 1) + ")";
      }
      czesci.unshift(nazwa);
      el = rodzic;
    }
    czesci.unshift("html");
    return czesci.join(" > ");
  }

  function atrybuty(el) {
    var wynik = {};
    Array.prototype.forEach.call(el.attributes, function (a) {
      wynik[a.name] = a.value.length > 200 ? a.value.slice(0, 200) + "…" : a.value;
    });
    return wynik;
  }

  var STYLE = [
    "display", "position", "color", "background-color", "font-family", "font-size", "font-weight",
    "line-height", "text-align", "width", "height", "opacity", "z-index", "overflow",
  ];

  function czteryBoki(cs, przedrostek, przyrostek) {
    return ["top", "right", "bottom", "left"].map(function (bok) {
      return parseFloat(cs.getPropertyValue(przedrostek + "-" + bok + (przyrostek || ""))) || 0;
    });
  }

  function szczegoly(el, glebokosc) {
    var cs = getComputedStyle(el);
    var rect = el.getBoundingClientRect();
    var wezel = {
      selektor: selektorElementu(el),
      znacznik: el.localName,
      atrybuty: atrybuty(el),
      outerHTML: el.outerHTML.length > 6000 ? el.outerHTML.slice(0, 6000) + "…" : el.outerHTML,
      style: {},
      pudelko: {
        szerokosc: Math.round(rect.width * 10) / 10,
        wysokosc: Math.round(rect.height * 10) / 10,
        margines: czteryBoki(cs, "margin"),
        ramka: czteryBoki(cs, "border", "-width"),
        wypelnienie: czteryBoki(cs, "padding"),
      },
    };
    STYLE.forEach(function (nazwa) {
      wezel.style[nazwa] = cs.getPropertyValue(nazwa);
    });
    wezel.dzieci = uproszczoneDzieci(el, glebokosc);
    return wezel;
  }

  function uproszczoneDzieci(el, glebokosc) {
    return Array.prototype.slice.call(el.children, 0, 50).map(function (dziecko) {
      var w = {
        selektor: selektorElementu(dziecko),
        znacznik: dziecko.localName,
        atrybuty: atrybuty(dziecko),
      };
      if (glebokosc > 1) w.dzieci = uproszczoneDzieci(dziecko, glebokosc - 1);
      return w;
    });
  }

  // --- wskazywanie -------------------------------------------------------------------------

  var nakladka = null;
  var wskazywanie = false;

  function pokazObrys(el) {
    if (!nakladka) {
      nakladka = document.createElement("div");
      nakladka.setAttribute("data-nexus-inspekcja", "");
      nakladka.style.cssText =
        "position:fixed;z-index:2147483647;pointer-events:none;outline:2px solid #4f8cff;" +
        "background:rgba(79,140,255,.18);box-sizing:border-box;transition:none;margin:0;padding:0";
      document.documentElement.appendChild(nakladka);
    }
    var r = el.getBoundingClientRect();
    nakladka.style.left = r.left + "px";
    nakladka.style.top = r.top + "px";
    nakladka.style.width = r.width + "px";
    nakladka.style.height = r.height + "px";
    nakladka.style.display = "block";
  }

  function ukryjObrys() {
    if (nakladka) nakladka.style.display = "none";
  }

  function pod(zdarzenie) {
    var el = zdarzenie.target;
    return el && el.nodeType === 1 && el !== nakladka ? el : null;
  }

  function przyRuchu(zdarzenie) {
    var el = pod(zdarzenie);
    if (el) pokazObrys(el);
  }

  function przyKlikniecie(zdarzenie) {
    var el = pod(zdarzenie);
    if (!el) return;
    zdarzenie.preventDefault();
    zdarzenie.stopPropagation();
    zdarzenie.stopImmediatePropagation();
    wylaczWskazywanie();
    pokazObrys(el);
    wyslij({ typ: "wskazano", wezel: szczegoly(el, 2) });
  }

  function blokuj(zdarzenie) {
    if (wskazywanie) {
      zdarzenie.preventDefault();
      zdarzenie.stopPropagation();
    }
  }

  function wlaczWskazywanie() {
    if (wskazywanie) return;
    wskazywanie = true;
    document.addEventListener("mousemove", przyRuchu, true);
    document.addEventListener("click", przyKlikniecie, true);
    document.addEventListener("mousedown", blokuj, true);
    document.addEventListener("mouseup", blokuj, true);
    document.documentElement.style.cursor = "crosshair";
  }

  function wylaczWskazywanie() {
    wskazywanie = false;
    document.removeEventListener("mousemove", przyRuchu, true);
    document.removeEventListener("click", przyKlikniecie, true);
    document.removeEventListener("mousedown", blokuj, true);
    document.removeEventListener("mouseup", blokuj, true);
    document.documentElement.style.cursor = "";
    ukryjObrys();
  }

  // --- dostępność (axe-core na żądanie) ------------------------------------------------------

  var obietnicaAxe = null;

  function wczytajAxe() {
    if (window.axe) return Promise.resolve(window.axe);
    if (obietnicaAxe) return obietnicaAxe;
    obietnicaAxe = new Promise(function (ok, blad) {
      var s = document.createElement("script");
      s.src = adresSkryptu ? adresSkryptu.replace(/narzedzia\.js(\?.*)?$/, "axe.min.js") : "/preview/axe.min.js";
      s.onload = function () {
        window.axe ? ok(window.axe) : blad(new Error("Brak axe po wczytaniu"));
      };
      s.onerror = function () {
        obietnicaAxe = null;
        blad(new Error("Nie wczytano axe-core"));
      };
      document.head.appendChild(s);
    });
    return obietnicaAxe;
  }

  function uruchomAxe() {
    return wczytajAxe().then(function (axe) {
      return axe.run(document, { resultTypes: ["violations"] }).then(function (wynik) {
        return wynik.violations.map(function (n) {
          return {
            id: n.id,
            waznosc: n.impact || null,
            opis: n.description,
            pomoc: n.help,
            adresPomocy: n.helpUrl,
            wezly: n.nodes.map(function (w) {
              var el = null;
              try {
                el = document.querySelector(w.target[w.target.length - 1]);
              } catch (e) {
                /* selektor axe poza dokumentem */
              }
              return {
                selektor: el ? selektorElementu(el) : String(w.target.join(" ")),
                html: w.html,
                komunikat: w.failureSummary,
              };
            }),
          };
        });
      });
    });
  }

  // --- zrzut (DOM -> SVG -> canvas; bez dostępu do zewnętrznych bibliotek) -------------------

  function daneZAdresu(adres) {
    return fetch(adres)
      .then(function (o) {
        return o.blob();
      })
      .then(function (b) {
        return new Promise(function (ok, blad) {
          var r = new FileReader();
          r.onload = function () {
            ok(String(r.result));
          };
          r.onerror = blad;
          r.readAsDataURL(b);
        });
      });
  }

  function skopiujStyle(zrodlo, kopia) {
    var cs = getComputedStyle(zrodlo);
    var css = "";
    for (var i = 0; i < cs.length; i++) css += cs[i] + ":" + cs.getPropertyValue(cs[i]) + ";";
    kopia.setAttribute("style", css);
    for (var d = 0; d < zrodlo.children.length; d++) skopiujStyle(zrodlo.children[d], kopia.children[d]);
  }

  function zrzut(selektor) {
    var cel = selektor ? document.querySelector(selektor) : document.documentElement;
    if (!cel) return Promise.reject(new Error("Nie znaleziono elementu"));
    var rect = cel.getBoundingClientRect();
    var szer = Math.max(1, Math.ceil(selektor ? rect.width : window.innerWidth));
    var wys = Math.max(1, Math.ceil(selektor ? rect.height : window.innerHeight));
    var korzen = document.documentElement.cloneNode(true);
    skopiujStyle(document.documentElement, korzen);
    Array.prototype.forEach.call(korzen.querySelectorAll("script,[data-nexus-inspekcja]"), function (n) {
      n.remove();
    });
    var obrazy = Array.prototype.slice.call(korzen.querySelectorAll("img"));
    return Promise.all(
      obrazy.map(function (img) {
        var adres = img.getAttribute("src");
        if (!adres || /^data:/.test(adres)) return null;
        return daneZAdresu(img.src).then(
          function (dane) {
            img.setAttribute("src", dane);
          },
          function () {
            img.removeAttribute("src");
          },
        );
      }),
    ).then(function () {
      var przesuniecieX = selektor ? -(rect.left + window.scrollX) : 0;
      var przesuniecieY = selektor ? -(rect.top + window.scrollY) : 0;
      var kontener = new XMLSerializer().serializeToString(korzen);
      var svg =
        '<svg xmlns="http://www.w3.org/2000/svg" width="' + szer + '" height="' + wys + '">' +
        '<foreignObject width="' + document.documentElement.scrollWidth + '" height="' +
        document.documentElement.scrollHeight + '" x="' + przesuniecieX + '" y="' + przesuniecieY + '">' +
        kontener + "</foreignObject></svg>";
      return new Promise(function (ok, blad) {
        var obraz = new Image();
        obraz.onload = function () {
          var plotno = document.createElement("canvas");
          plotno.width = szer;
          plotno.height = wys;
          var ctx = plotno.getContext("2d");
          ctx.fillStyle = "#fff";
          ctx.fillRect(0, 0, szer, wys);
          ctx.drawImage(obraz, 0, 0);
          try {
            ok(plotno.toDataURL("image/png"));
          } catch (e) {
            blad(e);
          }
        };
        obraz.onerror = function () {
          blad(new Error("Nie udało się wykonać zrzutu"));
        };
        obraz.src = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(svg);
      });
    });
  }

  // --- nawigacja w obrębie podglądu ------------------------------------------------------------
  // Serwer wstrzykuje narzędzia tylko przy ?narzedzia=1, więc odsyłacze do podstron je zachowują.

  document.addEventListener(
    "click",
    function (zdarzenie) {
      var a = zdarzenie.target && zdarzenie.target.closest ? zdarzenie.target.closest("a[href]") : null;
      if (!a || wskazywanie) return;
      try {
        var u = new URL(a.getAttribute("href"), document.baseURI);
        if (u.origin !== location.origin || u.searchParams.has("narzedzia")) return;
        if (u.pathname === location.pathname && u.hash) return;
        u.searchParams.set("narzedzia", "1");
        a.setAttribute("href", u.href);
      } catch (e) {
        /* odsyłacz poza schematem http */
      }
    },
    true,
  );

  // --- polecenia od rodzica --------------------------------------------------------------------

  window.addEventListener("message", function (zdarzenie) {
    if (zdarzenie.source !== window.parent) return;
    var d = zdarzenie.data;
    if (!d || d.ns !== NS || d.v !== V || !POLECENIA[d.typ]) return;
    if (d.typ === "wlacz-wskazywanie") return wlaczWskazywanie();
    if (d.typ === "wylacz-wskazywanie") return wylaczWskazywanie();
    if (d.typ === "pobierz-wezel") {
      var el = null;
      try {
        el = document.querySelector(String(d.selektor));
      } catch (e) {
        /* niepoprawny selektor */
      }
      if (el) pokazObrys(el);
      return wyslij({ typ: "wezel", id: d.id, wezel: el ? szczegoly(el, 2) : null });
    }
    if (d.typ === "dostepnosc") {
      return uruchomAxe().then(
        function (naruszenia) {
          wyslij({ typ: "dostepnosc", id: d.id, naruszenia: naruszenia });
        },
        function (e) {
          wyslij({ typ: "dostepnosc", id: d.id, blad: String(e && e.message ? e.message : e) });
        },
      );
    }
    if (d.typ === "zrzut") {
      return zrzut(d.selektor).then(
        function (dane) {
          wyslij({ typ: "zrzut", id: d.id, dane: dane });
        },
        function (e) {
          wyslij({ typ: "zrzut", id: d.id, blad: String(e && e.message ? e.message : e) });
        },
      );
    }
  });

  wyslij({ typ: "gotowe", adres: location.href, tytul: document.title });
})();

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
