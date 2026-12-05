// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl

// Browser tests of the Nexus overlay: branding, the nexus:// alias, the
// built-in Nexus service endpoints, the sidebar modules and their bridge to the
// browser (ADR-0011, ADR-0019, ADR-0026).

#include <algorithm>
#include <string>

#include "base/base64url.h"
#include "base/command_line.h"
#include "base/json/json_reader.h"
#include "base/run_loop.h"
#include "base/strings/strcat.h"
#include "base/strings/string_number_conversions.h"
#include "base/strings/string_util.h"
#include "base/strings/utf_string_conversions.h"
#include "base/test/run_until.h"
#include "base/test/test_future.h"
#include "base/time/time_override.h"
#include "chrome/app/chrome_command_ids.h"
#include "chrome/browser/autocomplete/chrome_autocomplete_scheme_classifier.h"
#include "chrome/browser/browser_process.h"
#include "chrome/browser/extensions/chrome_test_extension_loader.h"
#include "chrome/browser/policy/profile_policy_connector.h"
#include "chrome/browser/profiles/profile.h"
#include "chrome/browser/search_engines/template_url_service_factory.h"
#include "chrome/browser/signin/identity_manager_factory.h"
#include "chrome/browser/ui/actions/chrome_action_id.h"
#include "chrome/browser/ui/browser.h"
#include "chrome/browser/ui/browser_commands.h"
#include "chrome/browser/ui/browser_window.h"
#include "chrome/browser/ui/browser_window/public/browser_window_features.h"
#include "chrome/browser/ui/location_bar/location_bar.h"
#include "chrome/browser/ui/omnibox/omnibox_controller.h"
#include "chrome/browser/ui/omnibox/omnibox_view.h"
#include "chrome/browser/ui/side_panel/side_panel_entry_id.h"
#include "chrome/browser/ui/side_panel/side_panel_ui.h"
#include "chrome/browser/ui/tabs/tab_strip_model.h"
#include "chrome/browser/ui/toolbar/app_menu_model.h"
#include "chrome/browser/ui/toolbar/toolbar_pref_names.h"
#include "chrome/browser/ui/views/frame/browser_view.h"
#include "chrome/browser/ui/views/omnibox/omnibox_placeholder_util.h"
#include "chrome/browser/ui/webui/chrome_web_ui_controller_factory.h"
#include "chrome/common/pref_names.h"
#include "chrome/test/base/in_process_browser_test.h"
#include "chrome/test/base/search_test_utils.h"
#include "chrome/test/base/ui_test_utils.h"
#include "components/omnibox/browser/autocomplete_controller.h"
#include "components/omnibox/browser/autocomplete_input.h"
#include "components/omnibox/browser/autocomplete_match.h"
#include "components/omnibox/browser/autocomplete_result.h"
#include "components/password_manager/core/common/password_manager_pref_names.h"
#include "components/policy/core/common/policy_namespace.h"
#include "components/policy/core/common/policy_service.h"
#include "components/policy/policy_constants.h"
#include "components/prefs/pref_service.h"
#include "components/search_engines/template_url.h"
#include "components/search_engines/template_url_service.h"
#include "components/search_engines/template_url_starter_pack_data.h"
#include "components/signin/public/identity_manager/identity_manager.h"
#include "components/sync/base/sync_util.h"
#include "components/version_info/channel.h"
#include "content/public/browser/navigation_controller.h"
#include "content/public/browser/navigation_entry.h"
#include "content/public/common/referrer.h"
#include "content/public/test/browser_test.h"
#include "content/public/test/browser_test_utils.h"
#include "content/public/test/test_navigation_observer.h"
#include "extensions/common/extension.h"
#include "extensions/common/extension_urls.h"
#include "extensions/test/extension_test_message_listener.h"
#include "extensions/test/test_extension_dir.h"
#include "google_apis/gaia/gaia_urls.h"
#include "google_apis/google_api_keys.h"
#include "net/base/url_util.h"
#include "net/dns/mock_host_resolver.h"
#include "net/test/embedded_test_server/embedded_test_server.h"
#include "net/test/embedded_test_server/http_request.h"
#include "net/test/embedded_test_server/http_response.h"
#include "nexus/app/grit/nexus_strings.h"
#include "nexus/browser/account/nexus_oidc.h"
#include "nexus/browser/collections/collections_store.h"
#include "nexus/browser/profiles/profile_kind.h"
#include "nexus/browser/profiles/profile_policy_provider.h"
#include "nexus/browser/protection/protection_prefs.h"
#include "nexus/browser/ui/account/nexus_account_service.h"
#include "nexus/browser/ui/account/nexus_signin_navigation.h"
#include "nexus/browser/ui/layout/nexus_layout_prefs.h"
#include "nexus/browser/ui/protection/nexus_protection.h"
#include "nexus/browser/ui/views/nexus_module_rail.h"
#include "nexus/browser/ui/webui/nexus_panel_ui.h"
#include "nexus/services/buildflags.h"
#include "nexus/services/service_endpoints.h"
#include "third_party/metrics_proto/omnibox_event.pb.h"
#include "ui/actions/actions.h"
#include "ui/base/l10n/l10n_util.h"
#include "ui/base/page_transition_types.h"
#include "ui/events/event.h"
#include "ui/events/event_utils.h"
#include "ui/views/test/button_test_api.h"
#include "ui/views/test/views_test_utils.h"
namespace nexus {
namespace {

// Sends a bridge message from a Nexus page and returns the answer as
// {ok, value}, like webui/src/browser-bridge.ts does.
constexpr char kSendScript[] = R"(
  new Promise(resolve => {
    // Answers to the page's own requests are ignored.
    window.cr = {webUIResponse: (id, ok, value) => {
      if (id === 'nexus-test') resolve({ok, value});
    }};
    chrome.send($1, ['nexus-test', ...$2]);
  }))";

class NexusBrowserTest : public InProcessBrowserTest {
 protected:
  void SetUpOnMainThread() override {
    InProcessBrowserTest::SetUpOnMainThread();
    // Host rules can only be added before the test body runs.
    host_resolver()->AddRule("*", "127.0.0.1");
    side_panel()->DisableAnimationsForTesting();
    side_panel()->SetNoDelaysForTesting(true);
  }

  SidePanelUI* side_panel() { return SidePanelUI::From(browser()); }

  // Opens a sidebar module and waits until its page has rendered.
  content::WebContents* OpenPanel(SidePanelEntryId id, const char* element) {
    side_panel()->Show(id);
    // The panel loads its page first and is shown once the page reports it
    // has rendered (showUI).
    EXPECT_TRUE(base::test::RunUntil(
        [&] { return side_panel()->GetWebContentsForTest(id); }));
    content::WebContents* contents = side_panel()->GetWebContentsForTest(id);
    EXPECT_TRUE(content::WaitForLoadStop(contents));
    EXPECT_EQ(contents->GetLastCommittedURL().scheme(), "chrome");
    EXPECT_TRUE(base::test::RunUntil([&] {
      return content::EvalJs(contents,
                             content::JsReplace("!!customElements.get($1) && "
                                                "!!document.querySelector($1)",
                                                element))
          .ExtractBool();
    })) << content::EvalJs(contents, "document.documentElement.outerHTML")
               .ExtractString();
    EXPECT_TRUE(base::test::RunUntil([&] {
      return side_panel()->IsSidePanelEntryShowing(SidePanelEntryKey(id));
    }));
    return contents;
  }

