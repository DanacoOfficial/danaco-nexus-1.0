// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-one-browser/browser/ui/color/nexus_color_mixer.h
// Responsibility:   Implements nexus_color_mixer.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl

#ifndef NEXUS_BROWSER_UI_COLOR_NEXUS_COLOR_MIXER_H_
#define NEXUS_BROWSER_UI_COLOR_NEXUS_COLOR_MIXER_H_

#include "nexus/browser/ui/color/nexus_design_tokens.h"

namespace ui {
class ColorProvider;
struct ColorProviderKey;
}  // namespace ui

namespace nexus {

// Dark variants of the frame (PRD BR-10). Light and dark follow the browser
// colour scheme; AMOLED and Midnight replace the dark palette.
enum class DarkVariant { kDark, kAmoled, kMidnight };

void SetDarkVariant(DarkVariant variant);
DarkVariant GetDarkVariant();

// Design-system palette for a colour-provider key.
const design_tokens::ColorTokens& TokensFor(const ui::ColorProviderKey& key);

// Replaces the Material system colours with the Nexus Design System palette,
// so every Chromium colour derived from them follows the Nexus theme. Added
// before the Chrome mixers (patches/050-color-mixers.patch).
void AddNexusColorMixer(ui::ColorProvider* provider,
                        const ui::ColorProviderKey& key);

}  // namespace nexus

#endif  // NEXUS_BROWSER_UI_COLOR_NEXUS_COLOR_MIXER_H_

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
