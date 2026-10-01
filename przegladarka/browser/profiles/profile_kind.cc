// Copyright 2026 Danaco. All rights reserved.
// Use of this source code is governed by the license in the LICENSE file.

#include "nexus/browser/profiles/profile_kind.h"

#include <string>

#include "base/strings/string_util.h"
#include "components/pref_registry/pref_registry_syncable.h"
#include "components/prefs/pref_registry_simple.h"
#include "components/prefs/pref_service.h"

namespace nexus {

void RegisterProfileKindPrefs(PrefRegistrySimple* registry) {
  // Synced with the account (ADR-0028): the parent's settings reach every
  // device of the child.
  constexpr uint32_t kSyncable = user_prefs::PrefRegistrySyncable::SYNCABLE_PREF;
  registry->RegisterStringPref(
      kProfileKindPref,
      std::string(ProfileKindToString(ProfileKind::kPersonal)), kSyncable);
  registry->RegisterStringPref(kFamilyFilterModePref, "blocklist", kSyncable);
  registry->RegisterListPref(kFamilyAllowedHostsPref, base::ListValue(),
                             kSyncable);
  registry->RegisterListPref(kFamilyBlockedHostsPref, base::ListValue(),
                             kSyncable);
  registry->RegisterStringPref(kProfileOrganizationPref, std::string());
  registry->RegisterBooleanPref(kProfileKindFromPolicyPref, false);
}

std::string_view ProfileKindToString(ProfileKind kind) {
  switch (kind) {
    case ProfileKind::kPersonal:
      return "personal";
    case ProfileKind::kBusiness:
      return "business";
    case ProfileKind::kFamily:
      return "family";
  }
}

std::optional<ProfileKind> ProfileKindFromString(std::string_view value) {
  for (ProfileKind kind :
       {ProfileKind::kPersonal, ProfileKind::kBusiness, ProfileKind::kFamily}) {
    if (ProfileKindToString(kind) == value) {
      return kind;
    }
  }
  return std::nullopt;
}

ProfileKind ReadProfileKind(const PrefService& prefs) {
  return ProfileKindFromString(prefs.GetString(kProfileKindPref))
      .value_or(ProfileKind::kPersonal);
}

std::optional<std::string> NormalizeFilterHost(std::string_view value) {
  std::string text(base::TrimWhitespaceASCII(value, base::TRIM_ALL));
  if (text.empty()) {
    return std::nullopt;
  }
  GURL url(text.find("://") == std::string::npos ? "https://" + text : text);
  if (!url.is_valid() || !url.SchemeIsHTTPOrHTTPS() || url.HostIsIPAddress()) {
    return std::nullopt;
  }
  std::string host = base::ToLowerASCII(url.host());
  if (host.starts_with("www.")) {
    host.erase(0, 4);
  }
  // GURL percent-escapes characters such as spaces in hosts; a filter entry
  // must be a plain DNS name.
  if (host.find('.') == std::string::npos ||
      host.find_first_not_of("abcdefghijklmnopqrstuvwxyz0123456789.-") !=
          std::string::npos) {
    return std::nullopt;
  }
  return host;
}

FamilyFilter::FamilyFilter(const PrefService& prefs)
    : kind_(ReadProfileKind(prefs)),
      allowlist_mode_(prefs.GetString(kFamilyFilterModePref) == "allowlist"),
      allowed_(prefs.GetList(kFamilyAllowedHostsPref).Clone()),
      blocked_(prefs.GetList(kFamilyBlockedHostsPref).Clone()) {}

// static
bool FamilyFilter::Matches(const base::ListValue& hosts,
                           std::string_view host) {
  for (const base::Value& entry : hosts) {
    const std::string* rule = entry.GetIfString();
    if (!rule || rule->empty()) {
      continue;
    }
    if (host == *rule ||
        (host.size() > rule->size() && host.ends_with(*rule) &&
         host[host.size() - rule->size() - 1] == '.')) {
      return true;
    }
  }
  return false;
}

bool FamilyFilter::IsAllowed(const GURL& url) const {
  if (kind_ != ProfileKind::kFamily || !url.SchemeIsHTTPOrHTTPS()) {
    return true;
  }
  const std::string host = base::ToLowerASCII(url.host());
  if (Matches(blocked_, host)) {
    return false;
  }
  return !allowlist_mode_ || Matches(allowed_, host);
}

}  // namespace nexus
