// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-one-browser/browser/protection/threat_list.h
// Responsibility:   Implements threat_list.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl

#ifndef NEXUS_BROWSER_PROTECTION_THREAT_LIST_H_
#define NEXUS_BROWSER_PROTECTION_THREAT_LIST_H_

#include <cstdint>
#include <string>
#include <string_view>

#include "base/containers/flat_set.h"

class GURL;

namespace nexus {

// Hosts of dangerous sites from open threat lists (ADR-0044). A listed host
// blocks itself and all its subdomains. Hosts are kept as 64-bit keys (the
// first bytes of their SHA-256): about 400 000 hosts take 3 MB instead of
// tens of megabytes of strings; a false match is about as likely as 1 in 2^45
// per page load.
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

  // Key of `host` in the list.
  static uint64_t HostKey(std::string_view host);

 private:
  base::flat_set<uint64_t> hosts_;
};

}  // namespace nexus

#endif  // NEXUS_BROWSER_PROTECTION_THREAT_LIST_H_

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
