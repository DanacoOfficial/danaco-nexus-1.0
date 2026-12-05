// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-one-browser/browser/ui/protection/nexus_protection.h
// Responsibility:   Implements nexus_protection.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl

#ifndef NEXUS_BROWSER_UI_PROTECTION_NEXUS_PROTECTION_H_
#define NEXUS_BROWSER_UI_PROTECTION_NEXUS_PROTECTION_H_

#include <functional>
#include <memory>
#include <optional>
#include <string>

#include "base/files/file_path.h"
#include "base/functional/callback.h"
#include "base/memory/raw_ref.h"
#include "base/memory/weak_ptr.h"
#include "base/time/time.h"
#include "base/timer/timer.h"
#include "content/public/browser/navigation_throttle.h"
#include "nexus/browser/protection/threat_list.h"

class PrefService;

namespace content {
class BrowserContext;
class NavigationThrottleRegistry;
}

namespace network {
class SimpleURLLoader;
}

namespace nexus {

// The list saved by the last download, read at start.
struct SavedList {
  std::optional<std::string> text;
  base::Time modified;
};

// Keeps the browser's threat list fresh (ADR-0044): loads the last downloaded
// list from the user data directory at start and downloads the list of the
// update server once a day.
class NexusProtectionService {
 public:
  static constexpr base::TimeDelta kRefreshInterval = base::Days(1);
  static constexpr size_t kMaxListBytes = 32 * 1024 * 1024;
  static constexpr size_t kMaxReportAnswerBytes = 4 * 1024;

  static NexusProtectionService& Get();

  NexusProtectionService();
  NexusProtectionService(const NexusProtectionService&) = delete;
  NexusProtectionService& operator=(const NexusProtectionService&) = delete;
  ~NexusProtectionService();

  // Loads the saved list and starts the daily download; later calls do
  // nothing.
  void EnsureStarted();

  const ThreatList& list() const { return list_; }
  // When the list in use was downloaded; null before the first download.
  base::Time updated() const { return updated_; }

  // Replaces the list (tests).
  void SetListForTesting(std::string_view text);

  // Hosts the user chose to open despite the warning. An exception belongs to
  // one profile (an incognito profile has its own) and lasts until that
  // profile closes.
  void AllowHost(content::BrowserContext* context, std::string_view host);
  bool IsAllowed(const content::BrowserContext* context,
                 std::string_view host) const;

  // Tells the update server that `host` is wrongly on the list; `done`
  // receives whether the server accepted the report. The report carries the
  // host only.
  void ReportMistake(std::string_view host,
                     base::OnceCallback<void(bool)> done);

 private:
  void OnReported(base::OnceCallback<void(bool)> done,
                  std::optional<std::string> body);
  void OnLoaded(SavedList saved);
  void Download();
  void OnDownloaded(base::FilePath downloaded);
  void OnFresh(SavedList saved);

  bool started_ = false;
  ThreatList list_;
  base::Time updated_;
  base::FilePath file_;
  base::RepeatingTimer refresh_timer_;
  std::unique_ptr<network::SimpleURLLoader> loader_;
  std::unique_ptr<network::SimpleURLLoader> report_loader_;
  base::WeakPtrFactory<NexusProtectionService> weak_factory_{this};
};

// Replaces navigations to listed hosts with the Nexus warning page
// (chrome://protection-warning), a WebUI page of the Design System.
class NexusProtectionThrottle : public content::NavigationThrottle {
 public:
  // Adds the throttle unless the user turned protection off.
  static void MaybeAdd(content::NavigationThrottleRegistry& registry,
                       const PrefService& prefs);

  explicit NexusProtectionThrottle(
      content::NavigationThrottleRegistry& registry);
  ~NexusProtectionThrottle() override;

  // content::NavigationThrottle:
  ThrottleCheckResult WillStartRequest() override;
  ThrottleCheckResult WillRedirectRequest() override;
  const char* GetNameForLogging() override;

  // The warning page shown instead of the blocked address `blocked`.
  static GURL WarningUrl(const GURL& blocked);

 private:
  ThrottleCheckResult Check();
};

}  // namespace nexus

#endif  // NEXUS_BROWSER_UI_PROTECTION_NEXUS_PROTECTION_H_

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