  base::Value Send(content::WebContents* page,
                   const std::string& message,
                   base::ListValue args = {}) {
    return base::Value(
        content::EvalJs(page, content::JsReplace(kSendScript, message,
                                                 base::Value(std::move(args))))
            .ExtractDict()
            .Clone());
  }
};

IN_PROC_BROWSER_TEST_F(NexusBrowserTest, VersionPageNamesNexusOne) {
  ASSERT_TRUE(
      ui_test_utils::NavigateToURL(browser(), GURL("chrome://version")));
  const std::string text =
      content::EvalJs(browser()->tab_strip_model()->GetActiveWebContents(),
                      "document.body.innerText")
          .ExtractString();
  EXPECT_NE(text.find("Nexus One"), std::string::npos);
}

// The new tab's cards open their modules in the side panel.
IN_PROC_BROWSER_TEST_F(NexusBrowserTest, NewTabOpensSidePanelModules) {
  ASSERT_TRUE(
      ui_test_utils::NavigateToURL(browser(), GURL("chrome://nexus-newtab/")));
  content::WebContents* page =
      browser()->tab_strip_model()->GetActiveWebContents();
  base::Value answer =
      Send(page, "openPanel", base::ListValue().Append("collections"));
  EXPECT_EQ(answer.GetDict().FindBool("ok"), true);
  EXPECT_TRUE(base::test::RunUntil([&] {
    return side_panel()->IsSidePanelEntryShowing(
        SidePanelEntryKey(SidePanelEntryId::kNexusCollections));
  }));
  answer = Send(page, "openPanel", base::ListValue().Append("bookmarks"));
  EXPECT_EQ(answer.GetDict().FindBool("ok"), false);
}

IN_PROC_BROWSER_TEST_F(NexusBrowserTest, OmniboxOpensAndShowsNexusPages) {
  ui_test_utils::SendToOmniboxAndSubmit(browser(), "nexus://version");
  content::WebContents* tab =
      browser()->tab_strip_model()->GetActiveWebContents();
  EXPECT_TRUE(content::WaitForLoadStop(tab));
  EXPECT_EQ(tab->GetLastCommittedURL(), GURL("chrome://version/"));
  OmniboxView* omnibox =
      browser()->GetFeatures().location_bar()->GetOmniboxView();
  EXPECT_EQ(omnibox->GetText(), u"nexus://version");
}

IN_PROC_BROWSER_TEST_F(NexusBrowserTest, NewTabOpensNexusPage) {
  ui_test_utils::TabAddedWaiter waiter(browser());
  chrome::ExecuteCommand(browser(), IDC_NEW_TAB);
  content::WebContents* tab = waiter.Wait();
  ASSERT_TRUE(content::WaitForLoadStop(tab));
  // The address bar keeps chrome://newtab/, like upstream's NTP rewrite.
  EXPECT_EQ(tab->GetLastCommittedURL(), GURL("chrome://newtab/"));
  EXPECT_EQ(tab->GetController().GetLastCommittedEntry()->GetURL(),
            GURL("chrome://nexus-newtab/"));
  // The page renders with Design System components registered and its own
  // stylesheet applied (ADR-0042): DOM alone once hid an unstyled page.
  EXPECT_EQ(true,
            content::EvalJs(tab,
                            "customElements.whenDefined('nexus-newtab-app')"
                            ".then(() => document.querySelector("
                            "'nexus-newtab-app').updateComplete)"
                            ".then(() => {"
                            "  const composer = document.querySelector("
                            "      'nexus-newtab-app main.home .composer');"
                            "  return !!composer &&"
                            "      !!customElements.get('nx-button') &&"
                            "      getComputedStyle(composer).borderRadius ==="
                            "          '24px' &&"
                            "      !!document.querySelector('.brand-mark');"
                            "})"));
}

IN_PROC_BROWSER_TEST_F(NexusBrowserTest, BridgeHandsFinishedDownloadsToPages) {
  ASSERT_TRUE(embedded_test_server()->Start());
  ui_test_utils::DownloadURL(
      browser(), embedded_test_server()->GetURL("/downloads/a_zip_file.zip"));
  ASSERT_TRUE(
      ui_test_utils::NavigateToURL(browser(), GURL("chrome://nexus-welcome/")));
  content::WebContents* page =
      browser()->tab_strip_model()->GetActiveWebContents();
  // The page sets up its bridge after the load event (strings first).
  ASSERT_TRUE(base::test::RunUntil([&] {
    return content::EvalJs(page,
                           "!!document.querySelector('nexus-welcome-app')"
                           "?.shadowRoot || !!customElements.get("
                           "'nexus-welcome-app')")
        .ExtractBool();
  }));
  const base::Value listed = Send(page, "listDownloads");
  ASSERT_EQ(listed.GetDict().FindBool("ok"), true) << listed;
  const base::ListValue* downloads = listed.GetDict().FindList("value");
  ASSERT_TRUE(downloads) << listed;
  ASSERT_EQ(downloads->size(), 1u) << listed;
  const base::DictValue& download = (*downloads)[0].GetDict();
  const std::string* name = download.FindString("name");
  const std::string* download_id = download.FindString("id");
  ASSERT_TRUE(name && download_id) << listed;
  EXPECT_EQ(*name, "a_zip_file.zip");

  base::ListValue id;
  id.Append(*download_id);
  const base::Value read = Send(page, "readDownload", std::move(id));
  ASSERT_EQ(read.GetDict().FindBool("ok"), true) << read;
  const std::string* contents = read.GetDict().FindString("value");
  ASSERT_TRUE(contents) << read;
  EXPECT_FALSE(contents->empty());

  base::ListValue unknown;
  unknown.Append("not-a-download");
  EXPECT_EQ(
      Send(page, "readDownload", std::move(unknown)).GetDict().FindBool("ok"),
      false);
}

IN_PROC_BROWSER_TEST_F(NexusBrowserTest, WelcomePageChoosesProfileKind) {
  ASSERT_TRUE(
      ui_test_utils::NavigateToURL(browser(), GURL("chrome://nexus-welcome/")));
  content::WebContents* tab =
      browser()->tab_strip_model()->GetActiveWebContents();
  EXPECT_EQ(true,
            content::EvalJs(
                tab,
                "customElements.whenDefined('nexus-welcome-app')"
                ".then(async () => {"
                "  const app = document.querySelector('nexus-welcome-app');"
                "  while (app.kind === undefined) {"
                "    await new Promise(r => setTimeout(r, 20));"
                "  }"
                "  await app.choose('family');"
                "  return app.kind === 'family';"
                "})"));
  EXPECT_EQ(browser()->GetProfile()->GetPrefs()->GetString(kProfileKindPref),
            "family");

  // "Start browsing" leaves for the new tab page.
  content::TestNavigationObserver navigation(tab);
  EXPECT_TRUE(content::ExecJs(
      tab, "document.querySelector('nexus-welcome-app').start()"));
  navigation.Wait();
  EXPECT_EQ(tab->GetController().GetLastCommittedEntry()->GetURL(),
            GURL("chrome://nexus-newtab/"));
}

// Manifest V3 extensions run, and extensions keep updating from the Chrome
// Web Store (F8: MV3 + CWS per profile).
IN_PROC_BROWSER_TEST_F(NexusBrowserTest, RunsManifestV3ExtensionsFromWebStore) {
  EXPECT_EQ(extension_urls::GetWebstoreUpdateUrl().host(),
            "clients2.google.com");
  EXPECT_EQ(extension_urls::GetWebstoreLaunchURL().host(), "chrome.google.com");

  extensions::TestExtensionDir dir;
  dir.WriteManifest(R"({
    "name": "Nexus MV3 check",
    "version": "1",
    "manifest_version": 3,
    "background": {"service_worker": "worker.js"}
  })");
  dir.WriteFile(FILE_PATH_LITERAL("worker.js"),
                "chrome.test.sendMessage('ready');");
  ExtensionTestMessageListener ready("ready");
  extensions::ChromeTestExtensionLoader loader(browser()->GetProfile());
  scoped_refptr<const extensions::Extension> extension =
      loader.LoadExtension(dir.UnpackedPath());
  ASSERT_TRUE(extension);
  EXPECT_EQ(extension->manifest_version(), 3);
  EXPECT_TRUE(ready.WaitUntilSatisfied());
}

