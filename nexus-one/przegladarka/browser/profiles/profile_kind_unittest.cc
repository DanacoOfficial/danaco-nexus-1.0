// Copyright 2026 Danaco. All rights reserved.
// Use of this source code is governed by the license in the LICENSE file.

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
