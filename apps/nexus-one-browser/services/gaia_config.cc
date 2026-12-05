// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl

#include "nexus/services/gaia_config.h"

#include <string>
#include <utility>

#include "base/json/json_writer.h"
#include "base/strings/strcat.h"
#include "base/values.h"
#include "nexus/services/buildflags.h"
#include "nexus/services/service_endpoints.h"

namespace nexus {

namespace {

base::DictValue UrlEntry(std::string url) {
  base::DictValue entry;
  entry.Set("url", std::move(url));
  return entry;
}

}  // namespace

std::string GaiaConfigJsonFor(std::string_view account_origin,
                              std::string_view sync_url,
                              std::string_view client_id) {
  const std::string origin(account_origin);
  base::DictValue urls;
  // Every Google origin the identity code derives URLs from resolves to Nexus
  // Account, so no request of the sign-in stack leaves for Google. Chromium
  // resolves relative paths against these ("ListAccounts", ...), so they end
  // with "/": Account may live below a path prefix of a shared host.
  const std::string base = base::StrCat({origin, "/"});
  for (const char* key :
       {"gaia_url", "google_url", "secure_google_url", "lso_origin_url",
        "google_apis_origin_url", "oauth_account_manager_origin_url",
        "account_capabilities_origin_url"}) {
    urls.Set(key, UrlEntry(base));
  }
  urls.Set("oauth2_token_url",
           UrlEntry(base::StrCat({origin, "/oauth2/v4/token"})));
  urls.Set("oauth2_token_info_url",
           UrlEntry(base::StrCat({origin, "/oauth2/v2/tokeninfo"})));
  urls.Set("oauth_user_info_url",
           UrlEntry(base::StrCat({origin, "/oauth2/v1/userinfo"})));
  urls.Set("oauth2_revoke_url",
           UrlEntry(base::StrCat({origin, "/oauth2/revoke"})));
  urls.Set("add_account_url",
           UrlEntry(base::StrCat({origin, "/oauth2/authorize"})));
  urls.Set("sync_url", UrlEntry(std::string(sync_url)));

  // The browser is a public client (PKCE); Account ignores the secret, which
  // only has to be non-empty so the key cache does not fall back to Google's.
  // Chromium allows signing in to the browser only when every OAuth client is
  // configured (google_apis::HasOAuthClientConfigured()), so the remoting
  // clients, unused by Nexus One, name the same client.
  base::DictValue api_keys;
  for (const char* suffix : {"MAIN", "REMOTING", "REMOTING_HOST"}) {
    api_keys.Set(base::StrCat({"GOOGLE_CLIENT_ID_", suffix}),
                 std::string(client_id));
    api_keys.Set(base::StrCat({"GOOGLE_CLIENT_SECRET_", suffix}),
                 "public-client");
  }

  base::DictValue config;
  config.Set("urls", std::move(urls));
  config.Set("api_keys", std::move(api_keys));
  return base::WriteJson(config).value_or(std::string());
}

std::string BuiltInGaiaConfigJson() {
  const ServiceEndpoints endpoints = GetServiceEndpoints();
  return GaiaConfigJsonFor(endpoints.account_origin, endpoints.sync_url,
                           BUILDFLAG(NEXUS_BROWSER_CLIENT_ID));
}

}  // namespace nexus