IN_PROC_BROWSER_TEST_F(NexusBrowserTest, SettingsPageShowsNexusSettings) {
  ASSERT_TRUE(ui_test_utils::NavigateToURL(browser(),
                                           GURL("chrome://nexus-settings/")));
  content::WebContents* tab =
      browser()->tab_strip_model()->GetActiveWebContents();
  EXPECT_EQ(true, content::EvalJs(
                      tab,
                      "customElements.whenDefined('nexus-settings-app')"
                      ".then(async () => {"
                      "  while (!document.querySelector("
                      "      'nexus-appearance-section [role=radiogroup]')) {"
                      "    await new Promise(r => setTimeout(r, 20));"
                      "  }"
                      "  return !!document.getElementById('settings-profile');"
                      "})"));
  // Strings came from the browser (loadTimeData), which also sets the page
  // language to the browser UI language (dates and numbers follow it).
  const std::string locale = g_browser_process->GetApplicationLocale();
  EXPECT_EQ(content::EvalJs(tab, "document.documentElement.lang"),
            locale.substr(0, locale.find('-')));
}

IN_PROC_BROWSER_TEST_F(NexusBrowserTest, AppMenuOpensNexusSettings) {
  AppMenuModel menu(BrowserView::GetBrowserViewForBrowser(browser()),
                    browser());
  menu.Init();
  EXPECT_TRUE(menu.GetIndexOfCommandId(IDC_SHOW_NEXUS_SETTINGS).has_value());

  const GURL settings("chrome://nexus-settings/");
  content::TestNavigationObserver observer(settings);
  observer.StartWatchingNewWebContents();
  observer.WatchExistingWebContents();
  ASSERT_TRUE(chrome::ExecuteCommand(browser(), IDC_SHOW_NEXUS_SETTINGS));
  observer.Wait();
  EXPECT_EQ(settings, browser()
                          ->tab_strip_model()
                          ->GetActiveWebContents()
                          ->GetLastCommittedURL());
  // A second request switches to the open page instead of adding a tab.
  const int tabs = browser()->tab_strip_model()->count();
  chrome::ExecuteCommand(browser(), IDC_SHOW_NEXUS_SETTINGS);
  EXPECT_EQ(tabs, browser()->tab_strip_model()->count());
}

// Only the pages that call Nexus services may make network requests; any
// other WebUI renderer that tries is killed by the browser (ADR-0035).
IN_PROC_BROWSER_TEST_F(NexusBrowserTest, OnlyServicePagesMayUseTheNetwork) {
  auto origin = [](std::string_view host) {
    return url::Origin::Create(GURL(base::StrCat({"chrome://", host, "/"})));
  };
  for (const char* host :
       {"nexus-cloud.top-chrome", "nexus-assistant.top-chrome", "nexus-newtab",
        "nexus-settings"}) {
    EXPECT_TRUE(
        ChromeWebUIControllerFactory::IsWebUIAllowedToMakeNetworkRequests(
            origin(host)))
        << host;
  }
  for (const char* host :
       {"nexus-collections.top-chrome", "nexus-notes.top-chrome",
        "nexus-history.top-chrome", "nexus-welcome", "protection-warning",
        "access-blocked"}) {
    EXPECT_FALSE(
        ChromeWebUIControllerFactory::IsWebUIAllowedToMakeNetworkRequests(
            origin(host)))
        << host;
  }
}

// The assistant, Cloud and Collections panels are pinned to the toolbar from
// the first start (ADR-0042).
IN_PROC_BROWSER_TEST_F(NexusBrowserTest, NexusPanelsArePinnedByDefault) {
  const base::ListValue& pinned =
      browser()->GetProfile()->GetPrefs()->GetList(prefs::kPinnedActions);
  for (const actions::ActionId action :
       {kActionSidePanelShowNexusAssistant, kActionSidePanelShowNexusCloud,
        kActionSidePanelShowNexusCollections}) {
    const std::optional<std::string>& name =
        actions::ActionIdMap::ActionIdToString(action);
    ASSERT_TRUE(name.has_value());
    EXPECT_TRUE(std::ranges::contains(pinned, base::Value(*name))) << *name;
  }
}

// The password leak check sends credential hashes to a Google service
// (ADR-0010); it is off until the user enables it.
// ADR-0049: "@nexus <question>" in the address bar asks the Nexus assistant.
IN_PROC_BROWSER_TEST_F(NexusBrowserTest, NexusKeywordAsksTheAssistant) {
  TemplateURLService* service =
      TemplateURLServiceFactory::GetForProfile(browser()->GetProfile());
  search_test_utils::WaitForTemplateURLServiceToLoad(service);
  const TemplateURL* nexus = service->FindStarterPackTemplateURL(
      template_url_starter_pack_data::StarterPackId::kGemini);
  ASSERT_TRUE(nexus);
  EXPECT_EQ(base::ToLowerASCII(nexus->keyword()), u"@nexus");
  EXPECT_EQ(nexus->short_name(), u"Nexus");
  EXPECT_EQ(nexus->url(), "chrome://nexus-newtab/?ask={searchTerms}");
}

IN_PROC_BROWSER_TEST_F(NexusBrowserTest, OmniboxOffersToAskNexus) {
  TemplateURLService* service =
      TemplateURLServiceFactory::GetForProfile(browser()->GetProfile());
  search_test_utils::WaitForTemplateURLServiceToLoad(service);
  LocationBar* location_bar =
      BrowserWindow::FromBrowser(browser())->GetLocationBar();
  std::u16string placeholder;
  std::optional<std::u16string> a11y_placeholder;
  omnibox::ComputePlaceholderText(location_bar, placeholder, a11y_placeholder);
  EXPECT_EQ(placeholder,
            l10n_util::GetStringFUTF16(
                IDS_NEXUS_OMNIBOX_PLACEHOLDER,
                service->GetDefaultSearchProvider()->short_name()));

  AutocompleteController* autocomplete =
      location_bar->GetOmniboxController()->autocomplete_controller();
  autocomplete->Start(AutocompleteInput(
      u"plan a trip to Lisbon", metrics::OmniboxEventProto::OTHER,
      ChromeAutocompleteSchemeClassifier(browser()->GetProfile())));
  ui_test_utils::WaitForAutocompleteDone(browser());
  const AutocompleteResult& result = autocomplete->result();
  const auto ask = std::ranges::find_if(result, [](const AutocompleteMatch& m) {
    return m.destination_url.spec().starts_with("chrome://nexus-newtab/?ask=");
  });
  ASSERT_NE(ask, result.end());
  EXPECT_FALSE(ask->allowed_to_be_default_match);
  EXPECT_NE(ask->destination_url.spec().find("Lisbon"), std::string::npos);

  // Addresses are not questions.
  autocomplete->Start(AutocompleteInput(
      u"example.com", metrics::OmniboxEventProto::OTHER,
      ChromeAutocompleteSchemeClassifier(browser()->GetProfile())));
  ui_test_utils::WaitForAutocompleteDone(browser());
  EXPECT_TRUE(std::ranges::none_of(
      autocomplete->result(), [](const AutocompleteMatch& m) {
        return m.destination_url.SchemeIs("chrome");
      }));
}

