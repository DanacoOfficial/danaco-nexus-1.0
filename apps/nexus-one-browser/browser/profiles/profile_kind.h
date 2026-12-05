// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-one-browser/browser/profiles/profile_kind.h
// Responsibility:   Implements profile_kind.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl

#ifndef NEXUS_BROWSER_PROFILES_PROFILE_KIND_H_
#define NEXUS_BROWSER_PROFILES_PROFILE_KIND_H_

#include <optional>
#include <string_view>

class PrefRegistrySimple;
class PrefService;

namespace nexus {

// Kind of a Nexus One profile (PRD: personal, business, family).
//  - personal: no restrictions;
//  - business: managed by the organisation's policies (enterprise policy
//    stack of Chromium, SSO through Nexus Account);
//  - family: a supervised profile; the content filter arrives as Chromium
//    policies (URLBlocklist, URLAllowlist) from Nexus (ADR-0059), not as
//    profile prefs.
enum class ProfileKind { kPersonal, kBusiness, kFamily };

inline constexpr char kProfileKindPref[] = "nexus.profile.kind";
// Name of the organisation managing the profile (Nexus profile policies,
// ADR-0048); empty without one.
inline constexpr char kProfileOrganizationPref[] = "nexus.profile.organization";
// Whether the profile kind was set by Nexus profile policies (not by the
// parent panel through Sync), so an unmanaged answer may reset it.
inline constexpr char kProfileKindFromPolicyPref[] =
    "nexus.profile.kind_from_policy";

void RegisterProfileKindPrefs(PrefRegistrySimple* registry);

std::string_view ProfileKindToString(ProfileKind kind);
std::optional<ProfileKind> ProfileKindFromString(std::string_view value);
// Unknown stored values fall back to kPersonal.
ProfileKind ReadProfileKind(const PrefService& prefs);

}  // namespace nexus

#endif  // NEXUS_BROWSER_PROFILES_PROFILE_KIND_H_

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
