// Copyright 2026 Danaco. All rights reserved.
// Use of this source code is governed by the license in the LICENSE file.

#include "nexus/browser/ui/webui/nexus_panel_ui.h"

#include <memory>
#include <string>
#include <utility>
#include <vector>

#include "base/functional/bind.h"
#include "base/functional/callback_helpers.h"
#include "base/strings/strcat.h"
#include "base/strings/string_util.h"
#include "chrome/browser/profiles/profile.h"
#include "content/public/browser/cors_origin_pattern_setter.h"
#include "content/public/browser/web_ui.h"
#include "content/public/browser/web_ui_data_source.h"
#include "content/public/browser/web_ui_message_handler.h"
#include "content/public/browser/webui_config_map.h"
#include "nexus/browser/ui/webui/chrome_nexus_bridge_delegate.h"
#include "nexus/browser/ui/webui/nexus_bridge_handler.h"
#include "nexus/browser/ui/webui/nexus_webui_strings.h"
#include "nexus/services/service_endpoints.h"
#include "nexus/webui/grit/nexus_webui_resources_map.h"
#include "services/network/public/mojom/content_security_policy.mojom.h"
#include "services/network/public/mojom/cors_origin_pattern.mojom.h"
#include "url/gurl.h"
#include "url/origin.h"

namespace nexus {

namespace {

void AddPageResources(content::WebUIDataSource* source,
                      std::string_view page_dir) {
  const std::string prefix = base::StrCat({page_dir, "/"});
  for (const webui::ResourcePath& resource : kNexusWebuiResources) {
    const std::string_view path(resource.path);
    if (base::StartsWith(path, prefix)) {
      const std::string_view relative = path.substr(prefix.size());
      source->AddResourcePath(relative, resource.id);
      // Built pages reference their own files as "../<page>/<file>", which
      // resolves to "<page>/<file>" from the page root.
      source->AddResourcePath(path, resource.id);
      if (relative == "index.html") {
        source->SetDefaultResource(resource.id);
      }
    } else if (base::StartsWith(path, "shared/")) {
      source->AddResourcePath(path, resource.id);
    }
  }
}

// Side panels stay hidden until their page reports it has rendered (like the
// upstream WebUI panels); pages send "showUI" after the first render.
class ShowUIHandler : public content::WebUIMessageHandler {
 public:
  void RegisterMessages() override {
    web_ui()->RegisterMessageCallback(
        "showUI", base::BindRepeating(&ShowUIHandler::HandleShowUI,
                                      base::Unretained(this)));
  }

