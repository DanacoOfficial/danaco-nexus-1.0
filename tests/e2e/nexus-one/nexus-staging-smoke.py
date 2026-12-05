#!/usr/bin/env python3
# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           tests/e2e/nexus-one/nexus-staging-smoke.py
# Responsibility:   Implements nexus-staging-smoke.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0, 2026-12-05
# License:          see the LICENSE file or https://www.danaco-group.pl
"""Live check of the Nexus contract the browser relies on (ADR-0045), against a Danaco Nexus stage.

Replays what Nexus One sends: Nexus Home sign-in, /oauth/authorize with the browser's parameters,
code exchange, refresh per resource, a conversation with page context and its SSE events, and
/api/cloud. Prints claims and event names only, never tokens or passwords.

Usage: nexus-staging-smoke.py [credentials env file]
  (default $DANACO_NEXUS_1_SECRETS_DIR/nexus-one/staging-test-account.env: DANACO_NEXUS_1_ONE_TEST_ADDRESS, _EMAIL,
  _HASLO; on a stage behind Basic Auth also _BASIC_UZYTKOWNIK, _BASIC_HASLO; when the Nexus One
  services live on another host than the issuer, DANACO_NEXUS_1_ONE_TEST_SERVICES, e.g. https://api.danaco-nexus.pl)
The release smoke test (infrastruktura/tools/nexus/release-checks/aplikacja.sh) runs it with
$DANACO_NEXUS_1_SECRETS_DIR/nexus-one/<etap>-konto-testowe.env.
"""

import os
import base64
import hashlib
import http.cookiejar
import json
import secrets
import sys
import urllib.error
import urllib.parse
import urllib.request

CLIENT_ID = "nexus-one-desktop"
SCOPES = "openid email profile offline_access nexus.assistant nexus.cloud nexus.sync nexus.calendar nexus.browser_policy"


def load_env(path):
    values = {}
    with open(path, encoding="utf-8") as handle:
        for line in handle:
            line = line.strip()
            if line and not line.startswith("#") and "=" in line:
                key, value = line.split("=", 1)
                values[key] = value.strip().strip('"').strip("'")
    return values


def b64url(data):
    return base64.urlsafe_b64encode(data).rstrip(b"=").decode()


def claims(jwt):
    header, payload, _ = jwt.split(".")
    pad = lambda s: s + "=" * (-len(s) % 4)
    return (
        json.loads(base64.urlsafe_b64decode(pad(header))),
        json.loads(base64.urlsafe_b64decode(pad(payload))),
    )


class NoRedirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, *args, **kwargs):
        return None


