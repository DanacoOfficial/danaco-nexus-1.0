// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl

#include "nexus/browser/ui/color/nexus_theme_prefs.h"

#include <utility>

#include "base/functional/bind.h"
#include "components/prefs/pref_registry_simple.h"
#include "components/prefs/pref_service.h"

namespace nexus {

void RegisterThemeProfilePrefs(PrefRegistrySimple* registry) {
  registry->RegisterStringPref(kDarkVariantPref,
                               std::string(DarkVariantToString(DarkVariant::kDark)));
}

std::string_view DarkVariantToString(DarkVariant variant) {
  switch (variant) {
    case DarkVariant::kDark:
      return "dark";
    case DarkVariant::kAmoled:
      return "amoled";
    case DarkVariant::kMidnight:
      return "midnight";
  }
}

std::optional<DarkVariant> DarkVariantFromString(std::string_view value) {
  for (DarkVariant variant :
       {DarkVariant::kDark, DarkVariant::kAmoled, DarkVariant::kMidnight}) {
    if (DarkVariantToString(variant) == value) {
      return variant;
    }
  }
  return std::nullopt;
}

DarkVariant ReadDarkVariant(const PrefService& prefs) {
  return DarkVariantFromString(prefs.GetString(kDarkVariantPref))
      .value_or(DarkVariant::kDark);
}

bool WriteDarkVariant(PrefService& prefs, std::string_view variant) {
  if (!DarkVariantFromString(variant)) {
    return false;
  }
  prefs.SetString(kDarkVariantPref, std::string(variant));
  return true;
}

DarkVariantWatcher::DarkVariantWatcher(PrefService& prefs,
                                       base::RepeatingClosure on_change)
    : prefs_(prefs), on_change_(std::move(on_change)) {
  registrar_.Init(&prefs);
  registrar_.Add(kDarkVariantPref,
                 base::BindRepeating(&DarkVariantWatcher::Apply,
                                     base::Unretained(this)));
  SetDarkVariant(ReadDarkVariant(*prefs_));
}

DarkVariantWatcher::~DarkVariantWatcher() = default;

void DarkVariantWatcher::Apply() {
  SetDarkVariant(ReadDarkVariant(*prefs_));
  on_change_.Run();
}

}  // namespace nexus
