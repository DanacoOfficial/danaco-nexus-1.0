// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-mail-desktop/src-tauri/src/badge.rs
// Responsibility:   Implements badge.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
//! The unread counter drawn onto an icon: a red disc with the number, in the lower right corner. It is
//! used for the tray icon and, on Windows, for the overlay on the taskbar button.

const DISC: [u8; 3] = [200, 40, 40];
const RING: [u8; 3] = [255, 255, 255];

/// Rows of the digits as 3-bit masks, 3 columns wide and 5 rows high.
const GLYPHS: [[u8; 5]; 11] = [
    [0b111, 0b101, 0b101, 0b101, 0b111],
    [0b010, 0b110, 0b010, 0b010, 0b111],
    [0b111, 0b001, 0b111, 0b100, 0b111],
    [0b111, 0b001, 0b111, 0b001, 0b111],
    [0b101, 0b101, 0b111, 0b001, 0b001],
    [0b111, 0b100, 0b111, 0b001, 0b111],
    [0b111, 0b100, 0b111, 0b101, 0b111],
    [0b111, 0b001, 0b001, 0b010, 0b010],
    [0b111, 0b101, 0b111, 0b101, 0b111],
    [0b111, 0b101, 0b111, 0b001, 0b111],
    [0b000, 0b010, 0b111, 0b010, 0b000],
];
const PLUS: usize = 10;

/// What the disc shows: the number up to nine, otherwise `9+`.
fn symbols(count: u32) -> Vec<usize> {
    match count {
        0 => Vec::new(),
        1..=9 => vec![count as usize],
        _ => vec![9, PLUS],
    }
}

struct Canvas<'a> {
    rgba: &'a mut [u8],
    width: usize,
    height: usize,
}

impl Canvas<'_> {
    /// Source-over blend of a colour with the given coverage (0.0 to 1.0).
    fn blend(&mut self, x: usize, y: usize, colour: [u8; 3], coverage: f32) {
        if x >= self.width || y >= self.height || coverage <= 0.0 {
            return;
        }
        let offset = (y * self.width + x) * 4;
        let coverage = coverage.min(1.0);
        let below = f32::from(self.rgba[offset + 3]) / 255.0;
        let alpha = coverage + below * (1.0 - coverage);
        for (channel, value) in colour.iter().enumerate() {
            let top = f32::from(*value) * coverage;
            let bottom = f32::from(self.rgba[offset + channel]) * below * (1.0 - coverage);
            self.rgba[offset + channel] = ((top + bottom) / alpha).round() as u8;
        }
        self.rgba[offset + 3] = (alpha * 255.0).round() as u8;
    }

    fn disc(&mut self, cx: f32, cy: f32, radius: f32, colour: [u8; 3]) {
        let from_x = (cx - radius - 1.0).max(0.0) as usize;
        let from_y = (cy - radius - 1.0).max(0.0) as usize;
        for y in from_y..=((cy + radius + 1.0) as usize).min(self.height.saturating_sub(1)) {
            for x in from_x..=((cx + radius + 1.0) as usize).min(self.width.saturating_sub(1)) {
                let distance =
                    ((x as f32 + 0.5 - cx).powi(2) + (y as f32 + 0.5 - cy).powi(2)).sqrt();
                self.blend(x, y, colour, radius + 0.5 - distance);
            }
        }
    }

    fn glyphs(&mut self, cx: f32, cy: f32, scale: usize, symbols: &[usize]) {
        let width = symbols.len() * 3 * scale + symbols.len().saturating_sub(1) * scale;
        let left = (cx - width as f32 / 2.0).round().max(0.0) as usize;
        let top = (cy - (5 * scale) as f32 / 2.0).round().max(0.0) as usize;
        for (index, symbol) in symbols.iter().enumerate() {
            let origin = left + index * 4 * scale;
            for (row, mask) in GLYPHS[*symbol].iter().enumerate() {
                for column in 0..3 {
                    if mask & (0b100 >> column) == 0 {
                        continue;
                    }
                    for dy in 0..scale {
                        for dx in 0..scale {
                            self.blend(
                                origin + column * scale + dx,
                                top + row * scale + dy,
                                RING,
                                1.0,
                            );
                        }
                    }
                }
            }
        }
    }

    fn badge(&mut self, count: u32) {
        let symbols = symbols(count);
        if symbols.is_empty() {
            return;
        }
        let size = self.width.min(self.height) as f32;
        let radius = (size * 0.32).max(5.0);
        let cx = self.width as f32 - radius - size / 32.0;
        let cy = self.height as f32 - radius - size / 32.0;
        self.disc(cx, cy, radius + 1.0, RING);
        self.disc(cx, cy, radius, DISC);
        let scale = (((radius * 2.0 * 0.62) / 5.0).floor() as usize).max(1);
        self.glyphs(cx, cy, scale, &symbols);
    }
}

/// The icon with the counter drawn over its lower right corner; unchanged for a count of zero.
pub fn with_badge(icon: &[u8], width: u32, height: u32, count: u32) -> Vec<u8> {
    let mut rgba = icon.to_vec();
    Canvas {
        rgba: &mut rgba,
        width: width as usize,
        height: height as usize,
    }
    .badge(count);
    rgba
}

/// A transparent square with only the counter, for the taskbar overlay of Windows.
#[cfg(any(windows, test))]
pub fn overlay(size: u32, count: u32) -> Vec<u8> {
    with_badge(&vec![0; (size * size * 4) as usize], size, size, count)
}

#[cfg(test)]
mod tests {
    use super::*;

    fn pixel(rgba: &[u8], width: u32, x: u32, y: u32) -> [u8; 4] {
        let offset = ((y * width + x) * 4) as usize;
        [
            rgba[offset],
            rgba[offset + 1],
            rgba[offset + 2],
            rgba[offset + 3],
        ]
    }

    #[test]
    fn leaves_the_icon_alone_for_zero() {
        let icon = vec![10; 16 * 16 * 4];
        assert_eq!(with_badge(&icon, 16, 16, 0), icon);
    }

    #[test]
    fn draws_the_disc_in_the_lower_right_corner_only() {
        let icon = vec![0; 32 * 32 * 4];
        let marked = with_badge(&icon, 32, 32, 3);
        assert_eq!(pixel(&marked, 32, 2, 2), [0, 0, 0, 0]);
        let corner = pixel(&marked, 32, 26, 26);
        assert_eq!(corner[3], 255);
        assert!(
            corner[0] > 150 && corner[1] < 100,
            "disc is red: {corner:?}"
        );
    }

    #[test]
    fn writes_the_number_in_white() {
        let marked = overlay(32, 8);
        let whites = (0..32)
            .flat_map(|y| (0..32).map(move |x| (x, y)))
            .filter(|(x, y)| {
                pixel(&marked, 32, *x, *y)[..3] == [255, 255, 255]
                    && pixel(&marked, 32, *x, *y)[3] == 255
            })
            .count();
        assert!(whites > 20, "the glyph has white pixels: {whites}");
    }

    #[test]
    fn shows_nine_plus_above_nine() {
        assert_eq!(symbols(0), Vec::<usize>::new());
        assert_eq!(symbols(7), vec![7]);
        assert_eq!(symbols(10), vec![9, PLUS]);
        assert_eq!(symbols(250), vec![9, PLUS]);
        assert_ne!(overlay(32, 5), overlay(32, 50));
    }

    #[test]
    fn stays_inside_tiny_icons() {
        assert_eq!(overlay(8, 2).len(), 8 * 8 * 4);
        assert_eq!(with_badge(&[], 0, 0, 4).len(), 0);
    }
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
