// Copyright 2026 Danaco. All rights reserved.
// Use of this source code is governed by the license in the LICENSE file.

#ifndef NEXUS_BROWSER_UI_COLOR_NEXUS_COLOR_MIXER_H_
#define NEXUS_BROWSER_UI_COLOR_NEXUS_COLOR_MIXER_H_

#include "nexus/browser/ui/color/nexus_design_tokens.h"

namespace ui {
class ColorProvider;
struct ColorProviderKey;
}  // namespace ui

namespace nexus {

// Dark variants of the frame (PRD requirement "Themes: Light, Dark, AMOLED,
// Midnight"). Light and dark follow the browser colour scheme; AMOLED and
// Midnight replace the dark palette.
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
