// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl

#include "nexus/browser/ui/webui/nexus_bridge_handler.h"

#include <string>
#include <utility>

#include "base/base64.h"
#include "base/functional/bind.h"
#include "base/i18n/time_formatting.h"
#include "base/strings/string_util.h"
#include "base/strings/utf_string_conversions.h"
#include "components/prefs/pref_service.h"
#include "nexus/browser/collections/collections_store.h"
#include "nexus/browser/profiles/profile_kind.h"
#include "nexus/browser/protection/protection_prefs.h"
#include "nexus/browser/ui/color/nexus_theme_prefs.h"
#include "nexus/browser/ui/layout/nexus_layout_prefs.h"
#include "nexus/browser/workspaces/workspaces_store.h"

namespace nexus {

namespace {

// Services a page may request a token for, and the OAuth scope of each
// (ADR-0019: the scope selects the token audience).
std::optional<std::string> ScopeForAudience(std::string_view audience) {
  if (audience == "assistant") {
    return "nexus.assistant";
  }
  if (audience == "cloud") {
    return "nexus.cloud";
  }
  return std::nullopt;
}

const std::string* StringArg(const base::ListValue& args, size_t index) {
  return args.size() > index ? args[index].GetIfString() : nullptr;
}

}  // namespace

NexusBridgeHandler::NexusBridgeHandler(
    std::unique_ptr<NexusBridgeDelegate> delegate,
    base::DictValue service_config,
    NexusBridgeScope scope)
    : delegate_(std::move(delegate)),
      service_config_(std::move(service_config)),
      scope_(scope) {}

NexusBridgeHandler::~NexusBridgeHandler() = default;

void NexusBridgeHandler::Dispatch(Handler method, const base::ListValue& args) {
  // Messages without a callback id cannot be answered; they only come from a
  // misbehaving renderer and are dropped.
  if (args.empty() || !args[0].is_string()) {
    return;
  }
  (this->*method)(args);
}

void NexusBridgeHandler::RegisterMessages() {
  const auto add = [this](const char* name, Handler method) {
    web_ui()->RegisterMessageCallback(
        name, base::BindRepeating(&NexusBridgeHandler::Dispatch,
                                  base::Unretained(this), method));
  };
  if (scope_ == NexusBridgeScope::kThemeOnly) {
    add("getDarkVariant", &NexusBridgeHandler::HandleGetDarkVariant);
    return;
  }
  add("getServiceConfig", &NexusBridgeHandler::HandleGetServiceConfig);
  add("getAccessToken", &NexusBridgeHandler::HandleGetAccessToken);
  add("getActivePageContent", &NexusBridgeHandler::HandleGetActivePageContent);
  add("getActivePageFile", &NexusBridgeHandler::HandleGetActivePageFile);
  add("getOpenTabsContent", &NexusBridgeHandler::HandleGetOpenTabsContent);
  add("openUrl", &NexusBridgeHandler::HandleOpenUrl);
  add("startSignIn", &NexusBridgeHandler::HandleStartSignIn);
  add("signOut", &NexusBridgeHandler::HandleSignOut);
  add("getDarkVariant", &NexusBridgeHandler::HandleGetDarkVariant);
  add("setDarkVariant", &NexusBridgeHandler::HandleSetDarkVariant);
  add("getLayout", &NexusBridgeHandler::HandleGetLayout);
  add("getProtection", &NexusBridgeHandler::HandleGetProtection);
  add("setProtection", &NexusBridgeHandler::HandleSetProtection);
  add("setGoogleSafeBrowsing",
      &NexusBridgeHandler::HandleSetGoogleSafeBrowsing);
  add("setLayout", &NexusBridgeHandler::HandleSetLayout);
  add("getDefaultBrowser", &NexusBridgeHandler::HandleGetDefaultBrowser);
  add("makeDefaultBrowser", &NexusBridgeHandler::HandleMakeDefaultBrowser);
  add("listDownloads", &NexusBridgeHandler::HandleListDownloads);
  add("readDownload", &NexusBridgeHandler::HandleReadDownload);
  add("getProfileKind", &NexusBridgeHandler::HandleGetProfileKind);
  add("getSyncStatus", &NexusBridgeHandler::HandleGetSyncStatus);
  add("openPanel", &NexusBridgeHandler::HandleOpenPanel);
  add("listShortcuts", &NexusBridgeHandler::HandleListShortcuts);
  add("addShortcut", &NexusBridgeHandler::HandleAddShortcut);
  add("removeShortcut", &NexusBridgeHandler::HandleRemoveShortcut);
  add("setProfileKind", &NexusBridgeHandler::HandleSetProfileKind);
  add("listCollections", &NexusBridgeHandler::HandleListCollections);
  add("createCollection", &NexusBridgeHandler::HandleCreateCollection);
  add("addToCollection", &NexusBridgeHandler::HandleAddToCollection);
  add("removeFromCollection", &NexusBridgeHandler::HandleRemoveFromCollection);
  add("deleteCollection", &NexusBridgeHandler::HandleDeleteCollection);
  add("topSites", &NexusBridgeHandler::HandleTopSites);
  add("search", &NexusBridgeHandler::HandleSearch);
  add("queryHistory", &NexusBridgeHandler::HandleQueryHistory);
  add("deleteHistoryUrl", &NexusBridgeHandler::HandleDeleteHistoryUrl);
  add("listWorkspaces", &NexusBridgeHandler::HandleListWorkspaces);
  add("saveWorkspace", &NexusBridgeHandler::HandleSaveWorkspace);
  add("importWorkspace", &NexusBridgeHandler::HandleImportWorkspace);
  add("openWorkspace", &NexusBridgeHandler::HandleOpenWorkspace);
  add("renameWorkspace", &NexusBridgeHandler::HandleRenameWorkspace);
  add("deleteWorkspace", &NexusBridgeHandler::HandleDeleteWorkspace);
}

void NexusBridgeHandler::OnJavascriptAllowed() {
  account_subscription_ = delegate_->OnAccountChanged(base::BindRepeating(
      &NexusBridgeHandler::OnAccountChanged, weak_factory_.GetWeakPtr()));
}

void NexusBridgeHandler::OnJavascriptDisallowed() {
  account_subscription_ = {};
}

void NexusBridgeHandler::OnAccountChanged() {
  FireWebUIListener("account-changed");
}

void NexusBridgeHandler::Resolve(const base::Value& callback_id,
                                 base::Value result) {
  AllowJavascript();
  ResolveJavascriptCallback(callback_id, result);
}

void NexusBridgeHandler::Reject(const base::Value& callback_id,
                                std::string_view code,
                                std::string_view message) {
  AllowJavascript();
  base::DictValue error;
  error.Set("code", code);
  error.Set("message", message);
  RejectJavascriptCallback(callback_id, base::Value(std::move(error)));
}

void NexusBridgeHandler::ResolveCollection(
    const base::Value& callback_id,
    std::optional<base::DictValue> collection) {
  if (!collection) {
    Reject(callback_id, "invalid_request", "The collection was not changed");
    return;
  }
  Resolve(callback_id, base::Value(std::move(*collection)));
}

void NexusBridgeHandler::HandleGetServiceConfig(const base::ListValue& args) {
  base::DictValue config = service_config_.Clone();
  config.Set("signedIn", delegate_->IsSignedIn());
  config.Set("accountEmail", delegate_->AccountEmail());
  // Set by the Nexus account's profile policies (ADR-0048).
  config.Set("organization",
             delegate_->Prefs().GetString(kProfileOrganizationPref));
  Resolve(args[0], base::Value(std::move(config)));
}

void NexusBridgeHandler::HandleGetAccessToken(const base::ListValue& args) {
  const std::string* audience = StringArg(args, 1);
  std::optional<std::string> scope =
      audience ? ScopeForAudience(*audience) : std::nullopt;
  if (!scope) {
    Reject(args[0], "invalid_request", "Unknown service");
    return;
  }
  const std::string* rejected = StringArg(args, 2);
  delegate_->GetAccessToken(
      *scope, rejected ? *rejected : std::string(),
      base::BindOnce(&NexusBridgeHandler::OnAccessToken,
                     weak_factory_.GetWeakPtr(), args[0].Clone()));
}

void NexusBridgeHandler::OnAccessToken(base::Value callback_id,
                                       std::optional<std::string> token) {
  if (!token) {
    Reject(callback_id, "signed_out", "Sign in to your Nexus account");
    return;
  }
  Resolve(callback_id, base::Value(std::move(*token)));
}

void NexusBridgeHandler::HandleGetActivePageContent(
    const base::ListValue& args) {
  delegate_->GetActivePageContent(
      base::BindOnce(&NexusBridgeHandler::OnPageContent,
                     weak_factory_.GetWeakPtr(), args[0].Clone()));
}

void NexusBridgeHandler::OnPageContent(base::Value callback_id,
                                       std::optional<PageContent> content) {
  if (!content || !content->url.SchemeIsHTTPOrHTTPS()) {
    Reject(callback_id, "no_page", "The active tab has no web page");
    return;
  }
  std::string text = std::move(content->text);
  if (text.size() > kMaxPageTextLength) {
    // Cut at a character boundary so the page receives valid UTF-8.
    base::TruncateUTF8ToByteSize(text, kMaxPageTextLength, &text);
  }
  base::DictValue result;
  result.Set("title", std::move(content->title));
  result.Set("url", content->url.spec());
  result.Set("text", std::move(text));
  result.Set("mimeType", std::move(content->mime_type));
  Resolve(callback_id, base::Value(std::move(result)));
}

void NexusBridgeHandler::HandleGetActivePageFile(const base::ListValue& args) {
  delegate_->ReadActivePageFile(
      kMaxPdfBytes, base::BindOnce(&NexusBridgeHandler::OnActivePageFile,
                                   weak_factory_.GetWeakPtr(), args[0].Clone()));
}

void NexusBridgeHandler::OnActivePageFile(
    base::Value callback_id,
    base::expected<ActiveFile, ActiveFileError> file) {
  if (!file.has_value()) {
    switch (file.error()) {
      case ActiveFileError::kTooLarge:
        Reject(callback_id, "file_too_large",
               "The PDF is larger than the 20 MiB limit");
        break;
      case ActiveFileError::kNotPdf:
        Reject(callback_id, "no_file", "The active tab shows no PDF");
        break;
      case ActiveFileError::kUnreadable:
        Reject(callback_id, "no_file", "The PDF could not be read");
        break;
    }
    return;
  }
  base::DictValue result;
  result.Set("name", std::move(file->name));
  result.Set("mimeType", std::move(file->mime_type));
  result.Set("data", base::Base64Encode(file->data));
  Resolve(callback_id, base::Value(std::move(result)));
}

void NexusBridgeHandler::HandleGetOpenTabsContent(const base::ListValue& args) {
  delegate_->GetOpenTabsContent(
      base::BindOnce(&NexusBridgeHandler::OnOpenTabsContent,
                     weak_factory_.GetWeakPtr(), args[0].Clone()));
}

void NexusBridgeHandler::OnOpenTabsContent(base::Value callback_id,
                                           std::vector<PageContent> pages) {
  std::erase_if(pages, [](const PageContent& page) {
    return !page.url.SchemeIsHTTPOrHTTPS();
  });
  if (pages.size() > kMaxOpenTabs) {
    pages.resize(kMaxOpenTabs);
  }
  // An even share of the budget for every tab, so one long page does not
  // push the others out.
  const size_t share =
      pages.empty() ? 0 : kMaxOpenTabsTextLength / pages.size();
  base::ListValue result;
  for (PageContent& page : pages) {
    std::string text = std::move(page.text);
    if (text.size() > share) {
      base::TruncateUTF8ToByteSize(text, share, &text);
    }
    base::DictValue entry;
    entry.Set("title", std::move(page.title));
    entry.Set("url", page.url.spec());
    entry.Set("text", std::move(text));
    result.Append(std::move(entry));
  }
  Resolve(callback_id, base::Value(std::move(result)));
}

void NexusBridgeHandler::HandleOpenUrl(const base::ListValue& args) {
  const std::string* spec = StringArg(args, 1);
  GURL url(spec ? *spec : std::string());
  // Pages may only open web addresses; internal pages and other schemes stay
  // out of reach of page content (for example links in model answers).
  if (!url.is_valid() || !url.SchemeIsHTTPOrHTTPS()) {
    Reject(args[0], "invalid_request", "Only web addresses can be opened");
    return;
  }
  delegate_->OpenUrl(url);
  Resolve(args[0], base::Value());
}

void NexusBridgeHandler::HandleStartSignIn(const base::ListValue& args) {
  delegate_->StartSignIn();
  Resolve(args[0], base::Value());
}

void NexusBridgeHandler::HandleSignOut(const base::ListValue& args) {
  delegate_->SignOut();
  Resolve(args[0], base::Value());
}

void NexusBridgeHandler::HandleGetDarkVariant(const base::ListValue& args) {
  Resolve(
      args[0],
      base::Value(DarkVariantToString(ReadDarkVariant(delegate_->Prefs()))));
}

void NexusBridgeHandler::HandleSetDarkVariant(const base::ListValue& args) {
  const std::string* variant =
      args.size() > 1 ? args[1].GetIfString() : nullptr;
  if (!variant || !WriteDarkVariant(delegate_->Prefs(), *variant)) {
    Reject(args[0], "invalid_request", "Unknown dark theme variant");
    return;
  }
  Resolve(args[0], base::Value(*variant));
}

base::DictValue NexusBridgeHandler::Layout() {
  base::DictValue layout;
  layout.Set("sidePanelRight", delegate_->IsSidePanelOnRight());
  layout.Set("railVisible", delegate_->Prefs().GetBoolean(kRailVisiblePref));
  layout.Set("conversationCollapsed",
             delegate_->Prefs().GetBoolean(kConversationCollapsedPref));
  return layout;
}

void NexusBridgeHandler::HandleGetLayout(const base::ListValue& args) {
  Resolve(args[0], base::Value(Layout()));
}

// Applies the fields present in the dictionary; others keep their value.
void NexusBridgeHandler::HandleSetLayout(const base::ListValue& args) {
  const base::DictValue* changes =
      args.size() > 1 ? args[1].GetIfDict() : nullptr;
  if (!changes) {
    Reject(args[0], "invalid_request", "Expected a layout object");
    return;
  }
  if (std::optional<bool> right = changes->FindBool("sidePanelRight")) {
    delegate_->SetSidePanelOnRight(*right);
  }
  if (std::optional<bool> visible = changes->FindBool("railVisible")) {
    delegate_->Prefs().SetBoolean(kRailVisiblePref, *visible);
  }
  if (std::optional<bool> collapsed =
          changes->FindBool("conversationCollapsed")) {
    delegate_->Prefs().SetBoolean(kConversationCollapsedPref, *collapsed);
  }
  Resolve(args[0], base::Value(Layout()));
}

base::DictValue NexusBridgeHandler::Protection() {
  base::DictValue protection;
  protection.Set("enabled",
                 delegate_->Prefs().GetBoolean(kProtectionEnabledPref));
  protection.Set("hosts", static_cast<int>(delegate_->ThreatListSize()));
  const base::Time updated = delegate_->ThreatListUpdated();
  // Milliseconds since the Unix epoch for JavaScript dates; 0 before the
  // first download.
  protection.Set("updated", updated.is_null()
                                ? 0.0
                                : updated.InMillisecondsFSinceUnixEpoch());
  protection.Set("google", delegate_->IsGoogleSafeBrowsingOn());
  protection.Set("googleAvailable", delegate_->CanUseGoogleSafeBrowsing());
  return protection;
}

void NexusBridgeHandler::HandleGetProtection(const base::ListValue& args) {
  Resolve(args[0], base::Value(Protection()));
}

void NexusBridgeHandler::HandleSetProtection(const base::ListValue& args) {
  const std::optional<bool> enabled =
      args.size() > 1 ? args[1].GetIfBool() : std::nullopt;
  if (!enabled) {
    Reject(args[0], "invalid_request", "Expected a boolean");
    return;
  }
  delegate_->Prefs().SetBoolean(kProtectionEnabledPref, *enabled);
  Resolve(args[0], base::Value(Protection()));
}

void NexusBridgeHandler::HandleSetGoogleSafeBrowsing(
    const base::ListValue& args) {
  const std::optional<bool> on =
      args.size() > 1 ? args[1].GetIfBool() : std::nullopt;
  if (!on) {
    Reject(args[0], "invalid_request", "Expected a boolean");
    return;
  }
  if (!delegate_->CanUseGoogleSafeBrowsing()) {
    Reject(args[0], "unavailable", "This build has no Google API key");
    return;
  }
  delegate_->SetGoogleSafeBrowsing(*on);
  Resolve(args[0], base::Value(Protection()));
}

void NexusBridgeHandler::HandleGetDefaultBrowser(const base::ListValue& args) {
  delegate_->GetDefaultBrowserState(
      base::BindOnce(&NexusBridgeHandler::OnDefaultBrowser,
                     weak_factory_.GetWeakPtr(), args[0].Clone()));
}

void NexusBridgeHandler::HandleMakeDefaultBrowser(const base::ListValue& args) {
  delegate_->MakeDefaultBrowser(
      base::BindOnce(&NexusBridgeHandler::OnDefaultBrowser,
                     weak_factory_.GetWeakPtr(), args[0].Clone()));
}

void NexusBridgeHandler::OnDefaultBrowser(base::Value callback_id,
                                          bool is_default,
                                          bool can_set) {
  base::DictValue state;
  state.Set("isDefault", is_default);
  state.Set("canSet", can_set);
  Resolve(callback_id, base::Value(std::move(state)));
}

void NexusBridgeHandler::HandleGetSyncStatus(const base::ListValue& args) {
  Resolve(args[0], base::Value(delegate_->SyncStatus()));
}

void NexusBridgeHandler::HandleOpenPanel(const base::ListValue& args) {
  const std::string* module = StringArg(args, 1);
  if (!module || !delegate_->OpenPanel(*module)) {
    Reject(args[0], "invalid_request", "No such panel");
    return;
  }
  Resolve(args[0], base::Value());
}

void NexusBridgeHandler::HandleListShortcuts(const base::ListValue& args) {
  Resolve(
      args[0],
      base::Value(delegate_->Prefs().GetList(kNewTabShortcutsPref).Clone()));
}

void NexusBridgeHandler::HandleAddShortcut(const base::ListValue& args) {
  const std::string* title = StringArg(args, 1);
  const std::string* spec = StringArg(args, 2);
  const GURL url(spec ? *spec : std::string());
  if (!title || !url.is_valid() || !url.SchemeIsHTTPOrHTTPS()) {
    Reject(args[0], "invalid_request", "A shortcut needs an http(s) address");
    return;
  }
  std::string name(base::TrimWhitespaceASCII(*title, base::TRIM_ALL));
  if (name.empty()) {
    name = url.GetHost();
  }
  if (name.size() > kMaxShortcutTitleLength) {
    Reject(args[0], "invalid_request", "The name is too long");
    return;
  }
  base::ListValue shortcuts =
      delegate_->Prefs().GetList(kNewTabShortcutsPref).Clone();
  // The same address again renames its shortcut.
  shortcuts.EraseIf([&](const base::Value& shortcut) {
    const std::string* existing = shortcut.GetDict().FindString("url");
    return existing && *existing == url.spec();
  });
  if (shortcuts.size() >= kMaxShortcuts) {
    Reject(args[0], "limit", "Too many shortcuts");
    return;
  }
  shortcuts.Append(
      base::DictValue().Set("title", std::move(name)).Set("url", url.spec()));
  delegate_->Prefs().SetList(kNewTabShortcutsPref, shortcuts.Clone());
  Resolve(args[0], base::Value(std::move(shortcuts)));
}

void NexusBridgeHandler::HandleRemoveShortcut(const base::ListValue& args) {
  const std::string* url = StringArg(args, 1);
  base::ListValue shortcuts =
      delegate_->Prefs().GetList(kNewTabShortcutsPref).Clone();
  shortcuts.EraseIf([&](const base::Value& shortcut) {
    const std::string* existing = shortcut.GetDict().FindString("url");
    return url && existing && *existing == *url;
  });
  delegate_->Prefs().SetList(kNewTabShortcutsPref, shortcuts.Clone());
  Resolve(args[0], base::Value(std::move(shortcuts)));
}

void NexusBridgeHandler::HandleGetProfileKind(const base::ListValue& args) {
  Resolve(
      args[0],
      base::Value(ProfileKindToString(ReadProfileKind(delegate_->Prefs()))));
}

void NexusBridgeHandler::HandleSetProfileKind(const base::ListValue& args) {
  const std::string* value = StringArg(args, 1);
  const std::optional<ProfileKind> kind =
      value ? ProfileKindFromString(*value) : std::nullopt;
  if (!kind) {
    Reject(args[0], "invalid_request", "Unknown profile kind");
    return;
  }
  // Only a personal profile is chosen here (first run); business and family
  // profiles are changed by the organisation or the parent through Nexus
  // Account, so a page cannot lift their restrictions (ADR-0028).
  if (ReadProfileKind(delegate_->Prefs()) != ProfileKind::kPersonal) {
    Reject(args[0], "profile_locked", "The profile kind is managed");
    return;
  }
  delegate_->Prefs().SetString(kProfileKindPref, ProfileKindToString(*kind));
  Resolve(args[0], base::Value(*value));
}

void NexusBridgeHandler::HandleListCollections(const base::ListValue& args) {
  Resolve(args[0], base::Value(delegate_->Collections().List()));
}

void NexusBridgeHandler::HandleCreateCollection(const base::ListValue& args) {
  const std::string* name = StringArg(args, 1);
  ResolveCollection(
      args[0], name ? delegate_->Collections().Create(*name) : std::nullopt);
}

void NexusBridgeHandler::HandleAddToCollection(const base::ListValue& args) {
  const std::string* collection_id = StringArg(args, 1);
  const base::DictValue* item = args.size() > 2 ? args[2].GetIfDict() : nullptr;
  const std::string* kind = item ? item->FindString("kind") : nullptr;
  const std::string* title = item ? item->FindString("title") : nullptr;
  const std::string* url = item ? item->FindString("url") : nullptr;
  const std::string* text = item ? item->FindString("text") : nullptr;
  std::optional<CollectionsStore::Kind> parsed_kind =
      kind ? CollectionsStore::KindFromString(*kind) : std::nullopt;
  if (!collection_id || !parsed_kind || !title || !url || !text) {
    Reject(args[0], "invalid_request", "Malformed item");
    return;
  }
  ResolveCollection(
      args[0], delegate_->Collections().AddItem(*collection_id, *parsed_kind,
                                                *title, *url, *text));
}

void NexusBridgeHandler::HandleRemoveFromCollection(
    const base::ListValue& args) {
  const std::string* collection_id = StringArg(args, 1);
  const std::string* item_id = StringArg(args, 2);
  ResolveCollection(args[0], collection_id && item_id
                                 ? delegate_->Collections().RemoveItem(
                                       *collection_id, *item_id)
                                 : std::nullopt);
}

void NexusBridgeHandler::HandleDeleteCollection(const base::ListValue& args) {
  const std::string* collection_id = StringArg(args, 1);
  if (!collection_id || !delegate_->Collections().Delete(*collection_id)) {
    Reject(args[0], "not_found", "Collection not found");
    return;
  }
  Resolve(args[0], base::Value());
}

void NexusBridgeHandler::HandleTopSites(const base::ListValue& args) {
  delegate_->TopSites(
      kMaxTopSites,
      base::BindOnce(
          [](base::WeakPtr<NexusBridgeHandler> handler, base::Value callback_id,
             std::vector<HistoryEntry> entries) {
            if (!handler) {
              return;
            }
            base::ListValue list;
            for (const HistoryEntry& entry : entries) {
              if (list.size() >= kMaxTopSites) {
                break;
              }
              if (!entry.url.SchemeIsHTTPOrHTTPS()) {
                continue;
              }
              list.Append(base::DictValue()
                              .Set("title", entry.title)
                              .Set("url", entry.url.spec()));
            }
            handler->Resolve(callback_id, base::Value(std::move(list)));
          },
          weak_factory_.GetWeakPtr(), args[0].Clone()));
}

void NexusBridgeHandler::HandleSearch(const base::ListValue& args) {
  const std::string* text = StringArg(args, 1);
  std::string trimmed(
      base::TrimWhitespaceASCII(text ? *text : std::string(), base::TRIM_ALL));
  if (trimmed.empty() || trimmed.size() > kMaxSearchLength) {
    Reject(args[0], "invalid_request", "Search text is empty or too long");
    return;
  }
  if (!delegate_->Search(base::UTF8ToUTF16(trimmed))) {
    Reject(args[0], "unavailable", "No default search engine");
    return;
  }
  Resolve(args[0], base::Value());
}

void NexusBridgeHandler::HandleQueryHistory(const base::ListValue& args) {
  const std::string* text = StringArg(args, 1);
  if (text && text->size() > kMaxHistoryQueryLength) {
    Reject(args[0], "invalid_request", "Query too long");
    return;
  }
  delegate_->QueryHistory(
      text ? base::UTF8ToUTF16(*text) : std::u16string(), kMaxHistoryEntries,
      base::BindOnce(&NexusBridgeHandler::OnHistory, weak_factory_.GetWeakPtr(),
                     args[0].Clone()));
}

void NexusBridgeHandler::OnHistory(base::Value callback_id,
                                   std::vector<HistoryEntry> entries) {
  base::ListValue list;
  for (const HistoryEntry& entry : entries) {
    if (list.size() >= kMaxHistoryEntries) {
      break;
    }
    list.Append(
        base::DictValue()
            .Set("title", entry.title)
            .Set("url", entry.url.spec())
            .Set("lastVisit", base::TimeFormatAsIso8601(entry.last_visit)));
  }
  Resolve(callback_id, base::Value(std::move(list)));
}

void NexusBridgeHandler::HandleListDownloads(const base::ListValue& args) {
  base::ListValue list;
  for (const DownloadEntry& entry : delegate_->ListDownloads()) {
    if (list.size() >= kMaxDownloads) {
      break;
    }
    list.Append(base::DictValue()
                    .Set("id", entry.id)
                    .Set("name", entry.name)
                    .Set("mimeType", entry.mime_type)
                    .Set("size", static_cast<double>(entry.size)));
  }
  Resolve(args[0], base::Value(std::move(list)));
}

void NexusBridgeHandler::HandleReadDownload(const base::ListValue& args) {
  const std::string* id = StringArg(args, 1);
  if (!id || id->empty()) {
    Reject(args[0], "invalid_request", "Missing download id");
    return;
  }
  delegate_->ReadDownload(
      *id, kMaxDownloadBytes,
      base::BindOnce(&NexusBridgeHandler::OnDownloadRead,
                     weak_factory_.GetWeakPtr(), args[0].Clone()));
}

void NexusBridgeHandler::OnDownloadRead(base::Value callback_id,
                                        std::optional<std::string> contents) {
  if (!contents) {
    Reject(callback_id, "unavailable",
           "The download is gone, unreadable or too large");
    return;
  }
  Resolve(callback_id, base::Value(base::Base64Encode(*contents)));
}

void NexusBridgeHandler::HandleDeleteHistoryUrl(const base::ListValue& args) {
  const std::string* url = StringArg(args, 1);
  const GURL gurl(url ? *url : std::string());
  if (!gurl.is_valid() || !gurl.SchemeIsHTTPOrHTTPS()) {
    Reject(args[0], "invalid_request", "Only web addresses can be deleted");
    return;
  }
  delegate_->DeleteHistoryUrl(gurl);
  Resolve(args[0], base::Value());
}

void NexusBridgeHandler::HandleListWorkspaces(const base::ListValue& args) {
  Resolve(args[0], base::Value(delegate_->Workspaces().List()));
}

void NexusBridgeHandler::HandleSaveWorkspace(const base::ListValue& args) {
  const std::string* name = StringArg(args, 1);
  std::optional<base::DictValue> saved =
      name ? delegate_->Workspaces().Save(*name, delegate_->CurrentWindowTabs())
           : std::nullopt;
  if (!saved) {
    Reject(args[0], "invalid_request",
           "Workspace needs a name and at least one web page");
    return;
  }
  Resolve(args[0], base::Value(std::move(*saved)));
}

// Restores a workspace from a profile backup: `[name, [{url, title, pinned}]]`.
// The store keeps only web pages, so the same validation as for a saved
// workspace applies; a workspace of that name is replaced.
void NexusBridgeHandler::HandleImportWorkspace(const base::ListValue& args) {
  const std::string* name = StringArg(args, 1);
  const base::ListValue* tab_list =
      args.size() > 2 && args[2].is_list() ? &args[2].GetList() : nullptr;
  std::optional<base::DictValue> imported;
  if (name && tab_list &&
      tab_list->size() <= WorkspacesStore::kMaxTabsPerWorkspace) {
    std::vector<WorkspacesStore::Tab> tabs;
    for (const base::Value& entry : *tab_list) {
      const base::DictValue* dict = entry.GetIfDict();
      const std::string* spec = dict ? dict->FindString("url") : nullptr;
      if (!spec || spec->size() > WorkspacesStore::kMaxUrlLength) {
        continue;
      }
      const std::string* title = dict->FindString("title");
      tabs.push_back({GURL(*spec), title ? *title : std::string(),
                      dict->FindBool("pinned").value_or(false)});
    }
    imported = delegate_->Workspaces().Save(*name, tabs);
  }
  if (!imported) {
    Reject(args[0], "invalid_request",
           "Imported workspace needs a name and at least one web page");
    return;
  }
  Resolve(args[0], base::Value(std::move(*imported)));
}

void NexusBridgeHandler::HandleOpenWorkspace(const base::ListValue& args) {
  const std::string* id = StringArg(args, 1);
  std::optional<std::vector<WorkspacesStore::Tab>> tabs =
      id ? delegate_->Workspaces().Tabs(*id) : std::nullopt;
  if (!tabs) {
    Reject(args[0], "not_found", "Workspace not found");
    return;
  }
  delegate_->OpenTabsInNewWindow(*tabs);
  Resolve(args[0], base::Value());
}

void NexusBridgeHandler::HandleRenameWorkspace(const base::ListValue& args) {
  const std::string* id = StringArg(args, 1);
  const std::string* name = StringArg(args, 2);
  if (!id || !name || !delegate_->Workspaces().Rename(*id, *name)) {
    Reject(args[0], "invalid_request", "Workspace cannot be renamed");
    return;
  }
  Resolve(args[0], base::Value());
}

void NexusBridgeHandler::HandleDeleteWorkspace(const base::ListValue& args) {
  const std::string* id = StringArg(args, 1);
  if (!id || !delegate_->Workspaces().Delete(*id)) {
    Reject(args[0], "not_found", "Workspace not found");
    return;
  }
  Resolve(args[0], base::Value());
}

}  // namespace nexus
