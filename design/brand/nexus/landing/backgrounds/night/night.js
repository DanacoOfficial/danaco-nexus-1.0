// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           design/brand/nexus/landing/backgrounds/night/night.js
// Responsibility:   Implements night.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0
// License:          see the LICENSE file or https://www.danaco-group.pl
/*! Danaco Nexus — tło „noc” 1.0.0. Plik zbudowany: sources/core.js + sources/night.js. */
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

// Tło „Siatka horyzontu / cisza nocy”: łuk horyzontu planety z chłodną poświatą atmosfery (od Iris do Sky),
// bardzo słaba siatka powierzchni płynąca ku widzowi i gwiazdy dryfujące w trzech głębokościach.
// Opis obejmuje: najspokojniejsze z teł — przeznaczone do sekcji prywatności.

const DN_NOC_HORYZONT = `
uniform vec3 uHoryzont; // x: wysokość horyzontu, y: promień planety, z: siła siatki
float odlHoryzont(vec2 p) {
  vec2 c = vec2(0.0, uHoryzont.x - uHoryzont.y);
  return length(p - c) - uHoryzont.y;
}
`;

dnZarejestruj({
  nazwa: "night",
  czasStatyczny: 20,
  opcje: { siatka: 1 },
  profile: {
    wysoka: { skalaSceny: 0.5, dprMax: 1.5, ziarno: 0.03, gwiazdy: 640, definy: { OKTAWY: 2 } },
    niska: { skalaSceny: 0.4, dprMax: 1.25, ziarno: 0.026, gwiazdy: 260, definy: { OKTAWY: 2 } },
  },
  horyzont(stan) {
    const asp = stan.szer / stan.wys;
    return [asp < 1 ? -0.2 : -0.24, 2.4 * Math.max(asp, 1), stan.opcje.siatka ?? 1];
  },
  mundury(gl, u, stan) {
    gl.uniform3fv(u.uHoryzont, this.horyzont(stan));
  },
  scena: DN_NOC_HORYZONT + `
void main() {
  float asp = uRozdz.x / uRozdz.y;
  vec2 p = (vUv - 0.5) * vec2(asp, 1.0);
  float t = uT;
  float dP = odlHoryzont(p);
  float niebo = max(dP, 0.0);
  float xs = clamp(0.5 + p.x / asp, 0.0, 1.0);
  float jasne = exp(-pow((p.x - 0.18 * asp) / (0.55 * max(asp, 1.0)), 2.0));

  vec3 c = mix(lin(uTlo), lin(uTlo2) * 1.15, exp(-niebo / 0.3) * 0.9);
  vec3 atm = chlodny(xs);
  c += atm * (exp(-niebo / 0.05) * 0.3 + exp(-niebo / 0.2) * 0.1) * (0.45 + 0.55 * jasne) * step(0.0, dP);
  c += mix(atm, vec3(0.85, 0.9, 1.0), 0.45) * exp(-abs(dP) / 0.0022) * 0.75 * (0.35 + 0.65 * jasne);

  // Powierzchnia: ciemna, z odbiciem poświaty przy horyzoncie i siatką zanikającą w oddali.
  float v = max(-dP, 0.0);
  vec3 grunt = lin(uTlo) * 0.9 + atm * exp(-v / 0.03) * 0.07 * (0.4 + 0.6 * jasne);
  float z = 0.3 / max(v, 0.0015);
  vec2 sw = vec2(p.x * z * 2.4, z - t * 0.06);
  vec2 f = abs(fract(sw) - 0.5);
  vec2 fw = fwidth(sw);
  float linie = max(smoothstep(fw.x * 1.5, 0.0, 0.5 - f.x), smoothstep(fw.y * 1.5, 0.0, 0.5 - f.y));
  float zanik = smoothstep(0.004, 0.09, v) * exp(-z * 0.035) * smoothstep(0.6, 0.15, max(fw.x, fw.y));
  grunt += chlodny(0.3 + 0.4 * xs) * linie * zanik * smoothstep(0.42, 0.06, v) * 0.07 * uHoryzont.z;
  c = mix(grunt, c, smoothstep(-0.0015, 0.0015, dP));

  vec2 pn = p / vec2(asp * 0.5, 0.5);
  c *= mix(1.0, smoothstep(1.7, 0.4, length(pn)), 0.5);
  c *= uInt;
  fragColor = vec4(srgb(tonuj(c)), 1.0);
}`,
  nakladka(gl, pomoc) {
    const liczba = pomoc.opcje.gwiazdy ?? pomoc.profil.gwiazdy;
    const vs = `#version 300 es
precision highp float;
in vec4 aZiarno;
uniform float uT, uAsp, uDpr;
uniform vec2 uKursor;
uniform vec3 uHoryzont;
out float vJas;
out vec3 vKol;
out float vPoswiata;
uniform vec3 uApricot, uSky;
float h(float n) { return fract(sin(n) * 43758.5453); }
void main() {
  float n = dot(aZiarno.xy, vec2(12.9898, 78.233)) * 3.1;
  float glebia = aZiarno.z;
  float predkosc = mix(0.0016, 0.0005, glebia);
  float szer = uAsp + 0.1;
  float x = (fract(aZiarno.x + uT * predkosc) - 0.5) * szer;
  float y = mix(uHoryzont.x - 0.02, 0.52, pow(aZiarno.y, 0.85));
  vec2 p = vec2(x, y) + uKursor * (1.0 - glebia) * 0.012;
  vec2 c = vec2(0.0, uHoryzont.x - uHoryzont.y);
  float dP = length(p - c) - uHoryzont.y;
  float jasna = step(0.965, h(n + 1.0));
  float bazowa = mix(0.45, 1.3, pow(h(n + 2.0), 3.0)) + jasna * 0.8;
  float migot = 0.72 + 0.28 * sin(uT * (0.6 + 1.8 * h(n + 3.0)) + n);
  vJas = bazowa * migot * migot * smoothstep(0.0, 0.12, dP) * mix(1.0, 0.55, glebia);
  float kolor = h(n + 4.0);
  vKol = kolor > 0.93 ? mix(vec3(1.0), uApricot, 0.45) : kolor > 0.8 ? mix(vec3(1.0), uSky, 0.5) : vec3(0.86, 0.9, 1.0);
  vPoswiata = jasna;
  gl_PointSize = (mix(1.3, 2.6, pow(h(n + 5.0), 2.0)) + jasna * 6.0) * uDpr;
  gl_Position = vec4(p.x / (uAsp * 0.5), p.y / 0.5, 0.0, 1.0);
}`;
    const fs = `#version 300 es
precision highp float;
in float vJas;
in vec3 vKol;
in float vPoswiata;
out vec4 fragColor;
void main() {
  float r = length(gl_PointCoord - 0.5) * 2.0;
  float rdzen = vPoswiata > 0.5 ? exp(-r * r * 22.0) + exp(-r * 4.0) * 0.18 : smoothstep(1.0, 0.0, r);
  fragColor = vec4(vKol * rdzen * vJas, 1.0);
}`;
    const prog = pomoc.dnProgram(gl, vs, fs);
    const vao = gl.createVertexArray();
    gl.bindVertexArray(vao);
    const bufor = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, bufor);
    const dane = new Float32Array(liczba * 4);
    let ziarno = 777;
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
        gl.useProgram(prog.p);
        gl.bindVertexArray(vao);
        gl.enable(gl.BLEND);
        gl.blendFunc(gl.ONE, gl.ONE);
        gl.uniform1f(prog.u.uT, stan.t);
        gl.uniform1f(prog.u.uAsp, stan.szer / stan.wys);
        gl.uniform1f(prog.u.uDpr, stan.dpr);
        gl.uniform2f(prog.u.uKursor, (stan.kursor[0] - 0.5) * stan.kursorSila, (stan.kursor[1] - 0.5) * stan.kursorSila);
        gl.uniform3fv(prog.u.uHoryzont, def.horyzont(stan));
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
