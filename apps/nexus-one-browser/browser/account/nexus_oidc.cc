// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl

#include "nexus/browser/account/nexus_oidc.h"

#include <vector>

#include "base/base64url.h"
#include "base/json/json_reader.h"
#include "base/rand_util.h"
#include "base/strings/strcat.h"
#include "base/strings/string_split.h"
#include "base/strings/string_util.h"
#include "base/strings/stringprintf.h"
#include "base/values.h"
#include "crypto/hash.h"
#include "net/base/url_util.h"

namespace nexus {

namespace {

std::string RandomToken(size_t bytes) {
  std::string encoded;
  base::Base64UrlEncode(base::RandBytesAsVector(bytes),
                        base::Base64UrlEncodePolicy::OMIT_PADDING, &encoded);
  return encoded;
}

// application/x-www-form-urlencoded: unreserved characters stay, a space is
// "+", everything else is percent-encoded.
std::string FormValue(std::string_view value) {
  std::string encoded;
  for (const char c : value) {
    if (base::IsAsciiAlphaNumeric(c) || c == '-' || c == '.' || c == '_' ||
        c == '~') {
      encoded.push_back(c);
    } else if (c == ' ') {
      encoded.push_back('+');
    } else {
      base::StringAppendF(&encoded, "%%%02X", static_cast<unsigned char>(c));
    }
  }
  return encoded;
}

}  // namespace

PendingSignIn NewPendingSignIn() {
  return {.verifier = RandomToken(48),
          .state = RandomToken(16),
          .nonce = RandomToken(16)};
}

std::string CodeChallenge(std::string_view verifier) {
  std::string encoded;
  base::Base64UrlEncode(crypto::hash::Sha256(verifier),
                        base::Base64UrlEncodePolicy::OMIT_PADDING, &encoded);
  return encoded;
}

GURL CallbackUrl(std::string_view issuer, const OidcClient& client) {
  return GURL(base::StrCat({issuer, client.callback_path}));
}

GURL AuthorizeUrl(std::string_view issuer,
                  const OidcClient& client,
                  const PendingSignIn& pending,
                  std::string_view device_id,
                  std::string_view device_name) {
  GURL url(base::StrCat({issuer, "/oauth/authorize"}));
  const std::pair<const char*, std::string> params[] = {
      {"response_type", "code"},
      {"client_id", std::string(client.client_id)},
      {"redirect_uri", CallbackUrl(issuer, client).spec()},
      {"scope", kNexusScopes},
      {"state", pending.state},
      {"nonce", pending.nonce},
      {"code_challenge", CodeChallenge(pending.verifier)},
      {"code_challenge_method", "S256"},
      {"device_id", std::string(device_id)},
      {"device_name", std::string(device_name)},
  };
  for (const auto& [name, value] : params) {
    url = net::AppendQueryParameter(url, name, value);
  }
  return url;
}

std::optional<std::string> CodeFromCallback(const GURL& url,
                                            std::string_view issuer,
                                            const OidcClient& client,
                                            std::string_view state) {
  GURL::Replacements without_query;
  without_query.ClearQuery();
  if (!url.is_valid() || url.GetWithoutRef().ReplaceComponents(without_query) !=
                             CallbackUrl(issuer, client)) {
    return std::nullopt;
  }
  std::string code;
  std::string returned_state;
  if (!net::GetValueForKeyInQuery(url, "code", &code) ||
      !net::GetValueForKeyInQuery(url, "state", &returned_state) ||
      returned_state != state || code.empty()) {
    return std::nullopt;
  }
  return code;
}

std::string CodeExchangeBody(std::string_view issuer,
                             const OidcClient& client,
                             std::string_view code,
                             std::string_view verifier) {
  return base::StrCat(
      {"grant_type=authorization_code&code=", FormValue(code),
       "&redirect_uri=", FormValue(CallbackUrl(issuer, client).spec()),
       "&client_id=", client.client_id,
       "&code_verifier=", FormValue(verifier)});
}

std::string RefreshBody(const OidcClient& client,
                        std::string_view refresh_token,
                        std::string_view resource) {
  return base::StrCat(
      {"grant_type=refresh_token&refresh_token=", FormValue(refresh_token),
       "&client_id=", client.client_id, "&resource=", FormValue(resource)});
}

std::string BrowserRefreshBody(std::string_view client_id,
                               std::string_view refresh_token,
                               std::string_view scope) {
  return base::StrCat(
      {"grant_type=refresh_token&refresh_token=", FormValue(refresh_token),
       "&client_id=", FormValue(client_id), "&scope=", FormValue(scope)});
}

std::string SyncExchangeBody(std::string_view client_id,
                             std::string_view access_token,
                             std::string_view id_token,
                             std::string_view device_name) {
  return base::StrCat(
      {"grant_type=",
       FormValue("urn:ietf:params:oauth:grant-type:token-exchange"),
       "&client_id=", FormValue(client_id),
       "&subject_token=", FormValue(access_token), "&subject_token_type=",
       FormValue("urn:ietf:params:oauth:token-type:access_token"),
       "&actor_token=", FormValue(id_token), "&actor_token_type=",
       FormValue("urn:ietf:params:oauth:token-type:id_token"),
       "&device_name=", FormValue(device_name)});
}

std::optional<TokenResponse> ParseTokenResponse(std::string_view json) {
  std::optional<base::Value> parsed =
      base::JSONReader::Read(json, base::JSON_PARSE_RFC);
  const base::DictValue* dict = parsed ? parsed->GetIfDict() : nullptr;
  const std::string* access_token =
      dict ? dict->FindString("access_token") : nullptr;
  if (!access_token || access_token->empty()) {
    return std::nullopt;
  }
  TokenResponse response;
  response.access_token = *access_token;
  response.expires_in =
      base::Seconds(dict->FindInt("expires_in").value_or(900));
  if (const std::string* refresh = dict->FindString("refresh_token")) {
    response.refresh_token = *refresh;
  }
  if (const std::string* id_token = dict->FindString("id_token")) {
    response.id_token = *id_token;
  }
  return response;
}

std::optional<AccountClaims> ClaimsFromIdToken(std::string_view id_token) {
  const std::vector<std::string_view> parts = base::SplitStringPiece(
      id_token, ".", base::KEEP_WHITESPACE, base::SPLIT_WANT_ALL);
  std::string payload;
  if (parts.size() != 3 ||
      !base::Base64UrlDecode(
          parts[1], base::Base64UrlDecodePolicy::IGNORE_PADDING, &payload)) {
    return std::nullopt;
  }
  std::optional<base::Value> parsed =
      base::JSONReader::Read(payload, base::JSON_PARSE_RFC);
  const base::DictValue* claims = parsed ? parsed->GetIfDict() : nullptr;
  const std::string* sub = claims ? claims->FindString("sub") : nullptr;
  if (!sub || sub->empty()) {
    return std::nullopt;
  }
  const std::string* email = claims->FindString("email");
  const std::string* name = claims->FindString("name");
  const std::string* nonce = claims->FindString("nonce");
  return AccountClaims{.sub = *sub,
                       .email = email ? *email : std::string(),
                       .name = name ? *name : std::string(),
                       .nonce = nonce ? *nonce : std::string()};
}

}  // namespace nexus
