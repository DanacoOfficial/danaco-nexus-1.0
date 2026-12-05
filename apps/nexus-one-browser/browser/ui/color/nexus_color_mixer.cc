// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl

#include "nexus/browser/ui/color/nexus_color_mixer.h"

#include <atomic>

#include "ui/color/color_id.h"
#include "ui/color/color_mixer.h"
#include "ui/color/color_provider.h"
#include "ui/color/color_provider_key.h"
#include "ui/color/color_recipe.h"

namespace nexus {

namespace {

std::atomic<DarkVariant> g_dark_variant{DarkVariant::kDark};

}  // namespace

void SetDarkVariant(DarkVariant variant) {
  g_dark_variant = variant;
}

DarkVariant GetDarkVariant() {
  return g_dark_variant;
}

const design_tokens::ColorTokens& TokensFor(const ui::ColorProviderKey& key) {
  if (key.color_mode == ui::ColorProviderKey::ColorMode::kLight) {
    return design_tokens::kLightColors;
  }
  switch (GetDarkVariant()) {
    case DarkVariant::kAmoled:
      return design_tokens::kAmoledColors;
    case DarkVariant::kMidnight:
      return design_tokens::kMidnightColors;
    case DarkVariant::kDark:
      return design_tokens::kDarkColors;
  }
}

void AddNexusColorMixer(ui::ColorProvider* provider,
                        const ui::ColorProviderKey& key) {
  // High-contrast modes keep the platform's colours.
  if (key.contrast_mode == ui::ColorProviderKey::ContrastMode::kHigh) {
    return;
  }
  const design_tokens::ColorTokens& t = TokensFor(key);
  ui::ColorMixer& mixer = provider->AddMixer();

  // Accent.
  mixer[ui::kColorSysPrimary] = {t.accent_default};
  mixer[ui::kColorSysOnPrimary] = {t.fg_on_accent};
  mixer[ui::kColorSysPrimaryContainer] = {t.accent_subtle};
  mixer[ui::kColorSysOnPrimaryContainer] = {t.accent_on_subtle};
  mixer[ui::kColorSysTonalContainer] = {t.accent_subtle};
  mixer[ui::kColorSysOnTonalContainer] = {t.accent_on_subtle};
  mixer[ui::kColorSysOnSurfacePrimary] = {t.accent_fg};
  mixer[ui::kColorSysInversePrimary] = {t.accent_subtle};
  mixer[ui::kColorSysStateFocusRing] = {t.border_focus};

  // Surfaces: the frame (header) sits on the canvas, content on surfaces.
  mixer[ui::kColorSysBase] = {t.bg_surface};
  mixer[ui::kColorSysBaseContainer] = {t.bg_canvas};
  mixer[ui::kColorSysBaseContainerElevated] = {t.bg_surface_raised};
  mixer[ui::kColorSysSurface] = {t.bg_surface};
  mixer[ui::kColorSysSurface1] = {t.bg_surface};
  mixer[ui::kColorSysSurface2] = {t.bg_surface_raised};
  mixer[ui::kColorSysSurface3] = {t.bg_surface_raised};
  mixer[ui::kColorSysSurface4] = {t.bg_surface_raised};
  mixer[ui::kColorSysSurface5] = {t.bg_surface_raised};
  mixer[ui::kColorSysSurfaceVariant] = {t.bg_surface_sunken};
  mixer[ui::kColorSysHeader] = {t.bg_canvas};
  mixer[ui::kColorSysHeaderInactive] = {t.bg_canvas};
  mixer[ui::kColorSysHeaderContainer] = {t.bg_surface};
  mixer[ui::kColorSysHeaderContainerInactive] = {t.bg_surface};
  mixer[ui::kColorSysOmniboxContainer] = {t.bg_surface_sunken};
  mixer[ui::kColorSysInverseSurface] = {t.bg_inverse};

  // Text and outlines.
  mixer[ui::kColorSysOnSurface] = {t.fg_default};
  mixer[ui::kColorSysOnSurfaceVariant] = {t.fg_muted};
  mixer[ui::kColorSysOnSurfaceSecondary] = {t.fg_muted};
  mixer[ui::kColorSysOnSurfaceSubtle] = {t.fg_subtle};
  mixer[ui::kColorSysOnHeaderPrimary] = {t.fg_default};
  mixer[ui::kColorSysOnHeaderPrimaryInactive] = {t.fg_muted};
  mixer[ui::kColorSysInverseOnSurface] = {t.fg_inverse};
  mixer[ui::kColorSysOutline] = {t.border_strong};
  mixer[ui::kColorSysNeutralOutline] = {t.border_default};
  mixer[ui::kColorSysTonalOutline] = {t.border_default};
  mixer[ui::kColorSysDivider] = {t.border_default};

  // Status and overlays.
  mixer[ui::kColorSysError] = {t.status_danger_solid};
  mixer[ui::kColorSysOnError] = {t.status_danger_on_solid};
  mixer[ui::kColorSysErrorContainer] = {t.status_danger_bg};
  mixer[ui::kColorSysOnErrorContainer] = {t.status_danger_fg};
  mixer[ui::kColorSysStateScrim] = {t.scrim};
  mixer[ui::kColorSysShadow] = {t.shadow_key};
}

}  // namespace nexus