IN_PROC_BROWSER_TEST_F(NexusBrowserTest, PasswordLeakCheckIsOffByDefault) {
  PrefService* prefs = browser()->GetProfile()->GetPrefs();
  EXPECT_FALSE(prefs->GetBoolean(
      password_manager::prefs::kPasswordLeakDetectionEnabled));
  EXPECT_TRUE(prefs
                  ->FindPreference(
                      password_manager::prefs::kPasswordLeakDetectionEnabled)
                  ->IsDefaultValue());
}

IN_PROC_BROWSER_TEST_F(NexusBrowserTest, IdentityAndSyncUseNexusServices) {
  const std::string account = BUILDFLAG(NEXUS_ACCOUNT_ORIGIN);
  EXPECT_EQ(GaiaUrls::GetInstance()->oauth2_token_url().spec(),
            account + "/oauth2/v4/token");
  EXPECT_EQ(GaiaUrls::GetInstance()->oauth_user_info_url().spec(),
            account + "/oauth2/v1/userinfo");
  EXPECT_EQ(syncer::GetSyncServiceURL(*base::CommandLine::ForCurrentProcess(),
                                      version_info::Channel::STABLE)
                .spec(),
            BUILDFLAG(NEXUS_SYNC_URL));
  // Browser sign-in (DICE) is allowed only with every OAuth client set.
  EXPECT_TRUE(google_apis::HasOAuthClientConfigured());
  EXPECT_EQ(google_apis::GetOAuth2ClientID(google_apis::CLIENT_MAIN),
            BUILDFLAG(NEXUS_BROWSER_CLIENT_ID));
}

IN_PROC_BROWSER_TEST_F(NexusBrowserTest, OpensEverySidebarModule) {
  OpenPanel(SidePanelEntryId::kNexusAssistant, "nexus-assistant-app");
  OpenPanel(SidePanelEntryId::kNexusCloud, "nexus-cloud-app");
  OpenPanel(SidePanelEntryId::kNexusCollections, "nexus-collections-app");
  OpenPanel(SidePanelEntryId::kNexusHistory, "nexus-history-app");
  content::WebContents* notes =
      OpenPanel(SidePanelEntryId::kNexusNotes, "nexus-collections-app");
  EXPECT_EQ(content::EvalJs(notes,
                            "document.querySelector("
                            "'nexus-collections-app').mode"),
            "notes");
}

// The module bar sits at the window edge on the side panel's side, opens
// modules and follows the Nexus layout settings (ADR-0042).
IN_PROC_BROWSER_TEST_F(NexusBrowserTest, ModuleRailFollowsLayoutSettings) {
  BrowserView* browser_view = BrowserView::GetBrowserViewForBrowser(browser());
  NexusModuleRail* rail = nullptr;
  for (views::View* child : browser_view->children()) {
    if (views::IsViewClass<NexusModuleRail>(child)) {
      rail = views::AsViewClass<NexusModuleRail>(child);
    }
  }
  ASSERT_TRUE(rail);
  views::test::RunScheduledLayout(browser_view);
  EXPECT_TRUE(rail->GetVisible());
  EXPECT_EQ(rail->width(), NexusModuleRail::kWidth);
  EXPECT_EQ(rail->bounds().right(), browser_view->width());

  // The second button opens Cloud.
  auto* cloud = static_cast<views::Button*>(rail->children()[1]);
  views::test::ButtonTestApi(cloud).NotifyClick(
      ui::MouseEvent(ui::EventType::kMousePressed, gfx::Point(), gfx::Point(),
                     ui::EventTimeForNow(), ui::EF_LEFT_MOUSE_BUTTON, 0));
  EXPECT_TRUE(base::test::RunUntil([&] {
    return side_panel()->IsSidePanelEntryShowing(
        SidePanelEntryKey(SidePanelEntryId::kNexusCloud));
  }));

  PrefService* prefs = browser()->GetProfile()->GetPrefs();
  prefs->SetBoolean(prefs::kSidePanelHorizontalAlignment, false);
  views::test::RunScheduledLayout(browser_view);
  EXPECT_EQ(rail->x(), 0);

  prefs->SetBoolean(kRailVisiblePref, false);
  views::test::RunScheduledLayout(browser_view);
  EXPECT_FALSE(rail->GetVisible());
}

IN_PROC_BROWSER_TEST_F(NexusBrowserTest, ToggleCommandShowsAndHidesSidebar) {
  ASSERT_FALSE(side_panel()->IsSidePanelShowing());
  // The assistant command (Ctrl+Shift+.) toggles the sidebar.
  EXPECT_TRUE(
      chrome::ExecuteCommand(browser(), IDC_SHOW_NEXUS_ASSISTANT_SIDE_PANEL));
  EXPECT_TRUE(base::test::RunUntil([&] {
    return side_panel()->IsSidePanelEntryShowing(
        SidePanelEntryKey(SidePanelEntryId::kNexusAssistant));
  }));
  EXPECT_TRUE(
      chrome::ExecuteCommand(browser(), IDC_SHOW_NEXUS_ASSISTANT_SIDE_PANEL));
  EXPECT_TRUE(base::test::RunUntil(
      [&] { return !side_panel()->IsSidePanelShowing(); }));
  // The other modules open directly.
  for (auto [command, id] : {std::pair{IDC_SHOW_NEXUS_CLOUD_SIDE_PANEL,
                                       SidePanelEntryId::kNexusCloud},
                             std::pair{IDC_SHOW_NEXUS_COLLECTIONS_SIDE_PANEL,
                                       SidePanelEntryId::kNexusCollections},
                             std::pair{IDC_SHOW_NEXUS_NOTES_SIDE_PANEL,
                                       SidePanelEntryId::kNexusNotes},
                             std::pair{IDC_SHOW_NEXUS_HISTORY_SIDE_PANEL,
                                       SidePanelEntryId::kNexusHistory}}) {
    EXPECT_TRUE(chrome::ExecuteCommand(browser(), command));
    EXPECT_TRUE(base::test::RunUntil([&] {
      return side_panel()->IsSidePanelEntryShowing(SidePanelEntryKey(id));
    }));
  }
}

IN_PROC_BROWSER_TEST_F(NexusBrowserTest, BridgeReportsServicesAndSignInState) {
  content::WebContents* panel =
      OpenPanel(SidePanelEntryId::kNexusAssistant, "nexus-assistant-app");
  base::Value config = Send(panel, "getServiceConfig");
  ASSERT_TRUE(*config.GetDict().FindBool("ok"));
  const base::DictValue& value = *config.GetDict().FindDict("value");
  EXPECT_EQ(*value.FindString("issuer"), BUILDFLAG(NEXUS_ISSUER));
  EXPECT_EQ(*value.FindString("assistantApi"), BUILDFLAG(NEXUS_ASSISTANT_API));
  EXPECT_EQ(value.FindBool("signedIn"), false);
  EXPECT_EQ(value.FindBool("incognito"), false);
  base::ListValue audience;
  audience.Append("assistant");
  base::Value token = Send(panel, "getAccessToken", std::move(audience));
  EXPECT_FALSE(*token.GetDict().FindBool("ok"));
  EXPECT_EQ(*token.GetDict().FindStringByDottedPath("value.code"),
            "signed_out");
}

