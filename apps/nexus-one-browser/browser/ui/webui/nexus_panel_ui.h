// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-one-browser/browser/ui/webui/nexus_panel_ui.h
// Responsibility:   Implements nexus_panel_ui.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl

#ifndef NEXUS_BROWSER_UI_WEBUI_NEXUS_PANEL_UI_H_
#define NEXUS_BROWSER_UI_WEBUI_NEXUS_PANEL_UI_H_

#include <string_view>

#include "base/values.h"
#include "chrome/browser/ui/webui/top_chrome/top_chrome_web_ui_controller.h"
#include "chrome/browser/ui/webui/top_chrome/top_chrome_webui_config.h"
#include "content/public/browser/web_ui_controller.h"
#include "content/public/browser/webui_config.h"
#include "content/public/common/url_constants.h"
#include "url/origin.h"

namespace nexus {

// Sidebar modules served as WebUI pages (ADR-0026).
enum class Panel { kAssistant, kCloud, kCollections, kNotes, kHistory };

struct PanelInfo {
  // chrome://<host>; top-chrome WebUIs end in ".top-chrome".
  std::string_view host;
  // Directory of the page in the built WebUI bundle (webui/src/pages/<dir>).
  std::string_view page_dir;
  std::string_view webui_name;
};

constexpr PanelInfo GetPanelInfo(Panel panel) {
  switch (panel) {
    case Panel::kAssistant:
      return {"nexus-assistant.top-chrome", "assistant", "NexusAssistant"};
    case Panel::kCloud:
      return {"nexus-cloud.top-chrome", "cloud", "NexusCloud"};
    case Panel::kCollections:
      return {"nexus-collections.top-chrome", "collections",
              "NexusCollections"};
    case Panel::kNotes:
      return {"nexus-notes.top-chrome", "notes", "NexusNotes"};
    case Panel::kHistory:
      return {"nexus-history.top-chrome", "history", "NexusHistory"};
  }
}

// Endpoints of Nexus services given to the pages (from nexus_services.gni).
base::DictValue ServiceConfig(bool incognito);

// Controller of every sidebar page; the page is chosen by the template below.
class NexusPanelUI : public TopChromeWebUIController {
 public:
  NexusPanelUI(content::WebUI* web_ui, Panel panel);
  NexusPanelUI(const NexusPanelUI&) = delete;
  NexusPanelUI& operator=(const NexusPanelUI&) = delete;
  ~NexusPanelUI() override;

  Panel panel() const { return panel_; }

  WEB_UI_CONTROLLER_TYPE_DECL();

 private:
  const Panel panel_;
};

template <Panel P>
class NexusPanelUIT : public NexusPanelUI {
 public:
  explicit NexusPanelUIT(content::WebUI* web_ui) : NexusPanelUI(web_ui, P) {}
  static constexpr std::string_view GetWebUIName() {
    return GetPanelInfo(P).webui_name;
  }
};

template <Panel P>
class NexusPanelUIConfig
    : public DefaultTopChromeWebUIConfig<NexusPanelUIT<P>> {
 public:
  NexusPanelUIConfig()
      : DefaultTopChromeWebUIConfig<NexusPanelUIT<P>>(content::kChromeUIScheme,
                                                      GetPanelInfo(P).host) {}
};

using NexusAssistantUI = NexusPanelUIT<Panel::kAssistant>;
using NexusCloudUI = NexusPanelUIT<Panel::kCloud>;
using NexusCollectionsUI = NexusPanelUIT<Panel::kCollections>;
using NexusNotesUI = NexusPanelUIT<Panel::kNotes>;
using NexusHistoryUI = NexusPanelUIT<Panel::kHistory>;

// New tab page (ADR-0030): chrome://nexus-newtab, served in tabs.
inline constexpr char kNexusNewTabHost[] = "nexus-newtab";

class NexusNewTabUI : public content::WebUIController {
 public:
  explicit NexusNewTabUI(content::WebUI* web_ui);
  NexusNewTabUI(const NexusNewTabUI&) = delete;
  NexusNewTabUI& operator=(const NexusNewTabUI&) = delete;
  ~NexusNewTabUI() override;

