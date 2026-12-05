// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl

#include "nexus/browser/profiles/profile_policy_provider.h"

#include <string>
#include <vector>

#include "base/files/file_util.h"
#include "base/files/scoped_temp_dir.h"
#include "base/json/json_reader.h"
#include "base/strings/string_number_conversions.h"
#include "base/test/task_environment.h"
#include "components/policy/core/common/policy_namespace.h"
#include "components/policy/core/common/schema_registry.h"
#include "testing/gtest/include/gtest/gtest.h"

namespace nexus {
namespace {

base::Value Json(std::string_view text) {
  return *base::JSONReader::Read(text, base::JSON_PARSE_RFC);
}

policy::PolicyNamespace Chrome() {
  return policy::PolicyNamespace(policy::POLICY_DOMAIN_CHROME, "");
}

TEST(ParseProfilePolicyTest, AcceptsContractAnswers) {
  std::optional<ProfilePolicy> personal = ParseProfilePolicy(
      Json(R"({"kind": "personal", "organization": null, "policies": {}})"));
  ASSERT_TRUE(personal);
  EXPECT_EQ(personal->kind, ProfileKind::kPersonal);
  EXPECT_TRUE(personal->organization.empty());
  EXPECT_TRUE(personal->policies.empty());

  std::optional<ProfilePolicy> business = ParseProfilePolicy(Json(
      R"({"kind": "business", "organization": {"id": "o1", "name": "Danaco"},
          "policies": {"URLBlocklist": ["example.com"]}})"));
  ASSERT_TRUE(business);
  EXPECT_EQ(business->kind, ProfileKind::kBusiness);
  EXPECT_EQ(business->organization, "Danaco");
  EXPECT_TRUE(business->policies.FindList("URLBlocklist"));

  // A missing organization is the same as none.
  EXPECT_TRUE(
      ParseProfilePolicy(Json(R"({"kind": "family", "policies": {}})")));
}

TEST(ParseProfilePolicyTest, TellsManagedProfiles) {
  EXPECT_FALSE(ParseProfilePolicy(Json(R"({"kind": "personal",
      "organization": null, "policies": {}})"))
                   ->IsManaged());
  EXPECT_TRUE(ParseProfilePolicy(Json(R"({"kind": "family",
      "policies": {}})"))
                  ->IsManaged());
  EXPECT_TRUE(ParseProfilePolicy(Json(R"({"kind": "personal",
      "organization": {"name": "Danaco"}, "policies": {}})"))
                  ->IsManaged());
  EXPECT_TRUE(ParseProfilePolicy(Json(R"({"kind": "personal",
      "policies": {"ForceGoogleSafeSearch": true}})"))
                  ->IsManaged());
}

TEST(ParseProfilePolicyTest, RejectsMalformedAnswers) {
  for (const char* text : {
           R"([])",
           R"({"policies": {}})",
           R"({"kind": "school", "policies": {}})",
           R"({"kind": "personal"})",
           R"({"kind": "personal", "policies": []})",
           R"({"kind": "personal", "organization": "Danaco", "policies": {}})",
           R"({"kind": "personal", "organization": {"id": "o1"},
               "policies": {}})",
       }) {
    EXPECT_FALSE(ParseProfilePolicy(Json(text))) << text;
  }
  base::DictValue many;
  for (int i = 0; i < 501; ++i) {
    many.Set("Policy" + base::NumberToString(i), true);
  }
  base::DictValue answer;
  answer.Set("kind", "personal");
  answer.Set("policies", std::move(many));
  EXPECT_FALSE(ParseProfilePolicy(base::Value(std::move(answer))));
}

class ProfilePolicyProviderTest : public testing::Test {
 protected:
  void SetUp() override { ASSERT_TRUE(dir_.CreateUniqueTempDir()); }

  base::FilePath StoredPath() const {
    return dir_.GetPath().Append(kProfilePolicyFileName);
  }

  base::test::TaskEnvironment task_environment_;
  base::ScopedTempDir dir_;
  policy::SchemaRegistry registry_;
};

TEST_F(ProfilePolicyProviderTest, StartsEmptyWithoutStoredPolicies) {
  ProfilePolicyProvider provider(dir_.GetPath(), /*load_now=*/false);
  EXPECT_EQ(ProfilePolicyProvider::ForProfile(dir_.GetPath()), &provider);
  provider.Init(&registry_);
  EXPECT_FALSE(provider.IsInitializationComplete(policy::POLICY_DOMAIN_CHROME));
  task_environment_.RunUntilIdle();
  EXPECT_TRUE(provider.IsInitializationComplete(policy::POLICY_DOMAIN_CHROME));
  EXPECT_TRUE(provider.IsFirstPolicyLoadComplete(policy::POLICY_DOMAIN_CHROME));
  EXPECT_TRUE(provider.policies().Get(Chrome()).empty());
  provider.Shutdown();
}