def main():
    env = load_env(sys.argv[1] if len(sys.argv) > 1 else os.environ["DANACO_NEXUS_1_ONE_TEST_ACCOUNT_FILE"])
    issuer = env["DANACO_NEXUS_1_ONE_TEST_ADDRESS"].rstrip("/")
    services = env.get("DANACO_NEXUS_1_ONE_TEST_SERVICES", issuer).rstrip("/")
    portal_headers = {"x-nexus-request": "1"}
    if env.get("DANACO_NEXUS_1_ONE_TEST_BASIC_USER"):
        portal_headers["authorization"] = "Basic " + base64.b64encode(
            f'{env["DANACO_NEXUS_1_ONE_TEST_BASIC_USER"]}:{env["DANACO_NEXUS_1_ONE_TEST_BASIC_PASSWORD"]}'.encode()
        ).decode()
    jar = http.cookiejar.CookieJar()
    opener = urllib.request.build_opener(urllib.request.HTTPCookieProcessor(jar), NoRedirect())
    results = []

    def call(method, path, body=None, headers=None, form=False, raw=False):
        url = path if path.startswith("http") else issuer + path
        data = None
        all_headers = dict(headers or {})
        if body is not None:
            if form:
                data = urllib.parse.urlencode(body).encode()
                all_headers["content-type"] = "application/x-www-form-urlencoded"
            else:
                data = json.dumps(body).encode()
                all_headers["content-type"] = "application/json"
        request = urllib.request.Request(url, data=data, headers=all_headers, method=method)
        try:
            response = opener.open(request, timeout=120)
        except urllib.error.HTTPError as error:
            response = error
        if raw:
            return response
        text = response.read().decode("utf-8", "replace")
        try:
            parsed = json.loads(text) if text else None
        except json.JSONDecodeError:
            parsed = text[:200]
        return response.status, dict(response.headers), parsed

    def check(name, ok, detail=""):
        results.append((name, ok))
        print(f"{'OK  ' if ok else 'FAIL'} {name}{' — ' + detail if detail else ''}")

    status, _, _ = call("GET", "/.well-known/openid-configuration")
    check("discovery without Basic Auth", status == 200)

    status, _, _ = call(
        "POST",
        "/api/konto/logowanie",
        {"email": env["DANACO_NEXUS_1_ONE_TEST_EMAIL"], "password": env["DANACO_NEXUS_1_ONE_TEST_PASSWORD"]},
        portal_headers,
    )
    check("Nexus Home sign-in (staging Basic Auth)", status == 200, f"HTTP {status}")

    verifier = b64url(secrets.token_bytes(48))
    state = b64url(secrets.token_bytes(16))
    params = {
        "response_type": "code",
        "client_id": CLIENT_ID,
        "redirect_uri": f"{issuer}/oauth/nexus-one/callback",
        "scope": SCOPES,
        "state": state,
        "nonce": b64url(secrets.token_bytes(16)),
        "code_challenge": b64url(hashlib.sha256(verifier.encode()).digest()),
        "code_challenge_method": "S256",
        "device_id": "00000000-0000-4000-8000-000000000001",
        "device_name": "Nexus One (smoke)",
    }
    status, headers, _ = call("GET", "/oauth/authorize?" + urllib.parse.urlencode(params))
    location = headers.get("Location") or headers.get("location") or ""
    callback = urllib.parse.urlparse(location)
    query = urllib.parse.parse_qs(callback.query)
    check(
        "authorize redirects to the browser callback with a code",
        status in (302, 303) and callback.path == "/oauth/nexus-one/callback" and "code" in query,
        f"HTTP {status} → {callback.path} {sorted(query)}",
    )
    if "code" not in query:
        # A consent or sign-in page in between: show where it leads.
        print("   redirect:", location.split("?")[0])
        return finish(results)
    check("state echoed", query.get("state") == [state])

    token_form = {
        "grant_type": "authorization_code",
        "code": query["code"][0],
        "redirect_uri": params["redirect_uri"],
        "client_id": CLIENT_ID,
        "code_verifier": verifier,
    }
    status, _, tokens = call("POST", "/oauth/token", token_form, form=True)
    check("code exchange", status == 200 and "refresh_token" in (tokens or {}), f"HTTP {status}")
    if status != 200:
        print("   ", tokens)
        return finish(results)
    head, access = claims(tokens["access_token"])
    _, identity = claims(tokens["id_token"])
    print(f"   access: alg={head.get('alg')} aud={access.get('aud')} scope={access.get('scope')} exp-iat={access.get('exp', 0) - access.get('iat', 0)}")
    print(f"   id_token: aud={identity.get('aud')} email={'yes' if identity.get('email') else 'no'} email_verified={identity.get('email_verified')} name={'yes' if identity.get('name') else 'no'}")
    # email_verified may be false: Nexus does not block unconfirmed addresses (ADR-0045).
    check("id_token for nexus-one-desktop with an e-mail", identity.get("aud") in (CLIENT_ID, [CLIENT_ID]) and bool(identity.get("email")))
    refresh = tokens["refresh_token"]

    def refreshed(resource):
        nonlocal refresh
        status, _, body = call(
            "POST",
            "/oauth/token",
            {"grant_type": "refresh_token", "refresh_token": refresh, "client_id": CLIENT_ID, "resource": resource},
            form=True,
        )
        if status == 200 and body.get("refresh_token"):
            refresh = body["refresh_token"]
        return status, body

    # Nexus One Account (this workspace) trades the sign-in for a Chromium Sync session (RFC 8693).
    status, _, facade = call(
        "POST",
        f"{services}/nexus-one2/konto/oauth2/v4/token",
        {
            "grant_type": "urn:ietf:params:oauth:grant-type:token-exchange",
            "client_id": "nexus-browser",
            "subject_token": tokens["access_token"],
            "subject_token_type": "urn:ietf:params:oauth:token-type:access_token",
            "actor_token": tokens["id_token"],
            "actor_token_type": "urn:ietf:params:oauth:token-type:id_token",
            "device_name": "Nexus One (smoke)",
        },
        form=True,
    )
    check("token exchange at Nexus One Account", status == 200 and "refresh_token" in (facade or {}), f"HTTP {status} {facade if status != 200 else ''}")
    if status == 200:
        status, _, _ = call(
            "POST",
            f"{services}/nexus-one2/konto/oauth2/v4/token",
            {"grant_type": "refresh_token", "client_id": "nexus-browser", "refresh_token": facade["refresh_token"], "scope": "https://www.googleapis.com/auth/chromesync"},
            form=True,
        )
        check("Chromium Sync token from the facade", status == 200, f"HTTP {status}")
        # Chromium's AccountFetcherService: user info with a token for the userinfo scopes; without
        # it the account has no hosted-domain answer and Sync stays "Initializing" after a restart.
        # At startup Chromium asks for five scope sets at once, as here.
        from concurrent.futures import ThreadPoolExecutor

        startup_scopes = [
            "https://www.googleapis.com/auth/cryptauth",
            "https://www.googleapis.com/auth/account.capabilities",
            "https://www.googleapis.com/auth/userinfo.email https://www.googleapis.com/auth/userinfo.profile",
            "https://www.googleapis.com/auth/chrome-context-memory https://www.googleapis.com/auth/webhistory",
            "https://www.googleapis.com/auth/chromesync",
        ]
        with ThreadPoolExecutor(len(startup_scopes)) as pool:
            startup = list(
                pool.map(
                    lambda scope: call(
                        "POST",
                        f"{services}/nexus-one2/konto/oauth2/v4/token",
                        {"grant_type": "refresh_token", "client_id": "nexus-browser", "refresh_token": facade["refresh_token"], "scope": scope},
                        form=True,
                    ),
                    startup_scopes,
                )
            )
        check("five concurrent token requests at startup", all(r[0] == 200 for r in startup), " ".join(str(r[0]) for r in startup))
        status, _, info_token = startup[2]
        info_status, _, info = (
            call("GET", f"{services}/nexus-one2/konto/oauth2/v1/userinfo", headers={"authorization": f"Bearer {info_token['access_token']}"})
            if status == 200
            else (status, None, None)
        )
        _, info_claims = claims(info_token["access_token"]) if status == 200 else ({}, {})
        check(
            "Chromium user info from the facade",
            info_status == 200 and bool((info or {}).get("email")),
            f"HTTP {info_status} aud={info_claims.get('aud')} scope={info_claims.get('scope')}",
        )

    status, sync = refreshed("nexus-one-sync")
    _, sync_claims = claims(sync["access_token"]) if status == 200 else ({}, {})
    check(
        "refresh for nexus-one-sync (rotation; aud and nexus.sync scope as Nexus One Account expects)",
        status == 200 and sync_claims.get("aud") in ("nexus-one-sync", ["nexus-one-sync"]) and "nexus.sync" in str(sync_claims.get("scope", "")).split(),
        f"HTTP {status} aud={sync_claims.get('aud')} scope={sync_claims.get('scope')} rotated={'refresh_token' in (sync or {})}",
    )
    status, api = refreshed("nexus-api")
    check("refresh for nexus-api", status == 200, f"HTTP {status}")
    bearer = {"authorization": f"Bearer {api['access_token']}"}

    status, _, rights = call("GET", "/api/nexus-one/uprawnienia", headers=bearer)
    check("permissions", status == 200, json.dumps({k: rights.get(k) for k in ("plan", "aktywny", "asystent", "chmura")}) if status == 200 else f"HTTP {status}")

    status, _, conversation = call("POST", "/api/conversations", {}, bearer)
    check("create conversation", status in (200, 201) and "id" in (conversation or {}), f"HTTP {status}")
    if status in (200, 201):
        status, _, sent = call(
            "POST",
            f"/api/conversations/{conversation['id']}/messages",
            {
                "text": "Odpowiedz jednym słowem: jaki jest tytuł tej strony?",
                "kontekst_strony": {"adres": "https://example.com/", "tytul": "Przykładowa domena", "tekst": "Example Domain. This domain is for use in examples."},
            },
            bearer,
        )
        check("send message with page context", status == 202 and "run_id" in (sent or {}), f"HTTP {status} {sent if status != 202 else ''}")
        if status == 202:
            response = call("GET", f"/api/runs/{sent['run_id']}/events", headers={**bearer, "accept": "text/event-stream"}, raw=True)
            events, text, top_level = [], "", 0
            event = None
            for raw_line in response:
                line = raw_line.decode("utf-8", "replace").rstrip("\r\n")
                if line.startswith("event:"):
                    event = line[6:].strip()
                elif line.startswith("data:") and event:
                    data = json.loads(line[5:].strip() or "{}")
                    events.append(event)
                    if event == "text.delta" and not data.get("parent_tool_use_id"):
                        top_level += 1
                        text += data.get("text", "")
                    if event in ("run.completed", "run.failed", "run.cancelled"):
                        break
                elif line == "":
                    event = None
            names = sorted(set(events))
            check("SSE run events", "run.completed" in events and top_level > 0, f"events={names} answer={text.strip()[:80]!r}")

        # The same history as the Nexus app (ADR-0043): the list, then the conversation's turns.
        status, _, listed = call("GET", "/api/conversations", headers=bearer)
        items = listed if isinstance(listed, list) else (listed or {}).get("items", [])
        mine = next((c for c in items if c.get("id") == conversation["id"]), None)
        check(
            "conversation in the history list",
            status == 200 and mine is not None,
            f"HTTP {status} keys={sorted(mine or (items[0] if items else {}))} shape={type(listed).__name__}",
        )
        status, _, detail = call("GET", f"/api/conversations/{conversation['id']}", headers=bearer)
        turns = next((v for v in (detail or {}).values() if isinstance(v, list)), [])
        check(
            "conversation turns",
            status == 200 and any(t.get("type") == "assistant" for t in turns if isinstance(t, dict)),
            f"HTTP {status} keys={sorted(detail or {})} turn_keys={sorted(turns[-1]) if turns else []}"
            f" item_keys={sorted((turns[-1].get('items') or [{}])[0]) if turns else []}",
        )

    # The new tab's calendar card (ADR-0047): today's events, or a calendar Nexus cannot reach.
    status, _, today = call("GET", "/api/nexus-one/kalendarz/nastepne", headers=bearer)
    check(
        "calendar of today",
        status == 200 and isinstance((today or {}).get("wydarzenia"), list)
        or status in (502, 503) and (today or {}).get("kod") == "kalendarz_niedostepny",
        f"HTTP {status} {today if status != 200 else ''}",
    )

    # Profile policies (ADR-0048): the browser applies them as Chromium policies.
    status, _, policy = call("GET", "/api/nexus-one/zasady-profilu", headers=bearer)
    check(
        "profile policies",
        status == 200
        and (policy or {}).get("kind") in ("personal", "business", "family")
        and isinstance((policy or {}).get("policies"), dict),
        f"HTTP {status} kind={(policy or {}).get('kind')}",
    )

    # Incognito conversation (ADR-0043): created, then deleted at once.
    status, _, secret = call("POST", "/api/conversations", {"incognito": True}, bearer)
    check("incognito conversation", status in (200, 201) and (secret or {}).get("incognito") is True, f"HTTP {status}")
    if status in (200, 201):
        status, _, _ = call("DELETE", f"/api/conversations/{secret['id']}", headers=bearer)
        gone, _, _ = call("GET", f"/api/conversations/{secret['id']}", headers=bearer)
        check("incognito conversation deleted", status == 200 and gone == 404, f"DELETE {status}, GET {gone}")

    # Cloud: list, a file, a link with editing (external sharing like OneDrive, ADR-0041).
    status, _, _ = call("GET", "/api/cloud/lista?path=%2F", headers=bearer)
    check("cloud listing", status == 200, f"HTTP {status}")
    if status == 200:
        name = f"nexus-one-smoke-{secrets.token_hex(4)}.txt"
        put = urllib.request.Request(
            f"{issuer}/api/cloud/plik?" + urllib.parse.urlencode({"path": f"/{name}"}),
            data=b"Nexus One smoke", method="PUT", headers={**bearer, "content-type": "text/plain"},
        )
        try:
            put_status = opener.open(put, timeout=60).status
        except urllib.error.HTTPError as error:
            put_status = error.code
        check("cloud upload", put_status == 200, f"HTTP {put_status}")
        status, _, share = call("POST", "/api/cloud/udostepnienia", {"path": f"/{name}", "allow_edit": True}, bearer)
        check("link with editing", status in (200, 201) and (share or {}).get("edycja") is True, f"HTTP {status} {sorted((share or {}).keys())}")
        if status in (200, 201):
            call("DELETE", f"/api/cloud/udostepnienia/{share['id']}", headers=bearer)
        # The paperclip of the new tab: a Cloud file handed to the conversation (no agent run).
        if (conversation or {}).get("id"):
            status, _, handed = call(
                "POST",
                "/api/cloud/do-rozmowy",
                {"paths": [f"/{name}"], "conversation_id": conversation["id"], "send": False},
                bearer,
            )
            check(
                "cloud file for a conversation",
                status == 200 and len((handed or {}).get("files") or []) == 1,
                f"HTTP {status} {sorted((handed or {}).keys())}",
            )
        # Drive on this computer (WebDAV of the device): only the shape; the password is never printed.
        status, _, access = call("POST", "/api/nexus-one/chmura/dostep", {}, bearer)
        check(
            "cloud drive access of the device",
            status == 200 and {"webdav_url", "login", "haslo_aplikacji"} <= set(access or {})
            or status == 402 and (access or {}).get("kod") == "wymagana_synchronizacja_chmury",
            f"HTTP {status} keys={sorted(access or {})}",
        )
        # File management of the Cloud panel: versions, rename, delete to the trash, the trash.
        status, _, versions = call("GET", "/api/cloud/wersje?" + urllib.parse.urlencode({"path": f"/{name}"}), headers=bearer)
        check("cloud versions", status == 200 and isinstance(versions, list), f"HTTP {status}")
        renamed = f"renamed-{name}"
        status, _, _ = call("POST", "/api/cloud/zmien-nazwe", {"path": f"/{name}", "name": renamed}, bearer)
        check("cloud rename", status == 200, f"HTTP {status}")
        status, _, _ = call("POST", "/api/cloud/usun", {"paths": [f"/{renamed}"]}, bearer)
        check("cloud delete to trash", status == 200, f"HTTP {status}")
        status, _, trash = call("GET", "/api/cloud/kosz", headers=bearer)
        check(
            "cloud trash",
            status == 200 and any(item.get("name") == renamed for item in trash or []),
            f"HTTP {status} {len(trash or [])} item(s)",
        )
    finish(results)


def finish(results):
    failed = [name for name, ok in results if not ok]
    print(f"\n{len(results) - len(failed)}/{len(results)} checks passed")
    sys.exit(1 if failed else 0)


if __name__ == "__main__":
    main()

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
