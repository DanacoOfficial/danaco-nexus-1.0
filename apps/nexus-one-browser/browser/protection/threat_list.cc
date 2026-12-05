// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl

#include "nexus/browser/protection/threat_list.h"

#include <vector>

#include "base/containers/span.h"
#include "base/numerics/byte_conversions.h"
#include "base/strings/strcat.h"
#include "base/strings/string_split.h"
#include "base/strings/string_util.h"
#include "crypto/hash.h"
#include "url/gurl.h"

namespace nexus {

ThreatList::ThreatList() = default;
ThreatList::~ThreatList() = default;

// static
std::string ThreatList::ParseHost(std::string_view line) {
  line = base::TrimWhitespaceASCII(line, base::TRIM_ALL);
  if (line.empty() || line.front() == '#') {
    return std::string();
  }
  // Hosts files ("0.0.0.0 example.com") name the host in the last column.
  const size_t space = line.find_last_of(" \t");
  if (space != std::string_view::npos) {
    line = line.substr(space + 1);
  }
  const GURL url(base::StrCat({"https://", line, "/"}));
  if (!url.is_valid() || url.host() != base::ToLowerASCII(line) ||
      url.HostIsIPAddress() || url.host().find('.') == std::string::npos) {
    return std::string();
  }
  return std::string(url.host());
}

// static
uint64_t ThreatList::HostKey(std::string_view host) {
  const auto digest = crypto::hash::Sha256(host);
  return base::U64FromLittleEndian(base::span(digest).first<8u>());
}

size_t ThreatList::Replace(std::string_view text) {
  std::vector<uint64_t> hosts;
  for (std::string_view line : base::SplitStringPiece(
           text, "\n", base::KEEP_WHITESPACE, base::SPLIT_WANT_NONEMPTY)) {
    const std::string host = ParseHost(line);
    if (!host.empty()) {
      hosts.push_back(HostKey(host));
    }
  }
  hosts_ = base::flat_set<uint64_t>(std::move(hosts));
  return hosts_.size();
}

bool ThreatList::IsBlocked(const GURL& url) const {
  if (hosts_.empty() || !url.SchemeIsHTTPOrHTTPS()) {
    return false;
  }
  std::string_view host = url.host();
  // The host itself and every parent domain ("a.b.example.com", then
  // "b.example.com", "example.com").
  while (!host.empty()) {
    if (hosts_.contains(HostKey(host))) {
      return true;
    }
    const size_t dot = host.find('.');
    if (dot == std::string_view::npos) {
      break;
    }
    host = host.substr(dot + 1);
  }
  return false;
}

}  // namespace nexus