TEST_F(ProfilePolicyProviderTest, AppliesAndStoresPolicies) {
  {
    ProfilePolicyProvider provider(dir_.GetPath(), /*load_now=*/true);
    provider.Init(&registry_);
    EXPECT_TRUE(
        provider.IsInitializationComplete(policy::POLICY_DOMAIN_CHROME));
    std::optional<ProfilePolicy> policy = ParseProfilePolicy(Json(
        R"({"kind": "business", "organization": {"id": "o1", "name": "Danaco"},
            "policies": {"IncognitoModeAvailability": 1}})"));
    provider.Apply(*policy);
    const policy::PolicyMap::Entry* entry =
        provider.policies().Get(Chrome()).Get("IncognitoModeAvailability");
    ASSERT_TRUE(entry);
    EXPECT_EQ(entry->level, policy::POLICY_LEVEL_MANDATORY);
    EXPECT_EQ(entry->scope, policy::POLICY_SCOPE_USER);
    EXPECT_EQ(*entry->value(base::Value::Type::INTEGER), base::Value(1));
    provider.Shutdown();
    task_environment_.RunUntilIdle();
  }
  EXPECT_FALSE(ProfilePolicyProvider::ForProfile(dir_.GetPath()));

  // The next start serves them before any answer from Nexus.
  ProfilePolicyProvider provider(dir_.GetPath(), /*load_now=*/true);
  provider.Init(&registry_);
  EXPECT_TRUE(
      provider.policies().Get(Chrome()).Get("IncognitoModeAvailability"));
  // A refresh request is answered with the same policies.
  provider.RefreshPolicies(policy::PolicyFetchReason::kTest);
  EXPECT_TRUE(
      provider.policies().Get(Chrome()).Get("IncognitoModeAvailability"));
  provider.Shutdown();
}

TEST_F(ProfilePolicyProviderTest, IgnoresDamagedStoredPolicies) {
  ASSERT_TRUE(base::WriteFile(StoredPath(), "{not json"));
  ProfilePolicyProvider provider(dir_.GetPath(), /*load_now=*/true);
  provider.Init(&registry_);
  EXPECT_TRUE(provider.IsInitializationComplete(policy::POLICY_DOMAIN_CHROME));
  EXPECT_TRUE(provider.policies().Get(Chrome()).empty());
  provider.Shutdown();
}

TEST_F(ProfilePolicyProviderTest, AnswerBeforeStoredLoadWins) {
  ASSERT_TRUE(base::WriteFile(
      StoredPath(),
      R"({"kind": "personal", "policies": {"URLBlocklist": ["old.test"]}})"));
  ProfilePolicyProvider provider(dir_.GetPath(), /*load_now=*/false);
  provider.Init(&registry_);
  std::optional<ProfilePolicy> policy = ParseProfilePolicy(Json(
      R"({"kind": "personal", "policies": {"URLAllowlist": ["a.test"]}})"));
  provider.Apply(*policy);
  task_environment_.RunUntilIdle();
  EXPECT_FALSE(provider.policies().Get(Chrome()).Get("URLBlocklist"));
  EXPECT_TRUE(provider.policies().Get(Chrome()).Get("URLAllowlist"));
  provider.Shutdown();
}

// The answer Nexus gives for a child whose parent allows only some sites
// (docs: Nexus integration, "Rodziny i organizacje").
TEST_F(ProfilePolicyProviderTest, AppliesFamilyPoliciesOfAChildAccount) {
  std::optional<ProfilePolicy> policy = ParseProfilePolicy(Json(
      R"({"kind": "family", "organization": null, "policies": {
            "DeveloperToolsAvailability": 2,
            "URLBlocklist": ["*"],
            "URLAllowlist": ["wikipedia.org", "szkola.example"],
            "ForceGoogleSafeSearch": true,
            "ForceYouTubeRestrict": 2,
            "IncognitoModeAvailability": 1}})"));
  ASSERT_TRUE(policy);
  EXPECT_EQ(policy->kind, ProfileKind::kFamily);
  EXPECT_TRUE(policy->organization.empty());
  EXPECT_TRUE(policy->IsManaged());

  ProfilePolicyProvider provider(dir_.GetPath(), /*load_now=*/true);
  provider.Init(&registry_);
  provider.Apply(*policy);
  const policy::PolicyMap& map = provider.policies().Get(Chrome());
  EXPECT_EQ(map.size(), 6u);
  const base::Value* blocklist =
      map.GetValue("URLBlocklist", base::Value::Type::LIST);
  ASSERT_TRUE(blocklist);
  EXPECT_EQ(blocklist->GetList().size(), 1u);
  const base::Value* allowlist =
      map.GetValue("URLAllowlist", base::Value::Type::LIST);
  ASSERT_TRUE(allowlist);
  EXPECT_EQ(allowlist->GetList().size(), 2u);
  EXPECT_EQ(*map.GetValue("ForceYouTubeRestrict", base::Value::Type::INTEGER),
            base::Value(2));
  EXPECT_EQ(*map.GetValue("ForceGoogleSafeSearch", base::Value::Type::BOOLEAN),
            base::Value(true));
  provider.Shutdown();
  task_environment_.RunUntilIdle();
}

