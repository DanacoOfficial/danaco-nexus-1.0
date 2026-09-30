// Copyright 2026 Danaco. All rights reserved.
// Use of this source code is governed by the license in the LICENSE file.

#include "nexus/browser/profiles/profile_kind.h"

#include "components/prefs/testing_pref_service.h"
#include "components/sync/base/client_tag_hash.h"
#include "components/sync/base/data_type.h"
#include "testing/gtest/include/gtest/gtest.h"

namespace nexus {
namespace {

class ProfileKindTest : public testing::Test {
 protected:
  ProfileKindTest() { RegisterProfileKindPrefs(prefs_.registry()); }

  void SetHosts(const char* pref, std::initializer_list<const char*> hosts) {
    base::ListValue list;
    for (const char* host : hosts) {
      list.Append(host);
    }
    prefs_.SetList(pref, std::move(list));
  }

  TestingPrefServiceSimple prefs_;
};

TEST_F(ProfileKindTest, StringRoundTripAndFallback) {
  for (ProfileKind kind :
       {ProfileKind::kPersonal, ProfileKind::kBusiness, ProfileKind::kFamily}) {
    EXPECT_EQ(ProfileKindFromString(ProfileKindToString(kind)), kind);
  }
  EXPECT_FALSE(ProfileKindFromString("school"));
  EXPECT_EQ(ReadProfileKind(prefs_), ProfileKind::kPersonal);
  prefs_.SetString(kProfileKindPref, "school");
  EXPECT_EQ(ReadProfileKind(prefs_), ProfileKind::kPersonal);
  prefs_.SetString(kProfileKindPref, "business");
  EXPECT_EQ(ReadProfileKind(prefs_), ProfileKind::kBusiness);
}

// Nexus Account writes the family prefs into a child's sync data itself
// (ADR-0033); its tag hash (apps/api/src/sync/family-prefs.ts) must match the
// one the browser computes.
TEST_F(ProfileKindTest, ServerTagHashMatchesSync) {
  EXPECT_EQ(syncer::ClientTagHash::FromUnhashed(syncer::PREFERENCES,
                                                kProfileKindPref)
                .value(),
            "BFONy/e+rUf3EJ/1ky4LTFYJqpc=");
}

TEST_F(ProfileKindTest, NormalizesHosts) {
  EXPECT_EQ(NormalizeFilterHost(" WWW.Example.COM "), "example.com");
  EXPECT_EQ(NormalizeFilterHost("https://kids.example.org/path?q=1"),
            "kids.example.org");
  EXPECT_EQ(NormalizeFilterHost("example.com:8080"), "example.com");
  EXPECT_FALSE(NormalizeFilterHost(""));
  EXPECT_FALSE(NormalizeFilterHost("localhost"));
  EXPECT_FALSE(NormalizeFilterHost("192.168.0.1"));
  EXPECT_FALSE(NormalizeFilterHost("ftp://example.com"));
  EXPECT_FALSE(NormalizeFilterHost("exa mple.com"));
}

TEST_F(ProfileKindTest, NonFamilyProfilesAreNotFiltered) {
  SetHosts(kFamilyBlockedHostsPref, {"example.com"});
  EXPECT_TRUE(FamilyFilter(prefs_).IsAllowed(GURL("https://example.com/")));
  prefs_.SetString(kProfileKindPref, "business");
  EXPECT_TRUE(FamilyFilter(prefs_).IsAllowed(GURL("https://example.com/")));
}

TEST_F(ProfileKindTest, BlocklistModeBlocksHostsAndSubdomains) {
  prefs_.SetString(kProfileKindPref, "family");
  SetHosts(kFamilyBlockedHostsPref, {"games.example", "", "bad.test"});
  prefs_.SetList(kFamilyAllowedHostsPref, base::ListValue().Append(3));
  const FamilyFilter filter(prefs_);
  EXPECT_FALSE(filter.IsAllowed(GURL("https://games.example/")));
  EXPECT_FALSE(filter.IsAllowed(GURL("http://www.GAMES.example/play")));
  EXPECT_FALSE(filter.IsAllowed(GURL("https://bad.test/")));
  EXPECT_TRUE(filter.IsAllowed(GURL("https://notgames.example/")));
  EXPECT_TRUE(filter.IsAllowed(GURL("https://school.example/")));
  EXPECT_TRUE(filter.IsAllowed(GURL("chrome://settings/")));
}

TEST_F(ProfileKindTest, AllowlistModeAllowsOnlyListedHosts) {
  prefs_.SetString(kProfileKindPref, "family");
  prefs_.SetString(kFamilyFilterModePref, "allowlist");
  SetHosts(kFamilyAllowedHostsPref, {"school.example"});
  SetHosts(kFamilyBlockedHostsPref, {"chat.school.example"});
  base::ListValue allowed = prefs_.GetList(kFamilyAllowedHostsPref).Clone();
  allowed.Append(7);
  prefs_.SetList(kFamilyAllowedHostsPref, std::move(allowed));
  const FamilyFilter filter(prefs_);
  EXPECT_TRUE(filter.IsAllowed(GURL("https://school.example/")));
  EXPECT_TRUE(filter.IsAllowed(GURL("https://maths.school.example/")));
  EXPECT_FALSE(filter.IsAllowed(GURL("https://chat.school.example/")));
  EXPECT_FALSE(filter.IsAllowed(GURL("https://other.example/")));
  EXPECT_TRUE(filter.IsAllowed(GURL("nexus://newtab/")));
}

}  // namespace
}  // namespace nexus
