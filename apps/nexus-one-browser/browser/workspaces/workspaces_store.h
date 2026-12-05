// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-one-browser/browser/workspaces/workspaces_store.h
// Responsibility:   Implements workspaces_store.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl

#ifndef NEXUS_BROWSER_WORKSPACES_WORKSPACES_STORE_H_
#define NEXUS_BROWSER_WORKSPACES_WORKSPACES_STORE_H_

#include <optional>
#include <string_view>
#include <vector>

#include "base/memory/raw_ref.h"
#include "base/time/clock.h"
#include "base/values.h"
#include "url/gurl.h"

class PrefRegistrySimple;
class PrefService;

namespace nexus {

inline constexpr char kWorkspacesPref[] = "nexus.workspaces";

// Named sets of tabs of a profile, synced like collections (ADR-0027).
// Stored as a list preference:
//   [{id, name, updatedAt, tabs: [{url, title, pinned}]}]
// Input comes from WebUI and from browser windows; it is validated and
// bounded, and only http(s) tabs are kept.
class WorkspacesStore {
 public:
  static constexpr size_t kMaxWorkspaces = 50;
  static constexpr size_t kMaxTabsPerWorkspace = 200;
  static constexpr size_t kMaxNameLength = 200;
  static constexpr size_t kMaxTitleLength = 500;
  static constexpr size_t kMaxUrlLength = 8192;

  struct Tab {
    GURL url;
    std::string title;
    bool pinned = false;
  };

  WorkspacesStore(PrefService& prefs, const base::Clock& clock);
  WorkspacesStore(const WorkspacesStore&) = delete;
  WorkspacesStore& operator=(const WorkspacesStore&) = delete;
  ~WorkspacesStore();

  static void RegisterProfilePrefs(PrefRegistrySimple* registry);

  base::ListValue List() const;
  // Saves `tabs` under `name`: replaces the workspace with that name or
  // creates a new one. Tabs other than http(s) are skipped and titles
  // truncated; returns nullopt for an invalid name, no usable tabs or when the
  // limit of workspaces is reached.
  std::optional<base::DictValue> Save(std::string_view name,
                                      const std::vector<Tab>& tabs);
  // Tabs of one workspace, nullopt when it does not exist.
  std::optional<std::vector<Tab>> Tabs(std::string_view workspace_id) const;
  bool Rename(std::string_view workspace_id, std::string_view name);
  bool Delete(std::string_view workspace_id);

 private:
  raw_ref<PrefService> prefs_;
  raw_ref<const base::Clock> clock_;
};

}  // namespace nexus

#endif  // NEXUS_BROWSER_WORKSPACES_WORKSPACES_STORE_H_

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
