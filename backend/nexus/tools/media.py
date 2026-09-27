"""Narzędzia audio i wideo: przeróbki FFmpeg i wycinanie ciszy (auto-editor)."""

from __future__ import annotations

import re
import shutil
from pathlib import Path
from typing import Literal

from PIL import Image
from pydantic import Field

from nexus.tools.base import (
    OutputFile,
    ToolContext,
    ToolError,
    ToolInput,
    ToolResult,
    image_preview,
    registry,
)
from nexus.tools.common import file_kind, with_suffix

TIME = re.compile(r"^\d{1,2}(:\d{2}){0,2}(\.\d+)?$")
#: Próg głośności, poniżej którego fragment jest ciszą (ułamek pełnej skali, auto-editor).
PROGI_CISZY = {"lagodny": 0.02, "sredni": 0.04, "ostry": 0.07}


def _program(nazwa: str, czego_dotyczy: str) -> str:
    """Ścieżka polecenia serwera albo błąd zrozumiały dla użytkownika."""
    sciezka = shutil.which(nazwa)
    if not sciezka:
        raise ToolError(f"{czego_dotyczy} jest niedostępne na tym serwerze.")
    return sciezka


def _dlugosc(ctx: ToolContext, sciezka: Path) -> float | None:
    """Długość nagrania w sekundach albo ``None``, gdy ffprobe jej nie poda."""
    wynik = ctx.run_command(
        ["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", str(sciezka)],
        timeout=60,
    )
    try:
        return round(float(wynik.stdout.strip()), 1)
    except ValueError:
        return None


class MediaInput(ToolInput):
    file_id: str = Field(description="Plik audio lub wideo.")
    operation: Literal[
        "convert", "extract_audio", "trim", "compress_video", "thumbnail", "normalize_audio", "resize_video"
    ] = Field(description="Operacja.")
    target_format: Literal["mp4", "webm", "mp3", "wav", "m4a", "ogg", "flac", "gif", "jpg"] | None = Field(
        None, description="Format wyniku (dla convert/extract_audio)."
    )
    start: str | None = Field(None, description="Początek fragmentu (trim/thumbnail), np. '00:01:30'.")
    end: str | None = Field(None, description="Koniec fragmentu (trim), np. '00:02:10'.")
    height: int | None = Field(None, ge=144, le=4320, description="Wysokość wideo (resize_video).")
    quality: Literal["high", "medium", "small"] = Field("medium", description="Kompromis jakość/rozmiar.")


@registry.register(
    "media_process",
    """Tnie, konwertuje i odchudza nagrania dźwiękowe oraz filmy.
Zmienia format, wyciąga ścieżkę dźwiękową, wycina fragment, kompresuje i skaluje wideo,
wyrównuje głośność (EBU R128) i zapisuje klatkę podglądu (FFmpeg).""",
    MediaInput,
)
def media_process(ctx: ToolContext, args: MediaInput) -> ToolResult:
    file = ctx.file(args.file_id)
    if file_kind(file) not in {"audio", "video"}:
        raise ToolError(f"{file.name} nie jest plikiem audio/wideo.")
    for value in (args.start, args.end):
        if value and not TIME.match(value):
            raise ToolError(f"Nieprawidłowy czas: {value}")
    crf = {"high": "20", "medium": "26", "small": "32"}[args.quality]
    source = str(file.path)
    command = ["ffmpeg", "-hide_banner", "-y"]
    if args.operation == "thumbnail":
        target = ctx.output_path(with_suffix(file.name, ".jpg", "_klatka"))
        command += ["-ss", args.start or "00:00:01", "-i", source, "-frames:v", "1", "-q:v", "2", str(target)]
    elif args.operation == "extract_audio":
        extension = args.target_format or "mp3"
        target = ctx.output_path(with_suffix(file.name, f".{extension}", "_audio"))
        command += ["-i", source, "-vn"] + (["-q:a", "2"] if extension == "mp3" else []) + [str(target)]
    elif args.operation == "trim":
        if not args.start and not args.end:
            raise ToolError("Podaj start i/lub end fragmentu.")
        extension = args.target_format or file.suffix.lstrip(".")
        target = ctx.output_path(with_suffix(file.name, f".{extension}", "_fragment"))
        window = (["-ss", args.start] if args.start else []) + (["-to", args.end] if args.end else [])
        codecs = ["-c:v", "libx264", "-crf", crf, "-c:a", "aac"] if file_kind(file) == "video" else []
        command += ["-i", source, *window, *codecs, str(target)]
    elif args.operation in {"compress_video", "resize_video"}:
        target = ctx.output_path(with_suffix(file.name, ".mp4", "_skompresowane"))
        scale = ["-vf", f"scale=-2:{args.height}"] if args.height else []
        command += [
            "-i",
            source,
            *scale,
            "-c:v",
            "libx264",
            "-preset",
            "medium",
            "-crf",
            crf,
            "-c:a",
            "aac",
            "-b:a",
            "128k",
            "-movflags",
            "+faststart",
            str(target),
        ]
    elif args.operation == "normalize_audio":
        target = ctx.output_path(with_suffix(file.name, file.suffix or ".mp3", "_znormalizowane"))
        command += ["-i", source, "-af", "loudnorm=I=-16:TP=-1.5:LRA=11", "-c:v", "copy", str(target)]
    else:
        extension = args.target_format or ("mp4" if file_kind(file) == "video" else "mp3")
        target = ctx.output_path(with_suffix(file.name, f".{extension}"))
        extra = ["-vf", "fps=10,scale=640:-2"] if extension == "gif" else []
        command += ["-i", source, *extra, str(target)]
    ctx.progress(f"FFmpeg: {args.operation} {file.name}")
    ctx.run_command(command, timeout=3600)
    images = []
    if target.suffix == ".jpg":
        images.append(image_preview(Image.open(target), 1024))
    return ToolResult(
        {"output": target.name, "operation": args.operation},
        f"FFmpeg ({args.operation}): {file.name}",
        images=images,
        files=[OutputFile(target, target.name, f"{args.operation} {file.name}")],
    )


