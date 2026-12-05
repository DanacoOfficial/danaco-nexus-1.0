// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-one-browser/browser/profiles/access_windows.h
// Responsibility:   Implements access_windows.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl

#ifndef NEXUS_BROWSER_PROFILES_ACCESS_WINDOWS_H_
#define NEXUS_BROWSER_PROFILES_ACCESS_WINDOWS_H_

#include <optional>
#include <vector>

#include "base/time/time.h"
#include "base/values.h"

namespace nexus {

// One weekly window of access (ADR-0060): on the listed days of the week the
// child may open pages from `from_minute` (inclusive) to `to_minute`
// (exclusive), counted in minutes after midnight of the device's time zone. A
// window ends by midnight; a window across midnight is two windows.
struct AccessWindow {
  // ISO weekdays: 1 Monday ... 7 Sunday; sorted, without repetitions.
  std::vector<int> days;
  int from_minute = 0;  // 0 ... 1439
  int to_minute = 0;    // from_minute + 1 ... 1440

  friend bool operator==(const AccessWindow&, const AccessWindow&) = default;
};

// The hours of access a parent set for a child profile (Nexus contract,
// `access_windows` of GET /api/nexus-one/zasady-profilu):
//   [{"days": [1, 2, 3, 4, 5], "from": "15:00", "to": "20:30"}, ...]
// No windows at all (the field absent or null) means no limit. The time is the
// clock of the device, in its time zone.
class AccessWindows {
 public:
  static constexpr size_t kMaxWindows = 28;

  // nullopt for anything but a well-formed, non-empty list: unknown or
  // repeated days, times outside the day, a window that does not end after it
  // starts, more than `kMaxWindows` windows.
  static std::optional<AccessWindows> Parse(const base::Value& list);

  AccessWindows();
  AccessWindows(const AccessWindows&);
  AccessWindows& operator=(const AccessWindows&);
  AccessWindows(AccessWindows&&);
  AccessWindows& operator=(AccessWindows&&);
  ~AccessWindows();

  const std::vector<AccessWindow>& windows() const { return windows_; }

  // The list in the form `Parse` reads (the provider stores it so).
  base::ListValue ToValue() const;

  // Whether the child may open pages at `now`.
  bool IsOpen(base::Time now) const;

  // The first start of a window later than `now`, looking eight calendar days
  // ahead (every well-formed list opens at least once a week); null when the
  // local time of that start does not exist (a clock change) on every day.
  base::Time NextOpening(base::Time now) const;

 private:
  std::vector<AccessWindow> windows_;
};

}  // namespace nexus

#endif  // NEXUS_BROWSER_PROFILES_ACCESS_WINDOWS_H_

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
