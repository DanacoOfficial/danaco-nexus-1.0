// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           design/brand/nexus/landing/backgrounds/sources/arc.js
// Responsibility:   Implements arc.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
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

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
