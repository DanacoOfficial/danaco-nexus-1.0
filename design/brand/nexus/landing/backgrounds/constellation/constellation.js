// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           design/brand/nexus/landing/backgrounds/constellation/constellation.js
// Responsibility:   Implements constellation.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0
// License:          see the LICENSE file or https://www.danaco-group.pl
/*! Danaco Nexus — tło „konstelacja” 1.0.0. Plik zbudowany: sources/core.js + sources/constellation.js. */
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

// Tło „Konstelacja wspomnień”: szklane kafle (zdjęcie, dokument, notatka, nagranie) dryfują w głębi
// po spiralach ku kuli światła AI i gasną w jej poświacie. Ruch kafli to czysta funkcja czasu,
// więc klatkę można odtworzyć dla dowolnego t. Kursor przesuwa punkt przyciągania i daje paralaksę głębi.

const DN_KONST_TYPY = [0, 0, 0, 1, 1, 1, 2, 2, 3, 3];

function dnKonstLos(a, b) {
  const x = Math.sin(a * 127.1 + b * 311.7) * 43758.5453;
  return x - Math.floor(x);
}

function dnKonstCel(stan) {
  const asp = stan.szer / stan.wys;
  const bazowy = stan.opcje.cel || (asp < 1 ? [0.5, 0.6] : [0.66, 0.52]);
  const kx = (stan.kursor[0] - 0.5) * 0.05 * stan.kursorSila;
  const ky = (stan.kursor[1] - 0.5) * 0.05 * stan.kursorSila;
  return [(bazowy[0] - 0.5) * asp + kx * asp, bazowy[1] - 0.5 + ky];
}

// Stan kafli w chwili t, posortowany od najdalszego; kula AI wstawiona na głębokości 0,5.
function dnKonstKafle(stan, liczba) {
  const asp = stan.szer / stan.wys;
  const A = dnKonstCel(stan);
  const t = stan.t;
  const zasieg = Math.max(asp * 0.5, 0.5) * 1.15;
  const okres = 16;
  const lista = [];
  const px = (stan.kursor[0] - 0.5) * stan.kursorSila;
  const py = (stan.kursor[1] - 0.5) * stan.kursorSila;
  for (let i = 0; i < liczba; i++) {
    const f = t / okres + i / liczba + dnKonstLos(i, 0.5) * 0.3;
    const cykl = Math.floor(f);
    const faza = f - cykl;
    const los = (k) => dnKonstLos(i + cykl * 31.7, k);
    const typ = DN_KONST_TYPY[Math.floor(los(1) * DN_KONST_TYPY.length)];
    const glebia = los(2);
    const skala = (asp < 1 ? 0.75 : 1) * (0.42 + 1.1 * Math.pow(1 - glebia, 1.6));
    const proporcja = [los(3) > 0.5 ? 1.33 : 0.8, 0.72, 1, 2.2][typ];
    const h0 = 0.1 * skala;
    const theta0 = los(4) * Math.PI * 2;
    const r0 = zasieg * (0.5 + 0.75 * los(5));
    const e = faza < 0.5 ? 2 * faza * faza : 1 - Math.pow(-2 * faza + 2, 2) / 2;
    const r = r0 * (1 - 0.84 * e);
    const kier = los(6) > 0.5 ? 1 : -1;
    const theta = theta0 + kier * 1.1 * faza;
    const kurcz = 1 - 0.5 * faza * faza;
    let x = A[0] + Math.cos(theta) * r;
    let y = A[1] + Math.sin(theta) * r * 0.72;
    x += px * (1 - glebia) * 0.05 * asp;
    y += py * (1 - glebia) * 0.05;
    const obrot = (los(7) - 0.5) * 0.36 * (1 - faza) + 0.03 * Math.sin(t * 0.4 + i);
    const alfa =
      Math.min(1, faza / 0.14) * (1 - Math.max(0, (faza - 0.7) / 0.3)) * (0.5 + 0.5 * (1 - glebia)) * (glebia < 0.12 ? 0.55 : 1);
    const rozmycie = Math.pow(Math.abs(glebia - 0.5) / 0.5, 1.6) * 0.016 + Math.max(0, faza - 0.65) * 0.02;
    const dx = A[0] - x;
    const dy = A[1] - y;
    const odl = Math.hypot(dx, dy) || 1;
    const c = Math.cos(-obrot);
    const s = Math.sin(-obrot);
    lista.push({
      glebia,
      d: [x, y, h0 * proporcja * 0.5 * kurcz, h0 * 0.5 * kurcz, obrot, rozmycie, alfa, typ, (dx * c - dy * s) / odl, (dx * s + dy * c) / odl, Math.exp(-odl / 0.28), los(8)],
    });
  }
  const oddech = 1 + 0.05 * Math.sin((t / 2.4) * Math.PI * 2);
  const ro = 0.026 * (asp < 1 ? 0.85 : 1) * oddech;
  lista.push({ glebia: 0.5, d: [A[0], A[1], ro, ro, 0, ro * 1.8, 1, 4, 0, 0, 1, 0] });
  lista.sort((a, b) => b.glebia - a.glebia);
  return lista;
}