 private:
  void HandleShowUI(const base::ListValue&) {
    // The controller is looked up per message: handlers outlive it during
    // WebUI teardown.
    auto* controller = web_ui()->GetController()->GetAs<NexusPanelUI>();
    if (controller && controller->embedder()) {
      controller->embedder()->ShowUI();
    }
  }
};

// The Nexus API is a native-client API without CORS (Nexus contract
// docs/integracje/nexus-one.md): pages of the browser reach it like an
// extension with host permissions, without preflight requests.
void AllowNexusApi(Profile* profile,
                   std::string_view host,
                   const ServiceEndpoints& endpoints) {
  const url::Origin page =
      url::Origin::Create(GURL(base::StrCat({"chrome://", host})));
  if (!IsNexusWebUIAllowedToMakeNetworkRequests(page)) {
    return;
  }
  std::vector<network::mojom::CorsOriginPatternPtr> allow;
  for (const std::string& endpoint :
       {endpoints.assistant_api, endpoints.cloud_api}) {
    const GURL url(endpoint);
    if (!url.is_valid()) {
      continue;
    }
    allow.push_back(network::mojom::CorsOriginPattern::New(
        std::string(url.GetScheme()), std::string(url.GetHost()),
        static_cast<uint16_t>(url.EffectiveIntPort()),
        network::mojom::CorsDomainMatchMode::kDisallowSubdomains,
        network::mojom::CorsPortMatchMode::kAllowOnlySpecifiedPort,
        network::mojom::CorsOriginAccessMatchPriority::kDefaultPriority));
  }
  content::CorsOriginPatternSetter::Set(profile, page, std::move(allow), {},
                                        base::DoNothing());
}

}  // namespace

base::DictValue ServiceConfig(bool incognito) {
  ServiceEndpoints endpoints = GetServiceEndpoints();
  base::DictValue config;
  config.Set("issuer", std::move(endpoints.issuer));
  config.Set("assistantApi", std::move(endpoints.assistant_api));
  config.Set("cloudApi", std::move(endpoints.cloud_api));
  // Conversations of an incognito window are not kept by Nexus (ADR-0043).
  config.Set("incognito", incognito);
  return config;
}

// Data source, strings, CSP and bridge shared by every Nexus WebUI page.
void SetUpNexusPage(content::WebUI* web_ui,
                    std::string_view host,
                    std::string_view page_dir) {
  Profile* profile = Profile::FromWebUI(web_ui);
  content::WebUIDataSource* source =
      content::WebUIDataSource::CreateAndAdd(profile, std::string(host));
  AddPageResources(source, page_dir);
  source->AddLocalizedStrings(kNexusWebUIStrings);
  source->UseStringsJs();
  // Pages call only Nexus services (ADR-0043: no local model); Lit renders
  // through its Trusted Types policy (ADR-0026).
  const ServiceEndpoints endpoints = GetServiceEndpoints();
  AllowNexusApi(profile, host, endpoints);
  source->OverrideContentSecurityPolicy(
      network::mojom::CSPDirectiveName::ConnectSrc,
      base::StrCat({"connect-src 'self' ",
                    CspSourceFor(endpoints.assistant_api), " ",
                    CspSourceFor(endpoints.cloud_api), ";"}));
  source->OverrideContentSecurityPolicy(
      network::mojom::CSPDirectiveName::TrustedTypes,
      "trusted-types lit-html;");
  web_ui->AddMessageHandler(std::make_unique<NexusBridgeHandler>(
      std::make_unique<ChromeNexusBridgeDelegate>(web_ui),
      ServiceConfig(profile->IsOffTheRecord())));
}

NexusPanelUI::NexusPanelUI(content::WebUI* web_ui, Panel panel)
    // The bridge (ADR-0026) uses chrome.send, which top-chrome WebUIs disable
    // by default.
    : TopChromeWebUIController(web_ui, /*enable_chrome_send=*/true),
      panel_(panel) {
  SetUpNexusPage(web_ui, GetPanelInfo(panel).host,
                 GetPanelInfo(panel).page_dir);
  web_ui->AddMessageHandler(std::make_unique<ShowUIHandler>());
}

NexusPanelUI::~NexusPanelUI() = default;

WEB_UI_CONTROLLER_TYPE_IMPL(NexusPanelUI)

NexusNewTabUI::NexusNewTabUI(content::WebUI* web_ui)
    : content::WebUIController(web_ui) {
  SetUpNexusPage(web_ui, kNexusNewTabHost, "newtab");
  // The page sends showUI like the panels; in a tab there is nothing to show.
  web_ui->RegisterMessageCallback("showUI", base::DoNothing());
}

NexusNewTabUI::~NexusNewTabUI() = default;

WEB_UI_CONTROLLER_TYPE_IMPL(NexusNewTabUI)

NexusWelcomeUI::NexusWelcomeUI(content::WebUI* web_ui)
    : content::WebUIController(web_ui) {
  SetUpNexusPage(web_ui, kNexusWelcomeHost, "welcome");
  web_ui->RegisterMessageCallback("showUI", base::DoNothing());
}

NexusWelcomeUI::~NexusWelcomeUI() = default;

WEB_UI_CONTROLLER_TYPE_IMPL(NexusWelcomeUI)

NexusSettingsUI::NexusSettingsUI(content::WebUI* web_ui)
    : content::WebUIController(web_ui) {
  SetUpNexusPage(web_ui, kNexusSettingsHost, "settings");
  web_ui->RegisterMessageCallback("showUI", base::DoNothing());
}

NexusSettingsUI::~NexusSettingsUI() = default;

WEB_UI_CONTROLLER_TYPE_IMPL(NexusSettingsUI)

void RegisterNexusWebUIConfigs() {
  auto& map = content::WebUIConfigMap::GetInstance();
  map.AddWebUIConfig(std::make_unique<NexusPanelUIConfig<Panel::kAssistant>>());
  map.AddWebUIConfig(std::make_unique<NexusPanelUIConfig<Panel::kCloud>>());
  map.AddWebUIConfig(
      std::make_unique<NexusPanelUIConfig<Panel::kCollections>>());
  map.AddWebUIConfig(std::make_unique<NexusPanelUIConfig<Panel::kNotes>>());
  map.AddWebUIConfig(std::make_unique<NexusPanelUIConfig<Panel::kHistory>>());
  map.AddWebUIConfig(std::make_unique<NexusNewTabUIConfig>());
  map.AddWebUIConfig(std::make_unique<NexusWelcomeUIConfig>());
  map.AddWebUIConfig(std::make_unique<NexusSettingsUIConfig>());
}

bool IsNexusWebUIAllowedToMakeNetworkRequests(const url::Origin& origin) {
  // The new tab page answers inline through the assistant API (ADR-0042);
  // CSP connect-src still limits every page to the Nexus services.
  return origin.scheme() == content::kChromeUIScheme &&
         (origin.host() == GetPanelInfo(Panel::kAssistant).host ||
          origin.host() == GetPanelInfo(Panel::kCloud).host ||
          origin.host() == kNexusNewTabHost);
}

}  // namespace nexus
