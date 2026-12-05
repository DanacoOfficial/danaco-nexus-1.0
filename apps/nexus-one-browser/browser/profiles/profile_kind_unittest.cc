// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl

#include "nexus/browser/profiles/profile_kind.h"

#include "components/prefs/testing_pref_service.h"
#include "testing/gtest/include/gtest/gtest.h"

namespace nexus {
namespace {

class ProfileKindTest : public testing::Test {
 protected:
  ProfileKindTest() { RegisterProfileKindPrefs(prefs_.registry()); }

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

}  // namespace
}  // namespace nexus