dnZarejestruj({
  nazwa: "constellation",
  czasStatyczny: 9,
  opcje: { cel: null },
  profile: {
    wysoka: { skalaSceny: 0.4, dprMax: 1.5, ziarno: 0.03, kafle: 26, definy: { OKTAWY: 2 } },
    niska: { skalaSceny: 0.3, dprMax: 1.25, ziarno: 0.028, kafle: 12, definy: { OKTAWY: 2 } },
  },
  mundury(gl, u, stan) {
    const A = dnKonstCel(stan);
    gl.uniform2f(u.uCel, A[0], A[1]);
  },
  scena: `
uniform vec2 uCel;
void main() {
  float asp = uRozdz.x / uRozdz.y;
  vec2 p = (vUv - 0.5) * vec2(asp, 1.0);
  vec2 d = p - uCel;
  float r = length(d * vec2(1.0, 1.25));
  float xi = clamp(0.5 + dot(d, normalize(vec2(1.0, -1.0))) * 1.1, 0.0, 1.0);
  float mgla = 0.85 + 0.15 * fbm(vec3(p * 2.2, uT * 0.03));
  vec3 poswiata = aurora(xi) * (exp(-r * r / 0.05) * 0.5 + exp(-r / 0.28) * 0.07) * mgla;
  vec2 pn = p / vec2(asp * 0.5, 0.5);
  vec3 tlo = mix(lin(uTlo2), lin(uTlo), smoothstep(0.0, 1.2, length(pn)));
  tlo = mix(lin(uTlo), tlo, 0.5);
  vec3 c = tlo + poswiata * uInt;
  fragColor = vec4(srgb(tonuj(c)), 1.0);
}`,
  nakladka(gl, pomoc) {
    const liczba = pomoc.opcje.kafle ?? pomoc.profil.kafle;
    const vs = `#version 300 es
precision highp float;
in vec4 aA;
in vec4 aB;
in vec4 aC;
uniform float uAsp;
out vec2 vLok;
flat out vec4 vA;
flat out vec4 vB;
flat out vec4 vC;
void main() {
  vec2 rog = vec2(float(gl_VertexID & 1), float((gl_VertexID >> 1) & 1)) * 2.0 - 1.0;
  float margines = aB.w > 3.5 ? aB.y * 3.2 + aA.z : aB.y * 2.5 + 0.004;
  vec2 lok = rog * (aA.zw + margines);
  float c = cos(aB.x), s = sin(aB.x);
  vec2 p = aA.xy + vec2(c * lok.x - s * lok.y, s * lok.x + c * lok.y);
  vLok = lok;
  vA = aA; vB = aB; vC = aC;
  gl_Position = vec4(p.x / (uAsp * 0.5), p.y / 0.5, 0.0, 1.0);
}`;
    const fs = `#version 300 es
precision highp float;
in vec2 vLok;
flat in vec4 vA;
flat in vec4 vB;
flat in vec4 vC;
uniform float uPx;
uniform vec3 uApricot, uRose, uIris, uSky;
out vec4 fragColor;
float sdProst(vec2 p, vec2 b, float r) { vec2 q = abs(p) - b + r; return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r; }
float sdPasek(vec2 p, vec2 a, float dl, float g) { p -= a; p.x -= clamp(p.x, 0.0, dl); return length(p) - g; }
vec3 aur(float x) {
  x = clamp(x, 0.0, 1.0);
  return x < 0.38 ? mix(uApricot, uRose, x / 0.38) : x < 0.72 ? mix(uRose, uIris, (x - 0.38) / 0.34) : mix(uIris, uSky, (x - 0.72) / 0.28);
}
float h(float n) { return fract(sin(n) * 43758.5453); }
void main() {
  vec2 b = vA.zw;
  float rozm = vB.y;
  float w = max(rozm, uPx);
  float typ = vB.w;
  if (typ > 3.5) {
    // Kula AI: gradient Aurora 135°, blask z lewego górnego rogu, halo 1,8 promienia.
    float r = length(vLok) - b.x;
    float kula = smoothstep(uPx, -uPx, r);
    vec2 u = vLok / b.x;
    vec3 c = aur(0.5 + (u.x - u.y) * 0.35);
    c = mix(c, vec3(1.0), 0.75 * smoothstep(1.2, 0.0, length(u - vec2(-0.5, 0.76))));
    float halo = exp(-max(r, 0.0) / (b.x * 1.4)) * 0.7;
    vec3 kol = c * kula + aur(0.6) * halo * (1.0 - kula);
    fragColor = vec4(kol, kula + halo * (1.0 - kula) * 0.6);
    return;
  }
  float promien = min(b.x, b.y) * 0.16;
  float d = sdProst(vLok, b, promien);
  float pokrycie = smoothstep(w, -w, d);
  float ty = clamp(0.5 - vLok.y / (2.0 * b.y) + vLok.x / (6.0 * b.x), 0.0, 1.0);
  float wyp = mix(0.1, 0.025, ty);
  float obrys = smoothstep(uPx * 1.2 + rozm, 0.0, abs(d)) * (uPx / (uPx + rozm)) * 0.16;

  float tresc = 0.0;
  vec3 kolTresci = vec3(1.0);
  float ziarno = vC.w * 97.0;
  vec2 q = vLok / b;
  float g = 0.055 * b.y;
  if (typ < 0.5) {
    float dz = sdProst(vLok - vec2(0.0, b.y * 0.1), b * vec2(0.84, 0.72), promien * 0.6);
    float zdj = smoothstep(w, -w, dz);
    float xz = h(ziarno) * 0.5;
    kolTresci = aur(xz + 0.25 + q.x * 0.2 - q.y * 0.15);
    tresc = zdj * 0.3;
    float slonce = smoothstep(w + b.y * 0.02, -w, length(vLok - vec2(b.x * 0.45, b.y * 0.45)) - b.y * 0.12);
    tresc += slonce * 0.25;
    float pasek = smoothstep(w, -w, sdPasek(vLok, vec2(-b.x * 0.84, -b.y * 0.8), b.x * 0.9, g));
    tresc = max(tresc, pasek * 0.18);
  } else if (typ < 1.5) {
    for (int i = 0; i < 6; i++) {
      float fi = float(i);
      float dl = (i == 0 ? 0.9 : 1.2 + 0.45 * h(ziarno + fi)) * b.x;
      float yy = b.y * (0.72 - fi * 0.26);
      float gg = i == 0 ? g * 1.35 : g;
      float pas = smoothstep(w, -w, sdPasek(vLok, vec2(-b.x * 0.74, yy), dl * 0.9 - b.x * 0.2, gg));
      tresc = max(tresc, pas * (i == 0 ? 0.32 : 0.16));
    }
  } else if (typ < 2.5) {
    float kropka = smoothstep(w, -w, length(vLok - vec2(-b.x * 0.62, b.y * 0.58)) - b.y * 0.1);
    tresc = kropka * 0.4;
    kolTresci = aur(0.55);
    for (int i = 0; i < 3; i++) {
      float fi = float(i);
      float pas = smoothstep(w, -w, sdPasek(vLok, vec2(-b.x * 0.62, b.y * (0.18 - fi * 0.3)), b.x * (1.1 - 0.35 * fi), g * 1.1));
      tresc = max(tresc, pas * 0.18);
    }
  } else {
    for (int i = 0; i < 13; i++) {
      float fi = float(i);
      float x = -b.x * 0.62 + fi * b.x * 0.1;
      float wys = b.y * (0.16 + 0.5 * h(ziarno + fi * 3.1)) * (1.0 - abs(fi - 6.0) / 9.0);
      vec2 pp = vLok - vec2(x, 0.0);
      float pas = smoothstep(w, -w, length(vec2(pp.x, pp.y - clamp(pp.y, -wys, wys))) - g * 0.8);
      tresc = max(tresc, pas * 0.26);
    }
    float przycisk = smoothstep(w, -w, length(vLok - vec2(b.x * 0.7, 0.0)) - b.y * 0.26);
    tresc = max(tresc, przycisk * 0.35);
    kolTresci = mix(vec3(1.0), aur(0.8), przycisk);
  }

  // Krawędź od strony kuli AI podświetlona Aurorą, im bliżej, tym mocniej.
  float strona = pow(max(dot(normalize(vLok + 1e-5), vC.xy), 0.0), 2.0);
  float swiatlo = exp(-abs(d) / (0.004 + rozm)) * smoothstep(0.006 + 1.5 * rozm, 0.0, d) * strona * vC.z * sqrt(uPx / (uPx + rozm));
  vec3 kolSwiatla = aur(0.5 + vC.x * 0.3);

  vec3 kol = vec3(1.0) * wyp * pokrycie + kolTresci * tresc * pokrycie + vec3(1.0) * obrys + kolSwiatla * swiatlo * 0.9;
  float alfa = wyp * pokrycie + tresc * pokrycie + obrys + swiatlo * 0.5;
  fragColor = vec4(kol, clamp(alfa, 0.0, 1.0)) * vB.z;
}`;
    const prog = pomoc.dnProgram(gl, vs, fs);
    const vao = gl.createVertexArray();
    gl.bindVertexArray(vao);
    const bufor = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, bufor);
    const dane = new Float32Array((liczba + 1) * 12);
    gl.bufferData(gl.ARRAY_BUFFER, dane.byteLength, gl.DYNAMIC_DRAW);
    ["aA", "aB", "aC"].forEach((nazwa, i) => {
      const loc = gl.getAttribLocation(prog.p, nazwa);
      gl.enableVertexAttribArray(loc);
      gl.vertexAttribPointer(loc, 4, gl.FLOAT, false, 48, i * 16);
      gl.vertexAttribDivisor(loc, 1);
    });
    gl.bindVertexArray(null);
    return {
      rysuj(stan, kolory) {
        const kafle = dnKonstKafle(stan, liczba);
        kafle.forEach((k, i) => dane.set(k.d, i * 12));
        gl.useProgram(prog.p);
        gl.bindVertexArray(vao);
        gl.bindBuffer(gl.ARRAY_BUFFER, bufor);
        gl.bufferSubData(gl.ARRAY_BUFFER, 0, dane);
        gl.enable(gl.BLEND);
        gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
        gl.uniform1f(prog.u.uAsp, stan.szer / stan.wys);
        gl.uniform1f(prog.u.uPx, 1 / stan.wys);
        gl.uniform3fv(prog.u.uApricot, kolory.apricot);
        gl.uniform3fv(prog.u.uRose, kolory.rose);
        gl.uniform3fv(prog.u.uIris, kolory.iris);
        gl.uniform3fv(prog.u.uSky, kolory.sky);
        gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, kafle.length);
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
