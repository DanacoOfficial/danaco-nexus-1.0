#!/usr/bin/env python3
# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           packages/nexus-mail-brand/scripts/build-assets.py
# Responsibility:   Implements build-assets.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0, 2026-12-05
# License:          see the LICENSE file or https://www.danaco-group.pl
"""Generates every Nexus Mail brand asset from one direction definition.

Usage: build-assets.py [--direction ID] [--out DIR]

A direction whose status is not "zatwierdzony" is refused when it comes from `active.txt`;
trying it needs both `--direction` and `--out`.

The direction is a file in `directions/` (see `mark.py`); without `--direction` the id in `directions/active.txt`
is used. Output lands in `dist/<id>/` and is never copied into the applications by this script: wiring the
files into `apps/*` is a separate, reviewed step (the target paths are listed in `documentation/assets.md`).

Output folders: `svg`, `web`, `desktop`, `ios`, `android`, `expo`, `splash`, `store`, `email`, `bimi`, plus `index.json`
with the size and SHA-256 of every file. Needs `rsvg-convert` (librsvg). ICO and ICNS containers are written
directly because both formats accept embedded PNG images.
"""
import argparse
import hashlib
import json
import shutil
import struct
import subprocess
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import mark  # noqa: E402

ROOT = Path(__file__).resolve().parent.parent
SURFACE_LIGHT, SURFACE_DARK = mark.SURFACE["light"], mark.SURFACE["dark"]
SMALL_LIMIT = 24
ANDROID_SCALE = {"glyph": 0.70, "mark": 0.60}


def render(svg: str, target: Path | None, width: int, height: int | None = None, background: str | None = None) -> bytes:
    command = ["rsvg-convert", "-f", "png", "-w", str(width)]
    if height is not None:
        command += ["-h", str(height)]
    if background is not None:
        command += ["-b", background]
    result = subprocess.run(command, input=svg.encode("utf-8"), check=True, stdout=subprocess.PIPE)
    if target is not None:
        target.parent.mkdir(parents=True, exist_ok=True)
        target.write_bytes(result.stdout)
    return result.stdout


def write(target: Path, content: str) -> None:
    target.parent.mkdir(parents=True, exist_ok=True)
    target.write_text(content, encoding="utf-8")


def mark_png(direction: dict, variant: str, size: int, target: Path | None = None) -> bytes:
    return render(mark.mark_svg(direction, variant, small=size <= SMALL_LIMIT), target, size)


def icon_png(direction: dict, size: int, target: Path | None = None, scale: float | None = None, dark: bool = False) -> bytes:
    return render(app_icon(direction, 1024, scale, dark), target, size)


def app_icon(direction: dict, size: int, scale: float | None = None, dark: bool = False) -> str:
    """Full-bleed app icon; the dark variant swaps the background for the dark surface and uses the dark palette."""
    if not dark:
        return mark.app_icon_svg(direction, size, scale, small=False)
    icon = dict(direction["appIcon"])
    icon["background"] = {"type": "flat", "color": SURFACE_DARK}
    icon["glow"] = False
    if icon.get("mode", "glyph") == "mark":
        variant = direction.copy()
        variant["appIcon"] = icon
        defs, body = mark.mark_parts(direction, "dark", "nm")
        scale = mark.app_icon_scale(direction) if scale is None else scale
        unit = size / mark.TILE
        offset = size * (1 - scale) / 2
        background = mark.app_background_markup(variant, size)
        content = f'{background}<defs>{defs}</defs><g transform="translate({offset:.3f} {offset:.3f}) scale({unit * scale:.5f})">{body}</g>'
        return f'<svg xmlns="http://www.w3.org/2000/svg" width="{size}" height="{size}" viewBox="0 0 {size} {size}">{content}</svg>\n'
    variant = direction.copy()
    variant["appIcon"] = icon
    return mark.app_icon_svg(variant, size, scale)


def tinted_icon(direction: dict, size: int) -> str:
    """Single-colour icon for the iOS tinted appearance: black ground, white foreground."""
    scale = mark.app_icon_scale(direction)
    defs, body = mark.app_foreground(direction, "nm", monochrome=True)
    unit = size / mark.TILE
    offset = size * (1 - scale) / 2
    return (
        f'<svg xmlns="http://www.w3.org/2000/svg" width="{size}" height="{size}" viewBox="0 0 {size} {size}">'
        f'<rect width="{size}" height="{size}" fill="#000000"/><defs>{defs}</defs>'
        f'<g transform="translate({offset:.3f} {offset:.3f}) scale({unit * scale:.5f})">{body}</g></svg>\n'
    )


