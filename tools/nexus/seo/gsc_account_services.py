#!/usr/bin/env python3
# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           tools/nexus/seo/gsc_account_services.py
# Responsibility:   Implements gsc_account_services.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0, 2026-12-05
# License:          see the LICENSE file or https://www.danaco-group.pl
"""Google Search Console kontem usługi (Z1 planu SEO): token | weryfikuj | mapa | wlasciciel EMAIL | stan.

Klucz konta usługi: GSC_KLUCZ albo $DANACO_NEXUS_1_API_SECRETS_DIR/google-search-console.json (odczyt przez sudo). Środowisko:
$DANACO_NEXUS_1_PROGRAMS_DIR/web/searchconsole/srodowisko/bin/python (google-auth).
"""
import os
import sys

from google.auth.transport.requests import AuthorizedSession
from google.oauth2 import service_account

KLUCZ = os.environ.get("GSC_KLUCZ", "")
ZAKRESY = ["https://www.googleapis.com/auth/siteverification", "https://www.googleapis.com/auth/webmasters"]
DOMENA = "danaco-nexus.pl"
WLASNOSC = "sc-domain:danaco-nexus.pl"
SV = "https://www.googleapis.com/siteVerification/v1"
SC = "https://searchconsole.googleapis.com/webmasters/v3"

s = AuthorizedSession(service_account.Credentials.from_service_account_file(KLUCZ, scopes=ZAKRESY))
krok = sys.argv[1]
if krok == "token":
    r = s.post(f"{SV}/token", json={"site": {"type": "INET_DOMAIN", "identifier": DOMENA}, "verificationMethod": "DNS_TXT"})
elif krok == "weryfikuj":
    r = s.post(f"{SV}/webResource?verificationMethod=DNS_TXT", json={"site": {"type": "INET_DOMAIN", "identifier": DOMENA}})
elif krok == "mapa":
    s.put(f"{SC}/sites/sc-domain%3Adanaco-nexus.pl")
    r = s.put(f"{SC}/sites/sc-domain%3Adanaco-nexus.pl/sitemaps/https%3A%2F%2Fnexus.danaco-nexus.pl%2Fsitemap.xml")
elif krok == "wlasciciel":
    zasob = f"dns%3A%2F%2F{DOMENA}"
    obecny = s.get(f"{SV}/webResource/{zasob}").json()
    wlasciciele = sorted(set(obecny.get("owners", [])) | {sys.argv[2]})
    r = s.put(f"{SV}/webResource/{zasob}", json={"site": {"type": "INET_DOMAIN", "identifier": DOMENA}, "owners": wlasciciele})
else:
    print("witryny:", s.get(f"{SC}/sites").text[:600])
    r = s.get(f"{SC}/sites/sc-domain%3Adanaco-nexus.pl/sitemaps")
print(r.status_code, r.text[:600])

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
