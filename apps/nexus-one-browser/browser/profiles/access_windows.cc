// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl

#include "nexus/browser/profiles/access_windows.h"

#include <algorithm>
#include <string>
#include <utility>

#include "base/strings/stringprintf.h"

namespace nexus {

namespace {

constexpr int kMinutesPerDay = 24 * 60;

// "HH:MM" as minutes after midnight; "24:00" is the end of the day.
std::optional<int> ParseClock(const std::string* text) {
  if (!text || text->size() != 5 || (*text)[2] != ':') {
    return std::nullopt;
  }
  auto digit = [&](size_t index) -> int {
    const char c = (*text)[index];
    return c >= '0' && c <= '9' ? c - '0' : -1;
  };
  if (digit(0) < 0 || digit(1) < 0 || digit(3) < 0 || digit(4) < 0) {
    return std::nullopt;
  }
  const int hours = digit(0) * 10 + digit(1);
  const int minutes = digit(3) * 10 + digit(4);
  const int total = hours * 60 + minutes;
  if (minutes > 59 || total > kMinutesPerDay) {
    return std::nullopt;
  }
  return total;
}

std::string FormatClock(int minute) {
  return base::StringPrintf("%02d:%02d", minute / 60, minute % 60);
}

// ISO weekday (1 Monday ... 7 Sunday) of a local date.
int IsoWeekday(const base::Time::Exploded& date) {
  return date.day_of_week == 0 ? 7 : date.day_of_week;
}

}  // namespace

// static
std::optional<AccessWindows> AccessWindows::Parse(const base::Value& list) {
  const base::ListValue* entries = list.GetIfList();
  if (!entries || entries->empty() || entries->size() > kMaxWindows) {
    return std::nullopt;
  }
  AccessWindows parsed;
  for (const base::Value& entry : *entries) {
    const base::DictValue* dict = entry.GetIfDict();
    const base::ListValue* days = dict ? dict->FindList("days") : nullptr;
    if (!days || days->empty() || days->size() > 7) {
      return std::nullopt;
    }
    AccessWindow window;
    for (const base::Value& day : *days) {
      // A whole number only: 1.5 or "1" are not weekdays.
      if (!day.is_int() || day.GetInt() < 1 || day.GetInt() > 7) {
        return std::nullopt;
      }
      window.days.push_back(day.GetInt());
    }
    std::sort(window.days.begin(), window.days.end());
    if (std::adjacent_find(window.days.begin(), window.days.end()) !=
        window.days.end()) {
      return std::nullopt;
    }
    const std::optional<int> from = ParseClock(dict->FindString("from"));
    const std::optional<int> to = ParseClock(dict->FindString("to"));
    if (!from || !to || *from >= kMinutesPerDay || *to <= *from) {
      return std::nullopt;
    }
    window.from_minute = *from;
    window.to_minute = *to;
    parsed.windows_.push_back(std::move(window));
  }
  return parsed;
}

AccessWindows::AccessWindows() = default;
AccessWindows::AccessWindows(const AccessWindows&) = default;
AccessWindows& AccessWindows::operator=(const AccessWindows&) = default;
AccessWindows::AccessWindows(AccessWindows&&) = default;
AccessWindows& AccessWindows::operator=(AccessWindows&&) = default;
AccessWindows::~AccessWindows() = default;

base::ListValue AccessWindows::ToValue() const {
  base::ListValue list;
  for (const AccessWindow& window : windows_) {
    base::ListValue days;
    for (int day : window.days) {
      days.Append(day);
    }
    base::DictValue entry;
    entry.Set("days", std::move(days));
    entry.Set("from", FormatClock(window.from_minute));
    entry.Set("to", FormatClock(window.to_minute));
    list.Append(std::move(entry));
  }
  return list;
}

bool AccessWindows::IsOpen(base::Time now) const {
  base::Time::Exploded local;
  now.LocalExplode(&local);
  const int weekday = IsoWeekday(local);
  const int minute = local.hour * 60 + local.minute;
  return std::any_of(
      windows_.begin(), windows_.end(), [&](const AccessWindow& window) {
        return std::binary_search(window.days.begin(), window.days.end(),
                                  weekday) &&
               minute >= window.from_minute && minute < window.to_minute;
      });
}

base::Time AccessWindows::NextOpening(base::Time now) const {
  base::Time::Exploded today;
  now.LocalExplode(&today);
  // Noon of the local day: adding whole days to it stays on the right date
  // across a clock change, which midnight would not.
  base::Time::Exploded noon = today;
  noon.hour = 12;
  noon.minute = 0;
  noon.second = 0;
  noon.millisecond = 0;
  base::Time noon_today;
  if (!base::Time::FromLocalExploded(noon, &noon_today)) {
    return base::Time();
  }
  base::Time best;
  for (int ahead = 0; ahead <= 7; ++ahead) {
    base::Time::Exploded date;
    (noon_today + base::Days(ahead)).LocalExplode(&date);
    const int weekday = IsoWeekday(date);
    for (const AccessWindow& window : windows_) {
      if (!std::binary_search(window.days.begin(), window.days.end(),
                              weekday)) {
        continue;
      }
      base::Time::Exploded start = date;
      start.hour = window.from_minute / 60;
      start.minute = window.from_minute % 60;
      start.second = 0;
      start.millisecond = 0;
      base::Time candidate;
      if (!base::Time::FromLocalExploded(start, &candidate) ||
          candidate <= now) {
        continue;
      }
      if (best.is_null() || candidate < best) {
        best = candidate;
      }
    }
  }
  return best;
}

}  // namespace nexus