  WEB_UI_CONTROLLER_TYPE_DECL();
};

class NexusNewTabUIConfig : public content::DefaultWebUIConfig<NexusNewTabUI> {
 public:
  NexusNewTabUIConfig()
      : DefaultWebUIConfig(content::kChromeUIScheme, kNexusNewTabHost) {}
};

// First-run page (F9 "Start"): chrome://nexus-welcome.
inline constexpr char kNexusWelcomeHost[] = "nexus-welcome";

class NexusWelcomeUI : public content::WebUIController {
 public:
  explicit NexusWelcomeUI(content::WebUI* web_ui);
  NexusWelcomeUI(const NexusWelcomeUI&) = delete;
  NexusWelcomeUI& operator=(const NexusWelcomeUI&) = delete;
  ~NexusWelcomeUI() override;

  WEB_UI_CONTROLLER_TYPE_DECL();
};

class NexusWelcomeUIConfig
    : public content::DefaultWebUIConfig<NexusWelcomeUI> {
 public:
  NexusWelcomeUIConfig()
      : DefaultWebUIConfig(content::kChromeUIScheme, kNexusWelcomeHost) {}
};

// Nexus settings (F9 "Settings"): chrome://nexus-settings.
inline constexpr char kNexusSettingsHost[] = "nexus-settings";

class NexusSettingsUI : public content::WebUIController {
 public:
  explicit NexusSettingsUI(content::WebUI* web_ui);
  NexusSettingsUI(const NexusSettingsUI&) = delete;
  NexusSettingsUI& operator=(const NexusSettingsUI&) = delete;
  ~NexusSettingsUI() override;

  WEB_UI_CONTROLLER_TYPE_DECL();
};

class NexusSettingsUIConfig
    : public content::DefaultWebUIConfig<NexusSettingsUI> {
 public:
  NexusSettingsUIConfig()
      : DefaultWebUIConfig(content::kChromeUIScheme, kNexusSettingsHost) {}
};

// Warning shown instead of a site on the open threat lists (ADR-0044):
// chrome://protection-warning/?url=<blocked address>, shown as
// nexus://protection-warning.
inline constexpr char kNexusProtectionWarningHost[] = "protection-warning";

class NexusProtectionWarningUI : public content::WebUIController {
 public:
  explicit NexusProtectionWarningUI(content::WebUI* web_ui);
  NexusProtectionWarningUI(const NexusProtectionWarningUI&) = delete;
  NexusProtectionWarningUI& operator=(const NexusProtectionWarningUI&) = delete;
  ~NexusProtectionWarningUI() override;

  WEB_UI_CONTROLLER_TYPE_DECL();
};

class NexusProtectionWarningUIConfig
    : public content::DefaultWebUIConfig<NexusProtectionWarningUI> {
 public:
  NexusProtectionWarningUIConfig()
      : DefaultWebUIConfig(content::kChromeUIScheme,
                           kNexusProtectionWarningHost) {}
};

// Page shown instead of an address outside the hours of access of a child
// (ADR-0060): chrome://access-blocked/?next=<milliseconds since the epoch of
// the next opening>, shown as nexus://access-blocked. It only needs the theme.
inline constexpr char kNexusAccessBlockedHost[] = "access-blocked";

class NexusAccessBlockedUI : public content::WebUIController {
 public:
  explicit NexusAccessBlockedUI(content::WebUI* web_ui);
  NexusAccessBlockedUI(const NexusAccessBlockedUI&) = delete;
  NexusAccessBlockedUI& operator=(const NexusAccessBlockedUI&) = delete;
  ~NexusAccessBlockedUI() override;

  WEB_UI_CONTROLLER_TYPE_DECL();
};

class NexusAccessBlockedUIConfig
    : public content::DefaultWebUIConfig<NexusAccessBlockedUI> {
 public:
  NexusAccessBlockedUIConfig()
      : DefaultWebUIConfig(content::kChromeUIScheme, kNexusAccessBlockedHost) {}
};

// Registers the configs of all sidebar pages; called from
// RegisterChromeWebUIConfigs() (patches/040-side-panel.patch).
void RegisterNexusWebUIConfigs();

// Whether the Nexus WebUI at `origin` may make network requests (ADR-0035):
// the Cloud and assistant panels call their services with fetch; their CSP
// limits connect-src to those services and the local model. Consulted by
// ChromeWebUIControllerFactory::IsWebUIAllowedToMakeNetworkRequests (patch
// 040); without it the browser kills the panel renderer on the first request.
bool IsNexusWebUIAllowedToMakeNetworkRequests(const url::Origin& origin);

}  // namespace nexus

#endif  // NEXUS_BROWSER_UI_WEBUI_NEXUS_PANEL_UI_H_

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
