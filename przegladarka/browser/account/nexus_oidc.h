// Copyright 2026 Danaco. All rights reserved.
// Use of this source code is governed by the license in the LICENSE file.

#ifndef NEXUS_BROWSER_ACCOUNT_NEXUS_OIDC_H_
#define NEXUS_BROWSER_ACCOUNT_NEXUS_OIDC_H_

#include <optional>
#include <string>
#include <string_view>

#include "base/time/time.h"
#include "url/gurl.h"

namespace nexus {

// The browser as a public OIDC client of Danaco Nexus (ADR-0043, Nexus
// contract docs/integracje/nexus-one.md): authorization code with PKCE S256,
// client "nexus-one-desktop", redirect to "<issuer>/oauth/nexus-one/callback".
inline constexpr char kNexusClientId[] = "nexus-one-desktop";
inline constexpr char kNexusScopes[] =
    "openid email profile offline_access nexus.assistant nexus.cloud "
    "nexus.sync nexus.calendar nexus.browser_policy";
// Token audiences (RFC 8707 resource).
inline constexpr char kNexusApiResource[] = "nexus-api";
inline constexpr char kNexusSyncResource[] = "nexus-one-sync";

// A pending sign-in: the PKCE verifier and the state echoed by the callback.
struct PendingSignIn {
  std::string verifier;
  std::string state;
  std::string nonce;
};

PendingSignIn NewPendingSignIn();

// S256 code challenge of `verifier` (RFC 7636).
std::string CodeChallenge(std::string_view verifier);

GURL CallbackUrl(std::string_view issuer);

GURL AuthorizeUrl(std::string_view issuer,
                  const PendingSignIn& pending,
                  std::string_view device_id,
                  std::string_view device_name);

// The authorization code of `url` when it is the callback of `issuer` for
// `state`; nullopt otherwise (another URL, a foreign state or an error).
std::optional<std::string> CodeFromCallback(const GURL& url,
                                            std::string_view issuer,
                                            std::string_view state);

// Form bodies of the token endpoint.
std::string CodeExchangeBody(std::string_view issuer,
                             std::string_view code,
                             std::string_view verifier);
std::string RefreshBody(std::string_view refresh_token,
                        std::string_view resource);

// Form body that trades the Nexus sign-in for a session of Nexus One Account,
// the identity stack of Chromium Sync (RFC 8693, ADR-0045): `access_token` is
// valid for nexus-one-sync, `id_token` names the account.
std::string SyncExchangeBody(std::string_view client_id,
                             std::string_view access_token,
                             std::string_view id_token,
                             std::string_view device_name);

struct TokenResponse {
  std::string access_token;
  base::TimeDelta expires_in;
  // Present after a code exchange and after each rotation of the refresh
  // token; the previous one stops working.
  std::optional<std::string> refresh_token;
  std::optional<std::string> id_token;
};

std::optional<TokenResponse> ParseTokenResponse(std::string_view json);

// Account claims of an id_token (the signature is not checked: the token came
// over TLS from the issuer and only labels the account in the UI).
struct AccountClaims {
  std::string sub;
  std::string email;
  std::string name;
};

std::optional<AccountClaims> ClaimsFromIdToken(std::string_view id_token);

}  // namespace nexus

#endif  // NEXUS_BROWSER_ACCOUNT_NEXUS_OIDC_H_
