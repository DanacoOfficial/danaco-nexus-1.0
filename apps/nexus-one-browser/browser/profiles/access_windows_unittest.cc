// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl

#include "nexus/browser/profiles/access_windows.h"

#include <optional>
#include <string>
#include <vector>

#include "base/json/json_reader.h"
#include "base/time/time.h"
#include "base/values.h"
#include "testing/gtest/include/gtest/gtest.h"

namespace nexus {

namespace {

std::optional<AccessWindows> ParseJson(const char* json) {
  std::optional<base::Value> value = base::JSONReader::Read(json);
  return value ? AccessWindows::Parse(*value) : std::nullopt;
}

// A local time on a day of October 2026; the 12th is a Monday.
base::Time Local(int day, int hour, int minute) {
  base::Time::Exploded exploded = {};
  exploded.year = 2026;
  exploded.month = 10;
  exploded.day_of_month = day;
  exploded.hour = hour;
  exploded.minute = minute;
  exploded.day_of_week = (day - 12 + 1 + 7 * 5) % 7;  // 0 = Sunday
  base::Time time;
  EXPECT_TRUE(base::Time::FromLocalExploded(exploded, &time));
  return time;
}

// Weekdays 15:00-20:30 and Saturday-Sunday 09:00-12:00.
constexpr char kSchedule[] = R"([
  {"days": [1, 2, 3, 4, 5], "from": "15:00", "to": "20:30"},
  {"days": [7, 6], "from": "09:00", "to": "12:00"}
])";

}  // namespace

TEST(AccessWindowsTest, ParsesAWellFormedList) {
  std::optional<AccessWindows> windows = ParseJson(kSchedule);
  ASSERT_TRUE(windows);
  ASSERT_EQ(windows->windows().size(), 2u);
  EXPECT_EQ(windows->windows()[0].days, (std::vector<int>{1, 2, 3, 4, 5}));
  EXPECT_EQ(windows->windows()[0].from_minute, 15 * 60);
  EXPECT_EQ(windows->windows()[0].to_minute, 20 * 60 + 30);
  // Days are sorted whatever the order of the answer.
  EXPECT_EQ(windows->windows()[1].days, (std::vector<int>{6, 7}));
}

TEST(AccessWindowsTest, TheEndOfTheDayIsAValidEnd) {
  std::optional<AccessWindows> windows =
      ParseJson(R"([{"days": [1], "from": "18:00", "to": "24:00"}])");
  ASSERT_TRUE(windows);
  EXPECT_EQ(windows->windows()[0].to_minute, 24 * 60);
}

TEST(AccessWindowsTest, RejectsAnythingButAWellFormedList) {
  for (const char* bad : {
           "null", "{}", "[]", "\"15:00\"",
           // Not a window, days missing or empty, unknown or repeated days.
           "[1]", R"([{"from": "15:00", "to": "16:00"}])",
           R"([{"days": [], "from": "15:00", "to": "16:00"}])",
           R"([{"days": [0], "from": "15:00", "to": "16:00"}])",
           R"([{"days": [8], "from": "15:00", "to": "16:00"}])",
           R"([{"days": [1, 1], "from": "15:00", "to": "16:00"}])",
           R"([{"days": ["1"], "from": "15:00", "to": "16:00"}])",
           R"([{"days": [1.5], "from": "15:00", "to": "16:00"}])",
           // Times: missing, not HH:MM, out of the day, not increasing.
           R"([{"days": [1], "from": "15:00"}])",
           R"([{"days": [1], "from": "3pm", "to": "16:00"}])",
           R"([{"days": [1], "from": "15:60", "to": "16:00"}])",
           R"([{"days": [1], "from": "15:00", "to": "24:01"}])",
           R"([{"days": [1], "from": "24:00", "to": "24:00"}])",
           R"([{"days": [1], "from": "16:00", "to": "15:00"}])",
           R"([{"days": [1], "from": "15:00", "to": "15:00"}])",
           R"([{"days": [1], "from": 15, "to": 16}])"}) {
    EXPECT_FALSE(ParseJson(bad)) << bad;
  }
}

TEST(AccessWindowsTest, RejectsMoreWindowsThanTheLimit) {
  std::string json = "[";
  for (size_t i = 0; i <= AccessWindows::kMaxWindows; ++i) {
    json += i ? "," : "";
    json += R"({"days": [1], "from": "10:00", "to": "11:00"})";
  }
  json += "]";
  EXPECT_FALSE(ParseJson(json.c_str()));
}

TEST(AccessWindowsTest, WritesWhatItReads) {
  std::optional<AccessWindows> windows = ParseJson(kSchedule);
  ASSERT_TRUE(windows);
  std::optional<AccessWindows> again =
      AccessWindows::Parse(base::Value(windows->ToValue()));
  ASSERT_TRUE(again);
  EXPECT_EQ(again->windows(), windows->windows());
}

TEST(AccessWindowsTest, IsOpenInsideAWindowOnly) {
  std::optional<AccessWindows> windows = ParseJson(kSchedule);
  ASSERT_TRUE(windows);
  // Monday 12th.
  EXPECT_FALSE(windows->IsOpen(Local(12, 14, 59)));
  EXPECT_TRUE(windows->IsOpen(Local(12, 15, 0)));
  EXPECT_TRUE(windows->IsOpen(Local(12, 20, 29)));
  EXPECT_FALSE(windows->IsOpen(Local(12, 20, 30)));
  EXPECT_FALSE(windows->IsOpen(Local(12, 0, 0)));
  // Saturday 17th and Sunday 18th follow the weekend window.
  EXPECT_FALSE(windows->IsOpen(Local(17, 15, 30)));
  EXPECT_TRUE(windows->IsOpen(Local(17, 9, 0)));
  EXPECT_TRUE(windows->IsOpen(Local(18, 11, 59)));
  EXPECT_FALSE(windows->IsOpen(Local(18, 12, 0)));
}

TEST(AccessWindowsTest, NextOpeningIsTheNextStartOfAWindow) {
  std::optional<AccessWindows> windows = ParseJson(kSchedule);
  ASSERT_TRUE(windows);
  // Monday morning: the same day at 15:00.
  EXPECT_EQ(windows->NextOpening(Local(12, 8, 0)), Local(12, 15, 0));
  // Monday evening after the window: Tuesday at 15:00.
  EXPECT_EQ(windows->NextOpening(Local(12, 21, 0)), Local(13, 15, 0));
  // Friday evening: Saturday at 09:00.
  EXPECT_EQ(windows->NextOpening(Local(16, 21, 0)), Local(17, 9, 0));
  // Sunday afternoon: Monday at 15:00.
  EXPECT_EQ(windows->NextOpening(Local(18, 13, 0)), Local(19, 15, 0));
}

TEST(AccessWindowsTest, NextOpeningIsLaterThanNowEvenAtTheStart) {
  std::optional<AccessWindows> windows = ParseJson(
      R"([{"days": [1], "from": "15:00", "to": "16:00"}])");
  ASSERT_TRUE(windows);
  // Exactly at the start the window is open; the next start is a week later.
  EXPECT_TRUE(windows->IsOpen(Local(12, 15, 0)));
  EXPECT_EQ(windows->NextOpening(Local(12, 15, 0)), Local(19, 15, 0));
}

}  // namespace nexus
