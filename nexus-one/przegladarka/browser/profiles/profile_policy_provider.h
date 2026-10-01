// Copyright 2026 Danaco. All rights reserved.
// Use of this source code is governed by the license in the LICENSE file.

#ifndef NEXUS_BROWSER_PROFILES_PROFILE_POLICY_PROVIDER_H_
#define NEXUS_BROWSER_PROFILES_PROFILE_POLICY_PROVIDER_H_

#include <optional>
#include <string>

#include "base/files/file_path.h"
#include "base/memory/scoped_refptr.h"
#include "base/memory/weak_ptr.h"
#include "base/sequence_checker.h"
#include "base/values.h"
#include "components/policy/core/common/configuration_policy_provider.h"
#include "nexus/browser/profiles/profile_kind.h"

namespace base {
class SequencedTaskRunner;
}

namespace nexus {

// File in the profile directory holding the last policy answer.
inline constexpr base::FilePath::CharType kProfilePolicyFileName[] =
    FILE_PATH_LITERAL("Nexus Profile Policy.json");

// Answer of GET /api/nexus-one/zasady-profilu (Nexus contract, E2): the kind
// of the profile, the organisation managing it and Chromium policies by their
// own names (URLBlocklist, ExtensionInstallForcelist, ...).
struct ProfilePolicy {
  ProfilePolicy();
  ProfilePolicy(ProfilePolicy&&);
  ProfilePolicy& operator=(ProfilePolicy&&);
  ~ProfilePolicy();

  // Whether an organisation or a parent manages the profile. Until Nexus
  // manages profiles (its stage E5) every account gets an unmanaged answer,
  // which must not override a kind synced from the parent panel (ADR-0033).
  bool IsManaged() const;

  ProfileKind kind = ProfileKind::kPersonal;
  std::string organization;
  base::DictValue policies;
};

// nullopt for anything but a well-formed answer; the policies in force stay
// then (the contract: an answer other than 200 keeps the previous policies).
std::optional<ProfilePolicy> ParseProfilePolicy(const base::Value& answer);

// Chromium policies the Nexus account sets for its profile (ADR-0048): an
// organisation's or a parent's policies, mandatory user policies of the
// profile. The last answer is kept in the profile directory, so the policies
// hold from the first navigation of the next start, offline too.
class ProfilePolicyProvider : public policy::ConfigurationPolicyProvider {
 public:
  // The provider of the profile in `profile_dir`, if the profile has one.
  static ProfilePolicyProvider* ForProfile(const base::FilePath& profile_dir);

  // `load_now` reads the stored policies on the calling sequence. ProfileImpl
  // passes `force_immediate_policy_load`, set only for synchronous profile
  // creation, where the user cloud policy store and the JSON pref store read
  // their files on the same sequence too. Otherwise the policies are read in
  // the background and the provider is initialised after that.
  ProfilePolicyProvider(const base::FilePath& profile_dir, bool load_now);
  ProfilePolicyProvider(const ProfilePolicyProvider&) = delete;
  ProfilePolicyProvider& operator=(const ProfilePolicyProvider&) = delete;
  ~ProfilePolicyProvider() override;

  // Serves the policies of `policy` and stores them for the next start.
  void Apply(const ProfilePolicy& policy);

  // policy::ConfigurationPolicyProvider:
  void Init(policy::SchemaRegistry* registry) override;
  void Shutdown() override;
  bool IsInitializationComplete(policy::PolicyDomain domain) const override;
  bool IsFirstPolicyLoadComplete(policy::PolicyDomain domain) const override;
  void RefreshPolicies(policy::PolicyFetchReason reason) override;

 private:
  void OnLoaded(std::optional<std::string> contents);
  void Publish(const base::DictValue& policies);

  const base::FilePath profile_dir_;
  const bool load_now_;
  bool loaded_ = false;
  scoped_refptr<base::SequencedTaskRunner> file_task_runner_;
  SEQUENCE_CHECKER(sequence_checker_);
  base::WeakPtrFactory<ProfilePolicyProvider> weak_factory_{this};
};

}  // namespace nexus

#endif  // NEXUS_BROWSER_PROFILES_PROFILE_POLICY_PROVIDER_H_
