#!/usr/bin/env python3
# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           apps/nexus-web/scripts/tools.py
# Responsibility:   Implements tools.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0, 2026-12-05
# License:          see the LICENSE file or https://www.danaco-group.pl
"""Wypisuje katalog narzędzi agenta do `frontend/src/data/tools.ts`.

Źródłem prawdy jest rejestr `backend/nexus/tools` — ten sam, z którego korzysta serwer MCP.
Dzięki temu witryna i aplikacja nie mogą obiecać narzędzia, którego nie ma, ani przemilczeć
tego, które istnieje. Opis narzędzia bierzemy wprost z rejestru; przypisanie do dziedziny
i przykład użycia są tu, bo rejestr ich nie zna.

Uruchamiane razem z `assets.py` przed `dev`, `build` i `test`.

Liczba programów serwera na stronie (`LICZBA_PROGRAMOW`) to hasło „ponad 1200” (decyzja właściciela
10.10.2026), nie liczba z rejestru; rejestr (`$DANACO_NEXUS_1_PROGRAMS_DIR/catalog/registry`) daje liczbę
dziedzin, a gdy ma mniej programów niż hasło, skrypt to zgłasza. Bez rejestru (zmienne
DANACO_NEXUS_1_PROGRAMS_DIR i DANACO_NEXUS_1_REGISTRY_PROGRAMS nieustawione) skrypt zachowuje liczby z poprzednio
wygenerowanego pliku katalogu.
"""

from __future__ import annotations

import json
import os
import re
import sys
from pathlib import Path

REPO = Path(__file__).resolve().parents[3]
sys.path.insert(0, str(REPO / "services" / "nexus-api"))

# Dziedziny opisują, co człowiek chce zrobić, a nie jak to jest zbudowane.
# Kolejność jest kolejnością prezentacji.
DZIEDZINY: list[tuple[str, str, str, tuple[str, ...]]] = [
    (
        "projekt",
        "Projektowanie grafiki",
        "Logo, plakat, ulotka, ikona, baner i post powstają od zera, w rozmowie. "
        "Dostajesz plik wektorowy do dalszej edycji i PDF gotowy do druku.",
        ("program-grafika-wektorowa", "program-obraz-z-opisu", "program-diagram", "program-druk",
         "icon_find", "asset_library"),
    ),
    (
        "zdjecia",
        "Zdjęcia i obrazy",
        "Zdjęcie wraca poprawione, powiększone albo bez tła. "
        "Niczego nie instalujesz i nie uczysz się programu graficznego.",
        ("program-zdjecie-korekta", "program-zdjecie-tlo", "program-zdjecie-powieksz",
         "program-zdjecie-twarze", "program-zdjecie-koloryzacja", "ask_user_selection"),
    ),
    (
        "dokumenty",
        "Dokumenty i PDF",
        "Stos skanów, umów i faktur zamienia się w tekst, w którym da się szukać. "
        "Dokumenty rozdzielisz, złożysz na nowo i wyciągniesz z nich dane.",
        ("program-ocr", "program-pdf", "program-dokument", "program-sklad", "program-tlumaczenie",
         "extract_text", "view_pages", "check_grammar"),
    ),
    (
        "wiedza",
        "Wiedza i wyszukiwanie",
        "Pytasz własnymi słowami, a odpowiedź przychodzi z Twoich dokumentów, ze stron "
        "i z publikacji naukowych – razem z adresem źródła.",
        ("index_documents", "search_documents", "knowledge_save", "knowledge_read",
         "knowledge_notes", "web_search", "web_fetch_page", "browser_open", "browser_click",
         "browser_type", "browser_scroll", "browser_back", "scholar_search", "scholar_paper"),
    ),
    (
        "poczta",
        "Poczta i kalendarz",
        "Skrzynka i terminarz stoją w tym samym oknie co reszta pracy. "
        "Odpowiedź przygotowuje Nexus, wysyłasz ją Ty.",
        ("mail_list", "mail_read", "mail_search", "mail_draft", "mail_send",
         "calendar_list", "calendar_create", "calendar_update", "calendar_delete"),
    ),
    (
        "dzwiek",
        "Dźwięk i wideo",
        "Nagranie wraca jako tekst z napisami i czasem każdego słowa. "
        "Ze zdjęć i klipów powstaje gotowy film, a z opisu – piosenka, lektor albo animacja.",
        ("program-film", "program-muzyka", "program-lektor", "program-transkrypcja",
         "program-nagranie", "program-sciezki"),
    ),
    (
        "strony",
        "Strony internetowe",
        "Opisujesz stronę, oglądasz szkic i samodzielnie zatwierdzasz publikację. "
        "Każdą wersję da się zapisać i cofnąć.",
        ("program-strona-budowa", "site_kit_catalog", "asset_to_site", "site_vendor_assets",
         "site_list", "site_read_file", "site_write_file",
         "site_import_file", "site_delete_file", "site_save_version", "site_publish", "site_unpublish",
         "program-strona-audyt", "program-strona-zrzut", "program-strona-odchudzanie"),
    ),
    (
        "pliki",
        "Pliki i chmura",
        "Pliki zadania idą do archiwum albo do Twojej chmury osobistej, nie na cudzy dysk. "
        "Widzisz je potem także na telefonie.",
        ("inspect_files", "create_archive", "extract_archive",
         "cloud_browse", "cloud_import", "cloud_save"),
    ),
    (
        "aplikacje",
        "Aplikacje i kod",
        "Panel, strona sprzedażowa albo sklep powstaje z gotowej aplikacji przebranej w Twoją markę. "
        "Obok stoi kontrola jakości kodu i {programow} programów serwera do użycia na Twoich plikach.",
        ("app_templates", "app_from_template", "program-kod-kontrola", "srodowisko", "server_programs",
         "program_instrukcja", "run_program"),
    ),
    (
        "komputer",
        "Twój komputer",
        "Połącz komputer przez Nexus Desktop, a Nexus znajdzie plik na dysku, sprawdzi stan sprzętu, "
        "zrobi zrzut okna i wykona polecenie. Połączenie jest domyślnie wyłączone – włączasz je osobiście.",
        ("pc_info", "pc_find_files", "pc_read_file", "pc_screenshot", "pc_powershell"),
    ),
]

