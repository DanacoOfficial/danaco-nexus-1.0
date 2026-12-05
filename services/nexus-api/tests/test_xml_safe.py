# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           services/nexus-api/tests/test_xml_safe.py
# Responsibility:   Implements test_xml_safe.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0, 2026-12-05
# License:          see the LICENSE file or https://www.danaco-group.pl
"""XML z sieci (WebDAV, CalDAV, arXiv) rozbierany przez defusedxml — bez encji i odwołań zewnętrznych."""

from __future__ import annotations

import pytest
from defusedxml import DefusedXmlException

from nexus import calendar, cloud_service
from nexus import cloud_accounts as chmura_konta
from nexus.research import scholar
from nexus.tools import cloud

#: „Billion laughs”: kilka poziomów encji rozwija się do gigabajtów w pamięci procesu.
BOMBA = """<?xml version="1.0"?>
<!DOCTYPE lol [
  <!ENTITY lol "lol">
  <!ENTITY lol2 "&lol;&lol;&lol;&lol;&lol;&lol;&lol;&lol;&lol;&lol;">
  <!ENTITY lol3 "&lol2;&lol2;&lol2;&lol2;&lol2;&lol2;&lol2;&lol2;&lol2;&lol2;">
]>
<feed xmlns="http://www.w3.org/2005/Atom"><title>&lol3;</title></feed>
"""
#: XXE: odwołanie do pliku serwera wstawione do odpowiedzi.
XXE = """<?xml version="1.0"?>
<!DOCTYPE d [<!ENTITY plik SYSTEM "file:///etc/passwd">]>
<d:multistatus xmlns:d="DAV:"><d:response><d:href>&plik;</d:href></d:response></d:multistatus>
"""


def test_arxiv_odrzuca_encje_jak_blad_rozbioru() -> None:
    for tresc in (BOMBA, XXE):
        with pytest.raises(scholar.ScholarError, match="Nieprawidłowa odpowiedź arXiv"):
            scholar.parse_arxiv(tresc)


@pytest.mark.parametrize("modul", [calendar, chmura_konta, cloud])
def test_modul_rozbiera_xml_przez_defusedxml(modul: object) -> None:
    rozbior = modul.ET  # type: ignore[attr-defined]
    assert rozbior.__name__ == "defusedxml.ElementTree"
    with pytest.raises(DefusedXmlException):
        rozbior.fromstring(XXE.encode())


def test_webdav_chmury_rozbiera_xml_przez_defusedxml() -> None:
    assert cloud_service.BezpieczneXML.__name__ == "defusedxml.ElementTree"
    with pytest.raises(DefusedXmlException):
        cloud_service.BezpieczneXML.fromstring(BOMBA.encode())

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
