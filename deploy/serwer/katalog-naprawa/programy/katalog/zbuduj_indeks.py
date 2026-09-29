#!/usr/bin/env python3
"""Buduje z rejestru katalog/rejestr/*.json wczytywanie programów przez PATH:
- blok "programy serwera danaco" w ~/.profile kont (/danaco/uzytkownik/*/.profile): indeks poleceń
  według katalogów i PATH ze wszystkimi katalogami poleceń, wpisane wprost w plik (bez wczytywania
  innego pliku); blok wymienia się przy każdym biegu, reszta pliku zostaje; zmieniane są tylko
  profile, które blok już mają (albo dawne wczytanie sciezki.sh),
- /danaco/programy/katalog/sciezki.sh - ten sam PATH dla powłok bez logowania (wczytuje go ~/.bashrc).

Opisy programów podaje polecenie `programy` (w PATH, czyta rejestr wprost) — osobnego pliku
spisu nie ma. Nic z tego nie trafia do CLAUDE.md.

Uruchomienie: python3 /danaco/programy/katalog/zbuduj_indeks.py [--sprawdz]
              python3 /danaco/programy/katalog/zbuduj_indeks.py --profil WEJSCIE WYJSCIE
                (tylko ~/.profile: WEJSCIE z blokiem wymienionym na bieżący zapisuje do WYJSCIE)
"""
import glob
import json
import os
import sys
import textwrap
from collections import defaultdict
from datetime import date

PROGRAMY = "/danaco/programy"
REJESTR = os.path.join(PROGRAMY, "katalog", "rejestr")
SCIEZKI = os.path.join(PROGRAMY, "katalog", "sciezki.sh")
PROFILE = "/danaco/uzytkownik/*/.profile"
BLOK_POCZATEK = "# >>> programy serwera danaco >>>"
BLOK_KONIEC = "# <<< programy serwera danaco <<<"
# Wiersze poprzedniej wersji ~/.profile (wczytanie sciezki.sh), które zastępuje blok.
STARE_WIERSZE = (
    "# Programy serwera Danaco: wszystkie katalogi polecen na poczatku PATH",
    "# /danaco/programy/katalog/zbuduj_indeks.py). Spis programow z opisami",
    "[ -r /danaco/programy/katalog/sciezki.sh ] && . /danaco/programy/katalog/sciezki.sh",
)


def wczytaj():
    wpisy, pominiete = [], []
    for plik in sorted(glob.glob(os.path.join(REJESTR, "*.json"))):
        with open(plik, encoding="utf-8") as f:
            dane = json.load(f)
        for w in dane["narzedzia"]:
            (wpisy if os.path.exists(w["sciezka"]) else pominiete).append(w)
    return wpisy, pominiete


def polecenie(w):
    """Nazwa polecenia do uruchomienia po nazwie albo None (opis, katalog, plik niewykonywalny)."""
    nazwa, cel = w["polecenie"], w["sciezka"]
    if " " in nazwa or "(" in nazwa or not (os.path.isfile(cel) and os.access(cel, os.X_OK)):
        return None
    return nazwa


def katalogi_polecen(wpisy):
    """Katalogi poleceń do PATH: /danaco/programy/bin, katalogi /danaco z PATH w /etc/environment (ta sama
    kolejność co przy logowaniu przez PAM), potem katalogi programów z rejestru, których polecenia nie ma
    w żadnym z nich. Środowiska Pythona (srodowiska/*/bin, */srodowisko/bin) tylko te z /etc/environment -
    każde ma własne python i pip."""
    kolejnosc = [os.path.join(PROGRAMY, "bin")]
    try:
        with open("/etc/environment", encoding="utf-8") as f:
            for wiersz in f:
                if wiersz.startswith("PATH="):
                    kolejnosc += [k for k in wiersz.split("=", 1)[1].strip().strip('"').split(":") if k]
    except OSError:
        pass
    kolejnosc = [k for k in kolejnosc if k.startswith("/danaco/")]
    for w in wpisy:
        nazwa = polecenie(w)
        if nazwa is None:
            continue
        katalog = os.path.dirname(w["sciezka"])
        if not katalog.startswith("/danaco/") or "/srodowiska/" in katalog or katalog.endswith("/srodowisko/bin"):
            continue
        if not any(os.path.exists(os.path.join(k, nazwa)) for k in kolejnosc):
            kolejnosc.append(katalog)
    wynik = []
    for k in kolejnosc:
        if k not in wynik and os.path.isdir(k):
            wynik.append(k)
    return wynik


def dopisz_path(linie):
    """Katalogi programów na początek PATH, bez powtórzeń; działa w sh i bash, można wczytać wielokrotnie."""
    return linie + [
        'danaco_nowa="$DANACO_PROGRAMY_PATH"',
        "danaco_ifs=$IFS",
        "IFS=:",
        "for danaco_k in $PATH; do",
        '    case ":$danaco_nowa:" in',
        '        *":$danaco_k:"*) ;;',
        '        *) danaco_nowa="$danaco_nowa:$danaco_k" ;;',
        "    esac",
        "done",
        "IFS=$danaco_ifs",
        "PATH=$danaco_nowa",
        "export PATH DANACO_PROGRAMY_PATH",
        "unset danaco_nowa danaco_k danaco_ifs",
    ]