# Opisy dla klienta, które zastępują pierwsze zdanie opisu z rejestru. Opis w rejestrze jest pisany
# dla modelu i zawiera nazwy pól, poleceń i środowisk („szukaj_szablonu”, „python (dzwiek)”);
# klient ma dostać zdanie o tym, co dostaje, bez identyfikatorów i nazw poleceń serwera.
OPISY_DLA_KLIENTA: dict[str, str] = {
    "site_kit_catalog": (
        "Katalog tego, z czego można zbudować witrynę: ponad tysiąc otwartych szablonów z licencjami "
        "i opisem, biblioteki bloków oraz zestaw Danaco Web Kit – wzory dla branż, motywy, kroje "
        "nagłówków, gotowe sekcje i szablony aplikacji."
    ),
    "srodowisko": (
        "Prawdziwy Windows 11, Android 15 na telefonie i tablecie oraz Linux do budowy i testów aplikacji: "
        "każda sesja startuje z czystego systemu, a gotowe programy, instalatory i zrzuty ekranu trafiają "
        "do Twojego projektu. Do znaków, makiet, modeli 3D, animacji i filmów służy studio projektowe "
        "z ekranem na żywo w oknie Nexusa."
    ),
    "run_program": (
        "Uruchamia dowolny z ponad 500 programów serwera na plikach z rozmowy: nuty i MIDI, zdjęcia RAW "
        "i HDR, filtry obrazu, 3D i CAD, dźwięk, PDF, skład dokumentów i dane."
    ),
}

# Możliwości, które agent wykonuje sam programami serwera (``run_program``) — od 28.09.2026 nie
# ma na nie gotowców w rejestrze. Katalog mówi, co człowiek dostaje, a nie na czym to stoi:
# nazwy programów nie wychodzą do klienta (``backend/tests/test_identity.py``).
# Identyfikator → (nazwa, opis).
MOZLIWOSCI_PROGRAMOW: dict[str, tuple[str, str]] = {
    "program-grafika-wektorowa": (
        "Zaprojektuj grafikę",
        "Logo, znak, plakat, ulotka i wizytówka powstają jako grafika wektorowa do dalszej edycji i druku.",
    ),
    "program-obraz-z-opisu": (
        "Wygeneruj obraz z opisu",
        "Zdjęcie produktu, scena, tło albo ilustracja powstają z opisu, w kilku wariantach do wyboru.",
    ),
    "program-diagram": (
        "Narysuj diagram",
        "Schemat procesu, struktura firmy albo architektura systemu powstaje z opisu jako plik wektorowy.",
    ),
    "program-druk": (
        "Plik dla drukarni",
        "PDF do druku dostaje profil CMYK, spady i kontrolę krojów oraz rozdzielczości.",
    ),
    "program-zdjecie-korekta": (
        "Popraw zdjęcie",
        "Balans bieli, ekspozycja, kontrast i ostrość – zdjęcie wraca naturalne, bez przesadnego efektu.",
    ),
    "program-zdjecie-tlo": (
        "Wytnij z tła",
        "Produkt albo osoba wraca bez tła, z przezroczystością, gotowa do sklepu i ogłoszenia.",
    ),
    "program-zdjecie-powieksz": (
        "Powiększ obraz",
        "Małe albo rozmyte zdjęcie wraca kilkukrotnie większe i ostre, także do druku.",
    ),
    "program-zdjecie-twarze": (
        "Odtwórz twarze na zdjęciu",
        "Rozmyte twarze na starym zdjęciu wracają wyraźne, bez zmiany rysów.",
    ),
    "program-zdjecie-koloryzacja": (
        "Pokoloruj czarno-białe",
        "Stare zdjęcie czarno-białe wraca w naturalnych kolorach.",
    ),
    "program-ocr": (
        "Rozpoznaj tekst ze skanu",
        "Skan albo zdjęcie pisma staje się przeszukiwalnym PDF-em z polskim tekstem.",
    ),
    "program-pdf": (
        "Połącz i podziel PDF",
        "Strony łączysz, dzielisz, obracasz i porządkujesz, a stos skanów rozdzielasz na osobne pisma.",
    ),
    "program-dokument": (
        "Napisz dokument",
        "Pismo, raport albo oferta powstaje jako DOCX albo PDF z Twoich materiałów.",
    ),
    "program-sklad": (
        "Złóż dokument do druku",
        "Oferta, broszura albo e-book dostaje jednolity skład, krój i układ strony.",
    ),
    "program-tlumaczenie": (
        "Przetłumacz dokument",
        "Dokument wraca w innym języku z zachowanym układem, tabelami i numeracją.",
    ),
    "program-film": (
        "Złóż film ze zdjęć i klipów",
        "Ze zdjęć i klipów powstaje film z przejściami, napisami, lektorem i muzyką – też pionowy na rolki.",
    ),
    "program-muzyka": (
        "Skomponuj utwór",
        "Piosenka z polskim wokalem, podkład albo dżingiel powstaje z opisu stylu i tekstu.",
    ),
    "program-lektor": (
        "Nagraj lektora",
        "Tekst wraca jako nagranie polskiego lektora gotowe pod film, spot albo podcast.",
    ),
    "program-transkrypcja": (
        "Spisz nagranie",
        "Nagranie wraca jako tekst z podziałem na osoby i czasem każdego słowa, także jako napisy.",
    ),
    "program-nagranie": (
        "Oczyść i przytnij nagranie",
        "Szum znika, cisza zostaje wycięta, a głośność pasuje do Spotify, YouTube albo podcastu.",
    ),
    "program-sciezki": (
        "Rozdziel ścieżki utworu",
        "Z utworu wychodzi osobno wokal, perkusja, bas i reszta.",
    ),
    "program-strona-audyt": (
        "Zbadaj stronę WWW",
        "Szybkość, SEO i dostępność strony sprawdzone, z listą usterek do poprawy.",
    ),
    "program-strona-zrzut": (
        "Zrób zrzut strony",
        "Strona pokazana tak, jak zobaczy ją odwiedzający – na telefonie, tablecie i komputerze.",
    ),
    "program-strona-odchudzanie": (
        "Odchudź pliki strony",
        "Zdjęcia i grafiki strony tracą zbędne kilobajty bez widocznej zmiany, więc strona ładuje się szybciej.",
    ),
    "program-strona-budowa": (
        "Zbuduj stronę",
        "Strona powstaje z najlepiej dobranego szablonu, sekcji i motywu albo od zera – i dostaje Twoje treści i markę.",
    ),
    "program-kod-kontrola": (
        "Sprawdź jakość kodu",
        "Podatności, wpisane w kod hasła, znane luki bibliotek, powtórzenia i literówki w projekcie.",
    ),
}

