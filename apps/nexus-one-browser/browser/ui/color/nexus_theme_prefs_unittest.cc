// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl

#include "nexus/browser/ui/color/nexus_theme_prefs.h"

#include "base/functional/callback_helpers.h"
#include "base/test/bind.h"
#include "components/prefs/testing_pref_service.h"
#include "testing/gtest/include/gtest/gtest.h"

namespace nexus {
namespace {

class NexusThemePrefsTest : public testing::Test {
 protected:
  void SetUp() override {
    RegisterThemeProfilePrefs(prefs_.registry());
    SetDarkVariant(DarkVariant::kDark);
  }
  void TearDown() override { SetDarkVariant(DarkVariant::kDark); }

  TestingPrefServiceSimple prefs_;
};

TEST_F(NexusThemePrefsTest, StringRoundTrip) {
  for (DarkVariant v :
       {DarkVariant::kDark, DarkVariant::kAmoled, DarkVariant::kMidnight}) {
    EXPECT_EQ(DarkVariantFromString(DarkVariantToString(v)), v);
  }
  EXPECT_FALSE(DarkVariantFromString("sepia"));
  EXPECT_FALSE(DarkVariantFromString(""));
}

TEST_F(NexusThemePrefsTest, DefaultsToDark) {
  EXPECT_EQ(ReadDarkVariant(prefs_), DarkVariant::kDark);
}

TEST_F(NexusThemePrefsTest, WriteValidatesInput) {
  EXPECT_TRUE(WriteDarkVariant(prefs_, "midnight"));
  EXPECT_EQ(ReadDarkVariant(prefs_), DarkVariant::kMidnight);
  EXPECT_FALSE(WriteDarkVariant(prefs_, "neon"));
  EXPECT_EQ(ReadDarkVariant(prefs_), DarkVariant::kMidnight);
}

TEST_F(NexusThemePrefsTest, UnknownStoredValueFallsBackToDark) {
  prefs_.SetString(kDarkVariantPref, "neon");
  EXPECT_EQ(ReadDarkVariant(prefs_), DarkVariant::kDark);
}

TEST_F(NexusThemePrefsTest, WatcherAppliesInitialAndChangedValues) {
  prefs_.SetString(kDarkVariantPref, "amoled");
  int changes = 0;
  DarkVariantWatcher watcher(prefs_,
                             base::BindLambdaForTesting([&] { ++changes; }));
  EXPECT_EQ(GetDarkVariant(), DarkVariant::kAmoled);
  EXPECT_EQ(changes, 0);

  WriteDarkVariant(prefs_, "midnight");
  EXPECT_EQ(GetDarkVariant(), DarkVariant::kMidnight);
  EXPECT_EQ(changes, 1);
}

}  // namespace
}  // namespace nexus
