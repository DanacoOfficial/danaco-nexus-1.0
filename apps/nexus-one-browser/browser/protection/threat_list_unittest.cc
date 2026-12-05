// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl

#include "nexus/browser/protection/threat_list.h"

#include "testing/gtest/include/gtest/gtest.h"
#include "url/gurl.h"

namespace nexus {
namespace {

TEST(ThreatListTest, ParsesHostsAndHostsFiles) {
  EXPECT_EQ(ThreatList::ParseHost("evil.example"), "evil.example");
  EXPECT_EQ(ThreatList::ParseHost("  0.0.0.0\tPhish.Example  "),
            "phish.example");
  EXPECT_EQ(ThreatList::ParseHost("127.0.0.1 phish.example"), "phish.example");
  EXPECT_EQ(ThreatList::ParseHost("# comment"), "");
  EXPECT_EQ(ThreatList::ParseHost(""), "");
  EXPECT_EQ(ThreatList::ParseHost("localhost"), "");
  EXPECT_EQ(ThreatList::ParseHost("10.0.0.1"), "");
  EXPECT_EQ(ThreatList::ParseHost("bad host/path"), "");
}

TEST(ThreatListTest, BlocksListedHostsAndSubdomainsOnly) {
  ThreatList list;
  EXPECT_FALSE(list.IsBlocked(GURL("https://evil.example/")));
  EXPECT_EQ(list.Replace("# open lists\nevil.example\n\n0.0.0.0 phish.example\n"
                         "invalid entry\n"),
            2u);
  EXPECT_TRUE(list.IsBlocked(GURL("https://evil.example/login")));
  EXPECT_TRUE(list.IsBlocked(GURL("http://a.b.evil.example/")));
  EXPECT_TRUE(list.IsBlocked(GURL("https://phish.example:8443/")));
  EXPECT_FALSE(list.IsBlocked(GURL("https://notevil.example/")));
  EXPECT_FALSE(list.IsBlocked(GURL("https://example/")));
  EXPECT_FALSE(list.IsBlocked(GURL("chrome://evil.example/")));
  EXPECT_EQ(list.Replace(""), 0u);
  EXPECT_FALSE(list.IsBlocked(GURL("https://evil.example/")));
}

TEST(ThreatListTest, KeepsDistinctHostsAsKeys) {
  ThreatList list;
  EXPECT_EQ(list.Replace("phish.example\nPHISH.example\nother.example\n"), 2u);
  EXPECT_EQ(ThreatList::HostKey("phish.example"),
            ThreatList::HostKey("phish.example"));
  EXPECT_NE(ThreatList::HostKey("phish.example"),
            ThreatList::HostKey("phish.example."));
  EXPECT_TRUE(list.IsBlocked(GURL("https://other.example/")));
}

}  // namespace
}  // namespace nexus
