// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl

#include "nexus/services/gaia_config.h"

#include <optional>
#include <string>

#include "base/json/json_reader.h"
#include "base/values.h"
#include "testing/gtest/include/gtest/gtest.h"

namespace nexus {
namespace {

base::DictValue Parse(const std::string& json) {
  std::optional<base::DictValue> dict = base::JSONReader::ReadDict(json, 0);
  EXPECT_TRUE(dict.has_value());
  return dict ? std::move(*dict) : base::DictValue();
}

const std::string* Url(const base::DictValue& config, const char* key) {
  return config.FindStringByDottedPath(std::string("urls.") + key + ".url");
}

TEST(NexusGaiaConfigTest, PointsIdentityAndSyncAtNexus) {
  base::DictValue config = Parse(GaiaConfigJsonFor(
      "https://account.example", "https://sync.example/chrome-sync", "client"));
  EXPECT_EQ(*Url(config, "oauth2_token_url"),
            "https://account.example/oauth2/v4/token");
  EXPECT_EQ(*Url(config, "oauth2_token_info_url"),
            "https://account.example/oauth2/v2/tokeninfo");
  EXPECT_EQ(*Url(config, "oauth_user_info_url"),
            "https://account.example/oauth2/v1/userinfo");
  EXPECT_EQ(*Url(config, "oauth2_revoke_url"),
            "https://account.example/oauth2/revoke");
  EXPECT_EQ(*Url(config, "add_account_url"),
            "https://account.example/oauth2/authorize");
  EXPECT_EQ(*Url(config, "sync_url"), "https://sync.example/chrome-sync");
  // Every OAuth client is configured, or Chromium disallows browser sign-in.
  for (const char* suffix : {"MAIN", "REMOTING", "REMOTING_HOST"}) {
    SCOPED_TRACE(suffix);
    const std::string* id = config.FindStringByDottedPath(
        std::string("api_keys.GOOGLE_CLIENT_ID_") + suffix);
    const std::string* secret = config.FindStringByDottedPath(
        std::string("api_keys.GOOGLE_CLIENT_SECRET_") + suffix);
    ASSERT_TRUE(id && secret);
    EXPECT_EQ(*id, "client");
    EXPECT_FALSE(secret->empty());
  }
}

TEST(NexusGaiaConfigTest, LeavesNoGoogleOrigin) {
  const std::string json = GaiaConfigJsonFor(
      "https://account.example", "https://sync.example/chrome-sync", "client");
  EXPECT_EQ(json.find("google.com"), std::string::npos);
  EXPECT_EQ(json.find("googleapis.com"), std::string::npos);
  base::DictValue config = Parse(json);
  for (const char* key :
       {"gaia_url", "google_url", "secure_google_url", "lso_origin_url",
        "google_apis_origin_url", "oauth_account_manager_origin_url",
        "account_capabilities_origin_url"}) {
    EXPECT_EQ(*Url(config, key), "https://account.example/") << key;
  }
}

TEST(NexusGaiaConfigTest, KeepsThePathPrefixOfASharedHost) {
  base::DictValue config = Parse(GaiaConfigJsonFor(
      "https://nexus.example/nexus-one2/konto",
      "https://nexus.example/nexus-one2/sync/chrome-sync", "client"));
  EXPECT_EQ(*Url(config, "gaia_url"),
            "https://nexus.example/nexus-one2/konto/");
  EXPECT_EQ(*Url(config, "oauth2_token_url"),
            "https://nexus.example/nexus-one2/konto/oauth2/v4/token");
}

TEST(NexusGaiaConfigTest, BuiltInConfigUsesBuildArguments) {
  base::DictValue config = Parse(BuiltInGaiaConfigJson());
  ASSERT_NE(Url(config, "sync_url"), nullptr);
  ASSERT_NE(Url(config, "oauth2_token_url"), nullptr);
  EXPECT_NE(Url(config, "oauth2_token_url")->find("/oauth2/v4/token"),
            std::string::npos);
}

}  // namespace
}  // namespace nexus