IN_PROC_BROWSER_TEST_F(NexusBrowserTest, BridgeReadsTheActiveTabOnRequest) {
  ASSERT_TRUE(embedded_test_server()->Start());
  ASSERT_TRUE(ui_test_utils::NavigateToURL(
      browser(), embedded_test_server()->GetURL("/title2.html")));
  content::WebContents* panel =
      OpenPanel(SidePanelEntryId::kNexusAssistant, "nexus-assistant-app");
  base::Value page = Send(panel, "getActivePageContent");
  ASSERT_TRUE(*page.GetDict().FindBool("ok"));
  EXPECT_EQ(*page.GetDict().FindStringByDottedPath("value.title"),
            "Title Of Awesomeness");
  EXPECT_EQ(*page.GetDict().FindStringByDottedPath("value.url"),
            embedded_test_server()->GetURL("/title2.html").spec());

  ASSERT_TRUE(
      ui_test_utils::NavigateToURL(browser(), GURL("chrome://version")));
  base::Value internal = Send(panel, "getActivePageContent");
  EXPECT_FALSE(*internal.GetDict().FindBool("ok"));
}

IN_PROC_BROWSER_TEST_F(NexusBrowserTest, BridgeReadsOpenTabsInTabOrder) {
  ASSERT_TRUE(embedded_test_server()->Start());
  ASSERT_TRUE(ui_test_utils::NavigateToURL(
      browser(), embedded_test_server()->GetURL("/title2.html")));
  ASSERT_TRUE(ui_test_utils::NavigateToURLWithDisposition(
      browser(), GURL("chrome://version"),
      WindowOpenDisposition::NEW_FOREGROUND_TAB,
      ui_test_utils::BROWSER_TEST_WAIT_FOR_LOAD_STOP));
  ASSERT_TRUE(ui_test_utils::NavigateToURLWithDisposition(
      browser(), embedded_test_server()->GetURL("/title3.html"),
      WindowOpenDisposition::NEW_FOREGROUND_TAB,
      ui_test_utils::BROWSER_TEST_WAIT_FOR_LOAD_STOP));
  content::WebContents* panel =
      OpenPanel(SidePanelEntryId::kNexusAssistant, "nexus-assistant-app");
  base::Value tabs = Send(panel, "getOpenTabsContent");
  ASSERT_TRUE(*tabs.GetDict().FindBool("ok"));
  const base::ListValue& pages = *tabs.GetDict().FindList("value");
  ASSERT_EQ(pages.size(), 2u);
  EXPECT_EQ(*pages[0].GetDict().FindString("title"), "Title Of Awesomeness");
  EXPECT_EQ(*pages[1].GetDict().FindString("url"),
            embedded_test_server()->GetURL("/title3.html").spec());
  EXPECT_FALSE(pages[1].GetDict().FindString("text")->empty());
}

IN_PROC_BROWSER_TEST_F(NexusBrowserTest, CollectionsPersistInProfile) {
  content::WebContents* panel =
      OpenPanel(SidePanelEntryId::kNexusCollections, "nexus-collections-app");
  base::ListValue name;
  name.Append("Travel");
  base::Value created = Send(panel, "createCollection", std::move(name));
  ASSERT_TRUE(*created.GetDict().FindBool("ok"));
  const base::ListValue& stored =
      browser()->GetProfile()->GetPrefs()->GetList(kCollectionsPref);
  ASSERT_EQ(stored.size(), 1u);
  EXPECT_EQ(*stored[0].GetDict().FindString("name"), "Travel");
  base::ListValue url;
  url.Append("javascript:alert(1)");
  EXPECT_FALSE(
      *Send(panel, "openUrl", std::move(url)).GetDict().FindBool("ok"));
}

// The sidebar also carries the upstream Bookmarks module (PRD: assistant,
// Bookmarks, History, Collections, Notes, Cloud).
IN_PROC_BROWSER_TEST_F(NexusBrowserTest, SidebarOffersBookmarks) {
  side_panel()->Show(SidePanelEntryId::kBookmarks);
  EXPECT_TRUE(base::test::RunUntil([&] {
    return side_panel()->IsSidePanelEntryShowing(
        SidePanelEntryKey(SidePanelEntryId::kBookmarks));
  }));
}

class NexusProtectionBrowserTest : public NexusBrowserTest {
 protected:
  content::WebContents* tab() {
    return browser()->tab_strip_model()->GetActiveWebContents();
  }

  // Starts a navigation and waits until the tab shows the warning page.
  void NavigateToWarning(const GURL& blocked) {
    tab()->GetController().LoadURL(blocked, content::Referrer(),
                                   ui::PAGE_TRANSITION_TYPED, std::string());
    ASSERT_TRUE(base::test::RunUntil([&] {
      return tab()->GetLastCommittedURL().host() ==
                 kNexusProtectionWarningHost &&
             !tab()->IsLoading();
    }));
    // The page renders after its strings load; its card is the sign.
    ASSERT_TRUE(base::test::RunUntil([&] {
      return content::EvalJs(tab(),
                             "!!document.querySelector("
                             "'nexus-protection-warning-app h1')")
          .ExtractBool();
    }));
  }

  void CallWarning(const std::string& method) {
    ASSERT_TRUE(content::ExecJs(
        tab(), base::StrCat({"document.querySelector("
                             "'nexus-protection-warning-app').",
                             method, "()"})));
  }
};

// Hosts on the open threat lists are replaced with the Nexus warning page
// (a WebUI page) until the user turns protection off (ADR-0044).
IN_PROC_BROWSER_TEST_F(NexusProtectionBrowserTest, WarningReplacesListedHosts) {
  ASSERT_TRUE(embedded_test_server()->Start());
  NexusProtectionService::Get().SetListForTesting("# test\nphish.example\n");

  const GURL blocked =
      embedded_test_server()->GetURL("login.phish.example", "/title2.html");
  NavigateToWarning(blocked);
  std::string shown;
  ASSERT_TRUE(
      net::GetValueForKeyInQuery(tab()->GetLastCommittedURL(), "url", &shown));
  EXPECT_EQ(shown, blocked.spec());
  EXPECT_EQ(
      content::EvalJs(tab(),
                      "document.querySelector("
                      "'nexus-protection-warning-app h1').textContent")
          .ExtractString(),
      l10n_util::GetStringUTF8(IDS_NEXUS_PROTECTION_BLOCKED_TITLE));

  EXPECT_TRUE(content::NavigateToURL(
      tab(), embedded_test_server()->GetURL("bank.example", "/title2.html")));

  browser()->GetProfile()->GetPrefs()->SetBoolean(kProtectionEnabledPref,
                                                  false);
  EXPECT_TRUE(content::NavigateToURL(tab(), blocked));
  NexusProtectionService::Get().SetListForTesting("");
}

// "Go back" returns to the page the user came from.
IN_PROC_BROWSER_TEST_F(NexusProtectionBrowserTest, WarningGoesBack) {
  ASSERT_TRUE(embedded_test_server()->Start());
  NexusProtectionService::Get().SetListForTesting("phish.example\n");
  const GURL safe = embedded_test_server()->GetURL("bank.example", "/title2.html");
  ASSERT_TRUE(content::NavigateToURL(tab(), safe));

  NavigateToWarning(
      embedded_test_server()->GetURL("phish.example", "/title2.html"));
  CallWarning("leave");
  EXPECT_TRUE(base::test::RunUntil(
      [&] { return tab()->GetLastCommittedURL() == safe; }));
  NexusProtectionService::Get().SetListForTesting("");
}