def foreground_svg(direction: dict, size: int, scale: float, monochrome: bool = False, small: bool = False) -> str:
    defs, body = mark.app_foreground(direction, "nm", small=small, monochrome=monochrome)
    unit = size / mark.TILE
    offset = size * (1 - scale) / 2
    return (
        f'<svg xmlns="http://www.w3.org/2000/svg" width="{size}" height="{size}" viewBox="0 0 {size} {size}">'
        f'<defs>{defs}</defs><g transform="translate({offset:.3f} {offset:.3f}) scale({unit * scale:.5f})">{body}</g></svg>\n'
    )


def centered_svg(inner_defs: str, inner: str, width: int, height: int, unit_width: float, unit_height: float, fit: float, background: str | None) -> str:
    """Places content of `unit_width` x `unit_height` units centred on a canvas, covering `fit` of its shorter side."""
    scale = min(width / unit_width, height / unit_height) * fit
    x = (width - unit_width * scale) / 2
    y = (height - unit_height * scale) / 2
    fill = f'<rect width="{width}" height="{height}" fill="{background}"/>' if background else ""
    return (
        f'<svg xmlns="http://www.w3.org/2000/svg" width="{width}" height="{height}" viewBox="0 0 {width} {height}">'
        f'<defs>{inner_defs}</defs>{fill}<g transform="translate({x:.3f} {y:.3f}) scale({scale:.5f})">{inner}</g></svg>\n'
    )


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


def build_svg(direction: dict, out: Path) -> None:
    svg = out / "svg"
    for variant, name in (("light", "jasny"), ("dark", "ciemny"), ("mono-black", "mono-czarny"), ("mono-white", "mono-bialy")):
        write(svg / f"mark-{name}.svg", mark.mark_svg(direction, variant))
    for variant, name in (("light", "light"), ("dark", "dark"), ("mono-black", "mono-black"), ("mono-white", "mono-white")):
        write(svg / f"logo-horizontal-{name}.svg", mark.logo_svg(direction, variant))
    for variant in ("light", "dark", "mono-black", "mono-white"):
        write(svg / f"logo-vertical-{variant}.svg", mark.stacked_logo_svg(direction, variant))
    defs, body = mark.app_foreground(direction, "nm")
    write(svg / "glyph.svg", mark.document(mark.TILE, mark.TILE, defs, body, "Nexus Mail"))
    write(svg / "app-icon.svg", mark.app_icon_svg(direction, 1024))
    write(svg / "logo-mark.json", json.dumps(mark.logo_mark(direction), ensure_ascii=False) + "\n")


def build_web(direction: dict, out: Path) -> None:
    web = out / "web"
    write(web / "favicon.svg", mark.mark_svg(direction, "light"))
    write(web / "favicon-dark.svg", mark.mark_svg(direction, "dark"))
    write(web / "safari-pinned-tab.svg", mark.mark_svg(direction, "mono-black"))
    sizes = {size: mark_png(direction, "light", size) for size in (16, 24, 32, 48, 64, 128, 256)}
    write_ico(web / "favicon.ico", {size: sizes[size] for size in (16, 32, 48)})
    icon_png(direction, 180, web / "apple-touch-icon.png")
    mark_png(direction, "light", 192, web / "icon-192.png")
    mark_png(direction, "light", 512, web / "icon-512.png")
    icon_png(direction, 512, web / "icon-maskable-512.png", scale=0.8 * mark.app_icon_scale(direction) if mark.app_icon_scale(direction) < 1 else 0.7)
    og = mark.logo_parts(direction, "light", "nm")
    render(centered_svg(og[0], og[1], 1200, 630, 432, 84, 0.5, SURFACE_LIGHT), web / "og-image.png", 1200, 630)
    manifest = {
        "name": "Nexus Mail",
        "short_name": "Nexus Mail",
        "start_url": "/",
        "display": "standalone",
        "background_color": SURFACE_LIGHT,
        "theme_color": direction["brandColor"],
        "icons": [
            {"src": "/icons/icon-192.png", "sizes": "192x192", "type": "image/png", "purpose": "any"},
            {"src": "/icons/icon-512.png", "sizes": "512x512", "type": "image/png", "purpose": "any"},
            {"src": "/icons/icon-maskable-512.png", "sizes": "512x512", "type": "image/png", "purpose": "maskable"},
            {"src": "/icons/favicon.svg", "sizes": "any", "type": "image/svg+xml"},
        ],
    }
    write(web / "manifest.webmanifest", json.dumps(manifest, indent=2, ensure_ascii=False) + "\n")
    write(web / "head.html", (
        '<link rel="icon" href="/icons/favicon.svg" type="image/svg+xml" media="(prefers-color-scheme: light)">\n'
        '<link rel="icon" href="/icons/favicon-dark.svg" type="image/svg+xml" media="(prefers-color-scheme: dark)">\n'
        '<link rel="icon" href="/icons/favicon.ico" sizes="48x48">\n'
        '<link rel="apple-touch-icon" href="/icons/apple-touch-icon.png">\n'
        '<link rel="mask-icon" href="/icons/safari-pinned-tab.svg" color="' + direction["brandColor"] + '">\n'
        '<link rel="manifest" href="/manifest.webmanifest">\n'
        '<meta name="theme-color" content="' + direction["brandColor"] + '">\n'
    ))


