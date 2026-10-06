"""Logo directions for Nexus One derived from the letter "o" (proposal sheet, 2026-10-01).

Family rules kept from Danaco Nexus: superellipse tile n=4.6 on an 84-unit grid, white figure of a
single 12-unit stroke with round caps, AI point r=6.5 concentric with the main arc, radial glare.
Changed for the product: the gradient and the figure (built on an "o").
"""
import math
from pathlib import Path

OUT = Path(__file__).parent
S = 512 / 84  # grid unit in pixels
C = 42.0      # tile centre
W = 12.0      # stroke width
R = 19.0      # axis radius of the main arc (as the parent arch)
DOT = 6.5

GRADIENTS = {
    # Laguna: cool, sea-like; shares only the Iris stop with Aurora.
    "laguna": [("#14D2B8", 0), ("#1FA8F0", 0.4), ("#5B6CFF", 0.75), ("#8B4DFF", 1)],
    # Zmierzch: deep indigo to coral, warm side moved to the bottom-right.
    "zmierzch": [("#3A3FD9", 0), ("#7A4DFF", 0.42), ("#E0559B", 0.78), ("#FF9A6B", 1)],
}


def superellipse(n=4.6, a=42.0, steps=360):
    pts = []
    for i in range(steps):
        t = 2 * math.pi * i / steps
        c, s = math.cos(t), math.sin(t)
        x = C + a * math.copysign(abs(c) ** (2 / n), c)
        y = C + a * math.copysign(abs(s) ** (2 / n), s)
        pts.append(f"{x * S:.2f},{y * S:.2f}")
    return "M" + " L".join(pts) + " Z"


def pt(cx, cy, r, deg):
    a = math.radians(deg)
    return cx + r * math.cos(a), cy + r * math.sin(a)


def arc(cx, cy, r, start, end):
    """Arc path from start to end degrees (clockwise in screen coordinates)."""
    x1, y1 = pt(cx, cy, r, start)
    x2, y2 = pt(cx, cy, r, end)
    sweep = (end - start) % 360
    large = 1 if sweep > 180 else 0
    return f"M{x1 * S:.2f},{y1 * S:.2f} A{r * S:.2f},{r * S:.2f} 0 {large} 1 {x2 * S:.2f},{y2 * S:.2f}"


def stroke(d):
    return (f'<path d="{d}" fill="none" stroke="#fff" stroke-width="{W * S:.2f}" '
            'stroke-linecap="round" stroke-linejoin="round"/>')


def dot(x=C, y=C, r=DOT):
    return f'<circle cx="{x * S:.2f}" cy="{y * S:.2f}" r="{r * S:.2f}" fill="#fff"/>'


def spiral(start, sweep, r0, r1, steps=120):
    pts = []
    for i in range(steps + 1):
        f = i / steps
        x, y = pt(C, C, r0 + (r1 - r0) * f, start + sweep * f)
        pts.append(f"{x * S:.2f},{y * S:.2f}")
    return "M" + " L".join(pts)


def figure(name):
    if name == "przejscie":
        # "o" with a doorway: the right part of the ring steps outwards, leaving a passage to the web.
        return stroke(arc(C - 2, C, R, 62, 298)) + stroke(arc(C + 6, C, R, -34, 34)) + dot(C - 2, C)
    if name == "satelita":
        # Orbit "o": the ring opens at the top right, where one satellite travels on the orbit.
        sx, sy = pt(C, C, R, -50)
        return stroke(arc(C, C, R, -2, 262)) + dot() + dot(sx, sy, W / 2)
    if name == "spirala":
        # One line around the AI point that never closes: the end passes outside the start.
        return stroke(spiral(-60, 330, R - 2.5, R + 3.5)) + dot()
    raise ValueError(name)


def tile(figure_svg, gradient, size=512):
    stops = "".join(f'<stop offset="{o}" stop-color="{c}"/>' for c, o in GRADIENTS[gradient])
    return f'''<svg xmlns="http://www.w3.org/2000/svg" width="{size}" height="{size}" viewBox="0 0 512 512">
<defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1">{stops}</linearGradient>
<radialGradient id="glow" cx="25%" cy="12%" r="75%"><stop offset="0" stop-color="#fff" stop-opacity=".3"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient></defs>
<path d="{superellipse()}" fill="url(#g)"/><path d="{superellipse()}" fill="url(#glow)"/>
{figure_svg}</svg>'''


if __name__ == "__main__":
    for name in ("przejscie", "satelita", "spirala"):
        for gradient in GRADIENTS:
            (OUT / f"znak-{name}-{gradient}.svg").write_text(tile(figure(name), gradient))
