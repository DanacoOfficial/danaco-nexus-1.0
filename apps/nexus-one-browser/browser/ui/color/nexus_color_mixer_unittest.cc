// Copyright 2026 Danaco. All rights reserved.
// Use of this source code is governed by the license in the LICENSE file.

#include "nexus/browser/ui/color/nexus_color_mixer.h"

#include "testing/gtest/include/gtest/gtest.h"
#include "ui/color/color_id.h"
#include "ui/color/color_mixer.h"
#include "ui/color/color_provider.h"
#include "ui/color/color_provider_key.h"
#include "ui/color/color_recipe.h"

namespace nexus {
namespace {

using ColorMode = ui::ColorProviderKey::ColorMode;
using ContrastMode = ui::ColorProviderKey::ContrastMode;

class NexusColorMixerTest : public testing::Test {
 protected:
  void TearDown() override { SetDarkVariant(DarkVariant::kDark); }

  // Colour `id` of a provider with a platform mixer, the Nexus mixer and a
  // Chrome-like mixer deriving a colour from a system colour.
  static SkColor ColorFor(ColorMode mode,
                          ui::ColorId id,
                          ContrastMode contrast = ContrastMode::kNormal) {
    ui::ColorProviderKey key;
    key.color_mode = mode;
    key.contrast_mode = contrast;
    ui::ColorProvider provider;
    provider.AddMixer()[ui::kColorSysPrimary] = {SK_ColorGREEN};
    AddNexusColorMixer(&provider, key);
    provider.AddMixer()[ui::kColorAccent] = {ui::kColorSysPrimary};
    provider.GenerateColorMapForTesting();
    return provider.GetColor(id);
  }
};

TEST_F(NexusColorMixerTest, LightModeUsesTheLightPalette) {
  const auto& light = design_tokens::kLightColors;
  EXPECT_EQ(ColorFor(ColorMode::kLight, ui::kColorSysPrimary),
            light.accent_default);
  EXPECT_EQ(ColorFor(ColorMode::kLight, ui::kColorAccent),
            light.accent_default);
  EXPECT_EQ(ColorFor(ColorMode::kLight, ui::kColorSysHeader), light.bg_canvas);
  EXPECT_EQ(ColorFor(ColorMode::kLight, ui::kColorSysOnSurface),
            light.fg_default);
  EXPECT_EQ(ColorFor(ColorMode::kLight, ui::kColorSysError),
            light.status_danger_solid);
}

TEST_F(NexusColorMixerTest, DarkModeFollowsTheSelectedVariant) {
  EXPECT_EQ(GetDarkVariant(), DarkVariant::kDark);
  EXPECT_EQ(ColorFor(ColorMode::kDark, ui::kColorSysBaseContainer),
            design_tokens::kDarkColors.bg_canvas);
  SetDarkVariant(DarkVariant::kAmoled);
  EXPECT_EQ(ColorFor(ColorMode::kDark, ui::kColorSysBaseContainer),
            SK_ColorBLACK);
  SetDarkVariant(DarkVariant::kMidnight);
  EXPECT_EQ(ColorFor(ColorMode::kDark, ui::kColorSysBaseContainer),
            design_tokens::kMidnightColors.bg_canvas);
  // Light mode ignores dark variants.
  EXPECT_EQ(ColorFor(ColorMode::kLight, ui::kColorSysBaseContainer),
            design_tokens::kLightColors.bg_canvas);
}

TEST_F(NexusColorMixerTest, HighContrastKeepsPlatformColours) {
  EXPECT_EQ(ColorFor(ColorMode::kLight, ui::kColorSysPrimary,
                     ContrastMode::kHigh),
            SK_ColorGREEN);
}

}  // namespace
}  // namespace nexus