def build_desktop(direction: dict, out: Path) -> None:
    desktop = out / "desktop"
    desktop.mkdir(parents=True, exist_ok=True)
    sizes = {size: mark_png(direction, "light", size) for size in (16, 24, 32, 48, 64, 128, 256, 512, 1024)}
    write_ico(desktop / "icon.ico", {size: sizes[size] for size in (16, 24, 32, 48, 64, 128, 256)})
    write_icns(desktop / "icon.icns", sizes)
    for size in (32, 128, 256, 512):
        (desktop / f"{size}x{size}.png").write_bytes(sizes[size])
    (desktop / "128x128@2x.png").write_bytes(sizes[256])
    (desktop / "icon.png").write_bytes(sizes[512])
    for size in (30, 44, 71, 89, 107, 142, 150, 284, 310):
        mark_png(direction, "light", size, desktop / f"Square{size}x{size}Logo.png")
    mark_png(direction, "light", 50, desktop / "StoreLogo.png")


IOS_SIZES = [
    ("iphone", 20, (2, 3)), ("iphone", 29, (2, 3)), ("iphone", 40, (2, 3)), ("iphone", 60, (2, 3)),
    ("ipad", 20, (1, 2)), ("ipad", 29, (1, 2)), ("ipad", 40, (1, 2)), ("ipad", 76, (1, 2)), ("ipad", 83.5, (2,)),
]


def build_ios(direction: dict, out: Path) -> None:
    folder = out / "ios" / "AppIcon.appiconset"
    images = []
    for idiom, points, scales in IOS_SIZES:
        for scale in scales:
            pixels = round(points * scale)
            name = f"AppIcon-{idiom}-{points:g}@{scale}x.png"
            icon_png(direction, pixels, folder / name)
            images.append({"filename": name, "idiom": idiom, "scale": f"{scale}x", "size": f"{points:g}x{points:g}"})
    icon_png(direction, 1024, folder / "AppIcon-marketing-1024.png")
    images.append({"filename": "AppIcon-marketing-1024.png", "idiom": "ios-marketing", "scale": "1x", "size": "1024x1024"})
    render(app_icon(direction, 1024, dark=True), folder / "AppIcon-dark-1024.png", 1024)
    render(tinted_icon(direction, 1024), folder / "AppIcon-tinted-1024.png", 1024)
    images.append({"appearances": [{"appearance": "luminosity", "value": "dark"}], "filename": "AppIcon-dark-1024.png", "idiom": "universal", "platform": "ios", "size": "1024x1024"})
    images.append({"appearances": [{"appearance": "luminosity", "value": "tinted"}], "filename": "AppIcon-tinted-1024.png", "idiom": "universal", "platform": "ios", "size": "1024x1024"})
    write(folder / "Contents.json", json.dumps({"images": images, "info": {"author": "xcode", "version": 1}}, indent=2) + "\n")


ANDROID_DENSITIES = {"mdpi": 1, "hdpi": 1.5, "xhdpi": 2, "xxhdpi": 3, "xxxhdpi": 4}
ADAPTIVE_XML = (
    '<?xml version="1.0" encoding="utf-8"?>\n'
    '<adaptive-icon xmlns:android="http://schemas.android.com/apk/res/android">\n'
    '    <background android:drawable="@mipmap/ic_launcher_background"/>\n'
    '    <foreground android:drawable="@mipmap/ic_launcher_foreground"/>\n'
    '    <monochrome android:drawable="@mipmap/ic_launcher_monochrome"/>\n'
    "</adaptive-icon>\n"
)


