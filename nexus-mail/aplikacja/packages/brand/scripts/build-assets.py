#!/usr/bin/env python3
"""Rasterises the Nexus Mail SVG sources into every platform icon and store asset.

Requires `rsvg-convert` (librsvg). ICO and ICNS containers are written directly: both formats
accept embedded PNG images, so no image library is needed.
"""
import json
import shutil
import struct
import subprocess
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
SVG = ROOT / "svg"
OUT = ROOT / "dist"


def render(source: Path, target: Path, width: int, height: int | None = None, background: str | None = None) -> bytes:
    target.parent.mkdir(parents=True, exist_ok=True)
    command = ["rsvg-convert", "-w", str(width), "-o", str(target)]
    if height is not None:
        command += ["-h", str(height), "--keep-aspect-ratio"]
    if background is not None:
        command += ["-b", background]
    subprocess.run([*command, str(source)], check=True)
    return target.read_bytes()


def padded_svg(glyph_scale: float, name: str, background: str | None = None, *, glyph_only: bool = False) -> Path:
    """Signet centred on a square canvas, for platforms that apply their own mask or safe zone."""
    signet = (SVG / ("glyph.svg" if glyph_only else "signet.svg")).read_text(encoding="utf-8")
    inner = signet[signet.index(">", signet.index("<svg")) + 1 : signet.rindex("</svg>")]
    size = 84 / glyph_scale
    offset = (size - 84) / 2
    fill = f'<rect width="{size}" height="{size}" fill="{background}"/>' if background else ""
    content = (
        f'<svg xmlns="http://www.w3.org/2000/svg" width="{size:.2f}" height="{size:.2f}" viewBox="0 0 {size:.2f} {size:.2f}">'
        f'{fill}<g transform="translate({offset:.2f} {offset:.2f})">{inner}</g></svg>'
    )
    path = OUT / "intermediate" / f"{name}.svg"
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(content, encoding="utf-8")
    return path


def write_ico(target: Path, images: dict[int, bytes]) -> None:
    header = struct.pack("<HHH", 0, 1, len(images))
    offset = 6 + 16 * len(images)
    entries, payload = b"", b""
    for size, data in sorted(images.items()):
        entries += struct.pack("<BBBBHHII", size % 256, size % 256, 0, 0, 1, 32, len(data), offset + len(payload))
        payload += data
    target.write_bytes(header + entries + payload)


ICNS_TYPES = {b"icp4": 16, b"icp5": 32, b"ic11": 32, b"icp6": 64, b"ic12": 64, b"ic07": 128,
              b"ic08": 256, b"ic13": 256, b"ic09": 512, b"ic14": 512, b"ic10": 1024}


def write_icns(target: Path, images: dict[int, bytes]) -> None:
    body = b"".join(kind + struct.pack(">I", len(images[size]) + 8) + images[size] for kind, size in ICNS_TYPES.items())
    target.write_bytes(b"icns" + struct.pack(">I", len(body) + 8) + body)


