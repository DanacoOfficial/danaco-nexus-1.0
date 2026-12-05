// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           design/brand/nexus/landing/backgrounds/arc/arc.js
// Responsibility:   Implements arc.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0
// License:          see the LICENSE file or https://www.danaco-group.pl
/*! Danaco Nexus — tło „luk” 1.0.0. Plik zbudowany: sources/core.js + sources/arc.js. */
(function () {
"use strict";
// Opis obejmuje: rdzeń teł WebGL 2 Danaco Nexus. Wspólny dla aurora, luk, konstelacja i noc; skrypt budowy
// (narzedzia/zbuduj.mjs) dokleja go do każdego tła, więc każde tło to jeden samodzielny plik JS.

const DN_KOLORY = {
  apricot: ["--color-brand-apricot", "#FF8A5B"],
  rose: ["--color-brand-rose", "#F2528F"],
  iris: ["--color-brand-iris", "#7B5CFF"],
  sky: ["--color-brand-sky", "#3BA7FF"],
  tlo: ["--color-neutral-950", "#0D0F17"],
  tlo2: ["--color-neutral-900", "#191B25"],
  linia: ["--color-neutral-800", "#292C37"],
};

function dnHex(hex) {
  const h = hex.replace("#", "").trim();
  const pelny = h.length === 3 ? h.split("").map((z) => z + z).join("") : h.slice(0, 6);
  const n = parseInt(pelny, 16);
  return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
}

// Kolory czytane z tokens.css, gdy strona go ładuje; w przeciwnym razie wartości tokenów wpisane wyżej.
function dnKolory() {
  const styl = getComputedStyle(document.documentElement);
  const wynik = {};
  for (const [klucz, [zmienna, zapas]] of Object.entries(DN_KOLORY)) {
    const wartosc = styl.getPropertyValue(zmienna).trim();
    wynik[klucz] = dnHex(/^#[0-9a-f]{3,8}$/i.test(wartosc) ? wartosc : zapas);
  }
  return wynik;
}

function dnJakosc(opcja) {
  if (opcja === "wysoka" || opcja === "niska") return opcja;
  const mm = (q) => matchMedia(q).matches;
  const slabe =
    mm("(pointer: coarse)") ||
    Math.min(screen.width, screen.height) < 768 ||
    (navigator.hardwareConcurrency || 8) <= 4 ||
    (navigator.connection && navigator.connection.saveData);
  return slabe ? "niska" : "wysoka";
}

const DN_VS_TROJKAT = `#version 300 es
out vec2 vUv;
void main() {
  vec2 p = vec2(float((gl_VertexID << 1) & 2), float(gl_VertexID & 2)) * 2.0 - 1.0;
  vUv = p * 0.5 + 0.5;
  gl_Position = vec4(p, 0.0, 1.0);
}`;

// Opis obejmuje: wspólny początek shaderów scen: mundury standardowe, szum simpleksowy 3D, gradient Aurora.
const DN_GLSL = `#version 300 es
precision highp float;
in vec2 vUv;
out vec4 fragColor;
uniform vec2 uRozdz;
uniform float uT;
uniform vec2 uKursor;
uniform float uKursorSila;
uniform float uPrzew;
uniform float uInt;
uniform vec3 uApricot, uRose, uIris, uSky, uTlo, uTlo2, uLinia;
#ifndef OKTAWY
#define OKTAWY 4
#endif
vec3 lin(vec3 c) { return pow(c, vec3(2.2)); }
vec3 srgb(vec3 c) { return pow(max(c, 0.0), vec3(1.0 / 2.2)); }
vec3 tonuj(vec3 c) { return 1.0 - exp(-c); }
// Gradient Aurora jak w tokenie color.brand.aurora: przystanki 0 / 0,38 / 0,72 / 1, mieszanie w sRGB.
vec3 aurora(float x) {
  x = clamp(x, 0.0, 1.0);
  vec3 c = x < 0.38 ? mix(uApricot, uRose, x / 0.38)
         : x < 0.72 ? mix(uRose, uIris, (x - 0.38) / 0.34)
         : mix(uIris, uSky, (x - 0.72) / 0.28);
  return lin(c);
}
vec3 chlodny(float x) { return lin(mix(uIris, uSky, clamp(x, 0.0, 1.0))); }
float skrot(vec2 p) { vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
// Szum simpleksowy 3D: Ian McEwan, Stefan Gustavson (Ashima Arts), licencja MIT.
vec4 dnPerm(vec4 x) { return mod(((x * 34.0) + 10.0) * x, 289.0); }
float szum(vec3 v) {
  const vec2 C = vec2(1.0 / 6.0, 1.0 / 3.0);
  vec3 i = floor(v + dot(v, C.yyy));
  vec3 x0 = v - i + dot(i, C.xxx);
  vec3 g = step(x0.yzx, x0.xyz);
  vec3 l = 1.0 - g;
  vec3 i1 = min(g.xyz, l.zxy);
  vec3 i2 = max(g.xyz, l.zxy);
  vec3 x1 = x0 - i1 + C.xxx;
  vec3 x2 = x0 - i2 + C.yyy;
  vec3 x3 = x0 - 0.5;
  i = mod(i, 289.0);
  vec4 p = dnPerm(dnPerm(dnPerm(i.z + vec4(0.0, i1.z, i2.z, 1.0)) + i.y + vec4(0.0, i1.y, i2.y, 1.0)) + i.x + vec4(0.0, i1.x, i2.x, 1.0));
  vec4 j = p - 49.0 * floor(p / 49.0);
  vec4 x_ = floor(j / 7.0);
  vec4 y_ = floor(j - 7.0 * x_);
  vec4 x = (x_ * 2.0 + 0.5) / 7.0 - 1.0;
  vec4 y = (y_ * 2.0 + 0.5) / 7.0 - 1.0;
  vec4 h = 1.0 - abs(x) - abs(y);
  vec4 b0 = vec4(x.xy, y.xy);
  vec4 b1 = vec4(x.zw, y.zw);
  vec4 s0 = floor(b0) * 2.0 + 1.0;
  vec4 s1 = floor(b1) * 2.0 + 1.0;
  vec4 sh = -step(h, vec4(0.0));
  vec4 a0 = b0.xzyw + s0.xzyw * sh.xxyy;
  vec4 a1 = b1.xzyw + s1.xzyw * sh.zzww;
  vec3 g0 = vec3(a0.xy, h.x);
  vec3 g1 = vec3(a0.zw, h.y);
  vec3 g2 = vec3(a1.xy, h.z);
  vec3 g3 = vec3(a1.zw, h.w);
  vec4 n = inversesqrt(vec4(dot(g0, g0), dot(g1, g1), dot(g2, g2), dot(g3, g3)));
  g0 *= n.x; g1 *= n.y; g2 *= n.z; g3 *= n.w;
  vec4 m = max(0.5 - vec4(dot(x0, x0), dot(x1, x1), dot(x2, x2), dot(x3, x3)), 0.0);
  m = m * m;
  return 105.0 * dot(m * m, vec4(dot(g0, x0), dot(g1, x1), dot(g2, x2), dot(g3, x3)));
}
float fbm(vec3 p) {
  float s = 0.0, a = 0.5;
  for (int i = 0; i < OKTAWY; i++) { s += a * szum(p); p = p * 2.03 + vec3(1.7, 9.2, 3.1); a *= 0.5; }
  return s;
}
`;

// Opis obejmuje: złożenie: powiększenie sceny z niskiej rozdzielczości, ziarno filmowe 24 kl./s i dithering.
const DN_FS_ZLOZENIE = `#version 300 es
precision highp float;
in vec2 vUv;
out vec4 fragColor;
uniform sampler2D uScena;
uniform float uZiarno;
uniform float uKlatka;
float h(vec3 p) { p = fract(p * vec3(0.1031, 0.1030, 0.0973)); p += dot(p, p.yxz + 33.33); return fract((p.x + p.y) * p.z); }
void main() {
  vec3 c = texture(uScena, vUv).rgb;
  vec2 f = floor(gl_FragCoord.xy);
  float g = h(vec3(f, uKlatka)) + h(vec3(f + 71.0, uKlatka + 3.0)) - 1.0;
  c += g * uZiarno * (0.25 + c);
  c += (h(vec3(f + 13.0, uKlatka + 7.0)) - 0.5) / 255.0;
  fragColor = vec4(c, 1.0);
}`;

function dnShader(gl, typ, zrodlo) {
  const s = gl.createShader(typ);
  gl.shaderSource(s, zrodlo);
  gl.compileShader(s);
  if (!gl.getShaderParameter(s, gl.COMPILE_STATUS) && !gl.isContextLost()) {
    throw new Error("Danaco tło: błąd shadera\n" + gl.getShaderInfoLog(s));
  }
  return s;
}

function dnProgram(gl, vs, fs, definy = {}) {
  const naglowek = Object.entries(definy).map(([k, v]) => `#define ${k} ${v}`).join("\n");
  const wstaw = (src) => src.replace(/^(#version 300 es\n)/, `$1${naglowek}\n`);
  const p = gl.createProgram();
  gl.attachShader(p, dnShader(gl, gl.VERTEX_SHADER, wstaw(vs)));
  gl.attachShader(p, dnShader(gl, gl.FRAGMENT_SHADER, wstaw(fs)));
  gl.linkProgram(p);
  if (!gl.getProgramParameter(p, gl.LINK_STATUS) && !gl.isContextLost()) {
    throw new Error("Danaco tło: błąd łączenia programu\n" + gl.getProgramInfoLog(p));
  }
  const mundury = {};
  const liczba = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS);
  for (let i = 0; i < liczba; i++) {
    const info = gl.getActiveUniform(p, i);
    mundury[info.name.replace(/\[0\]$/, "")] = gl.getUniformLocation(p, info.name);
  }
  return { p, u: mundury };
}

// Opis obejmuje: mount wspólny dla wszystkich teł WebGL. Definicja tła dostarcza shader sceny, profile jakości
// i opcjonalną nakładkę rysowaną w pełnej rozdzielczości (cząstki, kafle, gwiazdy).
function dnZamontuj(el, opcjeUzytkownika, def) {
  const opcje = Object.assign(
    {
      jakosc: "auto",
      intensywnosc: 1,
      kursor: true,
      przewijanie: true,
      ziarno: null,
      adaptacja: true,
      pomiar: false,
      czas: null,
      ruch: null,
      tempo: 1,
      dprMax: null,
      skalaSceny: null,
      zachowajBufor: false,
      poStarcie: null,
    },
    def.opcje || {},
    opcjeUzytkownika || {},
  );
  const klasa = "dn-tlo-" + def.nazwa;
  el.classList.add("dn-tlo", klasa);

  const jakosc = dnJakosc(opcje.jakosc);
  const profil = Object.assign({}, def.profile[jakosc]);
  let skalaSceny = opcje.skalaSceny || profil.skalaSceny;
  let dprMax = opcje.dprMax || profil.dprMax;
  const ziarno = opcje.ziarno ?? profil.ziarno ?? 0.035;

  const mmRuch = matchMedia("(prefers-reduced-motion: reduce)");
  const ograniczony = () => (opcje.ruch === null ? mmRuch.matches : !opcje.ruch);

  const canvas = document.createElement("canvas");
  canvas.setAttribute("aria-hidden", "true");
  canvas.className = "dn-tlo__plotno";
  const gl = canvas.getContext("webgl2", {
    alpha: false,
    antialias: false,
    depth: false,
    stencil: false,
    premultipliedAlpha: false,
    preserveDrawingBuffer: !!opcje.zachowajBufor,
    powerPreference: "low-power",
  });

  const pusty = {
    element: el,
    obsluguje: false,
    zatrzymaj() {},
    wznow() {},
    ustawCzas() {},
    ustaw() {},
    statystyki: () => ({ obsluguje: false }),
    zniszcz() { el.classList.remove("dn-tlo", klasa, "dn-tlo--statyczne"); },
  };
  if (!gl) {
    el.classList.add("dn-tlo--statyczne");
    return pusty;
  }
  el.appendChild(canvas);

  let zasoby = null;
  let kolory = dnKolory();
  let szer = 1, wys = 1, szerS = 1, wysS = 1;
  let t = opcje.czas ?? def.czasStatyczny ?? 8;
  let raf = 0;
  let poprzedni = 0;
  let widoczny = true;
  let aktywny = true;
  let zniszczony = false;
  let klatka = 0;
  const stan = {
    t,
    kursor: [0.5, 0.5],
    kursorCel: [0.5, 0.5],
    kursorSila: 0,
    kursorSilaCel: 0,
    przew: 0,
    predkosc: 0,
    szer, wys, szerS, wysS,
    dpr: 1,
    jakosc,
    profil,
    opcje,
  };
  const statystyki = { fps: 0, klatkaMs: 0, gpuMs: null, skalaSceny, dpr: 1, jakosc, klatki: 0 };
  const odstepy = [];

  function utworzZasoby() {
    const vao = gl.createVertexArray();
    const scena = dnProgram(gl, DN_VS_TROJKAT, DN_GLSL + def.scena, Object.assign({}, profil.definy));
    const zlozenie = dnProgram(gl, DN_VS_TROJKAT, DN_FS_ZLOZENIE);
    const tekstura = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, tekstura);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    const fbo = gl.createFramebuffer();
    const nakladka = def.nakladka ? def.nakladka(gl, { dnProgram, profil, opcje }) : null;
    const zegar = opcje.pomiar ? gl.getExtension("EXT_disjoint_timer_query_webgl2") : null;
    zasoby = { vao, scena, zlozenie, tekstura, fbo, nakladka, zegar, zapytania: [] };
    rozmiar(true);
  }

  function rozmiar(wymus) {
    const r = el.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, dprMax);
    const s = Math.max(1, Math.round(r.width * dpr));
    const w = Math.max(1, Math.round(r.height * dpr));
    if (!wymus && s === szer && w === wys) return;
    szer = s; wys = w;
    canvas.width = szer; canvas.height = wys;
    szerS = Math.max(1, Math.round(szer * skalaSceny));
    wysS = Math.max(1, Math.round(wys * skalaSceny));
    gl.bindTexture(gl.TEXTURE_2D, zasoby.tekstura);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, szerS, wysS, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    gl.bindFramebuffer(gl.FRAMEBUFFER, zasoby.fbo);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, zasoby.tekstura, 0);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    Object.assign(stan, { szer, wys, szerS, wysS, dpr: dpr });
    statystyki.dpr = dpr;
    statystyki.skalaSceny = skalaSceny;
  }

  function rysuj() {
    if (!zasoby || gl.isContextLost()) return;
    const z = zasoby;
    let zapytanie = null;
    if (z.zegar && z.zapytania.length < 4) {
      zapytanie = gl.createQuery();
      gl.beginQuery(z.zegar.TIME_ELAPSED_EXT, zapytanie);
    }
    stan.t = t;
    gl.bindVertexArray(z.vao);
    gl.disable(gl.BLEND);
    gl.bindFramebuffer(gl.FRAMEBUFFER, z.fbo);
    gl.viewport(0, 0, szerS, wysS);
    const { p, u } = z.scena;
    gl.useProgram(p);
    gl.uniform2f(u.uRozdz, szerS, wysS);
    gl.uniform1f(u.uT, t);
    gl.uniform2f(u.uKursor, stan.kursor[0], stan.kursor[1]);
    gl.uniform1f(u.uKursorSila, stan.kursorSila);
    gl.uniform1f(u.uPrzew, stan.przew);
    gl.uniform1f(u.uInt, opcje.intensywnosc);
    for (const k of ["apricot", "rose", "iris", "sky", "tlo", "tlo2", "linia"]) {
      const nazwa = "u" + k[0].toUpperCase() + k.slice(1);
      if (u[nazwa]) gl.uniform3fv(u[nazwa], kolory[k]);
    }
    if (def.mundury) def.mundury(gl, u, stan);
    gl.drawArrays(gl.TRIANGLES, 0, 3);

    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, szer, wys);
    gl.useProgram(z.zlozenie.p);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, z.tekstura);
    gl.uniform1i(z.zlozenie.u.uScena, 0);
    gl.uniform1f(z.zlozenie.u.uZiarno, ziarno);
    gl.uniform1f(z.zlozenie.u.uKlatka, ograniczony() ? 1 : Math.floor(t * 24) % 997);
    gl.drawArrays(gl.TRIANGLES, 0, 3);

    if (z.nakladka) z.nakladka.rysuj(stan, kolory);
    if (zapytanie) {
      gl.endQuery(z.zegar.TIME_ELAPSED_EXT);
      z.zapytania.push(zapytanie);
    }
    if (z.zegar) odbierzZapytania();
  }

  function odbierzZapytania() {
    const z = zasoby;
    while (z.zapytania.length) {
      const q = z.zapytania[0];
      if (!gl.getQueryParameter(q, gl.QUERY_RESULT_AVAILABLE)) break;
      if (!gl.getParameter(z.zegar.GPU_DISJOINT_EXT)) {
        const ms = gl.getQueryParameter(q, gl.QUERY_RESULT) / 1e6;
        statystyki.gpuMs = statystyki.gpuMs === null ? ms : statystyki.gpuMs * 0.9 + ms * 0.1;
      }
      gl.deleteQuery(q);
      z.zapytania.shift();
    }
  }

  function wygladz(obecna, cel, dt, szybkosc) {
    return obecna + (cel - obecna) * (1 - Math.exp(-dt * szybkosc));
  }

  let ostatniScroll = window.scrollY;
  function aktualizujWejscie(dt) {
    stan.kursor[0] = wygladz(stan.kursor[0], stan.kursorCel[0], dt, 2.2);
    stan.kursor[1] = wygladz(stan.kursor[1], stan.kursorCel[1], dt, 2.2);
    stan.kursorSila = wygladz(stan.kursorSila, stan.kursorSilaCel, dt, 1.5);
    if (opcje.przewijanie) {
      const r = el.getBoundingClientRect();
      const vh = window.innerHeight || 1;
      stan.przew = Math.min(1, Math.max(0, (vh - r.top) / (vh + r.height)));
      const y = window.scrollY;
      const v = dt > 0 ? Math.min(Math.abs(y - ostatniScroll) / dt / vh, 3) : 0;
      ostatniScroll = y;
      stan.predkosc = wygladz(stan.predkosc, v, dt, v > stan.predkosc ? 6 : 1.4);
    }
  }

  function petla(teraz) {
    raf = requestAnimationFrame(petla);
    const dt = poprzedni ? Math.min(teraz - poprzedni, 100) / 1000 : 1 / 60;
    poprzedni = teraz;
    const start = performance.now();
    aktualizujWejscie(dt);
    t += dt * opcje.tempo * (1 + Math.min(stan.predkosc, 2) * 1.2);
    rysuj();
    const koszt = performance.now() - start;
    statystyki.klatkaMs = statystyki.klatkaMs * 0.95 + koszt * 0.05;
    statystyki.klatki++;
    odstepy.push(dt * 1000);
    if (odstepy.length >= 60) {
      const posortowane = odstepy.slice().sort((a, b) => a - b);
      const mediana = posortowane[30];
      statystyki.fps = 1000 / (odstepy.reduce((a, b) => a + b, 0) / odstepy.length);
      if (opcje.adaptacja && mediana > 21 && skalaSceny > profil.skalaSceny * 0.55) {
        skalaSceny *= 0.8;
        dprMax = Math.max(1, dprMax * 0.85);
        rozmiar(true);
      }
      odstepy.length = 0;
    }
  }

  function uruchom() {
    if (raf || zniszczony || !zasoby) return;
    if (ograniczony() || opcje.czas !== null) {
      rysuj();
      return;
    }
    if (!widoczny || !aktywny || document.hidden) return;
    poprzedni = 0;
    raf = requestAnimationFrame(petla);
  }
  function stop() {
    if (raf) cancelAnimationFrame(raf);
    raf = 0;
  }

  const ro = new ResizeObserver(() => {
    if (!zasoby) return;
    rozmiar(false);
    if (!raf) rysuj();
  });
  ro.observe(el);
  const io = new IntersectionObserver((wpisy) => {
    widoczny = wpisy[wpisy.length - 1].isIntersecting;
    widoczny ? uruchom() : stop();
  });
  io.observe(el);
  const naWidocznosc = () => (document.hidden ? stop() : uruchom());
  document.addEventListener("visibilitychange", naWidocznosc);
  const naRuch = () => { stop(); uruchom(); };
  mmRuch.addEventListener("change", naRuch);
  const naKursor = (e) => {
    if (!opcje.kursor || ograniczony() || e.pointerType === "touch") return;
    const r = el.getBoundingClientRect();
    stan.kursorCel[0] = (e.clientX - r.left) / Math.max(1, r.width);
    stan.kursorCel[1] = 1 - (e.clientY - r.top) / Math.max(1, r.height);
    stan.kursorSilaCel = 1;
  };
  const naWyjscie = () => { stan.kursorSilaCel = 0; };
  window.addEventListener("pointermove", naKursor, { passive: true });
  document.documentElement.addEventListener("pointerleave", naWyjscie);

  canvas.addEventListener("webglcontextlost", (e) => {
    e.preventDefault();
    stop();
    zasoby = null;
    el.classList.add("dn-tlo--statyczne");
  });
  canvas.addEventListener("webglcontextrestored", () => {
    el.classList.remove("dn-tlo--statyczne");
    utworzZasoby();
    uruchom();
  });

  try {
    utworzZasoby();
  } catch (blad) {
    console.error(blad);
    canvas.remove();
    el.classList.add("dn-tlo--statyczne");
    return pusty;
  }
  rysuj();
  requestAnimationFrame(() => el.classList.add("dn-tlo--zywe"));
  uruchom();

  return {
    element: el,
    obsluguje: true,
    zatrzymaj() { aktywny = false; stop(); },
    wznow() { aktywny = true; uruchom(); },
    ustawCzas(sekundy) { stop(); aktywny = false; t = sekundy; rysuj(); },
    ustaw(nowe) {
      Object.assign(opcje, nowe);
      kolory = dnKolory();
      if (!raf) rysuj();
    },
    statystyki: () => Object.assign({ obsluguje: true }, statystyki),
    zniszcz() {
      zniszczony = true;
      stop();
      ro.disconnect();
      io.disconnect();
      document.removeEventListener("visibilitychange", naWidocznosc);
      mmRuch.removeEventListener("change", naRuch);
      window.removeEventListener("pointermove", naKursor);
      document.documentElement.removeEventListener("pointerleave", naWyjscie);
      if (zasoby && zasoby.nakladka && zasoby.nakladka.zniszcz) zasoby.nakladka.zniszcz();
      const utrata = gl.getExtension("WEBGL_lose_context");
      if (utrata) utrata.loseContext();
      canvas.remove();
      el.classList.remove("dn-tlo", klasa, "dn-tlo--zywe", "dn-tlo--statyczne");
    },
  };
}

