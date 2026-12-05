// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           design/brand/nexus/landing/backgrounds/sources/aurora.js
// Responsibility:   Implements aurora.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
// Tło „Aurora mesh”: cztery plamy światła w barwach przystanków Aurory, przesuwane polem
// zawirowań (fbm), z pasmem zorzy i smugami; kursor przyciąga plamę Iris, przewijanie
// przyspiesza przepływ (bez paralaksy położenia).

dnZarejestruj({
  nazwa: "aurora",
  czasStatyczny: 14,
  opcje: { maska: "brak", wstega: 1 },
  profile: {
    wysoka: { skalaSceny: 0.4, dprMax: 1.5, ziarno: 0.035, definy: { OKTAWY: 4 } },
    niska: { skalaSceny: 0.3, dprMax: 1.25, ziarno: 0.03, definy: { OKTAWY: 3 } },
  },
  mundury(gl, u, stan) {
    const m = { brak: [0, 0], dol: [0, 1], gora: [1, 0], obie: [1, 1] }[stan.opcje.maska] || [0, 0];
    gl.uniform2f(u.uMaska, m[0], m[1]);
    gl.uniform1f(u.uWstega, stan.opcje.wstega ?? 1);
  },
  scena: `
uniform vec2 uMaska;
uniform float uWstega;
float plama(vec2 q, vec2 c, float r) { vec2 d = q - c; return exp(-dot(d, d) / (r * r)); }
void main() {
  float asp = uRozdz.x / uRozdz.y;
  vec2 k = vec2(asp, 1.0) * 0.5;
  vec2 p = (vUv - 0.5) * vec2(asp, 1.0);
  float s = clamp(min(asp, 1.0), 0.5, 1.0);
  float t = uT;

  vec3 np = vec3(p / (0.95 * s), t * 0.045);
  vec2 w = vec2(fbm(np), fbm(np + vec3(5.2, 1.3, 2.7)));
  vec2 q = p + w * 0.34 * s;

  float o = t * 0.11;
  vec2 cA = vec2(-0.78, 0.62) * k * 2.0 * 0.5 + vec2(sin(o * 1.3), cos(o * 0.9)) * 0.07;
  vec2 cR = vec2(-0.22, 0.18) * k * 2.0 * 0.5 + vec2(cos(o * 1.1), sin(o * 1.4)) * 0.08;
  vec2 cI = vec2(0.36, -0.12) * k * 2.0 * 0.5 + vec2(sin(o * 0.8 + 2.0), cos(o * 1.2)) * 0.09;
  vec2 cS = vec2(0.84, -0.6) * k * 2.0 * 0.5 + vec2(cos(o * 0.7 + 1.0), sin(o * 1.0)) * 0.07;
  vec2 kp = (uKursor - 0.5) * vec2(asp, 1.0);
  cI = mix(cI, kp, 0.22 * uKursorSila);

  float r = 0.36 * s + 0.06;
  vec3 swiatlo = vec3(0.0);
  swiatlo += lin(uApricot) * pow(plama(q, cA, r * 0.95), 1.6) * 0.2;
  swiatlo += lin(uRose) * pow(plama(q, cR, r * 1.0), 1.6) * 0.2;
  swiatlo += lin(uIris) * pow(plama(q, cI, r * 1.15), 1.6) * 0.3;
  swiatlo += lin(uSky) * pow(plama(q, cS, r * 0.9), 1.6) * 0.2;

  // Wstęga zorzy: ostra krawędź dolna, miękki zanik ku górze, pionowe smugi kurtyny.
  float xn = q.x / (2.0 * k.x);
  float yr = -0.62 * xn * (k.y * 2.0) * min(asp, 1.6) / 1.6 + 0.07 * sin(q.x * 2.1 / s + t * 0.12) + 0.07 * w.x;
  float d = q.y - yr;
  float profil = d > 0.0 ? exp(-d / (0.11 + 0.05 * w.y)) : exp(-pow(d / 0.028, 2.0));
  float kurtyna = 0.18 + 0.82 * pow(0.5 + 0.5 * szum(vec3(q.x * 7.0 / s, d * 1.6, t * 0.09)), 2.2);
  float x01 = clamp(0.5 + xn * 0.95, 0.0, 1.0);
  float zasieg = smoothstep(0.62, 0.3, abs(xn));
  swiatlo += aurora(x01) * profil * kurtyna * zasieg * 2.4 * uWstega;
  float d2 = q.y - (yr - 0.2 + 0.05 * w.y);
  float profil2 = d2 > 0.0 ? exp(-d2 / 0.12) : exp(-pow(d2 / 0.05, 2.0));
  swiatlo += aurora(clamp(x01 + 0.15, 0.0, 1.0)) * profil2 * kurtyna * zasieg * 0.4 * uWstega;

  swiatlo += lin(uIris) * 0.12 * plama(p, kp, 0.22) * uKursorSila;

  vec2 pn = p / k;
  swiatlo *= smoothstep(1.35, 0.3, length(pn * vec2(0.85, 1.0)));
  float gora = mix(1.0, smoothstep(0.5, -0.15, p.y), uMaska.x);
  float dol = mix(1.0, smoothstep(-0.5, 0.12, p.y), uMaska.y);
  swiatlo *= gora * dol;

  swiatlo = swiatlo * swiatlo / (swiatlo + 0.06);
  vec3 tlo = mix(lin(uTlo2), lin(uTlo), smoothstep(0.1, 0.9, length(pn)));
  tlo = mix(lin(uTlo), tlo, 0.6);
  vec3 c = tlo + swiatlo * uInt;
  fragColor = vec4(srgb(tonuj(c * 1.1)), 1.0);
}`,
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