def build_android(direction: dict, out: Path) -> None:
    android = out / "android"
    scale = ANDROID_SCALE[direction["appIcon"].get("mode", "glyph")]
    background = mark.app_background_markup(direction, 108)
    background_svg = f'<svg xmlns="http://www.w3.org/2000/svg" width="108" height="108" viewBox="0 0 108 108">{background}</svg>\n'
    for density, factor in ANDROID_DENSITIES.items():
        folder = android / f"mipmap-{density}"
        render(background_svg, folder / "ic_launcher_background.png", int(108 * factor))
        render(foreground_svg(direction, 108, scale), folder / "ic_launcher_foreground.png", int(108 * factor))
        render(foreground_svg(direction, 108, scale, monochrome=True), folder / "ic_launcher_monochrome.png", int(108 * factor))
        legacy = int(48 * factor)
        icon_png(direction, legacy, folder / "ic_launcher.png")
        round_svg = (
            f'<svg xmlns="http://www.w3.org/2000/svg" width="1024" height="1024" viewBox="0 0 1024 1024"><defs><clipPath id="r"><circle cx="512" cy="512" r="512"/></clipPath></defs>'
            f'<g clip-path="url(#r)">{mark.app_icon_inner(direction, 1024)}</g></svg>'
        )
        render(round_svg, folder / "ic_launcher_round.png", legacy)
        notification = foreground_svg(direction, 24, 0.9, monochrome=True, small=True)
        render(notification, android / f"drawable-{density}" / "ic_stat_notification.png", int(24 * factor))
    write(android / "mipmap-anydpi-v26" / "ic_launcher.xml", ADAPTIVE_XML)
    write(android / "mipmap-anydpi-v26" / "ic_launcher_round.xml", ADAPTIVE_XML)
    write(android / "values" / "ic_launcher_background.xml", (
        '<?xml version="1.0" encoding="utf-8"?>\n<resources>\n'
        f'    <color name="ic_launcher_background">{direction["brandColor"]}</color>\n</resources>\n'
    ))


def build_expo(direction: dict, out: Path) -> None:
    """Names match `apps/nexus-mail-mobile/assets` so that adopting a direction is a copy, not a rename."""
    expo = out / "expo"
    scale = ANDROID_SCALE[direction["appIcon"].get("mode", "glyph")]
    icon_png(direction, 1024, expo / "icon.png")
    render(f'<svg xmlns="http://www.w3.org/2000/svg" width="108" height="108" viewBox="0 0 108 108">{mark.app_background_markup(direction, 108)}</svg>\n', expo / "android-icon-background.png", 1024)
    render(foreground_svg(direction, 108, scale), expo / "android-icon-foreground.png", 1024)
    render(foreground_svg(direction, 108, scale, monochrome=True), expo / "android-icon-monochrome.png", 1024)
    for variant, name in (("light", "splash-icon.png"), ("dark", "splash-icon-dark.png")):
        defs, body = mark.mark_parts(direction, variant, "nm")
        render(centered_svg(defs, body, 1024, 1024, mark.TILE, mark.TILE, 0.5, None), expo / name, 1024)
    mark_png(direction, "light", 48, expo / "favicon.png")
    for theme in ("light", "dark"):
        for factor in (1, 2, 3):
            mark_png(direction, theme, 32 * factor, expo / f"logo-signet-{theme}@{factor}x.png")
            defs, body = mark.logo_parts(direction, theme, "nm")
            render(mark.document(432, 84, defs, body, "Nexus Mail"), expo / f"logo-horizontal-{theme}@{factor}x.png", round(432 / 84 * 32 * factor), 32 * factor)


def build_splash(direction: dict, out: Path) -> None:
    splash = out / "splash"
    for theme, surface in (("light", SURFACE_LIGHT), ("dark", SURFACE_DARK)):
        defs, body = mark.mark_parts(direction, theme, "nm")
        render(centered_svg(defs, body, 1290, 2796, mark.TILE, mark.TILE, 0.28, surface), splash / f"splash-{theme}-1290x2796.png", 1290, 2796)
        render(centered_svg(defs, body, 2048, 2048, mark.TILE, mark.TILE, 0.3, surface), splash / f"splash-{theme}-2048.png", 2048, 2048)
        logo_defs, logo_body = mark.logo_parts(direction, theme, "nm")
        render(centered_svg(logo_defs, logo_body, 2400, 1350, 432, 84, 0.5, surface), splash / f"splash-logo-{theme}-2400x1350.png", 2400, 1350)


