// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl

// Behaviour of the nexus:// display alias added by patches/020-url-scheme.patch
// (ADR-0011).

#include <string>

#include "base/strings/utf_string_conversions.h"
#include "components/omnibox/browser/autocomplete_input.h"
#include "components/omnibox/browser/test_scheme_classifier.h"
#include "components/url_formatter/url_fixer.h"
#include "testing/gtest/include/gtest/gtest.h"
#include "url/gurl.h"

namespace nexus {
namespace {

TEST(NexusUrlSchemeTest, FixesNexusInputToChromePages) {
  EXPECT_EQ(url_formatter::FixupURL("nexus://settings", ""),
            GURL("chrome://settings/"));
  EXPECT_EQ(url_formatter::FixupURL("nexus://settings/passwords", ""),
            GURL("chrome://settings/passwords"));
  EXPECT_EQ(url_formatter::FixupURL("  nexus://version  ", ""),
            GURL("chrome://version/"));
  EXPECT_EQ(url_formatter::FixupURL("nexus:", ""), GURL("chrome://version/"));
  EXPECT_EQ(url_formatter::FixupURL("nexus;//history", ""),
            GURL("chrome://history/"));
}

TEST(NexusUrlSchemeTest, KeepsOtherSchemes) {
  EXPECT_EQ(url_formatter::FixupURL("chrome://settings", ""),
            GURL("chrome://settings/"));
  EXPECT_EQ(url_formatter::FixupURL("about:blank", ""), GURL("about:blank"));
  EXPECT_EQ(url_formatter::FixupURL("nexus-one.app", ""),
            GURL("http://nexus-one.app/"));
}

TEST(NexusUrlSchemeTest, TreatsInternalSchemesAsEquivalent) {
  EXPECT_TRUE(url_formatter::IsEquivalentScheme("nexus", "chrome"));
  EXPECT_TRUE(url_formatter::IsEquivalentScheme("about", "nexus"));
  EXPECT_TRUE(url_formatter::IsEquivalentScheme("chrome", "about"));
  EXPECT_TRUE(url_formatter::IsEquivalentScheme("https", "https"));
  EXPECT_FALSE(url_formatter::IsEquivalentScheme("nexus", "https"));
}

TEST(NexusUrlSchemeTest, DisplaysChromePagesAsNexus) {
  EXPECT_EQ(url_formatter::WithNexusDisplayScheme(u"chrome://settings"),
            u"nexus://settings");
  EXPECT_EQ(url_formatter::WithNexusDisplayScheme(u"chrome://"), u"nexus://");
  EXPECT_EQ(url_formatter::WithNexusDisplayScheme(u"https://chrome://x"),
            u"https://chrome://x");
  EXPECT_EQ(url_formatter::WithNexusDisplayScheme(u"example.com"),
            u"example.com");
}

TEST(NexusUrlSchemeTest, OmniboxNavigatesToTypedNexusPages) {
  TestSchemeClassifier classifier;
  AutocompleteInput input(u"nexus://bookmarks",
                          metrics::OmniboxEventProto::OTHER, classifier);
  EXPECT_EQ(input.type(), metrics::OmniboxInputType::URL);
  EXPECT_EQ(input.canonicalized_url(), GURL("chrome://bookmarks/"));
}

}  // namespace
}  // namespace nexus