def zbuduj_sciezki(katalogi):
    return "\n".join(dopisz_path([
        "# Wygenerowano z rejestru programow (/danaco/programy/katalog/zbuduj_indeks.py) - nie edytowac recznie.",
        "# Katalogi polecen programow serwera Danaco dla powlok bez logowania (wczytuje go ~/.bashrc); powloka",
        "# logowania ma to samo wprost w bloku ~/.profile. Opisy programow: programy <temat>, programy -p <nazwa>.",
        'DANACO_PROGRAMY_PATH="' + ":".join(katalogi) + '"',
    ])) + "\n"


def zbuduj_blok_profilu(katalogi, wpisy):
    """Blok ~/.profile: indeks poleceń według katalogu, w którym powłoka je znajdzie, i PATH wprost."""
    widoczne, systemowe = defaultdict(set), defaultdict(set)
    for w in wpisy:
        nazwa = polecenie(w)
        if nazwa is None:
            continue
        katalog = next((k for k in katalogi if os.path.exists(os.path.join(k, nazwa))), None)
        if katalog:
            widoczne[katalog].add(nazwa)
        else:
            systemowe[os.path.dirname(w["sciezka"])].add(nazwa)
    razem = sum(len(n) for n in widoczne.values())
    razem_systemowe = sum(len(n) for n in systemowe.values())
    linie = [
        BLOK_POCZATEK,
        "# Wygenerowano z rejestru programow (/danaco/programy/katalog/zbuduj_indeks.py) - nie edytowac recznie;",
        "# nowy program: wpis w /danaco/programy/katalog/rejestr/*.json i ponowny bieg zbuduj_indeks.py.",
        f"# Indeks programow serwera Danaco ({date.today().isoformat()}): {razem + razem_systemowe} polecen - {razem} w "
        f"{len(katalogi)} katalogach",
        f"# /danaco (na poczatku PATH, nizej) i {razem_systemowe} systemowych. Opis programu: programy -p <nazwa>;",
        "# szukanie po temacie: programy <temat>.",
    ]

    def wypisz(katalog, nazwy):
        nazwy = sorted(nazwy, key=str.lower)
        linie.append("#")
        linie.append(f"# {katalog} ({len(nazwy)})")
        linie.extend("#   " + wiersz for wiersz in textwrap.wrap(" ".join(nazwy), 104, break_on_hyphens=False))

    for k in katalogi:
        wypisz(k, widoczne.get(k, ()))
    linie.append("#")
    linie.append("# Programy systemowe z rejestru (katalogi systemu, w PATH od logowania):")
    for k in sorted(systemowe):
        wypisz(k, systemowe[k])
    linie.append("")
    linie.append(f"DANACO_PROGRAMY_PATH={katalogi[0]}")
    linie += [f"DANACO_PROGRAMY_PATH=$DANACO_PROGRAMY_PATH:{k}" for k in katalogi[1:]]
    return "\n".join(dopisz_path(linie) + [BLOK_KONIEC]) + "\n"


def wstaw_blok(tresc, blok):
    """Treść ~/.profile z blokiem: wymienia istniejący blok albo dopisuje go na końcu (usuwa stare wiersze)."""
    if BLOK_POCZATEK in tresc and BLOK_KONIEC in tresc:
        przed, reszta = tresc.split(BLOK_POCZATEK, 1)
        po = reszta.split(BLOK_KONIEC, 1)[1].lstrip("\n")
        return przed + blok + ("\n" + po if po else "")
    wiersze = [w for w in tresc.splitlines() if not w.startswith(STARE_WIERSZE)]
    while wiersze and not wiersze[-1].strip():
        wiersze.pop()
    return "\n".join(wiersze) + "\n\n" + blok


def zapisz(sciezka, tresc):
    tymczasowy = sciezka + ".nowy"
    with open(tymczasowy, "w", encoding="utf-8") as f:
        f.write(tresc)
    if os.path.exists(sciezka):
        stan = os.stat(sciezka)
        os.chmod(tymczasowy, stan.st_mode & 0o7777)
        if os.geteuid() == 0:
            os.chown(tymczasowy, stan.st_uid, stan.st_gid)
    os.replace(tymczasowy, sciezka)


def main():
    wpisy, pominiete = wczytaj()
    katalogi = katalogi_polecen(wpisy)
    blok = zbuduj_blok_profilu(katalogi, wpisy)
    if len(sys.argv) == 4 and sys.argv[1] == "--profil":
        with open(sys.argv[2], encoding="utf-8") as f:
            zapisz(sys.argv[3], wstaw_blok(f.read(), blok))
        print(f"{sys.argv[3]}: zapisano (blok: {len(katalogi)} katalogow)")
        return
    if "--sprawdz" not in sys.argv:
        zapisz(SCIEZKI, zbuduj_sciezki(katalogi))
        os.chmod(SCIEZKI, 0o644)
        print(f"{SCIEZKI}: zapisano ({len(katalogi)} katalogow)")
        for profil in sorted(glob.glob(PROFILE)):
            if not os.access(profil, os.W_OK):
                print(f"{profil}: bez prawa zapisu - pominiety")
                continue
            with open(profil, encoding="utf-8") as f:
                stara = f.read()
            if BLOK_POCZATEK not in stara and STARE_WIERSZE[-1] not in stara:
                print(f"{profil}: bez bloku programow - pominiety")
                continue
            nowa = wstaw_blok(stara, blok)
            if nowa != stara:
                zapisz(profil, nowa)
                print(f"{profil}: blok programow zapisany")
    print(f"wpisow: {len(wpisy)}, pominietych (brak sciezki): {len(pominiete)}, katalogow PATH: {len(katalogi)}")
    for w in pominiete:
        print(f"  brak: {w['polecenie']} {w['sciezka']}")


if __name__ == "__main__":
    main()