// "Continue anyway" opens the site and keeps the exception for its host until
// the browser closes.
IN_PROC_BROWSER_TEST_F(NexusProtectionBrowserTest, WarningProceedsOnRequest) {
  ASSERT_TRUE(embedded_test_server()->Start());
  NexusProtectionService::Get().SetListForTesting("phish.example\n");
  const GURL blocked =
      embedded_test_server()->GetURL("phish.example", "/title2.html");

  NavigateToWarning(blocked);
  CallWarning("proceed");
  EXPECT_TRUE(base::test::RunUntil(
      [&] { return tab()->GetLastCommittedURL() == blocked; }));
  EXPECT_TRUE(NexusProtectionService::Get().IsAllowed(browser()->profile(),
                                                      "phish.example"));
  // The exception belongs to the profile that chose it, not to the browser.
  EXPECT_FALSE(NexusProtectionService::Get().IsAllowed(
      browser()->profile()->GetPrimaryOTRProfile(/*create_if_needed=*/true),
      "phish.example"));

  EXPECT_TRUE(content::NavigateToURL(tab(), blocked));
  NexusProtectionService::Get().SetListForTesting("");
}

// A Nexus OIDC provider and API for the account tests: codes become tokens,
// refresh tokens rotate, and the API answers without CORS headers like the
// real one (a native-client API).
class NexusAccountBrowserTest : public NexusBrowserTest {
 protected:
  // The issuer also serves Nexus One Account under /facade, the identity stack
  // of Chromium Sync; its Gaia configuration is read at startup.
  void SetUpCommandLine(base::CommandLine* command_line) override {
    NexusBrowserTest::SetUpCommandLine(command_line);
    issuer_.RegisterRequestHandler(base::BindRepeating(
        &NexusAccountBrowserTest::Handle, base::Unretained(this)));
    ASSERT_TRUE(issuer_.InitializeAndListen());
    command_line->AppendSwitchASCII(kIssuerSwitch, Issuer());
    command_line->AppendSwitchASCII(kAccountOriginSwitch,
                                    base::StrCat({Issuer(), "/facade"}));
  }

  void SetUpOnMainThread() override {
    NexusBrowserTest::SetUpOnMainThread();
    issuer_.StartAcceptingConnections();
  }

  std::string Issuer() {
    std::string origin = issuer_.base_url().spec();
    origin.pop_back();
    return origin;
  }

  std::unique_ptr<net::test_server::HttpResponse> Handle(
      const net::test_server::HttpRequest& request) {
    auto response = std::make_unique<net::test_server::BasicHttpResponse>();
    response->set_content_type("application/json");
    if (request.relative_url == "/oauth/token") {
      token_bodies_.push_back(request.content);
      if (fail_refresh_ && request.content.find("grant_type=refresh_token") !=
                               std::string::npos) {
        response->set_code(net::HTTP_SERVICE_UNAVAILABLE);
        return response;
      }
      if (refuse_refresh_ && request.content.find("grant_type=refresh_token") !=
                                 std::string::npos) {
        response->set_code(net::HTTP_BAD_REQUEST);
        response->set_content(R"({"error":"invalid_grant"})");
        return response;
      }
      const std::string n = base::NumberToString(token_bodies_.size());
      std::string claims;
      base::Base64UrlEncode(
          base::StrCat({R"({"sub":"u-1","email":"ala@example.com",)",
                        R"("name":"Ala","nonce":")", nonce_, "\"}"}),
          base::Base64UrlEncodePolicy::OMIT_PADDING, &claims);
      response->set_content(base::StrCat(
          {R"({"access_token":"at-)", n,
           R"(","token_type":"Bearer","expires_in":900,"refresh_token":"rt-)",
           n, R"(","id_token":"e30.)", claims, R"(.sig"})"}));
      return response;
    }
    if (request.relative_url == "/facade/oauth2/v4/token") {
      facade_bodies_.push_back(request.content);
      if (refuse_facade_) {
        response->set_code(net::HTTP_SERVICE_UNAVAILABLE);
        return response;
      }
      std::string claims;
      base::Base64UrlEncode(R"({"sub":"acc-1","email":"ala@example.com"})",
                            base::Base64UrlEncodePolicy::OMIT_PADDING, &claims);
      response->set_content(base::StrCat(
          {R"({"access_token":"fa-1","token_type":"Bearer","expires_in":600,)",
           R"("refresh_token":"frt-1","id_token":"e30.)", claims,
           R"(.sig"})"}));
      return response;
    }
    if (request.relative_url == "/api/nexus-one/zasady-profilu") {
      policy_auth_ = request.headers.contains("Authorization")
                         ? request.headers.at("Authorization")
                         : "";
      response->set_content(policy_answer_);
      return response;
    }
    if (request.relative_url == "/api/ping") {
      api_auth_ = request.headers.contains("Authorization")
                      ? request.headers.at("Authorization")
                      : "";
      response->set_content(R"({"ok":true})");
      return response;
    }
    // Authorize and callback pages.
    response->set_content_type("text/html");
    response->set_content("<title>Nexus</title>");
    return response;
  }

  std::optional<std::string> Token(const char* resource,
                                   const std::string& rejected = "") {
    base::test::TestFuture<std::optional<std::string>> token;
    NexusAccountService::Get(browser()->GetProfile())
        .GetAccessToken(resource, rejected, token.GetCallback());
    return token.Get();
  }

  net::EmbeddedTestServer issuer_;
  std::vector<std::string> token_bodies_;
  std::vector<std::string> facade_bodies_;
  bool refuse_facade_ = false;
  bool fail_refresh_ = false;
  bool refuse_refresh_ = false;
  // Nonce of the last authorize request; the id_token of the token endpoint
  // echoes it, as the real provider does. Set before the callback is opened.
  std::string nonce_;
  std::string api_auth_;
  std::string policy_auth_;
  std::string policy_answer_ =
      R"({"kind":"personal","organization":null,"policies":{}})";
};

