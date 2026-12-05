"""Typy zdarzeń strumienia zadania (SSE).

Wygenerowano przez tools/nexus/events-sse/generate.py ze events-sse.json; nie edytować ręcznie.
"""

from __future__ import annotations

from typing import Any, Final, Literal, NotRequired, TypedDict

TYPY_ZDARZEN: Final = (
    "run.started",
    "text.delta",
    "text.block",
    "thinking.delta",
    "tool.pending",
    "tool.started",
    "tool.progress",
    "tool.finished",
    "notice",
    "dopisek",
    "dopisek.odebrany",
    "zaznaczenie",
    "run.completed",
    "run.failed",
    "run.cancelled",
)
ZDARZENIA_KONCOWE: Final = frozenset(
    {
        "run.completed",
        "run.failed",
        "run.cancelled",
    }
)
#: Zdarzenia, które zostają po okresie przechowywania pełnej treści (nexus.process_cleanup).
ZDARZENIA_KLUCZOWE: Final = (
    "run.started",
    "run.completed",
    "run.failed",
    "run.cancelled",
)



class DaneRunStarted(TypedDict):
    """Początek przebiegu."""

    mode: NotRequired[str]


class DaneTextDelta(TypedDict):
    """Kolejny fragment odpowiedzi."""

    text: str
    parent_tool_use_id: NotRequired[str]


class DaneTextBlock(TypedDict):
    """Granica bloku tekstu."""

    parent_tool_use_id: NotRequired[str]


class DaneThinkingDelta(TypedDict):
    """Fragment rozumowania agenta."""

    text: str


class DaneToolPending(TypedDict):
    """Agent przygotowuje wywołanie narzędzia."""

    name: str


class DaneToolStarted(TypedDict):
    """Początek wywołania narzędzia."""

    tool_use_id: str
    name: str
    input: dict[str, Any]
    parent_tool_use_id: NotRequired[str]
    agent: NotRequired[dict[str, Any]]


class DaneToolProgress(TypedDict):
    """Postęp narzędzia."""

    tool_use_id: str
    name: NotRequired[str]
    text: str


class DaneToolFinished(TypedDict):
    """Koniec wywołania narzędzia."""

    tool_use_id: str
    name: str
    status: Literal["done", "error", "cancelled"]
    summary: str
    files: list[Any]
    duration_ms: int
    parent_tool_use_id: NotRequired[str]
    data: NotRequired[dict[str, Any]]


class DaneNotice(TypedDict):
    """Komunikat dla użytkownika (na przykład wznowienie na streszczeniu rozmowy)."""

    text: str


class DaneDopisek(TypedDict):
    """Wiadomość dopisana w trakcie pracy."""

    id: int
    text: str
    files: list[Any]
    stan: Literal["oczekuje", "przekazana", "odebrana"]


class DaneDopisekOdebrany(TypedDict):
    """Agent odebrał dopisek."""

    id: int


class DaneZaznaczenie(TypedDict):
    """Prośba agenta o zaznaczenie obiektu myszką (ask_user_selection)."""

    id: str
    plik: dict[str, Any]
    szerokosc: int
    wysokosc: int
    rodzaj: Literal["zdjecie", "film"]
    pytanie: str


class DaneRunCompleted(TypedDict):
    """Przebieg zakończony powodzeniem."""

    error: str
    usage: dict[str, Any]
    saldo: NotRequired[int]


class DaneRunFailed(TypedDict):
    """Przebieg zakończony błędem."""

    error: str
    usage: dict[str, Any]
    saldo: NotRequired[int]


class DaneRunCancelled(TypedDict):
    """Przebieg anulowany."""

    error: str
    usage: dict[str, Any]
    saldo: NotRequired[int]


def sprawdz_typ_zdarzenia(typ: str) -> None:
    """Zgłasza ``ValueError`` dla typu spoza schematu: klienci nie znają innych zdarzeń."""
    if typ not in TYPY_ZDARZEN:
        raise ValueError(f"Zdarzenie {typ!r} nie występuje w schemacie zdarzeń SSE.")