# Przykład mówi, co użytkownik ma napisać, żeby narzędzie weszło do gry. Ma go każde
# narzędzie: w katalogu na stronie pusty przykład wygląda jak luka w ofercie.
PRZYKLADY: dict[str, str] = {
    "program-grafika-wektorowa": "Zaprojektuj logo dla mojej firmy – znak i nazwa, wersja do druku.",
    "program-obraz-z-opisu": "Zrób zdjęcie naszego kubka na drewnianym stole w porannym świetle – trzy wersje.",
    "program-diagram": "Narysuj schemat obiegu faktury w naszej firmie.",
    "program-druk": "Przygotuj tę ulotkę dla drukarni: papier powlekany, spad 3 mm.",
    "program-zdjecie-korekta": "Odśwież to zdjęcie z lat 90. i popraw kolory.",
    "program-zdjecie-tlo": "Wytnij produkt z tła i zapisz z przezroczystością.",
    "program-zdjecie-powieksz": "Powiększ ten skan czterokrotnie, ma iść do druku.",
    "program-zdjecie-twarze": "Twarze na tym starym zdjęciu rozmyły się – odtwórz je.",
    "program-zdjecie-koloryzacja": "Pokoloruj to zdjęcie dziadków z lat 50.",
    "program-ocr": "Rozpoznaj tekst z tych skanów i zrób przeszukiwalny PDF.",
    "program-pdf": "Ten PDF to kilka dokumentów – podziel go i nazwij według treści.",
    "program-dokument": "Napisz pismo do ubezpieczyciela w DOCX na podstawie tych dokumentów.",
    "program-sklad": "Złóż z tego ofertę do druku, w jednym stylu i z naszym logo.",
    "program-tlumaczenie": "Przetłumacz tę instrukcję na angielski, zachowaj układ.",
    "program-film": "Złóż z tych dziesięciu zdjęć filmik promocyjny 9:16 z napisami i spokojnym podkładem.",
    "program-muzyka": "Skomponuj minutową piosenkę o naszej kawiarni: pop, gitara akustyczna, damski wokal.",
    "program-lektor": "Nagraj lektora do tego tekstu reklamy, spokojnie, pod film na YouTube.",
    "program-transkrypcja": "Spisz ten wywiad i zaznacz, kto mówi.",
    "program-nagranie": "W tym nagraniu słychać szum – wyczyść je i przygotuj pod Spotify.",
    "program-sciezki": "Wyciągnij z tego utworu tylko wokal.",
    "program-strona-audyt": "Sprawdź, czy moja strona nie ma błędów dostępności.",
    "program-strona-zrzut": "Pokaż, jak moja strona wygląda na telefonie.",
    "program-strona-odchudzanie": "Strona wolno się ładuje – odchudź zdjęcia.",
    "program-kod-kontrola": "Przejrzyj ten projekt pod kątem błędów i podatności.",
    "program-strona-budowa": "Zrób stronę dla mojej kancelarii – poważną, z cennikiem i kontaktem.",
    "design_vector": "Zaprojektuj logo dla mojej firmy – znak i nazwa, wersja do druku.",
    "design_compose": "Zrób baner na stronę z tym zdjęciem i hasłem u góry.",
    "enhance_photo": "Odśwież to zdjęcie z lat 90. i popraw kolory.",
    "retouch_portrait": "Przygotuj z tego zdjęcia portret do CV.",
    "upscale_image": "Powiększ ten skan czterokrotnie, ma iść do druku.",
    "remove_background": "Wytnij produkt z tła i zapisz z przezroczystością.",
    "change_background": "Zamień tło na jednolite szare jak w studiu.",
    "erase_objects": "Usuń przechodnia z lewej strony kadru.",
    "ocr_documents": "Rozpoznaj tekst z tych skanów i zrób przeszukiwalny PDF.",
    "detect_document_boundaries": "Ten PDF to kilka dokumentów – podziel go i nazwij według treści.",
    "pdf_merge": "Połącz te faktury w jeden plik w kolejności dat.",
    "pdf_split": "Wytnij z umowy strony 12–18.",
    "write_document": "Napisz pismo do ubezpieczyciela w DOCX na podstawie tych dokumentów.",
    "translate_document": "Przetłumacz tę instrukcję na angielski, zachowaj układ.",
    "check_grammar": "Sprawdź ten tekst przed wysłaniem.",
    "index_documents": "Dodaj te dokumenty do bazy wiedzy.",
    "search_documents": "Gdzie w moich dokumentach jest mowa o karencji?",
    "web_search": "Znajdź aktualne stawki i podaj źródła.",
    "scholar_search": "Poszukaj publikacji o pompach ciepła w budynkach z lat 90.",
    "mail_search": "Znajdź ostatnią wiadomość od księgowej.",
    "mail_draft": "Przygotuj odpowiedź z terminem, który mi pasuje.",
    "calendar_create": "Wpisz spotkanie z klientem we wtorek o 10.",
    "colorize_photo": "Pokoloruj to zdjęcie dziadków z lat 50.",
    "animate_photo": "Zrób z tego zdjęcia krótki film na Instagram.",
    "animate_explainer": "Wytłumacz mi na animacji, jak działa procent składany.",
    "typeset_document": "Złóż z tego ofertę do druku, w jednym stylu i z naszym logo.",
    "transcribe_speakers": "Spisz ten wywiad z czasem każdego słowa, potrzebuję dokładnych napisów.",
    "read_document_aloud": "Przeczytaj mi ten raport na głos, posłucham w samochodzie.",
    "restore_faces": "Twarze na tym starym zdjęciu rozmyły się – odtwórz je.",
    "inpaint_photo": "Usuń ten samochód z lewej strony zdjęcia.",
    "blur_background_by_depth": "Rozmyj tło tak, żeby wyglądało jak z lustrzanki.",
    "icon_find": "Wstaw tu ikonę koperty w tym samym stylu co reszta.",
    "ask_user_selection": "Zmień kolor tej kurtki na granatowy – pokażę ci, którą.",
    "video_to_gif": "Zrób GIF-a z fragmentu 00:10–00:15 tego filmu.",
    "web_audit": "Sprawdź, czy moja strona nie ma błędów dostępności.",
    "find_faces": "Rozdziel te dwieście zdjęć z wesela według osób.",
    "code_check": "Przejrzyj ten projekt pod kątem błędów i podatności.",
    "site_fonts_local": "Przenieś kroje mojej strony z Google na nasz serwer.",
    "site_vendor_assets": "Ściągnij na nasz serwer wszystko, co strona bierze z obcych serwerów.",
    "app_templates": "Jakie gotowe aplikacje masz na serwerze?",
    "app_from_template": "Załóż mi panel zamówień z gotowego szablonu i przebierz go w moją markę.",
    "clean_audio": "W tym nagraniu słychać szum – wyczyść je przed spisaniem.",
    "split_audio_tracks": "Wyciągnij z tego utworu tylko wokal.",
    "transcribe_audio": "Zamień to nagranie w notatkę ze spotkania.",
    "media_process": "Wytnij z nagrania fragment 00:30–02:00 i zapisz jako MP3.",
    "video_compose": "Złóż z tych dziesięciu zdjęć filmik promocyjny 9:16 z napisami i spokojnym podkładem.",
    "audio_compose": "Zrób spot radiowy: trzy zdania lektora i muzyka w tle.",
    "generate_image": "Zrób zdjęcie naszego kubka na drewnianym stole w porannym świetle – trzy wersje.",
    "generate_music": "Skomponuj minutową piosenkę o naszej kawiarni: pop, gitara akustyczna, damski wokal.",
    "voice_over": "Nagraj lektora do tego tekstu reklamy, spokojnie, pod film na YouTube.",
    "master_audio": "Przygotuj ten utwór do wysłania na Spotify.",
    "print_ready_pdf": "Przygotuj tę ulotkę dla drukarni: papier powlekany, spad 3 mm.",
    "render_diagram": "Narysuj schemat obiegu faktury w naszej firmie.",
    "cut_silence": "Wytnij ciszę i przestoje z nagrania wykładu.",
    "server_programs": "Jakie programy do nut i muzyki masz na serwerze?",
    "program_instrukcja": "Jak na serwerze złożyć nuty w LilyPond, żeby wyglądały jak z wydawnictwa?",
    "run_program": "Złóż nuty tej melodii w LilyPond i daj mi PDF z plikiem MIDI.",
    "srodowisko": "Zbuduj tę aplikację na Androida, uruchom ją na telefonie i pokaż mi zrzut ekranu.",
    "site_publish": "Opublikuj tę stronę pod moim adresem.",
    "site_from_kit": "Zrób stronę dla mojej kancelarii – poważną, z cennikiem i kontaktem.",
    "site_from_template": "Weź ten gotowy szablon bloga i zrób z niego moją stronę.",
    "lottie_library": "Wstaw na stronę animowaną ikonę ładowania.",
    "asset_library": "Pokaż, jakie masz ilustracje i tła do strony.",
    "asset_to_site": "Wstaw na stronę animowane tło zamiast płaskiego koloru.",
    "site_kit_catalog": "Pokaż, jakie masz wzory stron dla restauracji.",
    "browser_open": "Wejdź na tę stronę i sprawdź, czy mają jeszcze wolne terminy.",
    "browser_type": "Poszukaj tego na ich stronie i powiedz, co znalazłeś.",
    "create_archive": "Spakuj te pliki do jednego archiwum.",
    "cloud_save": "Zapisz wynik w mojej chmurze, w katalogu Faktury.",
    "pc_find_files": "Znajdź na moim komputerze umowę najmu z zeszłego roku.",
    "pc_screenshot": "Zrób zrzut mojego ekranu i powiedz, co jest nie tak.",
    "render_lottie": "Zrób z tej animacji zwykły film, żeby dało się ją wstawić na stronę.",
    "depth_map": "Policz, co jest na tym zdjęciu bliżej, a co dalej – potrzebuję maski pierwszego planu.",
    "convert_images": "Zamień te zdjęcia na PNG i złóż je w jeden PDF.",
    "imagemagick": "Przytnij to zdjęcie do kwadratu i dodaj białą ramkę.",
    "enhance_document_scan": "Ten skan jest krzywy i szary – wyprostuj go i wybiel tło.",
    "pdf_edit_pages": "Usuń z tego PDF-u puste strony i obróć te położone bokiem.",
    "convert_documents": "Zamień ten dokument Worda na PDF.",
    "extract_text": "Wyciągnij z tego PDF-u tylko tekst.",
    "view_pages": "Pokaż mi strony 3–5 tego dokumentu.",
    "convert_text_format": "Zrób z tego tekstu e-booka do czytnika.",
    "analyze_document_structure": "Wyciągnij z tej umowy tabelę z terminami, a nie tylko tekst.",
    "knowledge_save": "Zapisz tę stronę w kolekcji Dotacje.",
    "knowledge_read": "Pokaż, co mam zebrane w kolekcji Dotacje.",
    "knowledge_notes": "Dopisz do tej kolekcji notatkę z wnioskami z dzisiejszego czytania.",
    "web_fetch_page": "Przeczytaj tę stronę i powiedz, co z niej wynika.",
    "browser_click": "Kliknij przycisk Dalej i pokaż, co się pojawiło.",
    "browser_scroll": "Przewiń niżej i sprawdź, czy jest tam cennik.",
    "browser_back": "Wróć na poprzednią stronę.",
    "scholar_paper": "Pokaż szczegóły tej pracy i gotowy przypis.",
    "mail_list": "Co przyszło dziś na skrzynkę?",
    "mail_read": "Otwórz ostatnią wiadomość od biura i powiedz, czego dotyczy.",
    "mail_send": "Wyślij tę odpowiedź do klienta.",
    "calendar_list": "Co mam w kalendarzu w przyszłym tygodniu?",
    "calendar_update": "Przesuń spotkanie z czwartku na piątek na 14.",
    "calendar_delete": "Usuń z kalendarza odwołane szkolenie.",
    "edit_subtitles": "Te napisy spóźniają się o dwie sekundy – popraw czasy.",
    "site_list": "Pokaż moje strony i stan ich publikacji.",
    "site_read_file": "Pokaż, co jest teraz na stronie kontaktowej.",
    "site_write_file": "Zmień tekst na stronie głównej na ten nowy.",
    "site_import_file": "Wstaw moje logo na stronę.",
    "site_delete_file": "Usuń ze strony niepotrzebną podstronę z cennikiem.",
    "site_save_version": "Zapisz obecną wersję strony, zanim zacznę zmieniać układ.",
    "site_unpublish": "Zdejmij tę stronę z sieci.",
    "web_screenshot": "Pokaż, jak moja strona wygląda na telefonie.",
    "site_optimize_assets": "Strona wolno się ładuje – odchudź zdjęcia.",
    "inspect_files": "Sprawdź, czy w tym PDF-ie jest tekst, czy to tylko skan.",
    "extract_archive": "Rozpakuj to archiwum i rozpoznaj tekst we wszystkich skanach.",
    "cloud_browse": "Co mam w chmurze w katalogu Umowy?",
    "cloud_import": "Weź z mojej chmury faktury z marca.",
    "pc_info": "Komputer zwalnia – sprawdź, co go obciąża.",
    "pc_read_file": "Pokaż, co jest w tym pliku na moim pulpicie.",
    "pc_powershell": "Zrób miejsce na dysku C – wyczyść pliki tymczasowe.",
}


