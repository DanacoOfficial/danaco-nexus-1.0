// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           design/brand/nexus/landing/backgrounds/sources/night.js
// Responsibility:   Implements night.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
// Tło „Siatka horyzontu / cisza nocy”: łuk horyzontu planety z chłodną poświatą atmosfery (od Iris do Sky),
// bardzo słaba siatka powierzchni płynąca ku widzowi i gwiazdy dryfujące w trzech głębokościach.
// Najspokojniejsze z teł — przeznaczone do sekcji prywatności.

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

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