function dnZarejestruj(def) {
  const rejestr = (window.DanacoTla = window.DanacoTla || {});
  rejestr[def.nazwa] = {
    mount: (el, opcje) => dnZamontuj(el, opcje, def),
    wersja: "1.0.0",
  };
}

// Tło „Łuk światła”: łuk ze znaku (proporcje sygnetu, bez punktu i kafla) jako przejście, za którym
// stoi światło Aurory; promienie wolumetryczne z otworu łuku i drobiny pyłu unoszące się w świetle.
// Kursor lekko przesuwa źródło światła, przewijanie „uchyla łuk” (jasność otworu).

const DN_LUK_GEOMETRIA = `
uniform vec4 uLukZnaku;   // x: środek łuku x, y: środek łuku y, z: promień osi, w: grubość
uniform vec3 uZrodlo;  // xy: źródło promieni, z: jasność otworu
float sdLuk(vec2 p, vec4 b) {
  vec2 q = p - b.xy;
  float dLuk = q.y >= 0.0 ? abs(length(q) - b.z) : 1e3;
  float dNogi = length(vec2(abs(q.x) - b.z, q.y - clamp(q.y, -4.0, 0.0)));
  return min(dLuk, dNogi) - b.w * 0.5;
}
float sdOtwor(vec2 p, vec4 b) {
  vec2 q = p - b.xy;
  float ri = b.z - b.w * 0.5;
  return q.y >= 0.0 ? length(q) - ri : abs(q.x) - ri;
}
float promienie(vec2 p, vec2 s, float t) {
  vec2 d = p - s;
  float a = atan(d.x, d.y);
  float r = length(d);
  float n = 0.5 + 0.5 * szum(vec3(a * 5.0, t * 0.06, 0.0));
  n = n * 0.7 + 0.3 * (0.5 + 0.5 * szum(vec3(a * 13.0, t * 0.1, 4.0)));
  return pow(n, 3.0) * exp(-r / 0.5);
}
`;