# Nazwa, którą widzi człowiek. Identyfikator z rejestru jest techniczny i po angielsku;
# na stronie i w aplikacji nie ma prawa się pojawić sam.
ETYKIETY: dict[str, str] = {
    "calendar_create": "Wpisz wydarzenie",
    "calendar_delete": "Usuń wydarzenie",
    "calendar_list": "Przejrzyj kalendarz",
    "calendar_update": "Zmień wydarzenie",
    "animate_photo": "Ożyw zdjęcie filmem",
    "animate_explainer": "Zrób animację wyjaśniającą",
    "analyze_document_structure": "Rozbierz dokument na części",
    "blur_background_by_depth": "Rozmyj tło jak obiektyw",
    "code_check": "Sprawdź jakość kodu",
    "site_fonts_local": "Kroje strony z serwera",
    "site_vendor_assets": "Zasoby strony z naszego serwera",
    "app_templates": "Gotowe aplikacje serwera",
    "app_from_template": "Załóż aplikację z szablonu",
    "site_optimize_assets": "Odchudź pliki strony",
    "web_audit": "Zbadaj stronę WWW",
    "web_screenshot": "Zrób zrzut strony",
    "browser_open": "Otwórz stronę w przeglądarce",
    "browser_click": "Kliknij na stronie",
    "browser_type": "Wypełnij pole na stronie",
    "browser_scroll": "Przewiń stronę",
    "browser_back": "Wróć na poprzednią stronę",
    "site_kit_catalog": "Przejrzyj wzory witryn",
    "site_from_kit": "Zbuduj witrynę z wzoru",
    "site_from_template": "Witryna z gotowego szablonu",
    "convert_text_format": "Zmień format tekstu",
    "depth_map": "Policz mapę głębi",
    "find_faces": "Znajdź osoby na zdjęciach",
    "edit_subtitles": "Popraw napisy",
    "icon_find": "Znajdź ikonę",
    "ask_user_selection": "Zaznacz obiekt myszką",
    "inpaint_photo": "Usuń duży element",
    "read_document_aloud": "Przeczytaj dokument na głos",
    "render_lottie": "Zamień animację Lottie",
    "lottie_library": "Gotowe animacje Lottie",
    "asset_library": "Biblioteka materiałów",
    "asset_to_site": "Materiał na stronę",
    "restore_faces": "Odtwórz twarze na zdjęciu",
    "transcribe_speakers": "Spisz rozmowę co do słowa",
    "typeset_document": "Złóż dokument do druku",
    "video_to_gif": "Zrób GIF z filmu",
    "change_background": "Zmień tło zdjęcia",
    "clean_audio": "Oczyść nagranie",
    "colorize_photo": "Pokoloruj czarno-białe",
    "design_compose": "Złóż baner lub post",
    "design_vector": "Zaprojektuj grafikę",
    "check_grammar": "Sprawdź tekst",
    "cloud_browse": "Przejrzyj chmurę",
    "cloud_import": "Pobierz z chmury",
    "cloud_save": "Zapisz w chmurze",
    "convert_documents": "Przekonwertuj dokument",
    "convert_images": "Przekonwertuj obraz",
    "create_archive": "Spakuj pliki",
    "detect_document_boundaries": "Rozdziel stos skanów",
    "enhance_document_scan": "Popraw skan",
    "enhance_photo": "Popraw zdjęcie",
    "erase_objects": "Wymaż obiekt",
    "extract_archive": "Rozpakuj archiwum",
    "extract_text": "Wyciągnij tekst",
    "imagemagick": "Obróbka na życzenie",
    "index_documents": "Dodaj do bazy wiedzy",
    "inspect_files": "Sprawdź pliki",
    "knowledge_notes": "Notatki w bazie wiedzy",
    "knowledge_read": "Czytaj bazę wiedzy",
    "knowledge_save": "Zapisz źródło",
    "mail_draft": "Przygotuj szkic",
    "mail_list": "Przejrzyj pocztę",
    "mail_read": "Przeczytaj wiadomość",
    "mail_search": "Znajdź wiadomość",
    "mail_send": "Wyślij wiadomość",
    "media_process": "Przetwórz audio i wideo",
    "video_compose": "Złóż film ze zdjęć i klipów",
    "audio_compose": "Złóż spot albo intro dźwiękowe",
    "generate_image": "Wygeneruj obraz z opisu",
    "generate_music": "Skomponuj utwór",
    "voice_over": "Nagraj lektora",
    "master_audio": "Mastering nagrania",
    "print_ready_pdf": "Plik dla drukarni",
    "render_diagram": "Narysuj diagram",
    "cut_silence": "Wytnij ciszę z nagrania",
    "server_programs": "Programy serwera",
    "program_instrukcja": "Instrukcja programu serwera",
    "run_program": "Uruchom program serwera",
    "srodowisko": "Zbuduj i przetestuj na Windows i Androidzie",
    "ocr_documents": "Rozpoznaj tekst ze skanu",
    "pc_find_files": "Znajdź plik na komputerze",
    "pc_info": "Stan komputera",
    "pc_powershell": "Wykonaj polecenie",
    "pc_read_file": "Podejrzyj plik na komputerze",
    "pc_screenshot": "Zrzut ekranu komputera",
    "pdf_edit_pages": "Poukładaj strony PDF",
    "pdf_merge": "Połącz w jeden PDF",
    "pdf_split": "Podziel PDF",
    "remove_background": "Wytnij z tła",
    "retouch_portrait": "Wyretuszuj portret",
    "scholar_paper": "Szczegóły publikacji",
    "scholar_search": "Szukaj publikacji naukowych",
    "search_documents": "Szukaj w swoich dokumentach",
    "site_delete_file": "Usuń plik strony",
    "site_import_file": "Dodaj plik do strony",
    "site_list": "Twoje strony",
    "site_publish": "Opublikuj stronę",
    "split_audio_tracks": "Rozdziel ścieżki utworu",
    "site_read_file": "Odczytaj plik strony",
    "site_save_version": "Zapisz wersję strony",
    "site_unpublish": "Wycofaj publikację",
    "site_write_file": "Zapisz plik strony",
    "transcribe_audio": "Przepisz nagranie",
    "translate_document": "Przetłumacz dokument",
    "upscale_image": "Powiększ obraz",
    "view_pages": "Pokaż strony",
    "web_fetch_page": "Pobierz stronę",
    "web_search": "Szukaj w sieci",
    "write_document": "Napisz dokument",
}

