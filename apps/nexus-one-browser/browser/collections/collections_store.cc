// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl

#include "nexus/browser/collections/collections_store.h"

#include <string>
#include <utility>

#include "base/i18n/time_formatting.h"
#include "base/strings/string_util.h"
#include "base/uuid.h"
#include "components/pref_registry/pref_registry_syncable.h"
#include "components/prefs/pref_registry_simple.h"
#include "components/prefs/pref_service.h"
#include "components/prefs/scoped_user_pref_update.h"
#include "url/gurl.h"

namespace nexus {

namespace {

// Trims surrounding whitespace; returns nullopt when the result is empty or
// longer than `max_length` characters of UTF-8.
std::optional<std::string> CleanText(std::string_view value,
                                     size_t max_length,
                                     bool allow_empty) {
  std::string trimmed(base::TrimWhitespaceASCII(value, base::TRIM_ALL));
  if ((!allow_empty && trimmed.empty()) || trimmed.size() > max_length ||
      !base::IsStringUTF8(trimmed)) {
    return std::nullopt;
  }
  return trimmed;
}

base::DictValue* FindCollection(base::ListValue& list, std::string_view id) {
  for (base::Value& entry : list) {
    base::DictValue* collection = entry.GetIfDict();
    if (collection) {
      const std::string* collection_id = collection->FindString("id");
      if (collection_id && *collection_id == id) {
        return collection;
      }
    }
  }
  return nullptr;
}

}  // namespace

CollectionsStore::CollectionsStore(PrefService& prefs, const base::Clock& clock)
    : prefs_(prefs), clock_(clock) {}

CollectionsStore::~CollectionsStore() = default;

// static
void CollectionsStore::RegisterProfilePrefs(PrefRegistrySimple* registry) {
  // Synced through Chromium Sync PREFERENCES (allowlisted in
  // chrome_syncable_prefs_database.cc, ADR-0027).
  registry->RegisterListPref(kCollectionsPref, base::ListValue(),
                             user_prefs::PrefRegistrySyncable::SYNCABLE_PREF);
}

// static
std::optional<CollectionsStore::Kind> CollectionsStore::KindFromString(
    std::string_view kind) {
  if (kind == "page") {
    return Kind::kPage;
  }
  if (kind == "note") {
    return Kind::kNote;
  }
  return std::nullopt;
}

base::ListValue CollectionsStore::List() const {
  return prefs_->GetList(kCollectionsPref).Clone();
}

std::optional<base::DictValue> CollectionsStore::Create(std::string_view name) {
  std::optional<std::string> clean = CleanText(name, kMaxNameLength, false);
  ScopedListPrefUpdate update(&*prefs_, kCollectionsPref);
  if (!clean || update->size() >= kMaxCollections) {
    return std::nullopt;
  }
  base::DictValue collection;
  collection.Set("id", base::Uuid::GenerateRandomV4().AsLowercaseString());
  collection.Set("name", std::move(*clean));
  collection.Set("items", base::ListValue());
  base::DictValue result = collection.Clone();
  update->Append(std::move(collection));
  return result;
}

std::optional<base::DictValue> CollectionsStore::AddItem(
    std::string_view collection_id,
    Kind kind,
    std::string_view title,
    std::string_view url,
    std::string_view text) {
  std::optional<std::string> clean_title =
      CleanText(title, kMaxTitleLength, false);
  std::optional<std::string> clean_text =
      CleanText(text, kMaxTextLength, kind == Kind::kPage);
  GURL page_url(url);
  const bool url_ok = kind == Kind::kNote
                          ? url.empty() || (page_url.is_valid() &&
                                            page_url.SchemeIsHTTPOrHTTPS())
                          : page_url.is_valid() && page_url.SchemeIsHTTPOrHTTPS();
  if (!clean_title || !clean_text || !url_ok || url.size() > kMaxUrlLength) {
    return std::nullopt;
  }
  ScopedListPrefUpdate update(&*prefs_, kCollectionsPref);
  base::DictValue* collection = FindCollection(*update, collection_id);
  if (!collection) {
    return std::nullopt;
  }
  base::ListValue* items = collection->EnsureList("items");
  if (items->size() >= kMaxItemsPerCollection) {
    return std::nullopt;
  }
  base::DictValue item;
  item.Set("id", base::Uuid::GenerateRandomV4().AsLowercaseString());
  item.Set("kind", kind == Kind::kPage ? "page" : "note");
  item.Set("title", std::move(*clean_title));
  item.Set("url", kind == Kind::kPage || !url.empty() ? page_url.spec() : "");
  item.Set("text", std::move(*clean_text));
  item.Set("createdAt", base::TimeFormatAsIso8601(clock_->Now()));
  items->Append(std::move(item));
  return collection->Clone();
}

std::optional<base::DictValue> CollectionsStore::RemoveItem(
    std::string_view collection_id,
    std::string_view item_id) {
  ScopedListPrefUpdate update(&*prefs_, kCollectionsPref);
  base::DictValue* collection = FindCollection(*update, collection_id);
  if (!collection) {
    return std::nullopt;
  }
  base::ListValue* items = collection->EnsureList("items");
  const size_t removed = items->EraseIf([&](const base::Value& item) {
    const base::DictValue* dict = item.GetIfDict();
    const std::string* id = dict ? dict->FindString("id") : nullptr;
    return id && *id == item_id;
  });
  if (!removed) {
    return std::nullopt;
  }
  return collection->Clone();
}

bool CollectionsStore::Delete(std::string_view collection_id) {
  ScopedListPrefUpdate update(&*prefs_, kCollectionsPref);
  return update->EraseIf([&](const base::Value& entry) {
           const base::DictValue* dict = entry.GetIfDict();
           const std::string* id = dict ? dict->FindString("id") : nullptr;
           return id && *id == collection_id;
         }) > 0;
}

}  // namespace nexus
