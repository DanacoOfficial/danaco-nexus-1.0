// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl

#include "nexus/browser/account/nexus_account_core.h"

#include <utility>

#include "base/base64.h"
#include "base/functional/bind.h"
#include "base/functional/callback_helpers.h"
#include "base/json/json_reader.h"
#include "base/logging.h"
#include "base/strings/strcat.h"
#include "base/uuid.h"
#include "components/prefs/pref_service.h"
#include "net/base/network_interfaces.h"
#include "net/http/http_request_headers.h"
#include "net/http/http_response_headers.h"
#include "net/traffic_annotation/network_traffic_annotation.h"
#include "nexus/browser/account/nexus_account_prefs.h"
#include "nexus/browser/profiles/profile_kind.h"
#include "nexus/browser/profiles/profile_policy_provider.h"
#include "services/network/public/cpp/resource_request.h"
#include "services/network/public/cpp/shared_url_loader_factory.h"
#include "services/network/public/cpp/simple_url_loader.h"
#include "services/network/public/mojom/url_response_head.mojom.h"

namespace nexus {

namespace {

constexpr size_t kMaxResponseBytes = 64 * 1024;
// Tokens are refreshed a little before they expire.
constexpr base::TimeDelta kExpiryMargin = base::Seconds(60);

constexpr net::NetworkTrafficAnnotationTag kTrafficAnnotation =
    net::DefineNetworkTrafficAnnotation("nexus_account_token", R"(
      semantics {
        sender: "Nexus One account"
        description:
          "Exchanges the sign-in code and refresh tokens of the user's Nexus "
          "account for access tokens of Nexus services."
        trigger: "Signing in, and using the assistant, Cloud or Sync."
        data: "The OAuth code or refresh token of the Nexus account."
        destination: OTHER
        destination_other: "The Danaco Nexus OIDC provider."
      }
      policy {
        cookies_allowed: NO
        setting: "Signing out of the Nexus account in Nexus settings."
        policy_exception_justification: "Not implemented."
      })");

constexpr net::NetworkTrafficAnnotationTag kPolicyTrafficAnnotation =
    net::DefineNetworkTrafficAnnotation("nexus_profile_policy", R"(
      semantics {
        sender: "Nexus One account"
        description:
          "Fetches the browser policies the user's Nexus account sets for the "
          "profile: an organisation's or a parent's Chromium policies."
        trigger: "Signing in, starting the browser and every three hours."
        data: "An access token of the Nexus account."
        destination: OTHER
        destination_other: "Danaco Nexus."
      }
      policy {
        cookies_allowed: NO
        setting: "Signing out of the Nexus account in Nexus settings."
        policy_exception_justification: "Not implemented."
      })");

// An organisation's URL lists can be long; anything larger is not an answer.
constexpr size_t kMaxPolicyBytes = 1024 * 1024;
constexpr base::TimeDelta kPolicyRefreshInterval = base::Hours(3);

}  // namespace

NexusAccountCore::Params::Params() = default;
NexusAccountCore::Params::Params(Params&&) = default;
NexusAccountCore::Params& NexusAccountCore::Params::operator=(Params&&) =
    default;
NexusAccountCore::Params::~Params() = default;

NexusAccountCore::NexusAccountCore(Params params) : params_(std::move(params)) {
  params_.sealer->WhenReady(base::BindOnce(&NexusAccountCore::OnSealerReady,
                                           weak_factory_.GetWeakPtr()));
}

NexusAccountCore::~NexusAccountCore() = default;

void NexusAccountCore::OnSealerReady() {
  if (unsaved_refresh_token_) {
    StoreRefreshToken(*std::exchange(unsaved_refresh_token_, std::nullopt));
  }
  if (unsaved_session_token_) {
    StoreSealed(kAccountBrowserSessionPref,
                *std::exchange(unsaved_session_token_, std::nullopt));
  }
  EnsureSyncConnected();
  RefreshProfilePolicy();
  ProcessQueue();
}

GURL NexusAccountCore::TokenUrl() const {
  return GURL(base::StrCat({params_.endpoints.issuer, "/oauth/token"}));
}

std::string NexusAccountCore::DeviceName() const {
  return base::StrCat({"Nexus One (", net::GetHostName(), ")"});
}

std::string NexusAccountCore::DeviceId() {
  std::string id = params_.prefs->GetString(kAccountDeviceIdPref);
  if (id.empty()) {
    id = base::Uuid::GenerateRandomV4().AsLowercaseString();
    params_.prefs->SetString(kAccountDeviceIdPref, id);
  }
  return id;
}

bool NexusAccountCore::IsSignedIn() const {
  return unsaved_refresh_token_ ||
         !params_.prefs->GetString(kAccountRefreshTokenPref).empty();
}

std::string NexusAccountCore::Email() const {
  return params_.prefs->GetString(kAccountEmailPref);
}

std::string NexusAccountCore::Name() const {
  return params_.prefs->GetString(kAccountNamePref);
}

GURL NexusAccountCore::BeginSignIn() {
  pending_ = NewPendingSignIn();
  return AuthorizeUrl(params_.endpoints.issuer, params_.client, *pending_,
                      DeviceId(), DeviceName());
}

bool NexusAccountCore::MaybeCompleteSignIn(const GURL& url) {
  if (!pending_) {
    return false;
  }
  std::optional<std::string> code = CodeFromCallback(
      url, params_.endpoints.issuer, params_.client, pending_->state);
  if (!code) {
    return false;
  }
  const std::string body = CodeExchangeBody(
      params_.endpoints.issuer, params_.client, *code, pending_->verifier);
  expected_nonce_ = pending_->nonce;
  pending_.reset();
  PostForm(TokenUrl(), body,
           base::BindOnce(&NexusAccountCore::OnCodeExchanged,
                          request_weak_factory_.GetWeakPtr()));
  return true;
}

void NexusAccountCore::PostForm(const GURL& url,
                                const std::string& body,
                                FormCallback done) {
  auto request = std::make_unique<network::ResourceRequest>();
  request->url = url;
  request->method = "POST";
  request->credentials_mode = network::mojom::CredentialsMode::kOmit;
  std::unique_ptr<network::SimpleURLLoader> loader =
      network::SimpleURLLoader::Create(std::move(request), kTrafficAnnotation);
  network::SimpleURLLoader* raw = loader.get();
  loaders_.insert(std::move(loader));
  raw->AttachStringForUpload(body, "application/x-www-form-urlencoded");
  raw->DownloadToString(
      params_.url_loader_factory.get(),
      base::BindOnce(&NexusAccountCore::OnFormResponse,
                     weak_factory_.GetWeakPtr(), raw, std::move(done)),
      kMaxResponseBytes);
}

void NexusAccountCore::OnFormResponse(network::SimpleURLLoader* loader,
                                      FormCallback done,
                                      std::optional<std::string> body) {
  const int status = loader->ResponseInfo() && loader->ResponseInfo()->headers
                         ? loader->ResponseInfo()->headers->response_code()
                         : 0;
  if (auto it = loaders_.find(loader); it != loaders_.end()) {
    loaders_.erase(it);
  }
  std::move(done).Run(
      status, body && status == 200 ? ParseTokenResponse(*body) : std::nullopt);
}

void NexusAccountCore::OnCodeExchanged(int /*status*/,
                                       std::optional<TokenResponse> response) {
  const std::string expected_nonce = std::move(expected_nonce_);
  expected_nonce_.clear();
  if (!response || !response->refresh_token) {
    return;
  }
  // The id_token must belong to this sign-in: without a matching nonce the
  // answer may be a replay or a token issued for another request, so nothing
  // from it is stored.
  std::optional<AccountClaims> claims =
      response->id_token ? ClaimsFromIdToken(*response->id_token)
                         : std::nullopt;
  if (!claims || expected_nonce.empty() || claims->nonce != expected_nonce) {
    LOG(ERROR) << "Nexus sign-in: the id_token has a missing or foreign nonce";
    return;
  }
  // A refresh of the previous sign-in would store its own refresh token over
  // the new one.
  CancelRequests();
  access_tokens_.clear();
  StoreRefreshToken(*response->refresh_token);
  params_.prefs->SetString(kAccountSubPref, claims->sub);
  params_.prefs->SetString(kAccountEmailPref, claims->email);
  params_.prefs->SetString(kAccountNamePref, claims->name);
  account_changed_.Notify();
  // The exchanged token is valid for the Nexus API and for nexus-one-sync.
  access_tokens_[kNexusApiResource] = {
      response->access_token,
      base::Time::Now() + response->expires_in - kExpiryMargin};
  ConnectSync(response->access_token, *response->id_token);
  RefreshProfilePolicy();
  ProcessQueue();
}

void NexusAccountCore::ConnectSync(const std::string& access_token,
                                   const std::string& id_token) {
  PostForm(GURL(base::StrCat(
               {params_.endpoints.account_origin, "/oauth2/v4/token"})),
           SyncExchangeBody(params_.browser_client_id, access_token, id_token,
                            DeviceName()),
           base::BindOnce(&NexusAccountCore::OnSyncSession,
                          request_weak_factory_.GetWeakPtr()));
}

void NexusAccountCore::EnsureSyncConnected() {
  if (!IsSignedIn() || params_.delegate->HasBrowserAccount()) {
    return;
  }
  connect_sync_on_refresh_ = true;
  access_tokens_.erase(kNexusSyncResource);
  GetAccessToken(kNexusSyncResource, std::string(), base::DoNothing());
}

void NexusAccountCore::OnSyncSession(int /*status*/,
                                     std::optional<TokenResponse> response) {
  // Without Sync the Nexus account still works for the assistant and Cloud.
  if (!response || !response->refresh_token || !response->id_token) {
    LOG(ERROR) << "Nexus sign-in: Nexus One Account refused the Sync session";
    return;
  }
  std::optional<AccountClaims> claims = ClaimsFromIdToken(*response->id_token);
  if (!claims) {
    return;
  }
  BrowserAccount account = {.account_id = claims->sub,
                            .email = claims->email,
                            .refresh_token = *response->refresh_token};
  if (params_.keep_browser_session) {
    if (params_.sealer->IsReady()) {
      StoreSealed(kAccountBrowserSessionPref, account.refresh_token);
    } else {
      unsaved_session_token_ = account.refresh_token;
    }
  }
  params_.delegate->SignInBrowserAccount(account);
}

void NexusAccountCore::GetAccessToken(const std::string& resource,
                                      const std::string& rejected_token,
                                      TokenCallback callback) {
  auto cached = access_tokens_.find(resource);
  if (cached != access_tokens_.end() && !rejected_token.empty() &&
      cached->second.first == rejected_token) {
    access_tokens_.erase(cached);
    cached = access_tokens_.end();
  }
  if (cached != access_tokens_.end() &&
      cached->second.second > base::Time::Now()) {
    std::move(callback).Run(cached->second.first);
    return;
  }
  if (!IsSignedIn()) {
    std::move(callback).Run(std::nullopt);
    return;
  }
  queue_.push_back({resource, std::move(callback)});
  ProcessQueue();
}

void NexusAccountCore::GetBrowserAccessToken(const std::string& scope,
                                             TokenCallback callback) {
  std::optional<std::string> session = ReadSealed(kAccountBrowserSessionPref);
  if (!session) {
    std::move(callback).Run(std::nullopt);
    return;
  }
  PostForm(
      GURL(
          base::StrCat({params_.endpoints.account_origin, "/oauth2/v4/token"})),
      BrowserRefreshBody(params_.browser_client_id, *session, scope),
      base::BindOnce(&NexusAccountCore::OnBrowserTokenRefreshed,
                     request_weak_factory_.GetWeakPtr(), std::move(callback)));
}

void NexusAccountCore::OnBrowserTokenRefreshed(
    TokenCallback callback,
    int status,
    std::optional<TokenResponse> response) {
  if (response) {
    std::move(callback).Run(response->access_token);
    return;
  }
  // Nexus One Account refuses a revoked session (invalid_grant); a network
  // failure or a server error leaves it for the next request.
  if (status == 400 || status == 401) {
    SignOut();
  }
  std::move(callback).Run(std::nullopt);
}

void NexusAccountCore::ProcessQueue() {
  if (refreshing_ || queue_.empty() || !params_.sealer->IsReady()) {
    return;
  }
  // A token cached by an earlier refresh answers its waiting requests. The
  // resource is copied: std::erase_if moves the elements, and a reference to
  // the front one would change while the predicate still compares with it.
  const std::string resource = queue_.front().resource;
  auto cached = access_tokens_.find(resource);
  if (cached != access_tokens_.end() &&
      cached->second.second > base::Time::Now()) {
    std::vector<Request> ready;
    std::erase_if(queue_, [&](Request& request) {
      if (request.resource != resource) {
        return false;
      }
      ready.push_back(std::move(request));
      return true;
    });
    for (Request& request : ready) {
      std::move(request.callback).Run(cached->second.first);
    }
    ProcessQueue();
    return;
  }
  std::optional<std::string> refresh_token = RefreshToken();
  if (!refresh_token) {
    FailQueue();
    return;
  }
  refreshing_ = resource;
  PostForm(TokenUrl(), RefreshBody(params_.client, *refresh_token, resource),
           base::BindOnce(&NexusAccountCore::OnRefreshed,
                          request_weak_factory_.GetWeakPtr()));
}

void NexusAccountCore::OnRefreshed(int status,
                                   std::optional<TokenResponse> response) {
  const std::string resource = *std::exchange(refreshing_, std::nullopt);
  if (!response) {
    // The provider refuses a revoked or reused refresh token (invalid_grant,
    // RFC 6749 section 5.2): the account must sign in again. Without an answer
    // or with a server error the token stays for the next request.
    if (status == 400 || status == 401) {
      SignOut();
    } else {
      FailQueue();
    }
    return;
  }
  if (response->refresh_token) {
    StoreRefreshToken(*response->refresh_token);
  }
  if (connect_sync_on_refresh_ && resource == kNexusSyncResource &&
      response->id_token) {
    connect_sync_on_refresh_ = false;
    ConnectSync(response->access_token, *response->id_token);
  }
  access_tokens_[resource] = {
      response->access_token,
      base::Time::Now() + response->expires_in - kExpiryMargin};
  ProcessQueue();
}

void NexusAccountCore::StoreSealed(const char* pref, const std::string& token) {
  std::string sealed;
  if (!params_.sealer->Seal(token, &sealed)) {
    return;
  }
  params_.prefs->SetString(pref, base::Base64Encode(sealed));
}

std::optional<std::string> NexusAccountCore::ReadSealed(
    const char* pref) const {
  std::string sealed;
  std::string token;
  if (!params_.sealer->IsReady() ||
      !base::Base64Decode(params_.prefs->GetString(pref), &sealed) ||
      !params_.sealer->Unseal(sealed, &token) || token.empty()) {
    return std::nullopt;
  }
  return token;
}

void NexusAccountCore::StoreRefreshToken(const std::string& refresh_token) {
  if (!params_.sealer->IsReady()) {
    unsaved_refresh_token_ = refresh_token;
    return;
  }
  StoreSealed(kAccountRefreshTokenPref, refresh_token);
}

std::optional<std::string> NexusAccountCore::RefreshToken() const {
  return ReadSealed(kAccountRefreshTokenPref);
}

void NexusAccountCore::CancelRequests() {
  request_weak_factory_.InvalidateWeakPtrs();
  loaders_.clear();
  refreshing_.reset();
}

void NexusAccountCore::FailQueue() {
  for (Request& request : std::exchange(queue_, {})) {
    std::move(request.callback).Run(std::nullopt);
  }
}

void NexusAccountCore::SignOut() {
  // One account: Sync signs out with it.
  params_.delegate->SignOutBrowserAccount();
  unsaved_refresh_token_.reset();
  unsaved_session_token_.reset();
  CancelRequests();
  FailQueue();
  access_tokens_.clear();
  for (const char* name :
       {kAccountRefreshTokenPref, kAccountSubPref, kAccountEmailPref,
        kAccountNamePref, kAccountBrowserSessionPref}) {
    params_.prefs->ClearPref(name);
  }
  account_changed_.Notify();
}

base::CallbackListSubscription NexusAccountCore::AddAccountChangedCallback(
    base::RepeatingClosure callback) {
  return account_changed_.Add(std::move(callback));
}

void NexusAccountCore::RefreshProfilePolicy() {
  if (!IsSignedIn() ||
      !ProfilePolicyProvider::ForProfile(params_.profile_path)) {
    policy_timer_.Stop();
    return;
  }
  if (!policy_timer_.IsRunning()) {
    policy_timer_.Start(FROM_HERE, kPolicyRefreshInterval, this,
                        &NexusAccountCore::RefreshProfilePolicy);
  }
  GetAccessToken(kNexusApiResource, std::string(),
                 base::BindOnce(&NexusAccountCore::FetchProfilePolicy,
                                request_weak_factory_.GetWeakPtr()));
}

void NexusAccountCore::FetchProfilePolicy(
    std::optional<std::string> access_token) {
  if (!access_token) {
    return;
  }
  auto request = std::make_unique<network::ResourceRequest>();
  request->url = GURL(base::StrCat(
      {params_.endpoints.issuer, "/api/nexus-one/zasady-profilu"}));
  request->credentials_mode = network::mojom::CredentialsMode::kOmit;
  request->headers.SetHeader(net::HttpRequestHeaders::kAuthorization,
                             base::StrCat({"Bearer ", *access_token}));
  std::unique_ptr<network::SimpleURLLoader> loader =
      network::SimpleURLLoader::Create(std::move(request),
                                       kPolicyTrafficAnnotation);
  network::SimpleURLLoader* raw = loader.get();
  loaders_.insert(std::move(loader));
  raw->DownloadToString(params_.url_loader_factory.get(),
                        base::BindOnce(&NexusAccountCore::OnProfilePolicy,
                                       request_weak_factory_.GetWeakPtr(), raw),
                        kMaxPolicyBytes);
}

void NexusAccountCore::OnProfilePolicy(network::SimpleURLLoader* loader,
                                       std::optional<std::string> body) {
  const int status = loader->ResponseInfo() && loader->ResponseInfo()->headers
                         ? loader->ResponseInfo()->headers->response_code()
                         : 0;
  if (auto it = loaders_.find(loader); it != loaders_.end()) {
    loaders_.erase(it);
  }
  // Any answer but 200 keeps the policies in force (Nexus contract).
  if (!body || status != 200) {
    return;
  }
  std::optional<base::Value> answer =
      base::JSONReader::Read(*body, base::JSON_PARSE_RFC);
  std::optional<ProfilePolicy> policy =
      answer ? ParseProfilePolicy(*answer) : std::nullopt;
  ProfilePolicyProvider* provider =
      ProfilePolicyProvider::ForProfile(params_.profile_path);
  if (!policy || !provider) {
    return;
  }
  PrefService* prefs = params_.prefs;
  if (policy->IsManaged()) {
    prefs->SetString(kProfileKindPref,
                     std::string(ProfileKindToString(policy->kind)));
    prefs->SetString(kProfileOrganizationPref, policy->organization);
    prefs->SetBoolean(kProfileKindFromPolicyPref, true);
  } else if (prefs->GetBoolean(kProfileKindFromPolicyPref)) {
    // Released by the organisation or the parent; a kind synced from the
    // parent panel is left alone.
    prefs->ClearPref(kProfileKindPref);
    prefs->ClearPref(kProfileOrganizationPref);
    prefs->ClearPref(kProfileKindFromPolicyPref);
  }
  provider->Apply(*policy);
}

}  // namespace nexus