// A child with no site restrictions yet still gets a managed, supervised
// profile: Nexus answers "family" with the profile-level policies only.
TEST(ParseProfilePolicyTest, TellsAChildWithoutSiteRestrictionsIsManaged) {
  std::optional<ProfilePolicy> policy = ParseProfilePolicy(Json(
      R"({"kind": "family", "organization": null,
          "policies": {"DeveloperToolsAvailability": 2}})"));
  ASSERT_TRUE(policy);
  EXPECT_TRUE(policy->IsManaged());
  EXPECT_FALSE(policy->policies.FindList("URLBlocklist"));
}

// The hours of access of a child (ADR-0060) are a field of the answer beside
// the Chromium policies.
TEST(ParseProfilePolicyTest, ReadsTheHoursOfAccess) {
  std::optional<ProfilePolicy> policy = ParseProfilePolicy(Json(
      R"({"kind": "family", "organization": null, "policies": {},
          "access_windows": [
            {"days": [1, 2, 3, 4, 5], "from": "15:00", "to": "20:00"}]})"));
  ASSERT_TRUE(policy);
  ASSERT_TRUE(policy->access_windows);
  EXPECT_EQ(policy->access_windows->windows().size(), 1u);
  EXPECT_TRUE(policy->IsManaged());

  // Absent and null are no limit.
  EXPECT_FALSE(ParseProfilePolicy(Json(R"({"kind": "family", "policies": {}})"))
                   ->access_windows);
  EXPECT_FALSE(ParseProfilePolicy(Json(R"({"kind": "family", "policies": {},
      "access_windows": null})"))
                   ->access_windows);
}

// A damaged field never reads as "no limit": the whole answer is refused and
// the previous hours stay in force.
TEST(ParseProfilePolicyTest, RejectsDamagedHoursOfAccess) {
  for (const char* windows : {
           R"([])", R"({})", R"("15:00-20:00")",
           R"([{"days": [9], "from": "15:00", "to": "20:00"}])",
           R"([{"days": [1], "from": "20:00", "to": "15:00"}])"}) {
    std::string text =
        R"({"kind": "family", "policies": {}, "access_windows": )" +
        std::string(windows) + "}";
    EXPECT_FALSE(ParseProfilePolicy(Json(text))) << windows;
  }
}

TEST_F(ProfilePolicyProviderTest, ServesAndStoresTheHoursOfAccess) {
  const char kFamily[] =
      R"({"kind": "family", "policies": {"DeveloperToolsAvailability": 2},
          "access_windows": [
            {"days": [6, 7], "from": "09:00", "to": "12:00"}]})";
  {
    ProfilePolicyProvider provider(dir_.GetPath(), /*load_now=*/true);
    provider.Init(&registry_);
    EXPECT_FALSE(provider.access_windows());
    provider.Apply(*ParseProfilePolicy(Json(kFamily)));
    ASSERT_TRUE(provider.access_windows());
    EXPECT_EQ(provider.access_windows()->windows()[0].days,
              (std::vector<int>{6, 7}));
    provider.Shutdown();
    task_environment_.RunUntilIdle();
  }

  // The next start serves them before any answer from Nexus, offline too.
  ProfilePolicyProvider provider(dir_.GetPath(), /*load_now=*/true);
  provider.Init(&registry_);
  ASSERT_TRUE(provider.access_windows());
  EXPECT_EQ(provider.access_windows()->windows()[0].to_minute, 12 * 60);

  // The parent removes the hours: the next answer has none.
  provider.Apply(*ParseProfilePolicy(Json(R"({"kind": "family",
      "policies": {"DeveloperToolsAvailability": 2}})")));
  EXPECT_FALSE(provider.access_windows());
  provider.Shutdown();
  task_environment_.RunUntilIdle();
}

// An organisation without policies is still a managed profile of that
// organisation ("Zarządzany przez…").
TEST(ParseProfilePolicyTest, TellsAnOrganisationWithoutPoliciesIsManaged) {
  std::optional<ProfilePolicy> policy = ParseProfilePolicy(Json(
      R"({"kind": "business", "organization": {"id": "7d1c", "name": "Firma"},
          "policies": {}})"));
  ASSERT_TRUE(policy);
  EXPECT_TRUE(policy->IsManaged());
  EXPECT_EQ(policy->organization, "Firma");
}

}  // namespace
}  // namespace nexus
