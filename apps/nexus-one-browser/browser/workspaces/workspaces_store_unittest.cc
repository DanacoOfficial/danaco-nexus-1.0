// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl

#include "nexus/browser/workspaces/workspaces_store.h"

#include <string>
#include <vector>

#include "base/test/simple_test_clock.h"
#include "base/time/time.h"
#include "components/prefs/scoped_user_pref_update.h"
#include "components/prefs/testing_pref_service.h"
#include "testing/gtest/include/gtest/gtest.h"

namespace nexus {
namespace {

using Tab = WorkspacesStore::Tab;

class WorkspacesStoreTest : public testing::Test {
 protected:
  WorkspacesStoreTest() {
    WorkspacesStore::RegisterProfilePrefs(prefs_.registry());
    clock_.SetNow(base::Time::UnixEpoch() + base::Days(20000));
  }

  static std::vector<Tab> SomeTabs() {
    return {{GURL("https://a.example/"), "A", true},
            {GURL("chrome://settings/"), "Settings", false},
            {GURL("https://b.example/x"), "  B  ", false}};
  }

  TestingPrefServiceSimple prefs_;
  base::SimpleTestClock clock_;
  WorkspacesStore store_{prefs_, clock_};
};

TEST_F(WorkspacesStoreTest, SavesOnlyWebTabs) {
  std::optional<base::DictValue> saved = store_.Save(" Work ", SomeTabs());
  ASSERT_TRUE(saved);
  EXPECT_EQ(*saved->FindString("name"), "Work");
  EXPECT_TRUE(saved->FindString("updatedAt"));
  const base::ListValue& tabs = *saved->FindList("tabs");
  ASSERT_EQ(tabs.size(), 2u);
  EXPECT_EQ(*tabs[0].GetDict().FindString("url"), "https://a.example/");
  EXPECT_EQ(tabs[0].GetDict().FindBool("pinned"), true);
  EXPECT_EQ(*tabs[1].GetDict().FindString("title"), "B");
  EXPECT_EQ(store_.List().size(), 1u);
}

TEST_F(WorkspacesStoreTest, SavingSameNameReplacesTabs) {
  const std::string id = *store_.Save("Work", SomeTabs())->FindString("id");
  std::optional<base::DictValue> again =
      store_.Save("Work", {{GURL("https://c.example/"), "C", false}});
  ASSERT_TRUE(again);
  EXPECT_EQ(*again->FindString("id"), id);
  EXPECT_EQ(store_.List().size(), 1u);
  EXPECT_EQ(store_.Tabs(id)->size(), 1u);
}

TEST_F(WorkspacesStoreTest, RejectsInvalidInput) {
  EXPECT_FALSE(store_.Save("   ", SomeTabs()));
  EXPECT_FALSE(store_.Save(std::string(201, 'n'), SomeTabs()));
  EXPECT_FALSE(store_.Save("Work", {}));
  EXPECT_FALSE(store_.Save("Work", {{GURL("file:///etc/passwd"), "x", false}}));
  EXPECT_FALSE(store_.Save("\xff\xfe", SomeTabs()));
  EXPECT_TRUE(store_.List().empty());
}

TEST_F(WorkspacesStoreTest, BoundsTabsTitlesAndCount) {
  std::vector<Tab> many = {{GURL("https://e.example/" +
                                  std::string(WorkspacesStore::kMaxUrlLength,
                                              'u')),
                             "long", false}};
  for (size_t i = 0; i < WorkspacesStore::kMaxTabsPerWorkspace + 5; ++i) {
    many.push_back({GURL("https://e.example/" + std::to_string(i)),
                    std::string(WorkspacesStore::kMaxTitleLength + 10, 't'),
                    false});
  }
  auto saved = store_.Save("Many", many);
  ASSERT_TRUE(saved);
  const base::ListValue& tabs = *saved->FindList("tabs");
  EXPECT_EQ(tabs.size(), WorkspacesStore::kMaxTabsPerWorkspace);
  EXPECT_EQ(tabs[0].GetDict().FindString("title")->size(),
            WorkspacesStore::kMaxTitleLength);

  // A tab with an invalid UTF-8 title is kept with an empty title.
  auto odd = store_.Save("Odd", {{GURL("https://o.example/"), "\xff", false}});
  EXPECT_EQ(*(*odd->FindList("tabs"))[0].GetDict().FindString("title"), "");

  for (size_t i = store_.List().size(); i < WorkspacesStore::kMaxWorkspaces;
       ++i) {
    ASSERT_TRUE(store_.Save("W" + std::to_string(i), SomeTabs()));
  }
  EXPECT_FALSE(store_.Save("One more", SomeTabs()));
  // Replacing an existing workspace still works at the limit.
  EXPECT_TRUE(store_.Save("Many", SomeTabs()));
}

TEST_F(WorkspacesStoreTest, TabsRecheckSyncedData) {
  EXPECT_FALSE(store_.Tabs("missing"));
  {
    ScopedListPrefUpdate update(&prefs_, kWorkspacesPref);
    update->Append(42);
    update->Append(base::DictValue().Set("id", "no-tabs"));
    update->Append(base::DictValue().Set("id", "synced").Set(
        "tabs", base::ListValue()
                    .Append(base::DictValue().Set("url", "javascript:alert(1)"))
                    .Append(base::DictValue().Set("title", "no url"))
                    .Append(7)
                    .Append(base::DictValue().Set("url", "https://ok.example/"))));
  }
  EXPECT_TRUE(store_.Tabs("no-tabs")->empty());
  std::optional<std::vector<Tab>> tabs = store_.Tabs("synced");
  ASSERT_TRUE(tabs);
  ASSERT_EQ(tabs->size(), 1u);
  EXPECT_EQ((*tabs)[0].url, GURL("https://ok.example/"));
  EXPECT_EQ((*tabs)[0].title, "");
  EXPECT_FALSE((*tabs)[0].pinned);
}

TEST_F(WorkspacesStoreTest, RenamesAndDeletes) {
  const std::string work = *store_.Save("Work", SomeTabs())->FindString("id");
  const std::string home = *store_.Save("Home", SomeTabs())->FindString("id");

  EXPECT_TRUE(store_.Rename(work, "Office"));
  EXPECT_TRUE(store_.Rename(work, "Office"));
  EXPECT_FALSE(store_.Rename(work, "Home"));
  EXPECT_FALSE(store_.Rename(work, " "));
  EXPECT_FALSE(store_.Rename("missing", "X"));
  EXPECT_EQ(*store_.List()[0].GetDict().FindString("name"), "Office");

  EXPECT_TRUE(store_.Delete(home));
  EXPECT_FALSE(store_.Delete(home));
  EXPECT_EQ(store_.List().size(), 1u);
}

}  // namespace
}  // namespace nexus
