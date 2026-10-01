// Copyright 2026 Danaco. All rights reserved.
// Use of this source code is governed by the license in the LICENSE file.

#ifndef NEXUS_BROWSER_PROTECTION_THREAT_LIST_H_
#define NEXUS_BROWSER_PROTECTION_THREAT_LIST_H_

#include <string>
#include <string_view>

#include "base/containers/flat_set.h"

class GURL;

namespace nexus {

// Hosts of dangerous sites from open threat lists (ADR-0044). A listed host
// blocks itself and all its subdomains.
class ThreatList {
 public:
  ThreatList();
  ThreatList(const ThreatList&) = delete;
  ThreatList& operator=(const ThreatList&) = delete;
  ~ThreatList();

  // Replaces the list with the hosts of `text`: one host per line; blank
  // lines, "#" comments and malformed entries are skipped. Returns the number
  // of hosts kept.
  size_t Replace(std::string_view text);

  bool IsBlocked(const GURL& url) const;
  size_t size() const { return hosts_.size(); }

  // Lower-cased host when `line` names one, empty otherwise.
  static std::string ParseHost(std::string_view line);

 private:
  base::flat_set<std::string> hosts_;
};

}  // namespace nexus

#endif  // NEXUS_BROWSER_PROTECTION_THREAT_LIST_H_
