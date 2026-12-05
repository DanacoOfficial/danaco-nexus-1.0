// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-one-browser/browser/collections/collections_store.h
// Responsibility:   Implements collections_store.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl

#ifndef NEXUS_BROWSER_COLLECTIONS_COLLECTIONS_STORE_H_
#define NEXUS_BROWSER_COLLECTIONS_COLLECTIONS_STORE_H_

#include <optional>
#include <string>
#include <string_view>

#include "base/memory/raw_ref.h"
#include "base/time/clock.h"
#include "base/values.h"

class PrefRegistrySimple;
class PrefService;

namespace nexus {

inline constexpr char kCollectionsPref[] = "nexus.collections";

// Collections of saved pages and notes of a profile (sidebar Collections and
// Notes). Stored as a list preference:
//   [{id, name, items: [{id, kind: "page"|"note", title, url, text,
//                        createdAt}]}]
// Values reach this class from WebUI pages, so every write is validated and
// bounded.
class CollectionsStore {
 public:
  static constexpr size_t kMaxCollections = 100;
  static constexpr size_t kMaxItemsPerCollection = 1000;
  static constexpr size_t kMaxNameLength = 200;
  static constexpr size_t kMaxTitleLength = 500;
  static constexpr size_t kMaxUrlLength = 8192;
  static constexpr size_t kMaxTextLength = 20000;

  enum class Kind { kPage, kNote };

  CollectionsStore(PrefService& prefs, const base::Clock& clock);
  CollectionsStore(const CollectionsStore&) = delete;
  CollectionsStore& operator=(const CollectionsStore&) = delete;
  ~CollectionsStore();

  static void RegisterProfilePrefs(PrefRegistrySimple* registry);
  static std::optional<Kind> KindFromString(std::string_view kind);

  base::ListValue List() const;
  // Returns the new collection, or nullopt for an empty or too long name or
  // when the limit of collections is reached.
  std::optional<base::DictValue> Create(std::string_view name);
  // Returns the updated collection, or nullopt when the collection does not
  // exist, the item is invalid or the collection is full. Page items need an
  // http(s) URL.
  std::optional<base::DictValue> AddItem(std::string_view collection_id,
                                         Kind kind,
                                         std::string_view title,
                                         std::string_view url,
                                         std::string_view text);
  std::optional<base::DictValue> RemoveItem(std::string_view collection_id,
                                            std::string_view item_id);
  bool Delete(std::string_view collection_id);

 private:
  raw_ref<PrefService> prefs_;
  raw_ref<const base::Clock> clock_;
};

}  // namespace nexus

#endif  // NEXUS_BROWSER_COLLECTIONS_COLLECTIONS_STORE_H_

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
