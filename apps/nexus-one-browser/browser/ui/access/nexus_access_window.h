// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-one-browser/browser/ui/access/nexus_access_window.h
// Responsibility:   Implements nexus_access_window.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl

#ifndef NEXUS_BROWSER_UI_ACCESS_NEXUS_ACCESS_WINDOW_H_
#define NEXUS_BROWSER_UI_ACCESS_NEXUS_ACCESS_WINDOW_H_

#include "base/files/file_path.h"
#include "base/time/time.h"
#include "content/public/browser/navigation_throttle.h"
#include "url/gurl.h"

namespace content {
class NavigationThrottleRegistry;
}

namespace nexus {

// Keeps a child profile to the hours of access its parent set (ADR-0060): out
// of the hours every navigation is cancelled and the tab shows
// chrome://access-blocked with the time of the next opening. The hours come
// from the profile's policy provider (`access_windows`), in the time zone of
// the device. Pages already open stay open; the filter decides on
// navigations, so a reload, a link or a new address are cancelled.
class NexusAccessWindowThrottle : public content::NavigationThrottle {
 public:
  // Adds the throttle when the profile in `profile_dir` has hours of access.
  static void MaybeAdd(content::NavigationThrottleRegistry& registry,
                       const base::FilePath& profile_dir);

  NexusAccessWindowThrottle(content::NavigationThrottleRegistry& registry,
                            const base::FilePath& profile_dir);
  ~NexusAccessWindowThrottle() override;

  // content::NavigationThrottle:
  ThrottleCheckResult WillStartRequest() override;
  ThrottleCheckResult WillRedirectRequest() override;
  const char* GetNameForLogging() override;

  // The page shown instead of the blocked address; `next_opening` is null
  // when the next opening is unknown.
  static GURL BlockedUrl(base::Time next_opening);

  // Pages that open at any hour: the Nexus pages of the browser (the new tab
  // page, settings, welcome, the page of the blocked hours), about:blank and
  // the error pages of the browser.
  static bool IsExempt(const GURL& url);

 private:
  ThrottleCheckResult Check();

  const base::FilePath profile_dir_;
};

}  // namespace nexus

#endif  // NEXUS_BROWSER_UI_ACCESS_NEXUS_ACCESS_WINDOW_H_

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