# Skróty, po których nie kończy się zdanie — inaczej „(np.” urywa opis w połowie.
SKROTY = ("np", "tj", "itp", "itd", "m.in", "ok", "tzn", "min", "godz", "ang", "zob")


def pierwsze_zdanie(opis: str) -> str:
    """Pierwsze pełne zdanie opisu, złożone w jedną linię.

    Zdanie kończy kropka, wykrzyknik albo pytajnik. **Nie kończy go dwukropek**: dwukropek
    zapowiada wyliczenie, więc cięcie na nim zostawiało w katalogu opisy urwane w pół myśli
    („…w zbiorze Iconify (ponad 400 tys. znaków:”). Z tego samego powodu nie tniemy w środku
    nawiasu — koniec zdania nie wypada nigdy między otwarciem a domknięciem.
    """
    tekst = re.sub(r"\s+", " ", opis).strip()
    for dopasowanie in re.finditer(r"(?<=[.!?])\s+(?=[A-ZĄĆĘŁŃÓŚŹŻ])", tekst):
        poczatek = tekst[: dopasowanie.start()]
        # Nawias przed skrótem („(np.”) nie może zmylić rozpoznania skrótu.
        ostatnie = poczatek.rsplit(" ", 1)[-1].strip("([{\u201e\u201c\"'").rstrip(".:").lower()
        if ostatnie in SKROTY:
            continue
        if poczatek.count("(") != poczatek.count(")"):
            continue
        return poczatek
    return tekst


