// Copyright 2026 Danaco. All rights reserved.
// Use of this source code is governed by the license in the LICENSE file.

#include "nexus/browser/signin/signin_request.h"

#include <utility>

#include "base/base64url.h"
#include "base/json/json_reader.h"
#include "base/strings/escape.h"
#include "base/strings/strcat.h"
#include "base/values.h"
#include "crypto/random.h"
#include "crypto/sha2.h"
#include "net/base/url_util.h"

namespace nexus {

namespace {

std::string RandomUrlSafe(size_t bytes) {
  std::string encoded;
  base::Base64UrlEncode(crypto::RandBytesAsVector(bytes),
                        base::Base64UrlEncodePolicy::OMIT_PADDING, &encoded);
  return encoded;
}

}  // namespace

// static
SigninRequest SigninRequest::Create() {
  // 32 bytes give a 43-character verifier, the RFC 7636 minimum length.
  return {RandomUrlSafe(16), RandomUrlSafe(32)};
}

std::string SigninRequest::CodeChallenge() const {
  std::string challenge;
  base::Base64UrlEncode(crypto::SHA256HashString(code_verifier),
                        base::Base64UrlEncodePolicy::OMIT_PADDING, &challenge);
  return challenge;
}

GURL RedirectUrl(const GURL& account_origin) {
  return account_origin.Resolve("/browser-signin/complete");
}

GURL AuthorizeUrl(const GURL& portal_origin,
                  const GURL& account_origin,
                  const std::string& client_id,
                  const SigninRequest& request) {
  GURL url = portal_origin.Resolve("/oauth2/authorize");
  url = net::AppendQueryParameter(url, "response_type", "code");
  url = net::AppendQueryParameter(url, "client_id", client_id);
  url = net::AppendQueryParameter(url, "redirect_uri",
                                  RedirectUrl(account_origin).spec());
  url = net::AppendQueryParameter(url, "scope", kBrowserScopes);
  url = net::AppendQueryParameter(url, "state", request.state);
  url =
      net::AppendQueryParameter(url, "code_challenge", request.CodeChallenge());
  url = net::AppendQueryParameter(url, "code_challenge_method", "S256");
  return url;
}

std::optional<std::string> CodeFromRedirect(const GURL& url,
                                            const GURL& redirect_url,
                                            const SigninRequest& request) {
  if (!url.is_valid() ||
      url.DeprecatedGetOriginAsURL() !=
          redirect_url.DeprecatedGetOriginAsURL() ||
      url.path() != redirect_url.path()) {
    return std::nullopt;
  }
  std::string code;
  std::string state;
  if (!net::GetValueForKeyInQuery(url, "code", &code) || code.empty() ||
      !net::GetValueForKeyInQuery(url, "state", &state) ||
      state != request.state) {
    return std::nullopt;
  }
  return code;
}

std::string TokenRequestBody(const std::string& client_id,
                             const std::string& code,
                             const SigninRequest& request,
                             const GURL& redirect_url) {
  const auto param = [](std::string_view key, std::string_view value) {
    return base::StrCat(
        {key, "=", base::EscapeUrlEncodedData(value, /*use_plus=*/true)});
  };
  return base::StrCat({param("grant_type", "authorization_code"), "&",
                       param("client_id", client_id), "&", param("code", code),
                       "&", param("code_verifier", request.code_verifier), "&",
                       param("redirect_uri", redirect_url.spec())});
}

std::optional<TokenResponse> ParseTokenResponse(const std::string& body) {
  std::optional<base::DictValue> token = base::JSONReader::ReadDict(body, 0);
  const std::string* refresh =
      token ? token->FindString("refresh_token") : nullptr;
  const std::string* access =
      token ? token->FindString("access_token") : nullptr;
  if (!refresh || !access || refresh->empty() || access->empty()) {
    return std::nullopt;
  }
  return TokenResponse{*refresh, *access};
}

std::optional<SignedInAccount> ParseUserInfo(const std::string& body,
                                             std::string refresh_token) {
  std::optional<base::DictValue> info = base::JSONReader::ReadDict(body, 0);
  const std::string* id = info ? info->FindString("id") : nullptr;
  const std::string* email = info ? info->FindString("email") : nullptr;
  if (!id || !email || id->empty() || email->empty()) {
    return std::nullopt;
  }
  return SignedInAccount{*id, *email, std::move(refresh_token)};
}

}  // namespace nexus
