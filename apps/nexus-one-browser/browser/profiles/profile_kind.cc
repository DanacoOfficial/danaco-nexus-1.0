// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl

#include "nexus/browser/profiles/profile_kind.h"

#include <string>

#include "components/prefs/pref_registry_simple.h"
#include "components/prefs/pref_service.h"

namespace nexus {

void RegisterProfileKindPrefs(PrefRegistrySimple* registry) {
  // Not synced: every device gets the kind and the policies from Nexus
  // (ADR-0048, ADR-0059).
  registry->RegisterStringPref(
      kProfileKindPref,
      std::string(ProfileKindToString(ProfileKind::kPersonal)));
  registry->RegisterStringPref(kProfileOrganizationPref, std::string());
  registry->RegisterBooleanPref(kProfileKindFromPolicyPref, false);
}

std::string_view ProfileKindToString(ProfileKind kind) {
  switch (kind) {
    case ProfileKind::kPersonal:
      return "personal";
    case ProfileKind::kBusiness:
      return "business";
    case ProfileKind::kFamily:
      return "family";
  }
}

std::optional<ProfileKind> ProfileKindFromString(std::string_view value) {
  for (ProfileKind kind :
       {ProfileKind::kPersonal, ProfileKind::kBusiness, ProfileKind::kFamily}) {
    if (ProfileKindToString(kind) == value) {
      return kind;
    }
  }
  return std::nullopt;
}

ProfileKind ReadProfileKind(const PrefService& prefs) {
  return ProfileKindFromString(prefs.GetString(kProfileKindPref))
      .value_or(ProfileKind::kPersonal);
}

}  // namespace nexus
