// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl

#include "nexus/browser/workspaces/workspaces_store.h"

#include <string>
#include <utility>

#include "base/i18n/time_formatting.h"
#include "base/strings/string_util.h"
#include "base/uuid.h"
#include "components/pref_registry/pref_registry_syncable.h"
#include "components/prefs/pref_registry_simple.h"
#include "components/prefs/pref_service.h"
#include "components/prefs/scoped_user_pref_update.h"

namespace nexus {

namespace {

std::optional<std::string> CleanName(std::string_view value) {
  std::string trimmed(base::TrimWhitespaceASCII(value, base::TRIM_ALL));
  if (trimmed.empty() || trimmed.size() > WorkspacesStore::kMaxNameLength ||
      !base::IsStringUTF8(trimmed)) {
    return std::nullopt;
  }
  return trimmed;
}

// Cuts `title` to at most `max` bytes without splitting a UTF-8 sequence.
std::string CleanTitle(std::string_view title, size_t max) {
  std::string out(base::TrimWhitespaceASCII(title, base::TRIM_ALL));
  if (!base::IsStringUTF8(out)) {
    return std::string();
  }
  if (out.size() > max) {
    base::TruncateUTF8ToByteSize(out, max, &out);
  }
  return out;
}

base::DictValue* FindBy(base::ListValue& list,
                        std::string_view key,
                        std::string_view value) {
  for (base::Value& entry : list) {
    base::DictValue* workspace = entry.GetIfDict();
    const std::string* field = workspace ? workspace->FindString(key) : nullptr;
    if (field && *field == value) {
      return workspace;
    }
  }
  return nullptr;
}

}  // namespace

WorkspacesStore::WorkspacesStore(PrefService& prefs, const base::Clock& clock)
    : prefs_(prefs), clock_(clock) {}

WorkspacesStore::~WorkspacesStore() = default;

// static
void WorkspacesStore::RegisterProfilePrefs(PrefRegistrySimple* registry) {
  // Synced through Chromium Sync PREFERENCES (ADR-0027).
  registry->RegisterListPref(kWorkspacesPref, base::ListValue(),
                             user_prefs::PrefRegistrySyncable::SYNCABLE_PREF);
}

base::ListValue WorkspacesStore::List() const {
  return prefs_->GetList(kWorkspacesPref).Clone();
}

std::optional<base::DictValue> WorkspacesStore::Save(
    std::string_view name,
    const std::vector<Tab>& tabs) {
  std::optional<std::string> clean_name = CleanName(name);
  if (!clean_name) {
    return std::nullopt;
  }
  base::ListValue tab_list;
  for (const Tab& tab : tabs) {
    if (tab_list.size() >= kMaxTabsPerWorkspace) {
      break;
    }
    if (!tab.url.is_valid() || !tab.url.SchemeIsHTTPOrHTTPS() ||
        tab.url.spec().size() > kMaxUrlLength) {
      continue;
    }
    tab_list.Append(base::DictValue()
                        .Set("url", tab.url.spec())
                        .Set("title", CleanTitle(tab.title, kMaxTitleLength))
                        .Set("pinned", tab.pinned));
  }
  if (tab_list.empty()) {
    return std::nullopt;
  }

  ScopedListPrefUpdate update(&*prefs_, kWorkspacesPref);
  base::DictValue* workspace = FindBy(*update, "name", *clean_name);
  if (!workspace) {
    if (update->size() >= kMaxWorkspaces) {
      return std::nullopt;
    }
    update->Append(base::DictValue().Set(
        "id", base::Uuid::GenerateRandomV4().AsLowercaseString()));
    workspace = &update->back().GetDict();
    workspace->Set("name", std::move(*clean_name));
  }
  workspace->Set("tabs", std::move(tab_list));
  workspace->Set("updatedAt", base::TimeFormatAsIso8601(clock_->Now()));
  return workspace->Clone();
}

std::optional<std::vector<WorkspacesStore::Tab>> WorkspacesStore::Tabs(
    std::string_view workspace_id) const {
  for (const base::Value& entry : prefs_->GetList(kWorkspacesPref)) {
    const base::DictValue* workspace = entry.GetIfDict();
    const std::string* id = workspace ? workspace->FindString("id") : nullptr;
    if (!id || *id != workspace_id) {
      continue;
    }
    std::vector<Tab> tabs;
    if (const base::ListValue* list = workspace->FindList("tabs")) {
      for (const base::Value& value : *list) {
        const base::DictValue* tab = value.GetIfDict();
        const std::string* url = tab ? tab->FindString("url") : nullptr;
        if (!url) {
          continue;
        }
        GURL gurl(*url);
        // Synced data may come from another client: check it again.
        if (!gurl.is_valid() || !gurl.SchemeIsHTTPOrHTTPS()) {
          continue;
        }
        const std::string* title = tab->FindString("title");
        tabs.push_back({std::move(gurl), title ? *title : std::string(),
                        tab->FindBool("pinned").value_or(false)});
      }
    }
    return tabs;
  }
  return std::nullopt;
}

bool WorkspacesStore::Rename(std::string_view workspace_id,
                             std::string_view name) {
  std::optional<std::string> clean_name = CleanName(name);
  if (!clean_name) {
    return false;
  }
  ScopedListPrefUpdate update(&*prefs_, kWorkspacesPref);
  base::DictValue* workspace = FindBy(*update, "id", workspace_id);
  base::DictValue* other = FindBy(*update, "name", *clean_name);
  if (!workspace || (other && other != workspace)) {
    return false;
  }
  workspace->Set("name", std::move(*clean_name));
  workspace->Set("updatedAt", base::TimeFormatAsIso8601(clock_->Now()));
  return true;
}

bool WorkspacesStore::Delete(std::string_view workspace_id) {
  ScopedListPrefUpdate update(&*prefs_, kWorkspacesPref);
  return update->EraseIf([&](const base::Value& entry) {
    const base::DictValue* workspace = entry.GetIfDict();
    const std::string* id = workspace ? workspace->FindString("id") : nullptr;
    return id && *id == workspace_id;
  }) > 0;
}

}  // namespace nexus