def build_store(direction: dict, out: Path) -> None:
    store = out / "store"
    icon_png(direction, 1024, store / "app-store-1024.png")
    icon_png(direction, 512, store / "play-store-icon-512.png")
    for theme, surface in (("light", SURFACE_LIGHT), ("dark", SURFACE_DARK)):
        defs, body = mark.logo_parts(direction, theme, "nm")
        render(centered_svg(defs, body, 1024, 500, 432, 84, 0.62, surface), store / f"feature-graphic-{theme}-1024x500.png", 1024, 500)


def build_email(direction: dict, out: Path) -> None:
    """Signature artwork: PNG at 1x, 2x and 3x because mail clients scale images unevenly; SVG is not reliable in mail."""
    email = out / "email"
    for factor in (1, 2, 3):
        mark_png(direction, "light", 52 * factor, email / f"signature-mark@{factor}x.png")
        defs, body = mark.logo_parts(direction, "light", "nm")
        height = 40 * factor
        render(mark.document(432, 84, defs, body, "Nexus Mail"), email / f"signature-logo@{factor}x.png", round(432 / 84 * height), height)
    icon_png(direction, 256, email / "avatar-organization-256.png")


def tiny_ps_violations(svg: str) -> list[str]:
    forbidden = ("<mask", "<clipPath", "<filter", "<image", "<style", "<script", "<use", "href=", "<text", "<foreignObject")
    return [token for token in forbidden if token in svg]


def build_bimi(direction: dict, out: Path) -> None:
    """BIMI needs SVG Tiny Portable/Secure: square, solid background, no scripts, masks, clips or external references."""
    source = dict(direction)
    if direction.get("bimiGlyph"):
        source["glyph"] = direction["bimiGlyph"]
    defs, body = mark.mark_parts(source, "light", "nm")
    content = (
        f'<svg xmlns="http://www.w3.org/2000/svg" version="1.2" baseProfile="tiny-ps" viewBox="0 0 {mark.TILE} {mark.TILE}">'
        f'<title>Nexus Mail</title><defs>{defs}</defs><rect width="{mark.TILE}" height="{mark.TILE}" fill="#FFFFFF"/>'
        f'<g transform="translate(8.4 8.4) scale(0.8)">{body}</g></svg>\n'
    )
    problems = tiny_ps_violations(content)
    if problems:
        raise SystemExit(f"direction {direction['id']}: bimi.svg would use {', '.join(problems)}; add `bimiGlyph` to the direction file")
    write(out / "bimi" / "bimi.svg", content)


def build_index(out: Path) -> None:
    entries = {}
    for path in sorted(out.rglob("*")):
        if path.is_file() and path.name != "index.json":
            entries[path.relative_to(out).as_posix()] = {"bytes": path.stat().st_size, "sha256": hashlib.sha256(path.read_bytes()).hexdigest()}
    write(out / "index.json", json.dumps(entries, indent=2) + "\n")


BUILDERS = {
    "svg": build_svg, "web": build_web, "desktop": build_desktop, "ios": build_ios, "android": build_android,
    "expo": build_expo, "splash": build_splash, "store": build_store, "email": build_email, "bimi": build_bimi,
}


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("--direction", default=None, help="direction id; default: directions/active.txt")
    parser.add_argument("--out", type=Path, default=None, help="output directory; default: dist/<id>")
    parser.add_argument("--only", nargs="*", choices=sorted(BUILDERS), default=None, help="build only these asset groups")
    args = parser.parse_args()
    explicit = args.direction is not None
    direction = mark.load(args.direction or mark.active_direction())
    if not mark.is_usable(direction):
        status = mark.approval_status(direction)
        if not explicit:
            raise SystemExit(
                f"direction {direction['id']} has the status \"{status}\" and cannot be built into the applications; "
                "set the approved direction in directions/active.txt"
            )
        if args.out is None:
            raise SystemExit(
                f"direction {direction['id']} has the status \"{status}\"; a trial build needs an explicit --out outside dist/"
            )
    out = args.out or ROOT / "dist" / direction["id"]
    if out.exists() and not args.only:
        shutil.rmtree(out)
    for name, builder in BUILDERS.items():
        if args.only is None or name in args.only:
            builder(direction, out)
    build_index(out)
    print(f"{direction['id']}: {sum(1 for p in out.rglob('*') if p.is_file())} files in {out}")


if __name__ == "__main__":
    main()

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