def main() -> None:
    if OUT.exists():
        shutil.rmtree(OUT)
    signet = SVG / "signet.svg"
    png = lambda size: render(signet, OUT / "png" / f"signet-{size}.png", size)
    sizes = {size: png(size) for size in (16, 24, 32, 48, 64, 128, 256, 512, 1024)}

    web = OUT / "web"
    web.mkdir(parents=True)
    shutil.copy(signet, web / "favicon.svg")
    write_ico(web / "favicon.ico", {s: sizes[s] for s in (16, 32, 48)})
    render(padded_svg(0.8, "apple-touch", "#FFFFFF"), web / "apple-touch-icon.png", 180)
    render(signet, web / "icon-192.png", 192)
    render(signet, web / "icon-512.png", 512)
    render(padded_svg(0.8, "maskable"), web / "icon-maskable-512.png", 512)
    (web / "manifest-icons.json").write_text(json.dumps([
        {"src": "/icon-192.png", "sizes": "192x192", "type": "image/png"},
        {"src": "/icon-512.png", "sizes": "512x512", "type": "image/png"},
        {"src": "/icon-maskable-512.png", "sizes": "512x512", "type": "image/png", "purpose": "maskable"},
    ], indent=2) + "\n", encoding="utf-8")

    desktop = OUT / "desktop"
    desktop.mkdir(parents=True)
    write_ico(desktop / "icon.ico", {s: sizes[s] for s in (16, 24, 32, 48, 64, 128, 256)})
    write_icns(desktop / "icon.icns", sizes)
    for size in (32, 128, 256, 512):
        shutil.copy(OUT / "png" / f"signet-{size}.png", desktop / f"{size}x{size}.png")
    shutil.copy(OUT / "png" / "signet-256.png", desktop / "128x128@2x.png")
    shutil.copy(OUT / "png" / "signet-512.png", desktop / "icon.png")

    # Android adaptive icons: 108 dp canvas, the foreground must sit in the central 66 dp circle.
    android = OUT / "android"
    foreground = padded_svg(66 / 108 * 1.25, "android-foreground", glyph_only=True)
    background = OUT / "intermediate" / "android-background.svg"
    squircle = (SVG / "signet-flat.svg").read_text(encoding="utf-8")
    defs = squircle[squircle.index("<defs>") : squircle.index("</defs>") + 7]
    background.write_text(
        f'<svg xmlns="http://www.w3.org/2000/svg" width="108" height="108" viewBox="0 0 1 1">{defs}'
        '<rect width="1" height="1" fill="url(#nm-g)"/></svg>', encoding="utf-8")
    for density, scale in {"mdpi": 1, "hdpi": 1.5, "xhdpi": 2, "xxhdpi": 3, "xxxhdpi": 4}.items():
        folder = android / f"mipmap-{density}"
        render(foreground, folder / "ic_launcher_foreground.png", int(108 * scale))
        render(background, folder / "ic_launcher_background.png", int(108 * scale))
        render(signet, folder / "ic_launcher.png", int(48 * scale))
        render(padded_svg(66 / 108 * 1.25, "android-monochrome", glyph_only=True), folder / "ic_launcher_monochrome.png", int(108 * scale))
    render(signet, android / "play-store-icon-512.png", 512)

    # iOS draws its own corner mask, so the icon is the full-bleed gradient with the glyph.
    ios = OUT / "ios" / "AppIcon.appiconset"
    full_bleed = OUT / "intermediate" / "ios.svg"
    glyph = (SVG / "glyph.svg").read_text(encoding="utf-8")
    glyph_body = glyph[glyph.index(">", glyph.index("<svg")) + 1 : glyph.rindex("</svg>")]
    full_bleed.write_text(
        f'<svg xmlns="http://www.w3.org/2000/svg" width="84" height="84" viewBox="0 0 84 84">{defs}'
        f'<rect width="84" height="84" fill="url(#nm-g)"/>{glyph_body}</svg>', encoding="utf-8")
    render(full_bleed, ios / "AppIcon-1024.png", 1024, background="#7B5CFF")
    (ios / "Contents.json").write_text(json.dumps({
        "images": [{"filename": "AppIcon-1024.png", "idiom": "universal", "platform": "ios", "size": "1024x1024"}],
        "info": {"author": "nexus-mail-brand", "version": 1},
    }, indent=2) + "\n", encoding="utf-8")

    splash = OUT / "splash"
    for theme, color in {"light": "#F9FAFE", "dark": "#0D0F17"}.items():
        render(padded_svg(0.25, f"splash-{theme}", color), splash / f"splash-{theme}.png", 2048)
    stores = OUT / "store"
    logo = (SVG / "logo-horizontal-light.svg").read_text(encoding="utf-8")
    feature = OUT / "intermediate" / "feature.svg"
    feature.write_text(
        '<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="1024" height="500">'
        '<rect width="1024" height="500" fill="#F9FAFE"/>'
        f'<svg x="152" y="200" width="720" height="140" viewBox="0 0 432 84">{logo[logo.index(">", logo.index("<svg")) + 1 : logo.rindex("</svg>")]}</svg></svg>',
        encoding="utf-8")
    render(feature, stores / "feature-graphic-1024x500.png", 1024)
    shutil.rmtree(OUT / "intermediate")


if __name__ == "__main__":
    main()
