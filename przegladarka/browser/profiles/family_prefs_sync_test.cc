// Copyright 2026 Danaco. All rights reserved.
// Use of this source code is governed by the license in the LICENSE file.

// End of the ADR-0033 chain on the browser side: family prefs written by the
// Nexus Sync server (exact PreferenceSpecifics values of
// nexus-account/apps/api/src/sync/family-prefs.ts) reach the profile and turn
// on the family filter, in both sync modes the browser can run in.

#include "base/test/run_until.h"
#include "chrome/browser/profiles/profile.h"
#include "chrome/browser/sync/test/integration/preferences_helper.h"
#include "chrome/browser/sync/test/integration/sync_service_impl_harness.h"
#include "chrome/browser/sync/test/integration/sync_test.h"
#include "components/prefs/pref_service.h"
#include "components/sync/base/data_type.h"
#include "components/sync/protocol/entity_specifics.pb.h"
#include "components/sync/protocol/preference_specifics.pb.h"
#include "components/sync/test/fake_server.h"
#include "components/sync/engine/loopback_server/persistent_unique_client_entity.h"
#include "content/public/test/browser_test.h"
#include "nexus/browser/profiles/profile_kind.h"
#include "url/gurl.h"

namespace nexus {
namespace {

// No feature overrides: the test runs with the browser's defaults, so a mode
// in which PREFERENCES do not sync shows up as a failure.
class FamilyPrefsSyncTest
    : public SyncTest,
      public testing::WithParamInterface<SyncTest::SetupSyncMode> {
 public:
  FamilyPrefsSyncTest() : SyncTest(SINGLE_CLIENT) {}

  SyncTest::SetupSyncMode GetSetupSyncMode() const override {
    return GetParam();
  }

 protected:
  // As the server writes it: value is the JSON of the pref value.
  void InjectPref(const char* name, const char* json_value) {
    sync_pb::EntitySpecifics specifics;
    specifics.mutable_preference()->set_name(name);
    specifics.mutable_preference()->set_value(json_value);
    GetFakeServer()->InjectEntity(
        syncer::PersistentUniqueClientEntity::CreateFromSpecificsForTesting(
            /*non_unique_name=*/name, /*client_tag=*/name, specifics,
            /*creation_time=*/0, /*last_modified_time=*/0));
  }
};

IN_PROC_BROWSER_TEST_P(FamilyPrefsSyncTest, ServerFilterReachesTheProfile) {
  InjectPref(kProfileKindPref, "\"family\"");
  InjectPref(kFamilyFilterModePref, "\"blocklist\"");
  InjectPref(kFamilyAllowedHostsPref, "[]");
  InjectPref(kFamilyBlockedHostsPref, "[\"games.example\"]");

  ASSERT_TRUE(SetupSync());
  PrefService* prefs = preferences_helper::GetPrefs(/*index=*/0);
  ASSERT_TRUE(base::test::RunUntil(
      [&] { return ReadProfileKind(*prefs) == ProfileKind::kFamily; }))
      << "family prefs did not arrive over sync";
  EXPECT_EQ(prefs->GetList(kFamilyBlockedHostsPref).size(), 1u);

  const FamilyFilter filter(*prefs);
  EXPECT_FALSE(filter.IsAllowed(GURL("https://games.example/")));
  EXPECT_FALSE(filter.IsAllowed(GURL("https://www.games.example/play")));
  EXPECT_TRUE(filter.IsAllowed(GURL("https://school.example/")));
}

INSTANTIATE_TEST_SUITE_P(,
                         FamilyPrefsSyncTest,
                         GetSyncTestModes(),
                         testing::PrintToStringParamName());

}  // namespace
}  // namespace nexus
