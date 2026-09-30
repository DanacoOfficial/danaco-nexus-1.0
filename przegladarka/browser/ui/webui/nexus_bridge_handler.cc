// Copyright 2026 Danaco. All rights reserved.
// Use of this source code is governed by the license in the LICENSE file.

#include "nexus/browser/ui/webui/nexus_bridge_handler.h"

#include <string>
#include <utility>

#include "base/functional/bind.h"
#include "base/strings/string_util.h"
#include "nexus/browser/collections/collections_store.h"
#include "nexus/browser/ui/color/nexus_theme_prefs.h"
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
    base::DictValue service_config)
    : delegate_(std::move(delegate)),
      service_config_(std::move(service_config)) {}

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
  add("getServiceConfig", &NexusBridgeHandler::HandleGetServiceConfig);
  add("getAccessToken", &NexusBridgeHandler::HandleGetAccessToken);
  add("getActivePageContent", &NexusBridgeHandler::HandleGetActivePageContent);
  add("openUrl", &NexusBridgeHandler::HandleOpenUrl);
  add("startSignIn", &NexusBridgeHandler::HandleStartSignIn);
  add("getDarkVariant", &NexusBridgeHandler::HandleGetDarkVariant);
  add("setDarkVariant", &NexusBridgeHandler::HandleSetDarkVariant);
  add("listCollections", &NexusBridgeHandler::HandleListCollections);
  add("createCollection", &NexusBridgeHandler::HandleCreateCollection);
  add("addToCollection", &NexusBridgeHandler::HandleAddToCollection);
  add("removeFromCollection", &NexusBridgeHandler::HandleRemoveFromCollection);
  add("deleteCollection", &NexusBridgeHandler::HandleDeleteCollection);
  add("listWorkspaces", &NexusBridgeHandler::HandleListWorkspaces);
  add("saveWorkspace", &NexusBridgeHandler::HandleSaveWorkspace);
  add("openWorkspace", &NexusBridgeHandler::HandleOpenWorkspace);
  add("renameWorkspace", &NexusBridgeHandler::HandleRenameWorkspace);
  add("deleteWorkspace", &NexusBridgeHandler::HandleDeleteWorkspace);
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
  delegate_->GetAccessToken(
      *scope, base::BindOnce(&NexusBridgeHandler::OnAccessToken,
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

void NexusBridgeHandler::HandleGetDarkVariant(const base::ListValue& args) {
  Resolve(args[0], base::Value(DarkVariantToString(
                       ReadDarkVariant(delegate_->Prefs()))));
}

void NexusBridgeHandler::HandleSetDarkVariant(const base::ListValue& args) {
  const std::string* variant = args.size() > 1 ? args[1].GetIfString() : nullptr;
  if (!variant || !WriteDarkVariant(delegate_->Prefs(), *variant)) {
    Reject(args[0], "invalid_request", "Unknown dark theme variant");
    return;
  }
  Resolve(args[0], base::Value(*variant));
}

void NexusBridgeHandler::HandleListCollections(const base::ListValue& args) {
  Resolve(args[0], base::Value(delegate_->Collections().List()));
}

void NexusBridgeHandler::HandleCreateCollection(const base::ListValue& args) {
  const std::string* name = StringArg(args, 1);
  ResolveCollection(args[0], name ? delegate_->Collections().Create(*name)
                                  : std::nullopt);
}

void NexusBridgeHandler::HandleAddToCollection(const base::ListValue& args) {
  const std::string* collection_id = StringArg(args, 1);
  const base::DictValue* item =
      args.size() > 2 ? args[2].GetIfDict() : nullptr;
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
  ResolveCollection(args[0], delegate_->Collections().AddItem(
                                 *collection_id, *parsed_kind, *title, *url,
                                 *text));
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
