// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl

#include "nexus/browser/profiles/profile_policy_provider.h"

#include <map>
#include <utility>

#include "base/files/file_util.h"
#include "base/files/important_file_writer.h"
#include "base/functional/bind.h"
#include "base/json/json_reader.h"
#include "base/json/json_writer.h"
#include "base/no_destructor.h"
#include "base/task/sequenced_task_runner.h"
#include "base/task/thread_pool.h"
#include "components/policy/core/common/policy_bundle.h"
#include "components/policy/core/common/policy_map.h"
#include "components/policy/core/common/policy_namespace.h"
#include "components/policy/core/common/policy_types.h"

namespace nexus {

namespace {

// More than any organisation sets; a larger answer is not a policy answer.
constexpr size_t kMaxPolicies = 500;
constexpr size_t kMaxStoredBytes = 1024 * 1024;

std::map<base::FilePath, ProfilePolicyProvider*>& Providers() {
  static base::NoDestructor<std::map<base::FilePath, ProfilePolicyProvider*>>
      providers;
  return *providers;
}

std::optional<std::string> ReadStored(const base::FilePath& path) {
  std::string contents;
  if (!base::ReadFileToStringWithMaxSize(path, &contents, kMaxStoredBytes)) {
    return std::nullopt;
  }
  return contents;
}

base::DictValue ToStored(const ProfilePolicy& policy) {
  base::DictValue stored;
  stored.Set("kind", ProfileKindToString(policy.kind));
  if (policy.organization.empty()) {
    stored.Set("organization", base::Value());
  } else {
    base::DictValue organization;
    organization.Set("name", policy.organization);
    stored.Set("organization", std::move(organization));
  }
  stored.Set("policies", policy.policies.Clone());
  if (policy.access_windows) {
    stored.Set("access_windows", policy.access_windows->ToValue());
  }
  return stored;
}

}  // namespace

ProfilePolicy::ProfilePolicy() = default;
ProfilePolicy::ProfilePolicy(ProfilePolicy&&) = default;
ProfilePolicy& ProfilePolicy::operator=(ProfilePolicy&&) = default;
ProfilePolicy::~ProfilePolicy() = default;

bool ProfilePolicy::IsManaged() const {
  return kind != ProfileKind::kPersonal || !organization.empty() ||
         !policies.empty() || access_windows.has_value();
}

std::optional<ProfilePolicy> ParseProfilePolicy(const base::Value& answer) {
  const base::DictValue* dict = answer.GetIfDict();
  if (!dict) {
    return std::nullopt;
  }
  const std::string* kind = dict->FindString("kind");
  const base::DictValue* policies = dict->FindDict("policies");
  if (!kind || !policies || policies->size() > kMaxPolicies) {
    return std::nullopt;
  }
  std::optional<ProfileKind> parsed_kind = ProfileKindFromString(*kind);
  if (!parsed_kind) {
    return std::nullopt;
  }
  ProfilePolicy policy;
  policy.kind = *parsed_kind;
  const base::Value* organization = dict->Find("organization");
  if (organization && organization->is_dict()) {
    const std::string* name = organization->GetDict().FindString("name");
    if (!name) {
      return std::nullopt;
    }
    policy.organization = *name;
  } else if (organization && !organization->is_none()) {
    return std::nullopt;
  }
  policy.policies = policies->Clone();
  // The hours of access: absent or null is no limit. A field that is not a
  // well-formed list rejects the answer, so that a restriction is never
  // dropped by a damaged one and the previous hours stay in force.
  const base::Value* access_windows = dict->Find("access_windows");
  if (access_windows && !access_windows->is_none()) {
    policy.access_windows = AccessWindows::Parse(*access_windows);
    if (!policy.access_windows) {
      return std::nullopt;
    }
  }
  return policy;
}

// static
ProfilePolicyProvider* ProfilePolicyProvider::ForProfile(
    const base::FilePath& profile_dir) {
  auto it = Providers().find(profile_dir);
  return it == Providers().end() ? nullptr : it->second;
}

ProfilePolicyProvider::ProfilePolicyProvider(const base::FilePath& profile_dir,
                                             bool load_now)
    : profile_dir_(profile_dir),
      load_now_(load_now),
      file_task_runner_(base::ThreadPool::CreateSequencedTaskRunner(
          {base::MayBlock(), base::TaskPriority::USER_VISIBLE,
           base::TaskShutdownBehavior::BLOCK_SHUTDOWN})) {
  Providers()[profile_dir_] = this;
}

ProfilePolicyProvider::~ProfilePolicyProvider() {
  if (auto it = Providers().find(profile_dir_);
      it != Providers().end() && it->second == this) {
    Providers().erase(it);
  }
}

void ProfilePolicyProvider::Init(policy::SchemaRegistry* registry) {
  ConfigurationPolicyProvider::Init(registry);
  const base::FilePath path = profile_dir_.Append(kProfilePolicyFileName);
  if (load_now_) {
    OnLoaded(ReadStored(path));
    return;
  }
  file_task_runner_->PostTaskAndReplyWithResult(
      FROM_HERE, base::BindOnce(&ReadStored, path),
      base::BindOnce(&ProfilePolicyProvider::OnLoaded,
                     weak_factory_.GetWeakPtr()));
}

void ProfilePolicyProvider::Shutdown() {
  weak_factory_.InvalidateWeakPtrs();
  ConfigurationPolicyProvider::Shutdown();
}

bool ProfilePolicyProvider::IsInitializationComplete(
    policy::PolicyDomain domain) const {
  return loaded_;
}

bool ProfilePolicyProvider::IsFirstPolicyLoadComplete(
    policy::PolicyDomain domain) const {
  return loaded_;
}

void ProfilePolicyProvider::RefreshPolicies(policy::PolicyFetchReason reason) {
  // The account service fetches new policies; observers still expect an
  // update after every refresh request.
  UpdatePolicy(policies().Clone());
}

void ProfilePolicyProvider::OnLoaded(std::optional<std::string> contents) {
  DCHECK_CALLED_ON_VALID_SEQUENCE(sequence_checker_);
  loaded_ = true;
  std::optional<base::Value> stored;
  if (contents) {
    stored = base::JSONReader::Read(*contents, base::JSON_PARSE_RFC);
  }
  std::optional<ProfilePolicy> policy =
      stored ? ParseProfilePolicy(*stored) : std::nullopt;
  if (policy) {
    access_windows_ = policy->access_windows;
    Publish(policy->policies);
  } else {
    access_windows_.reset();
    Publish(base::DictValue());
  }
}

void ProfilePolicyProvider::Apply(const ProfilePolicy& policy) {
  DCHECK_CALLED_ON_VALID_SEQUENCE(sequence_checker_);
  // An answer arriving before the stored one replaces it.
  weak_factory_.InvalidateWeakPtrs();
  loaded_ = true;
  access_windows_ = policy.access_windows;
  Publish(policy.policies);
  std::optional<std::string> json = base::WriteJson(ToStored(policy));
  if (!json) {
    return;
  }
  file_task_runner_->PostTask(
      FROM_HERE,
      base::BindOnce(
          [](const base::FilePath& path, const std::string& data) {
            base::ImportantFileWriter::WriteFileAtomically(path, data);
          },
          profile_dir_.Append(kProfilePolicyFileName), std::move(*json)));
}

void ProfilePolicyProvider::Publish(const base::DictValue& policies) {
  policy::PolicyBundle bundle;
  policy::PolicyMap& map = bundle.Get(
      policy::PolicyNamespace(policy::POLICY_DOMAIN_CHROME, std::string()));
  for (const auto [name, value] : policies) {
    map.Set(name, policy::POLICY_LEVEL_MANDATORY, policy::POLICY_SCOPE_USER,
            policy::POLICY_SOURCE_CLOUD, value.Clone(), nullptr);
  }
  UpdatePolicy(std::move(bundle));
}

}  // namespace nexus