#: Przybliżenie, które rejestr narzędzi (docstringi w `backend/nexus/tools/programs.py`) wpisuje ręcznie.
#: Katalog go nie powtarza: strona produktu i portal podają jedną liczbę (`LICZBA_PROGRAMOW`).
PRZYBLIZENIE_W_OPISIE = "ponad 500"
#: Hasło o liczbie programów na stronie produktu i w portalu: zawsze z „ponad”.
HASLO_LICZBY_PROGRAMOW = 1200


def rejestr_programow() -> Path:
    """Rejestr programów serwera; inny katalog wskazuje ``DANACO_NEXUS_1_REGISTRY_PROGRAMS``."""
    return Path(os.environ.get("DANACO_NEXUS_1_REGISTRY_PROGRAMS") or Path(os.environ.get("DANACO_NEXUS_1_PROGRAMS_DIR", "")) / "catalog/registry")


def liczba_wpisow_rejestru(rejestr: Path) -> int:
    """Liczba wpisów ``tools`` we wszystkich plikach ``*.json`` rejestru (nie poleceń z ``bin/``)."""
    pliki = sorted(rejestr.glob("*.json")) if rejestr.is_dir() else []
    if not pliki:
        raise FileNotFoundError(f"brak rejestru programów serwera ({rejestr})")
    return sum(len(json.loads(plik.read_text(encoding="utf-8"))["tools"]) for plik in pliki)


