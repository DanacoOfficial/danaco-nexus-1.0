#!/bin/sh
# krita-mcp-krita: uruchamia Krite bez ekranu (xvfb) z wtyczka Krita MCP Bridge (HTTP 127.0.0.1:5678) dla serwera krita-mcp.
# Wtyczka kopiowana do ~/.local/share/krita/pykrita przy pierwszym uruchomieniu; konczy sie Ctrl+C / kill.
# PYTHONHOME/PYTHONPATH wskazuja Pythona z paczki Krity (bez nich skrypty Krity nie widza PyQt6 ani modulow stdlib).
P=/danaco/programy/grafika/krita-mcp/program
A=/danaco/programy/grafika/krita/program/app/usr
D="$HOME/.local/share/krita/pykrita"
mkdir -p "$D" "$HOME/.config"
[ -d "$D/kritamcp" ] || cp -r "$P/krita-plugin/kritamcp" "$D/"
[ -f "$D/kritamcp.desktop" ] || cp "$P/krita-plugin/kritamcp.desktop" "$D/"
R="$HOME/.config/kritarc"
if ! grep -q '^enable_kritamcp=true' "$R" 2>/dev/null; then
  if grep -q '^\[python\]' "$R" 2>/dev/null; then sed -i '/^\[python\]/a enable_kritamcp=true' "$R"; else printf '\n[python]\nenable_kritamcp=true\n' >> "$R"; fi
fi
export PYTHONHOME="$A" PYTHONPATH="$A/lib/python3.13/site-packages"
# -noreset: Krita kilka razy łączy się z ekranem; bez tego Xvfb restartuje się między połączeniami i Krita pada (xcb).
exec xvfb-run -a -s "-noreset -screen 0 1920x1080x24" /danaco/programy/bin/krita --nosplash "$@"