dnZarejestruj({
  nazwa: "arc",
  czasStatyczny: 6,
  opcje: { chlodny: false },
  profile: {
    wysoka: { skalaSceny: 0.5, dprMax: 1.5, ziarno: 0.03, czastki: 170, definy: { OKTAWY: 3 } },
    niska: { skalaSceny: 0.4, dprMax: 1.25, ziarno: 0.028, czastki: 70, definy: { OKTAWY: 2 } },
  },
  geometria(stan) {
    const asp = stan.szer / stan.wys;
    const R = Math.min(0.3, 0.37 * asp);
    const th = R * 0.5;
    const podloga = asp < 1 ? -0.2 : -0.34;
    const cy = podloga + R * 1.12;
    const kx = (stan.kursor[0] - 0.5) * asp * 0.05 * stan.kursorSila;
    const ky = (stan.kursor[1] - 0.5) * 0.04 * stan.kursorSila;
    const jasnosc = 0.9 + 0.25 * Math.min(1, Math.max(0, (stan.przew - 0.2) / 0.5));
    return { lukZnaku: [0, cy, R, th], zrodlo: [kx, cy - R * 0.55 + ky, jasnosc], podloga };
  },
  mundury(gl, u, stan) {
    const g = this.geometria(stan);
    gl.uniform4fv(u.uLukZnaku, g.lukZnaku);
    gl.uniform3fv(u.uZrodlo, g.zrodlo);
    gl.uniform1f(u.uPodloga, g.podloga);
    gl.uniform1f(u.uChlodny, stan.opcje.chlodny ? 1 : 0);
  },
  scena: DN_LUK_GEOMETRIA + `
uniform float uChlodny;
uniform float uPodloga;
vec3 barwa(float x) { return mix(aurora(x), chlodny(x), uChlodny); }
void main() {
  float asp = uRozdz.x / uRozdz.y;
  vec2 p = (vUv - 0.5) * vec2(asp, 1.0);
  float t = uT;
  vec4 b = uLukZnaku;
  vec2 s = uZrodlo.xy;
  float jas = uZrodlo.z;
  float ri = b.z - b.w * 0.5;
  float fl = uPodloga;

  // Nad podłogą: łuk; pod podłogą: plama światła rzucona przez otwór i odbicie.
  float dO = p.y > fl ? sdOtwor(p, b) : 1.0;
  float dB = p.y > fl ? sdLuk(p, b) : 1.0;
  float wOtworze = smoothstep(0.004, -0.004, dO);
  float wBryle = smoothstep(0.003, -0.003, dB);

  float xg = clamp(0.5 + (p.x - b.x) / (2.6 * ri) - (p.y - b.y) / (3.4 * b.z), 0.0, 1.0);
  vec2 qs = (p - vec2(s.x, fl + 0.02)) * vec2(1.0, 0.62);
  float rdzen = exp(-length(qs) / (ri * 0.95));
  float xr = clamp(length(qs) / (ri * 2.3), 0.0, 1.0);
  float xi = clamp(mix(0.02, 0.9, xr) + (p.x - b.x) / (ri * 7.0), 0.0, 1.0);
  vec3 wnetrze = barwa(xi) * (1.1 + 3.6 * rdzen) + vec3(1.0, 0.86, 0.76) * pow(rdzen, 4.0) * 1.2;
  wnetrze *= (0.93 + 0.07 * szum(vec3(p * 3.0, t * 0.2))) * jas;

  // Korona za łukiem i promienie wychodzące z otworu ku widzowi.
  float korona = exp(-max(dB, 0.0) / 0.07) * (1.0 - wBryle) * 0.35 + exp(-max(dB, 0.0) / 0.25) * 0.12;
  korona *= smoothstep(fl - 0.02, fl + 0.12, p.y);
  float pr = promienie(p, s, t) * exp(-max(dO, 0.0) / 0.34);
  vec3 zewn = barwa(clamp(0.5 + p.x / (3.2 * ri) - (p.y - b.y) * 0.3, 0.0, 1.0));
  vec3 swiatlo = zewn * (pr * 0.55 + korona) * jas;

  // Podłoga: trapez światła poszerzający się ku widzowi, odbicie otworu, zanik z odległością.
  float z = max(fl - p.y, 0.0);
  float pod = step(p.y, fl);
  float szerPlamy = ri * (1.0 + z * 2.6);
  float plama = smoothstep(szerPlamy + 0.04 + z * 0.25, szerPlamy * 0.55, abs(p.x - s.x * 0.5)) * exp(-z / 0.26);
  float odbicie = smoothstep(ri * 1.05, ri * 0.2, abs(p.x)) * exp(-z / 0.07);
  vec3 podloga = barwa(clamp(0.5 + p.x / (3.0 * ri * (1.0 + z * 2.0)), 0.0, 1.0)) * (plama * 0.55 + odbicie * 0.9);
  podloga += vec3(1.0, 0.9, 0.84) * odbicie * 0.25 * rdzen;
  podloga *= jas * (0.85 + 0.15 * szum(vec3(p.x * 6.0, z * 14.0, t * 0.1)));
  float linia = exp(-abs(p.y - fl) / 0.0025) * smoothstep(0.9, 0.0, abs(p.x) / (asp * 0.5)) * 0.08;

  float kraw = exp(-max(dO, 0.0) / 0.004) * wBryle;
  vec3 bryla = lin(uTlo2) * 0.55 + barwa(xg) * exp(-max(dO, 0.0) / 0.035) * 0.1 + lin(uTlo2) * exp(-max(-dB, 0.0) / 0.01) * 0.6;
  vec3 c = lin(uTlo) + swiatlo;
  c = mix(c, bryla + swiatlo * 0.2, wBryle);
  c = mix(c, wnetrze, wOtworze);
  c += (barwa(xg) * 0.5 + 0.6) * kraw * 1.2 * jas;
  c += podloga * pod + vec3(0.7, 0.72, 0.9) * linia;

  vec2 pn = p / vec2(asp * 0.5, 0.5);
  c *= mix(1.0, smoothstep(1.6, 0.35, length(pn)), 0.7);
  c *= uInt;
  fragColor = vec4(srgb(tonuj(c)), 1.0);
}`,
  nakladka(gl, pomoc) {
    const liczba = pomoc.opcje.czastki ?? pomoc.profil.czastki;
    const vs = `#version 300 es
precision highp float;
in vec4 aZiarno;
uniform float uT, uAsp, uDpr, uWys;
uniform vec4 uLukZnaku;
uniform vec3 uZrodlo;
out float vJas;
out float vMiekkosc;
out float vBarwa;
float h(float n) { return fract(sin(n) * 43758.5453); }
void main() {
  float okres = 7.0 + 7.0 * aZiarno.w;
  float f = uT / okres + aZiarno.z;
  float cykl = floor(f);
  float faza = fract(f);
  float n = dot(aZiarno.xy, vec2(127.1, 311.7)) + cykl * 17.13;
  vec4 b = uLukZnaku;
  vec2 start = vec2((h(n) - 0.5) * b.z * 4.2, b.y - b.z * 1.4 + h(n + 1.0) * b.z * 2.9);
  vec2 v = vec2((h(n + 2.0) - 0.5) * 0.018, 0.006 + 0.014 * h(n + 3.0));
  vec2 p = start + v * faza * okres + 0.012 * vec2(sin(uT * 0.6 + n), cos(uT * 0.45 + n * 1.3));
  vec2 d = p - uZrodlo.xy;
  float swiatlo = exp(-length(d * vec2(0.8, 1.0)) / (b.z * 1.1));
  float bokeh = step(0.84, h(n + 4.0));
  float rozmiar = mix(1.6 + 2.2 * h(n + 5.0), 8.0 + 12.0 * h(n + 6.0), bokeh) * uDpr * (uWys / 1080.0 * 0.5 + 0.5);
  float zycie = sin(3.14159 * faza);
  vJas = 2.4 * zycie * zycie * swiatlo * mix(1.0, 0.14, bokeh) * (0.5 + 0.5 * sin(uT * (0.8 + h(n + 7.0)) + n)) * uZrodlo.z;
  vMiekkosc = bokeh;
  vBarwa = clamp(0.5 + p.x / (b.z * 3.0), 0.0, 1.0);
  gl_PointSize = rozmiar;
  gl_Position = vec4(p.x / (uAsp * 0.5), p.y / 0.5, 0.0, 1.0);
}`;
    const fs = `#version 300 es
precision highp float;
in float vJas;
in float vMiekkosc;
in float vBarwa;
uniform vec3 uApricot, uSky;
out vec4 fragColor;
void main() {
  float r = length(gl_PointCoord - 0.5) * 2.0;
  float a = vMiekkosc > 0.5 ? smoothstep(1.0, 0.2, r) * (0.7 + 0.3 * smoothstep(0.6, 0.95, r)) : smoothstep(1.0, 0.0, r);
  vec3 c = mix(mix(vec3(1.0, 0.9, 0.82), uApricot, 0.15), mix(vec3(0.88, 0.92, 1.0), uSky, 0.2), vBarwa);
  fragColor = vec4(c * a * vJas, 1.0);
}`;
    const prog = pomoc.dnProgram(gl, vs, fs);
    const vao = gl.createVertexArray();
    gl.bindVertexArray(vao);
    const bufor = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, bufor);
    const dane = new Float32Array(liczba * 4);
    let ziarno = 12345;
    const los = () => ((ziarno = (ziarno * 16807) % 2147483647) / 2147483647);
    for (let i = 0; i < dane.length; i++) dane[i] = los();
    gl.bufferData(gl.ARRAY_BUFFER, dane, gl.STATIC_DRAW);
    const loc = gl.getAttribLocation(prog.p, "aZiarno");
    gl.enableVertexAttribArray(loc);
    gl.vertexAttribPointer(loc, 4, gl.FLOAT, false, 0, 0);
    gl.bindVertexArray(null);
    const def = this;
    return {
      rysuj(stan, kolory) {
        const g = def.geometria(stan);
        gl.useProgram(prog.p);
        gl.bindVertexArray(vao);
        gl.enable(gl.BLEND);
        gl.blendFunc(gl.ONE, gl.ONE);
        gl.uniform1f(prog.u.uT, stan.t);
        gl.uniform1f(prog.u.uAsp, stan.szer / stan.wys);
        gl.uniform1f(prog.u.uDpr, stan.dpr);
        gl.uniform1f(prog.u.uWys, stan.wys / stan.dpr);
        gl.uniform4fv(prog.u.uLukZnaku, g.lukZnaku);
        gl.uniform3fv(prog.u.uZrodlo, g.zrodlo);
        gl.uniform3fv(prog.u.uApricot, kolory.apricot);
        gl.uniform3fv(prog.u.uSky, kolory.sky);
        gl.drawArrays(gl.POINTS, 0, liczba);
        gl.disable(gl.BLEND);
        gl.bindVertexArray(null);
      },
      zniszcz() {
        gl.deleteBuffer(bufor);
        gl.deleteVertexArray(vao);
      },
    };
  },
});

})();

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