def liczba_dziedzin_rejestru(rejestr: Path) -> int:
    """Liczba dziedzin rejestru: różne wartości pola ``category`` w plikach ``*.json``."""
    pliki = sorted(rejestr.glob("*.json")) if rejestr.is_dir() else []
    if not pliki:
        raise FileNotFoundError(f"brak rejestru programów serwera ({rejestr})")
    return len({json.loads(plik.read_text(encoding="utf-8"))["category"] for plik in pliki})


def liczba_programow_na_stronie(na_serwerze: int) -> int:
    """Hasło o liczbie programów; gdy rejestr ma mniej programów, ostrzeżenie (hasło zostaje)."""
    if na_serwerze < HASLO_LICZBY_PROGRAMOW:
        print(
            f"katalog narzędzi: rejestr ma {na_serwerze} programów, a strona mówi „ponad "
            f"{HASLO_LICZBY_PROGRAMOW}” — do decyzji właściciela",
            file=sys.stderr,
        )
    return HASLO_LICZBY_PROGRAMOW


def z_liczba_programow(opis: str, programow: int) -> str:
    """Opis katalogu z liczbą programów z jednego źródła: `{programow}` i „ponad 500” → „ponad <setki>”."""
    return opis.replace("{programow}", f"ponad {ZNACZNIK_LICZBY}").replace(
        PRZYBLIZENIE_W_OPISIE, f"ponad {ZNACZNIK_LICZBY}"
    )


#: Miejsce liczby programów w opisie. W pliku katalogu opis z tym znacznikiem staje się szablonem
#: `${LICZBA_PROGRAMOW}`, więc nowa setka programów zmienia tylko wiersz stałej (kontrola wydania).
ZNACZNIK_LICZBY = "{LICZBA_PROGRAMOW}"


def jako_ts(dane: object) -> str:
    """Dane katalogu jako literał TypeScript; opisy z liczbą programów – szablony z `${LICZBA_PROGRAMOW}`."""
    tekst = json.dumps(dane, ensure_ascii=False, indent=2)
    return re.sub(
        r'"((?:[^"\\]|\\.)*' + re.escape(ZNACZNIK_LICZBY) + r'(?:[^"\\]|\\.)*)"',
        lambda m: "`" + m.group(1).replace("`", "\\`").replace(ZNACZNIK_LICZBY, "${LICZBA_PROGRAMOW}") + "`",
        tekst,
    )


