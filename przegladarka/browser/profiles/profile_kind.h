// Copyright 2026 Danaco. All rights reserved.
// Use of this source code is governed by the license in the LICENSE file.

#ifndef NEXUS_BROWSER_PROFILES_PROFILE_KIND_H_
#define NEXUS_BROWSER_PROFILES_PROFILE_KIND_H_

#include <optional>
#include <string_view>

#include "base/values.h"
#include "url/gurl.h"

class PrefRegistrySimple;
class PrefService;

namespace nexus {

// Kind of a Nexus One profile (PRD: personal, business, family).
//  - personal: no restrictions;
//  - business: managed by the organisation's policies (enterprise policy
//    stack of Chromium, SSO through Nexus Account);
//  - family: a supervised profile with content filtering configured by a
//    parent account.
enum class ProfileKind { kPersonal, kBusiness, kFamily };

inline constexpr char kProfileKindPref[] = "nexus.profile.kind";
// Name of the organisation managing the profile (Nexus profile policies,
// ADR-0048); empty without one.
inline constexpr char kProfileOrganizationPref[] = "nexus.profile.organization";
// Whether the profile kind was set by Nexus profile policies (not by the
// parent panel through Sync), so an unmanaged answer may reset it.
inline constexpr char kProfileKindFromPolicyPref[] =
    "nexus.profile.kind_from_policy";
// Family filtering, set by the parent (synced from Nexus Account):
//   mode: "blocklist" (everything but `blocked_hosts`) or "allowlist" (only
//   `allowed_hosts`).
inline constexpr char kFamilyFilterModePref[] = "nexus.family.filter_mode";
inline constexpr char kFamilyAllowedHostsPref[] = "nexus.family.allowed_hosts";
inline constexpr char kFamilyBlockedHostsPref[] = "nexus.family.blocked_hosts";

void RegisterProfileKindPrefs(PrefRegistrySimple* registry);

std::string_view ProfileKindToString(ProfileKind kind);
std::optional<ProfileKind> ProfileKindFromString(std::string_view value);
// Unknown stored values fall back to kPersonal.
ProfileKind ReadProfileKind(const PrefService& prefs);

// Normalises a host entered by a parent: lower case, no scheme, path or port,
// no leading "www."; nullopt for values that are not a host name.
std::optional<std::string> NormalizeFilterHost(std::string_view value);

// Decides whether a navigation to `url` is allowed in a profile. Internal
// pages (nexus://, chrome://) and non-web schemes other than those listed are
// not filtered; hosts match themselves and their subdomains.
class FamilyFilter {
 public:
  explicit FamilyFilter(const PrefService& prefs);

  bool IsAllowed(const GURL& url) const;

 private:
  static bool Matches(const base::ListValue& hosts, std::string_view host);

  ProfileKind kind_;
  bool allowlist_mode_;
  base::ListValue allowed_;
  base::ListValue blocked_;
};

}  // namespace nexus

#endif  // NEXUS_BROWSER_PROFILES_PROFILE_KIND_H_
