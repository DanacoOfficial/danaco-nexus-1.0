// Copyright 2026 Danaco. All rights reserved.
// Use of this source code is governed by the license in the LICENSE file.

#ifndef NEXUS_BROWSER_SIGNIN_SIGNIN_REQUEST_H_
#define NEXUS_BROWSER_SIGNIN_SIGNIN_REQUEST_H_

#include <optional>
#include <string>

#include "url/gurl.h"

namespace nexus {

// One browser sign-in: OAuth 2.1 authorization code with PKCE (RFC 7636)
// against Nexus Account (ADR-0019).
struct SigninRequest {
  // `state` binds the redirect to this request; the verifier proves
  // possession of the code to the token endpoint.
  std::string state;
  std::string code_verifier;

  static SigninRequest Create();
  // S256 challenge of the verifier.
  std::string CodeChallenge() const;
};

// Scopes of the browser client: Sync (the Chromium scope name is kept for the
// upstream Sync engine) and the Nexus services of the sidebar.
inline constexpr char kBrowserScopes[] =
    "openid email profile https://www.googleapis.com/auth/chromesync "
    "nexus.cloud nexus.assistant";

GURL RedirectUrl(const GURL& account_origin);
// The authorization request goes to the portal origin, where the portal
// session cookie lives, so a signed-in user gets a code at once and a
// signed-out one signs in on the portal and comes back (ADR-0023). The code is
// delivered to, and exchanged at, Nexus Account.
GURL AuthorizeUrl(const GURL& portal_origin,
                  const GURL& account_origin,
                  const std::string& client_id,
                  const SigninRequest& request);

// Code of a finished authorization, or nullopt when `url` is not the redirect
// of `request` (other page, missing code or foreign state).
std::optional<std::string> CodeFromRedirect(const GURL& url,
                                            const GURL& redirect_url,
                                            const SigninRequest& request);

// Form body of the code exchange (RFC 6749 section 4.1.3).
std::string TokenRequestBody(const std::string& client_id,
                             const std::string& code,
                             const SigninRequest& request,
                             const GURL& redirect_url);

struct SignedInAccount {
  std::string account_id;
  std::string email;
  std::string refresh_token;
};

// Refresh and access token of a token response; nullopt when either is
// missing or the body is not JSON.
struct TokenResponse {
  std::string refresh_token;
  std::string access_token;
};
std::optional<TokenResponse> ParseTokenResponse(const std::string& body);

// Account id and e-mail of a userinfo response.
std::optional<SignedInAccount> ParseUserInfo(const std::string& body,
                                             std::string refresh_token);

}  // namespace nexus

#endif  // NEXUS_BROWSER_SIGNIN_SIGNIN_REQUEST_H_