def main() -> int:
    from nexus.tools import registry

    # Katalog pokazuje to, co agent naprawdę ma: jego narzędzia (bez ukrytych, które zostały
    # tylko dla modułów okna) i możliwości, które wykonuje sam programami serwera.
    opisy = {nazwa: registry._tools[nazwa].description for nazwa in registry.agent_names()}
    przypisane = {nazwa for _, _, _, nazwy in DZIEDZINY for nazwa in nazwy}
    programowe = {nazwa for nazwa in przypisane if nazwa in MOZLIWOSCI_PROGRAMOW}
    przypisane -= programowe

    braki = sorted(set(opisy) - przypisane)
    nadmiar = sorted(przypisane - set(opisy))
    if nadmiar:
        print(f"katalog narzędzi: w spisie są nieistniejące narzędzia: {nadmiar}", file=sys.stderr)
        return 1
    bez_etykiety = sorted(set(opisy) - set(ETYKIETY))
    if bez_etykiety:
        print(f"katalog narzędzi: narzędzia bez polskiej nazwy: {bez_etykiety}", file=sys.stderr)
        return 1
    if braki:
        # Nowe narzędzie bez dziedziny jest usterką spisu, nie powodem do przemilczenia.
        print(f"katalog narzędzi: narzędzia bez dziedziny: {braki}", file=sys.stderr)
        return 1

    cel = REPO / "apps" / "nexus-web" / "src" / "data" / "tools.ts"
    rejestr = rejestr_programow()
    if rejestr.is_dir() and any(rejestr.glob("*.json")):
        na_serwerze = liczba_wpisow_rejestru(rejestr)
        dziedzin = liczba_dziedzin_rejestru(rejestr)
        programow = liczba_programow_na_stronie(na_serwerze)
    else:
        # Bez rejestru (DANACO_NEXUS_1_PROGRAMS_DIR lub DANACO_NEXUS_1_REGISTRY_PROGRAMS nieustawione) zostają liczby
        # z poprzedniego wygenerowania pliku; liczba zastępcza wyglądałaby na prawdziwą.
        poprzednie = cel.read_text(encoding="utf-8") if cel.is_file() else ""
        trafienie_programow = re.search(r"export const LICZBA_PROGRAMOW = (\d+);", poprzednie)
        trafienie_dziedzin = re.search(r"export const LICZBA_DZIEDZIN_PROGRAMOW = (\d+);", poprzednie)
        if not (trafienie_programow and trafienie_dziedzin):
            print(
                f"katalog narzędzi: brak rejestru programów ({rejestr}) i brak poprzednio wygenerowanych "
                "liczb w pliku katalogu; ustaw DANACO_NEXUS_1_PROGRAMS_DIR albo DANACO_NEXUS_1_REGISTRY_PROGRAMS",
                file=sys.stderr,
            )
            return 1
        programow = int(trafienie_programow.group(1))
        dziedzin = int(trafienie_dziedzin.group(1))
        print("katalog narzędzi: brak rejestru programów, liczby programów i dziedzin z poprzedniego pliku")
    dziedziny = [
        {
            "id": klucz,
            "tytul": tytul,
            "opis": z_liczba_programow(opis, programow),
            "narzedzia": [
                {
                    "id": nazwa,
                    "nazwa": MOZLIWOSCI_PROGRAMOW[nazwa][0] if nazwa in programowe else ETYKIETY[nazwa],
                    # Pierwsze zdanie opisu z rejestru wystarcza jako zdanie do czytania.
                    "opis": z_liczba_programow(
                        OPISY_DLA_KLIENTA[nazwa]
                        if nazwa in OPISY_DLA_KLIENTA
                        else MOZLIWOSCI_PROGRAMOW[nazwa][1] if nazwa in programowe else pierwsze_zdanie(opisy[nazwa]),
                        programow,
                    ),
                    "przyklad": PRZYKLADY.get(nazwa, ""),
                }
                for nazwa in nazwy
            ],
        }
        for klucz, tytul, opis, nazwy in DZIEDZINY
    ]

    tresc = (
        "// Katalog narzędzi agenta. Wynik frontend/scripts/tools.py – nie edytować ręcznie.\n"
        "// Źródło prawdy: rejestr backend/nexus/tools (narzędzia, które widzi agent) i możliwości,\n"
        "// które agent wykonuje sam programami serwera (MOZLIWOSCI_PROGRAMOW w skrypcie).\n\n"
        "export type Narzedzie = { id: string; nazwa: string; opis: string; przyklad: string };\n"
        "export type DziedzinaNarzedzi = { id: string; tytul: string; opis: string; narzedzia: Narzedzie[] };\n\n"
        f"/** Hasło o liczbie programów serwera, z których agent korzysta sam; na stronie z „ponad”. */\n"
        f"export const LICZBA_PROGRAMOW = {programow};\n\n"
        "/** Dziedziny rejestru programów serwera (pole `dzial`), liczone przy budowie. */\n"
        f"export const LICZBA_DZIEDZIN_PROGRAMOW = {dziedzin};\n\n"
        f"export const DZIEDZINY: DziedzinaNarzedzi[] = {jako_ts(dziedziny)};\n\n"
        f"/** Pozycje katalogu: narzędzia agenta i możliwości wykonywane programami serwera. */\n"
        f"export const LICZBA_NARZEDZI = {len(opisy) + len(programowe)};\n"
    )
    cel.parent.mkdir(parents=True, exist_ok=True)
    cel.write_text(tresc, encoding="utf-8")
    print(
        f"katalog narzędzi: {len(opisy)} narzędzi i {len(programowe)} możliwości programów "
        f"w {len(dziedziny)} dziedzinach"
    )
    return 0


if __name__ == "__main__":
    raise SystemExit(main())

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
