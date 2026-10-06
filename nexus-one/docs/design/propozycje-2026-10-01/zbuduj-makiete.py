"""Fills okno-szablon.html with the logo marks (logo.py) and toolbar icons -> okno-przegladarki.html."""
import json
from pathlib import Path

import logo

HERE = Path(__file__).parent


def icon(body):
    return ('<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" '
            f'stroke-linecap="round" stroke-linejoin="round">{body}</svg>')


ICONS = {
    "I_BACK": icon('<path d="M19 12H5M12 19l-7-7 7-7"/>'),
    "I_FWD": icon('<path d="M5 12h14M12 5l7 7-7 7"/>'),
    "I_RELOAD": icon('<path d="M21 12a9 9 0 1 1-2.6-6.4L21 8"/><path d="M21 3v5h-5"/>'),
    "I_SHIELD": icon('<path d="M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z"/><path d="M9 12l2 2 4-4"/>'),
    "I_SPARK": icon('<path d="M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8z"/><path d="M19 15l.8 2.2L22 18l-2.2.8L19 21l-.8-2.2L16 18l2.2-.8z"/>'),
    "I_CLOUD": icon('<path d="M7 18a5 5 0 1 1 1-9.9A6 6 0 0 1 19.5 10 4 4 0 0 1 18 18z"/>'),
    "I_COLL": icon('<rect x="3" y="4" width="7" height="7" rx="2"/><rect x="14" y="4" width="7" height="7" rx="2"/><rect x="3" y="15" width="7" height="5" rx="2"/><rect x="14" y="15" width="7" height="5" rx="2"/>'),
    "I_SPACES": icon('<rect x="3" y="5" width="18" height="14" rx="3"/><path d="M3 9h18M8 5v4"/>'),
    "I_PUZZLE": icon('<path d="M10 4a2 2 0 1 1 4 0v2h4v4h-2a2 2 0 1 0 0 4h2v4h-4v-2a2 2 0 1 0-4 0v2H6v-4h2a2 2 0 1 0 0-4H6V6h4z"/>'),
    "I_DL": icon('<path d="M12 4v11M7 10l5 5 5-5M5 20h14"/>'),
    "I_MENU": icon('<circle cx="12" cy="5" r="1"/><circle cx="12" cy="12" r="1"/><circle cx="12" cy="19" r="1"/>'),
    "I_SEARCH": icon('<circle cx="11" cy="11" r="7"/><path d="M20 20l-4-4"/>'),
    "I_CLIP": icon('<path d="M21 11l-8.5 8.5a5 5 0 0 1-7-7L14 4a3.5 3.5 0 0 1 5 5l-8.5 8.5a2 2 0 0 1-3-3L15 7"/>'),
    "I_MIC": icon('<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/>'),
    "I_SEND": icon('<path d="M5 12h14M13 6l6 6-6 6"/>'),
    "I_NOTE": icon('<path d="M5 4h10l4 4v12H5z"/><path d="M15 4v4h4M8 13h8M8 17h5"/>'),
    "I_HIST": icon('<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>'),
    "I_GEAR": icon('<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/>'),
}

marks = {}
for name in ("satelita", "przejscie", "spirala"):
    marks[name] = {}
    for gradient in logo.GRADIENTS:
        svg = logo.tile(logo.figure(name), gradient).replace('width="512" height="512" ', "")
        # Unique gradient ids: the mark appears several times in one document.
        marks[name][gradient] = svg.replace('id="g"', f'id="g-{name}-{gradient}"').replace(
            "url(#g)", f"url(#g-{name}-{gradient})").replace('id="glow"', f'id="w-{name}-{gradient}"').replace(
            "url(#glow)", f"url(#w-{name}-{gradient})")

html = (HERE / "okno-szablon.html").read_text()
for key, value in ICONS.items():
    html = html.replace("{{" + key + "}}", value)
html = html.replace("{{MARKS_JSON}}", json.dumps(marks))
assert "{{" not in html, "unfilled placeholder"
(HERE / "okno-przegladarki.html").write_text(html)
print("okno-przegladarki.html", len(html))