IN_PROC_BROWSER_TEST_F(NexusAccountBrowserTest, SignsInWithTheNexusAccount) {
  NexusAccountService& account =
      NexusAccountService::Get(browser()->GetProfile());
  ASSERT_FALSE(account.IsSignedIn());
  EXPECT_EQ(Token(kNexusApiResource), std::nullopt);

  StartNexusSignIn(browser());
  content::WebContents* tab =
      browser()->tab_strip_model()->GetActiveWebContents();
  ASSERT_TRUE(content::WaitForLoadStop(tab));
  const GURL authorize = tab->GetLastCommittedURL();
  EXPECT_EQ(authorize.path(), "/oauth/authorize");
  std::string state;
  ASSERT_TRUE(net::GetValueForKeyInQuery(authorize, "state", &state));
  ASSERT_TRUE(net::GetValueForKeyInQuery(authorize, "nonce", &nonce_));
  std::string client;
  ASSERT_TRUE(net::GetValueForKeyInQuery(authorize, "client_id", &client));
  EXPECT_EQ(client, kNexusClientId);

  // A callback with a foreign state is not ours.
  ASSERT_TRUE(ui_test_utils::NavigateToURL(
      browser(),
      GURL(base::StrCat(
          {Issuer(), "/oauth/nexus-one/callback?code=x&state=no"}))));
  EXPECT_TRUE(token_bodies_.empty());
  ASSERT_TRUE(ui_test_utils::NavigateToURL(
      browser(),
      GURL(base::StrCat(
          {Issuer(), "/oauth/nexus-one/callback?code=c-1&state=", state}))));
  ASSERT_TRUE(base::test::RunUntil([&] { return account.IsSignedIn(); }));
  EXPECT_EQ(account.Email(), "ala@example.com");
  // One sign-in: Chromium Sync gets the account from Nexus One Account.
  signin::IdentityManager* identity =
      IdentityManagerFactory::GetForProfile(browser()->GetProfile());
  ASSERT_TRUE(base::test::RunUntil([&] {
    return identity->HasPrimaryAccount(signin::ConsentLevel::kSync);
  }));
  EXPECT_EQ(identity->GetPrimaryAccountInfo(signin::ConsentLevel::kSync).email,
            "ala@example.com");
  ASSERT_EQ(facade_bodies_.size(), 1u);
  EXPECT_NE(facade_bodies_[0].find("grant_type=urn%3Aietf%3Aparams%3Aoauth%"
                                   "3Agrant-type%3Atoken-exchange"),
            std::string::npos);
  EXPECT_NE(facade_bodies_[0].find("subject_token=at-1"), std::string::npos);
  EXPECT_EQ(account.Name(), "Ala");
  ASSERT_EQ(token_bodies_.size(), 1u);
  EXPECT_NE(token_bodies_[0].find("grant_type=authorization_code&code=c-1"),
            std::string::npos);
  EXPECT_NE(token_bodies_[0].find("code_verifier="), std::string::npos);

  // The exchanged token serves the Nexus API until a service refuses it.
  EXPECT_EQ(Token(kNexusApiResource), "at-1");
  EXPECT_EQ(Token(kNexusApiResource, "other"), "at-1");
  EXPECT_EQ(token_bodies_.size(), 1u);
  EXPECT_EQ(Token(kNexusApiResource, "at-1"), "at-2");
  EXPECT_NE(token_bodies_[1].find("refresh_token=rt-1"), std::string::npos);
  EXPECT_NE(token_bodies_[1].find("resource=nexus-api"), std::string::npos);
  // Each resource has its own token; the rotated refresh token is used.
  EXPECT_EQ(Token(kNexusSyncResource), "at-3");
  EXPECT_NE(token_bodies_[2].find("refresh_token=rt-2"), std::string::npos);

  // A server error keeps the account and its refresh token.
  fail_refresh_ = true;
  EXPECT_EQ(Token(kNexusApiResource, "at-2"), std::nullopt);
  EXPECT_TRUE(account.IsSignedIn());
  EXPECT_TRUE(identity->HasPrimaryAccount(signin::ConsentLevel::kSignin));
  fail_refresh_ = false;

  // A refused refresh token signs the account out.
  refuse_refresh_ = true;
  EXPECT_EQ(Token(kNexusApiResource, "at-2"), std::nullopt);
  EXPECT_FALSE(account.IsSignedIn());
  EXPECT_FALSE(identity->HasPrimaryAccount(signin::ConsentLevel::kSignin));
  EXPECT_EQ(account.Email(), "");
}

// ADR-0048: the account's profile policies become Chromium policies.
IN_PROC_BROWSER_TEST_F(NexusAccountBrowserTest, AppliesProfilePolicies) {
  Profile* profile = browser()->GetProfile();
  PrefService* prefs = profile->GetPrefs();
  policy_answer_ =
      R"({"kind":"business","organization":{"id":"o-1","name":"Danaco"},)"
      R"("policies":{"IncognitoModeAvailability":1}})";
  NexusAccountService& account = NexusAccountService::Get(profile);
  StartNexusSignIn(browser());
  content::WebContents* tab =
      browser()->tab_strip_model()->GetActiveWebContents();
  ASSERT_TRUE(content::WaitForLoadStop(tab));
  std::string state;
  ASSERT_TRUE(
      net::GetValueForKeyInQuery(tab->GetLastCommittedURL(), "state", &state));
  ASSERT_TRUE(
      net::GetValueForKeyInQuery(tab->GetLastCommittedURL(), "nonce", &nonce_));
  ASSERT_TRUE(ui_test_utils::NavigateToURL(
      browser(),
      GURL(base::StrCat(
          {Issuer(), "/oauth/nexus-one/callback?code=c-1&state=", state}))));

  const auto incognito_policy = [&]() -> const base::Value* {
    return profile->GetProfilePolicyConnector()
        ->policy_service()
        ->GetPolicies(policy::PolicyNamespace(policy::POLICY_DOMAIN_CHROME, ""))
        .GetValue(policy::key::kIncognitoModeAvailability,
                  base::Value::Type::INTEGER);
  };
  ASSERT_TRUE(base::test::RunUntil([&] { return incognito_policy(); }));
  EXPECT_EQ(*incognito_policy(), base::Value(1));
  EXPECT_EQ(policy_auth_, "Bearer at-1");
  EXPECT_EQ(prefs->GetString(kProfileOrganizationPref), "Danaco");
  EXPECT_EQ(ReadProfileKind(*prefs), ProfileKind::kBusiness);

  // Released by the organisation: the policies go, the kind returns.
  policy_answer_ = R"({"kind":"personal","organization":null,"policies":{}})";
  account.RefreshProfilePolicy();
  ASSERT_TRUE(base::test::RunUntil([&] { return !incognito_policy(); }));
  EXPECT_EQ(prefs->GetString(kProfileOrganizationPref), "");
  EXPECT_EQ(ReadProfileKind(*prefs), ProfileKind::kPersonal);

  // An unmanaged answer leaves a kind set by the parent panel alone.
  prefs->SetString(kProfileKindPref, "family");
  policy_auth_.clear();
  account.RefreshProfilePolicy();
  ASSERT_TRUE(base::test::RunUntil([&] { return !policy_auth_.empty(); }));
  // The answer is handled on the UI thread after the request arrives.
  base::RunLoop().RunUntilIdle();
  EXPECT_EQ(ReadProfileKind(*prefs), ProfileKind::kFamily);
}

IN_PROC_BROWSER_TEST_F(NexusAccountBrowserTest,
                       ConnectsSyncOfAnAccountSignedInWithoutIt) {
  // Nexus One Account is down at sign-in (or the sign-in is older than the
  // single sign-in): the Nexus account works, Chromium has no account.
  refuse_facade_ = true;
  NexusAccountService& account =
      NexusAccountService::Get(browser()->GetProfile());
  StartNexusSignIn(browser());
  content::WebContents* tab =
      browser()->tab_strip_model()->GetActiveWebContents();
  ASSERT_TRUE(content::WaitForLoadStop(tab));
  std::string state;
  ASSERT_TRUE(
      net::GetValueForKeyInQuery(tab->GetLastCommittedURL(), "state", &state));
  ASSERT_TRUE(
      net::GetValueForKeyInQuery(tab->GetLastCommittedURL(), "nonce", &nonce_));
  ASSERT_TRUE(ui_test_utils::NavigateToURL(
      browser(),
      GURL(base::StrCat(
          {Issuer(), "/oauth/nexus-one/callback?code=c-1&state=", state}))));
  ASSERT_TRUE(base::test::RunUntil([&] { return facade_bodies_.size() == 1; }));
  signin::IdentityManager* identity =
      IdentityManagerFactory::GetForProfile(browser()->GetProfile());
  EXPECT_TRUE(account.IsSignedIn());
  EXPECT_FALSE(identity->HasPrimaryAccount(signin::ConsentLevel::kSignin));

  refuse_facade_ = false;
  account.EnsureSyncConnected();
  ASSERT_TRUE(base::test::RunUntil([&] {
    return identity->HasPrimaryAccount(signin::ConsentLevel::kSync);
  }));
  // The ID token came with a refresh for nexus-one-sync.
  EXPECT_NE(token_bodies_.back().find("resource=nexus-one-sync"),
            std::string::npos);
  EXPECT_NE(facade_bodies_.back().find("subject_token=at-2"),
            std::string::npos);
  // Nothing more to do once Chromium has the account.
  const size_t refreshes = token_bodies_.size();
  account.EnsureSyncConnected();
  EXPECT_EQ(token_bodies_.size(), refreshes);
}

