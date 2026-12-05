// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-web/src/landing/animations/hero-motion.tsx
// Responsibility:   Implements hero-motion.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
// Oprawa ruchowa trzech haseł pierwszego ekranu: kafle zbiegają się w jedno
// okno, świt nad horyzontem, zegar oddaje czas. Sam SVG i CSS, bez plików; warstwa leży pod
// tekstem kolumny hero, cykl trwa tyle co wariant hasła. Przy ograniczonym ruchu stoi kadr końcowy.

// Kafle siadają na górnej i dolnej krawędzi okna, poza tekstem kolumny hero.
const KAFLE = Array.from({ length: 10 }, (_, i) => {
  const kol = i % 5;
  const wiersz = Math.floor(i / 5);
  const kat = (i / 10) * Math.PI * 2;
  return { x: 214 + kol * 140, y: wiersz ? 344 : 14, dx: Math.cos(kat) * 620, dy: Math.sin(kat) * 420 };
});

const ISKRY = Array.from({ length: 24 }, (_, i) => {
  const kat = (i / 24) * Math.PI * 2;
  return { x: 500 + Math.cos(kat) * 70, y: 250 + Math.sin(kat) * 70, dx: (500 - (500 + Math.cos(kat) * 70)) * 0.9, dy: 560 - (250 + Math.sin(kat) * 70) };
});

function OknoZKafli() {
  return (
    <g className="hr-a1">
      <rect className="hr-a1-okno" x="120" y="40" width="760" height="330" rx="32" pathLength={100} />
      {KAFLE.map((k, i) => (
        <g key={i} className="hr-a1-kafel" style={{ "--dx": `${k.dx}px`, "--dy": `${k.dy}px`, "--i": i } as React.CSSProperties}>
          <rect x={k.x} y={k.y} width="52" height="52" rx="12" />
          <circle cx={k.x + 26} cy={k.y + 26} r="7" />
        </g>
      ))}
    </g>
  );
}

function Swit() {
  return (
    <g className="hr-a2">
      <rect className="hr-a2-horyzont" x="0" y="430" width="1000" height="170" fill="url(#hr-swit)" />
      <path className="hr-a2-luk" d="M410 470V400A90 90 0 0 1 590 400V470" />
      <circle className="hr-a2-punkt" cx="500" cy="390" r="22" />
      <circle className="hr-a2-lampa" cx="500" cy="200" r="260" fill="url(#hr-lampa)" />
    </g>
  );
}

function Zegar() {
  return (
    <g className="hr-a3">
      <circle className="hr-a3-tarcza" cx="500" cy="250" r="70" pathLength={100} />
      <line className="hr-a3-wskazowka" x1="500" y1="250" x2="500" y2="196" />
      <circle className="hr-a3-srodek" cx="500" cy="250" r="9" />
      {ISKRY.map((s, i) => (
        <circle
          key={i}
          className="hr-a3-iskra"
          cx={s.x}
          cy={s.y}
          r="3.5"
          style={{ "--dx": `${s.dx}px`, "--dy": `${s.dy}px`, "--i": i } as React.CSSProperties}
        />
      ))}
      <ellipse className="hr-a3-blysk" cx="500" cy="560" rx="150" ry="34" fill="url(#hr-lampa)" />
    </g>
  );
}

const WARIANTY = [OknoZKafli, Swit, Zegar];

export function HeroRuch({ wariant, wstrzymany }: { wariant: number; wstrzymany: boolean }) {
  const Wariant = WARIANTY[wariant % WARIANTY.length];
  return (
    <svg
      className="hero-ruch"
      viewBox="0 0 1000 600"
      preserveAspectRatio="xMidYMid slice"
      aria-hidden="true"
      focusable="false"
      data-wariant={wariant}
      data-wstrzymany={wstrzymany ? "true" : "false"}
    >
      <defs>
        <linearGradient id="hr-swit" x1="0" y1="1" x2="0" y2="0">
          <stop offset="0" stopColor="var(--color-brand-apricot)" stopOpacity="0.55" />
          <stop offset="0.5" stopColor="var(--color-brand-rose)" stopOpacity="0.28" />
          <stop offset="1" stopColor="var(--color-brand-sky)" stopOpacity="0" />
        </linearGradient>
        <radialGradient id="hr-lampa">
          <stop offset="0" stopColor="var(--color-brand-iris)" stopOpacity="0.35" />
          <stop offset="1" stopColor="var(--color-brand-sky)" stopOpacity="0" />
        </radialGradient>
      </defs>
      <Wariant key={wariant} />
    </svg>
  );
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