class CiszaInput(ToolInput):
    file_id: str = Field(
        description="Nagranie dźwiękowe albo film z przerwami: wykład, podcast, nagranie ekranu, vlog, "
        "notatka głosowa."
    )
    prog: Literal["lagodny", "sredni", "ostry"] = Field(
        "sredni",
        description="Co jest ciszą: lagodny — tylko wyraźna cisza (bezpieczny dla mowy z pauzami), "
        "sredni — typowe przestoje, ostry — także ciche tło i szmery.",
    )
    margines_s: float = Field(
        0.25,
        ge=0.0,
        le=1.5,
        description="Ile sekundy zostawić przed mową i po niej, żeby cięcia nie ucinały słów.",
    )


@registry.register(
    "cut_silence",
    """Wycina z nagrania ciszę i przestoje: pauzy w wykładzie, martwe chwile w podcaście,
czekanie na nagraniu ekranu. Obraz i dźwięk są cięte razem, a przed mową i po niej zostaje
krótki margines, żeby nie ucinać słów. Wynik ma ten sam format co źródło i podaje, ile czasu
ubyło. Do wycięcia konkretnego fragmentu służy media_process (trim).""",
    CiszaInput,
)
def cut_silence(ctx: ToolContext, args: CiszaInput) -> ToolResult:
    program = _program("auto-editor", "Wycinanie ciszy")
    file = ctx.file(args.file_id)
    if file_kind(file) not in {"audio", "video"}:
        raise ToolError(f"{file.name} nie jest plikiem audio/wideo.")
    target = ctx.output_path(with_suffix(file.name, file.suffix or ".mp4", "_bez_ciszy"))
    ctx.progress(f"Wycinanie ciszy: {file.name}")
    ctx.run_command(
        [
            program,
            str(file.path),
            "--edit",
            f"audio:threshold={PROGI_CISZY[args.prog]}",
            "--margin",
            f"{args.margines_s:g}s",
            "-o",
            str(target),
            "--no-open",
        ],
        timeout=3600,
    )
    if not target.is_file():
        raise ToolError(f"Wycinanie ciszy z {file.name} nie dało pliku wynikowego.")
    przed, po = _dlugosc(ctx, file.path), _dlugosc(ctx, target)
    ubylo = round(przed - po, 1) if przed is not None and po is not None else None
    return ToolResult(
        {"output": target.name, "sekundy_przed": przed, "sekundy_po": po, "wycieto_sekund": ubylo},
        f"Bez ciszy: {file.name}" + (f" (−{ubylo} s)" if ubylo is not None else ""),
        files=[OutputFile(target, target.name, f"{file.name} bez ciszy i przestojów")],
    )