IN_PROC_BROWSER_TEST_F(NexusAccountBrowserTest,
                       ChromiumSignInOpensTheNexusSignIn) {
  // The avatar menu and "Turn on sync" open the facade's authorize page.
  ASSERT_TRUE(ui_test_utils::NavigateToURL(
      browser(),
      GURL(base::StrCat({Issuer(), "/facade/oauth2/authorize?client_id=x"}))));
  content::WebContents* tab =
      browser()->tab_strip_model()->GetActiveWebContents();
  ASSERT_TRUE(base::test::RunUntil(
      [&] { return tab->GetLastCommittedURL().path() == "/oauth/authorize"; }));
  std::string client;
  ASSERT_TRUE(net::GetValueForKeyInQuery(tab->GetLastCommittedURL(),
                                         "client_id", &client));
  EXPECT_EQ(client, kNexusClientId);
}

IN_PROC_BROWSER_TEST_F(NexusAccountBrowserTest,
                       NexusPagesReachTheNexusApiWithoutCors) {
  ASSERT_TRUE(
      ui_test_utils::NavigateToURL(browser(), GURL("chrome://nexus-newtab/")));
  content::WebContents* tab =
      browser()->tab_strip_model()->GetActiveWebContents();
  // An Authorization header would need a preflight the Nexus API does not
  // answer; the browser's CORS access list lets the page through.
  EXPECT_EQ(content::EvalJs(
                tab, content::JsReplace(
                         "fetch($1 + '/api/ping', {method: 'POST', headers: "
                         "{authorization: 'Bearer t', 'content-type': "
                         "'application/json'}, body: '{}'}).then(r => r.json())"
                         ".then(j => j.ok)",
                         Issuer())),
            true);
  EXPECT_EQ(api_auth_, "Bearer t");
}

// The clock the hours of access are read from: Monday 12 October 2026 in the
// time zone of the machine.
base::Time g_access_now;
base::Time AccessNow() {
  return g_access_now;
}

// ADR-0060: a child's profile opens pages only in the hours the parent set.
class NexusAccessWindowBrowserTest : public NexusBrowserTest {
 protected:
  content::WebContents* tab() {
    return browser()->tab_strip_model()->GetActiveWebContents();
  }

  void SetClock(int hour, int minute) {
    base::Time::Exploded exploded = {};
    exploded.year = 2026;
    exploded.month = 10;
    exploded.day_of_month = 12;
    exploded.day_of_week = 1;
    exploded.hour = hour;
    exploded.minute = minute;
    ASSERT_TRUE(base::Time::FromLocalExploded(exploded, &g_access_now));
  }

  void ApplyAnswer(const char* answer) {
    ProfilePolicyProvider* provider =
        ProfilePolicyProvider::ForProfile(browser()->GetProfile()->GetPath());
    ASSERT_TRUE(provider);
    std::optional<ProfilePolicy> policy =
        ParseProfilePolicy(*base::JSONReader::Read(answer));
    ASSERT_TRUE(policy);
    provider->Apply(*policy);
  }

  // The next opening that the page of the blocked hours carries.
  base::Time NextOpening() {
    std::string next;
    int64_t milliseconds = 0;
    EXPECT_TRUE(net::GetValueForKeyInQuery(tab()->GetLastCommittedURL(),
                                           "next", &next));
    EXPECT_TRUE(base::StringToInt64(next, &milliseconds));
    return base::Time::FromMillisecondsSinceUnixEpoch(milliseconds);
  }

  // Starts a navigation to `url` and waits until the tab shows the page of
  // the blocked hours.
  void NavigateToBlockedPage(const GURL& url) {
    tab()->GetController().LoadURL(url, content::Referrer(),
                                   ui::PAGE_TRANSITION_TYPED, std::string());
    ASSERT_TRUE(base::test::RunUntil([&] {
      return tab()->GetLastCommittedURL().host() == kNexusAccessBlockedHost &&
             !tab()->IsLoading();
    }));
  }
};

constexpr char kWeekdayAfternoons[] =
    R"({"kind":"family","organization":null,"policies":{},
        "access_windows":[
          {"days":[1,2,3,4,5],"from":"15:00","to":"20:00"}]})";

IN_PROC_BROWSER_TEST_F(NexusAccessWindowBrowserTest,
                       BlocksNavigationsOutOfHours) {
  ASSERT_TRUE(embedded_test_server()->Start());
  base::subtle::ScopedTimeClockOverrides clock(&AccessNow, nullptr, nullptr);
  const GURL page =
      embedded_test_server()->GetURL("school.example", "/title2.html");

  // Monday 16:00 is inside the hours.
  ASSERT_NO_FATAL_FAILURE(SetClock(16, 0));
  ASSERT_NO_FATAL_FAILURE(ApplyAnswer(kWeekdayAfternoons));
  EXPECT_TRUE(content::NavigateToURL(tab(), page));

  // Monday 10:00 is not: the tab shows the page of the blocked hours, which
  // carries the next opening (Monday 15:00).
  ASSERT_NO_FATAL_FAILURE(SetClock(10, 0));
  ASSERT_NO_FATAL_FAILURE(NavigateToBlockedPage(page));
  base::Time::Exploded opening = {};
  NextOpening().LocalExplode(&opening);
  EXPECT_EQ(opening.day_of_month, 12);
  EXPECT_EQ(opening.hour, 15);
  EXPECT_EQ(opening.minute, 0);

  // The Nexus pages stay reachable.
  EXPECT_TRUE(content::NavigateToURL(tab(), GURL("chrome://nexus-newtab/")));

  // The parent removes the hours: the next answer has none.
  ASSERT_NO_FATAL_FAILURE(ApplyAnswer(
      R"({"kind":"family","organization":null,"policies":{}})"));
  EXPECT_TRUE(content::NavigateToURL(tab(), page));
}

// A redirect is checked too: the address the page redirects to is blocked
// out of hours as well, and after the last window of the day the next opening
// is the next day's.
IN_PROC_BROWSER_TEST_F(NexusAccessWindowBrowserTest,
                       BlocksARedirectAfterTheLastWindowOfTheDay) {
  ASSERT_TRUE(embedded_test_server()->Start());
  base::subtle::ScopedTimeClockOverrides clock(&AccessNow, nullptr, nullptr);
  ASSERT_NO_FATAL_FAILURE(SetClock(21, 0));
  ASSERT_NO_FATAL_FAILURE(ApplyAnswer(kWeekdayAfternoons));
  ASSERT_NO_FATAL_FAILURE(NavigateToBlockedPage(embedded_test_server()->GetURL(
      "school.example", "/server-redirect?/title2.html")));
  base::Time::Exploded opening = {};
  NextOpening().LocalExplode(&opening);
  EXPECT_EQ(opening.day_of_month, 13);
  EXPECT_EQ(opening.hour, 15);
}

}  // namespace
}  // namespace nexus
