// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-one-browser/browser/ui/color/nexus_theme_prefs.h
// Responsibility:   Implements nexus_theme_prefs.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl

#ifndef NEXUS_BROWSER_UI_COLOR_NEXUS_THEME_PREFS_H_
#define NEXUS_BROWSER_UI_COLOR_NEXUS_THEME_PREFS_H_

#include <optional>
#include <string_view>

#include "base/functional/callback.h"
#include "base/memory/raw_ref.h"
#include "components/prefs/pref_change_registrar.h"
#include "nexus/browser/ui/color/nexus_color_mixer.h"

class PrefRegistrySimple;
class PrefService;

namespace nexus {

// Profile pref holding the dark theme variant ("dark", "amoled", "midnight").
inline constexpr char kDarkVariantPref[] = "nexus.theme.dark_variant";

void RegisterThemeProfilePrefs(PrefRegistrySimple* registry);

std::string_view DarkVariantToString(DarkVariant variant);
std::optional<DarkVariant> DarkVariantFromString(std::string_view value);

// Reads the pref; unknown values fall back to kDark.
DarkVariant ReadDarkVariant(const PrefService& prefs);

// Stores `variant`; returns false for values outside the enum.
bool WriteDarkVariant(PrefService& prefs, std::string_view variant);

// Applies the pref to the colour mixer now and whenever it changes, then runs
// `on_change` so the caller can invalidate cached colour providers.
class DarkVariantWatcher {
 public:
  DarkVariantWatcher(PrefService& prefs, base::RepeatingClosure on_change);
  DarkVariantWatcher(const DarkVariantWatcher&) = delete;
  DarkVariantWatcher& operator=(const DarkVariantWatcher&) = delete;
  ~DarkVariantWatcher();

 private:
  void Apply();

  const raw_ref<PrefService> prefs_;
  base::RepeatingClosure on_change_;
  PrefChangeRegistrar registrar_;
};

}  // namespace nexus

#endif  // NEXUS_BROWSER_UI_COLOR_NEXUS_THEME_PREFS_H_

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
