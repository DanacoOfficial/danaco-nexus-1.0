#!/usr/bin/python3
# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           tools/nexus/agent-config/hooks/consent_bash.py
# Responsibility:   Implements consent_bash.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0, 2026-12-05
# License:          see the LICENSE file or https://www.danaco-group.pl
"""Hook PreToolUse (Bash) agenta Nexusa w sesji Kod: zgoda na polecenie albo odmowa z powodem.

W sesji Kod agent pracuje poleceniami Bash w piaskownicy Nexusa (bwrap: tylko projekt i katalog
zadania do zapisu, sieć wyłącznie przez proxy). Piaskownica Bash Claude Code nie startuje
wewnątrz piaskownicy Nexusa (próba P1, 2026-10-02: „No permissions to create a new namespace”),
więc tryb ``acceptEdits`` bez reguły ``allow`` odrzucałby każde polecenie Bash. Zamiast szerokiej
reguły ``Bash`` zgodę daje ten hook: odmawia poleceń z listy niżej (każdy człon potoku i łańcucha
``&&``/``;``/``||``, także w ``$(…)`` i ``bash -c``), resztę zatwierdza. Reguły ``deny`` z ustawień
i ``--disallowed-tools`` obowiązują niezależnie od hooka.

Wejście: JSON zdarzenia hooka na stdin. Wyjście: JSON z ``permissionDecision`` (``allow``/``deny``).
Błąd hooka nie zatwierdza niczego — polecenie wraca wtedy do zwykłych reguł (odmowa).
"""

import json
import re
import shlex
import sys

#: Pierwsze słowo członu polecenia, którego agent nie uruchamia (podnoszenie uprawnień, zdalny
#: dostęp i surowe gniazda, usługi systemu).
ZAKAZANE = {
    "sudo",
    "su",
    "doas",
    "pkexec",
    "ssh",
    "scp",
    "sftp",
    "rsync",
    "nc",
    "ncat",
    "netcat",
    "socat",
    "telnet",
    "systemctl",
    "curl",
    "wget",
}
#: Zakazane pary „program podpolecenie”.
ZAKAZANE_PODPOLECENIA = {
    ("git", "push"),
    ("git", "fetch"),
    ("git", "pull"),
    ("git", "remote"),
    ("npm", "publish"),
}
POWLOKI = {"bash", "sh", "dash", "zsh"}
OPAKOWANIA = {
    "env",
    "nohup",
    "nice",
    "timeout",
    "time",
    "command",
    "exec",
    "xargs",
    "stdbuf",
}


def czlony(polecenie: str) -> list[list[str]]:
    """Człony polecenia powłoki (rozdzielone ``&&``, ``||``, ``;``, ``|``, nowym wierszem i ``$(…)``)."""
    tekst = re.sub(r"\$\(|`|\)", " ; ", polecenie)
    wynik = []
    for kawalek in re.split(r"&&|\|\||[;|\n&]", tekst):
        try:
            slowa = shlex.split(kawalek, comments=True)
        except ValueError:
            slowa = kawalek.split()
        if slowa:
            wynik.append(slowa)
    return wynik


def powod_odmowy(polecenie: str, glebokosc: int = 0) -> str:
    for slowa in czlony(polecenie):
        while slowa and ("=" in slowa[0] and not slowa[0].startswith("=") or slowa[0] in OPAKOWANIA):
            slowa = slowa[1:]
            # Opcje opakowania (na przykład timeout 10, env -i) — pomijamy do pierwszego słowa bez „-” i cyfr.
            while slowa and (slowa[0].startswith("-") or slowa[0].replace(".", "").isdigit()):
                slowa = slowa[1:]
        if not slowa:
            continue
        program = slowa[0].rsplit("/", 1)[-1]
        if program in ZAKAZANE:
            return f"polecenie {program} jest w sesji Kod niedostępne"
        if len(slowa) > 1 and (program, slowa[1]) in ZAKAZANE_PODPOLECENIA:
            return f"polecenie {program} {slowa[1]} jest w sesji Kod niedostępne"
        if program in POWLOKI and "-c" in slowa and glebokosc < 3:
            indeks = slowa.index("-c")
            if indeks + 1 < len(slowa):
                powod = powod_odmowy(slowa[indeks + 1], glebokosc + 1)
                if powod:
                    return powod
    return ""


def main() -> int:
    dane = json.load(sys.stdin)
    if dane.get("tool_name") != "Bash":
        return 0
    polecenie = str((dane.get("tool_input") or {}).get("command") or "")
    powod = powod_odmowy(polecenie)
    decyzja = {
        "hookEventName": "PreToolUse",
        "permissionDecision": "deny" if powod else "allow",
        "permissionDecisionReason": powod or "polecenie w piaskownicy sesji Kod Nexusa",
    }
    print(json.dumps({"hookSpecificOutput": decyzja}, ensure_ascii=False))
    return 0


if __name__ == "__main__":
    sys.exit(main())

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
