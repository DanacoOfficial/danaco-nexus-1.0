// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           design/brand/nexus/landing/backgrounds/sources/constellation.js
// Responsibility:   Implements constellation.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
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

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
