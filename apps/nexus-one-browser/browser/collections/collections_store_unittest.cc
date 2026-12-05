// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl

#include "nexus/browser/collections/collections_store.h"

#include <string>

#include "base/test/simple_test_clock.h"
#include "base/time/time.h"
#include "components/prefs/testing_pref_service.h"
#include "testing/gtest/include/gtest/gtest.h"

namespace nexus {
namespace {

class CollectionsStoreTest : public testing::Test {
 protected:
  CollectionsStoreTest() {
    CollectionsStore::RegisterProfilePrefs(prefs_.registry());
    clock_.SetNow(base::Time::FromSecondsSinceUnixEpoch(1790000000));
  }

  std::string CreateId(std::string_view name) {
    std::optional<base::DictValue> created = store_.Create(name);
    EXPECT_TRUE(created);
    return *created->FindString("id");
  }

  TestingPrefServiceSimple prefs_;
  base::SimpleTestClock clock_;
  CollectionsStore store_{prefs_, clock_};
};

TEST_F(CollectionsStoreTest, CreatesCollectionsWithTrimmedNames) {
  std::optional<base::DictValue> created = store_.Create("  Travel  ");
  ASSERT_TRUE(created);
  EXPECT_EQ(*created->FindString("name"), "Travel");
  EXPECT_TRUE(created->FindList("items")->empty());
  EXPECT_EQ(store_.List().size(), 1u);
  EXPECT_FALSE(store_.Create("   "));
  EXPECT_FALSE(store_.Create(std::string(201, 'x')));
  EXPECT_FALSE(store_.Create("\xff\xfe"));
}

TEST_F(CollectionsStoreTest, LimitsTheNumberOfCollections) {
  for (size_t i = 0; i < CollectionsStore::kMaxCollections; ++i) {
    ASSERT_TRUE(store_.Create("c"));
  }
  EXPECT_FALSE(store_.Create("one too many"));
}

TEST_F(CollectionsStoreTest, AddsPagesAndNotes) {
  const std::string id = CreateId("Travel");
  std::optional<base::DictValue> with_page = store_.AddItem(
      id, CollectionsStore::Kind::kPage, "Trip", "https://example.com/a", "");
  ASSERT_TRUE(with_page);
  const base::DictValue& page = (*with_page->FindList("items"))[0].GetDict();
  EXPECT_EQ(*page.FindString("kind"), "page");
  EXPECT_EQ(*page.FindString("url"), "https://example.com/a");
  EXPECT_EQ(*page.FindString("createdAt"), "2026-09-21T14:13:20.000Z");

  std::optional<base::DictValue> with_note = store_.AddItem(
      id, CollectionsStore::Kind::kNote, "Plan", "", "  Visit Krakow  ");
  ASSERT_TRUE(with_note);
  const base::DictValue& note = (*with_note->FindList("items"))[1].GetDict();
  EXPECT_EQ(*note.FindString("kind"), "note");
  EXPECT_EQ(*note.FindString("url"), "");
  EXPECT_EQ(*note.FindString("text"), "Visit Krakow");
  EXPECT_TRUE(store_.AddItem(id, CollectionsStore::Kind::kNote, "From page",
                             "https://example.com/b", "Quote"));
}

TEST_F(CollectionsStoreTest, RejectsInvalidItems) {
  const std::string id = CreateId("Travel");
  using Kind = CollectionsStore::Kind;
  EXPECT_FALSE(store_.AddItem("missing", Kind::kNote, "t", "", "x"));
  EXPECT_FALSE(store_.AddItem(id, Kind::kPage, "t", "javascript:alert(1)", ""));
  EXPECT_FALSE(store_.AddItem(id, Kind::kPage, "t", "chrome://settings", ""));
  EXPECT_FALSE(store_.AddItem(id, Kind::kPage, "t", "", ""));
  EXPECT_FALSE(store_.AddItem(id, Kind::kNote, "t", "file:///etc/passwd", "x"));
  EXPECT_FALSE(store_.AddItem(id, Kind::kNote, "", "", "x"));
  EXPECT_FALSE(store_.AddItem(id, Kind::kNote, "t", "", ""));
  EXPECT_FALSE(store_.AddItem(id, Kind::kNote, "t", "",
                              std::string(CollectionsStore::kMaxTextLength + 1,
                                          'x')));
  EXPECT_FALSE(store_.AddItem(
      id, Kind::kPage, "t",
      "https://example.com/" + std::string(CollectionsStore::kMaxUrlLength, 'x'),
      ""));
}

TEST_F(CollectionsStoreTest, LimitsItemsPerCollection) {
  const std::string id = CreateId("Full");
  for (size_t i = 0; i < CollectionsStore::kMaxItemsPerCollection; ++i) {
    ASSERT_TRUE(
        store_.AddItem(id, CollectionsStore::Kind::kNote, "n", "", "text"));
  }
  EXPECT_FALSE(
      store_.AddItem(id, CollectionsStore::Kind::kNote, "n", "", "text"));
}

TEST_F(CollectionsStoreTest, RemovesItemsAndCollections) {
  const std::string id = CreateId("Travel");
  std::optional<base::DictValue> added =
      store_.AddItem(id, CollectionsStore::Kind::kNote, "n", "", "text");
  const std::string item_id =
      *(*added->FindList("items"))[0].GetDict().FindString("id");
  EXPECT_FALSE(store_.RemoveItem(id, "missing"));
  EXPECT_FALSE(store_.RemoveItem("missing", item_id));
  std::optional<base::DictValue> removed = store_.RemoveItem(id, item_id);
  ASSERT_TRUE(removed);
  EXPECT_TRUE(removed->FindList("items")->empty());
  EXPECT_FALSE(store_.Delete("missing"));
  EXPECT_TRUE(store_.Delete(id));
  EXPECT_TRUE(store_.List().empty());
}

TEST_F(CollectionsStoreTest, IgnoresMalformedStoredEntries) {
  base::ListValue stored;
  stored.Append("not a collection");
  base::DictValue without_id;
  without_id.Set("name", "x");
  stored.Append(std::move(without_id));
  prefs_.SetList(kCollectionsPref, std::move(stored));
  EXPECT_FALSE(store_.AddItem("x", CollectionsStore::Kind::kNote, "t", "", "x"));
  EXPECT_FALSE(store_.Delete("x"));
  const std::string id = CreateId("Valid");
  base::ListValue list = store_.List();
  base::DictValue& valid = list.back().GetDict();
  valid.FindList("items")->Append("bad item");
  prefs_.SetList(kCollectionsPref, std::move(list));
  EXPECT_FALSE(store_.RemoveItem(id, "missing"));
}

TEST_F(CollectionsStoreTest, ParsesItemKinds) {
  EXPECT_EQ(CollectionsStore::KindFromString("page"),
            CollectionsStore::Kind::kPage);
  EXPECT_EQ(CollectionsStore::KindFromString("note"),
            CollectionsStore::Kind::kNote);
  EXPECT_EQ(CollectionsStore::KindFromString("folder"), std::nullopt);
}

}  // namespace
}  // namespace nexus
