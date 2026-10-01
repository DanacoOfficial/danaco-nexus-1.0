// Copyright 2026 Danaco. All rights reserved.
// Use of this source code is governed by the license in the LICENSE file.

#include "nexus/browser/ui/account/nexus_account_service.h"

#include <utility>

#include "base/base64.h"
#include "base/functional/bind.h"
#include "base/functional/callback_helpers.h"
#include "base/json/json_reader.h"
#include "base/logging.h"
#include "base/rand_util.h"
#include "base/strings/strcat.h"
#include "base/task/sequenced_task_runner.h"
#include "base/uuid.h"
#include "chrome/browser/browser_process.h"
#include "chrome/browser/profiles/profile.h"
#include "chrome/browser/signin/identity_manager_factory.h"
#include "chrome/browser/ui/browser_window/public/browser_window_interface.h"
#include "chrome/browser/ui/navigator/browser_navigator.h"
#include "chrome/browser/ui/navigator/browser_navigator_params.h"
#include "components/os_crypt/async/browser/os_crypt_async.h"
#include "components/prefs/pref_service.h"
#include "components/signin/public/identity_manager/identity_manager.h"
#include "content/public/browser/navigation_controller.h"
#include "content/public/browser/navigation_handle.h"
#include "content/public/browser/navigation_throttle_registry.h"
#include "content/public/browser/storage_partition.h"
#include "content/public/browser/web_contents.h"
#include "net/base/network_interfaces.h"
#include "net/http/http_request_headers.h"
#include "net/http/http_response_headers.h"
#include "net/traffic_annotation/network_traffic_annotation.h"
#include "nexus/browser/account/nexus_account_prefs.h"
#include "nexus/browser/profiles/profile_kind.h"
#include "nexus/browser/profiles/profile_policy_provider.h"
#include "nexus/browser/ui/signin/nexus_signin.h"
#include "nexus/services/buildflags.h"
#include "nexus/services/service_endpoints.h"
#include "services/network/public/cpp/resource_request.h"
#include "services/network/public/cpp/shared_url_loader_factory.h"
#include "services/network/public/cpp/simple_url_loader.h"
#include "services/network/public/mojom/url_response_head.mojom.h"

namespace nexus {

namespace {

constexpr char kUserDataKey[] = "nexus.account_service";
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

std::string DeviceName() {
  return base::StrCat({"Nexus One (", net::GetHostName(), ")"});
}

GURL TokenUrl() {
  return GURL(base::StrCat({NexusAccountService::Issuer(), "/oauth/token"}));
}

}  // namespace

// static
NexusAccountService& NexusAccountService::Get(Profile* profile) {
  Profile* original = profile->GetOriginalProfile();
  auto* service =
      static_cast<NexusAccountService*>(original->GetUserData(kUserDataKey));
  if (!service) {
    auto created = std::make_unique<NexusAccountService>(*original);
    service = created.get();
    original->SetUserData(kUserDataKey, std::move(created));
  }
  return *service;
}

// static
std::string NexusAccountService::Issuer() {
  return GetServiceEndpoints().issuer;
}

NexusAccountService::NexusAccountService(Profile& profile) : profile_(profile) {
  g_browser_process->os_crypt_async()->GetInstance(base::BindOnce(
      &NexusAccountService::OnEncryptor, weak_factory_.GetWeakPtr()));
}

NexusAccountService::~NexusAccountService() = default;

void NexusAccountService::OnEncryptor(
    scoped_refptr<os_crypt_async::Encryptor> encryptor) {
  encryptor_ = std::move(encryptor);
  if (unsaved_refresh_token_) {
    StoreRefreshToken(*std::exchange(unsaved_refresh_token_, std::nullopt));
  }
  EnsureSyncConnected();
  RefreshProfilePolicy();
  ProcessQueue();
}

bool NexusAccountService::IsSignedIn() const {
  return unsaved_refresh_token_ ||
         !profile_->GetPrefs()->GetString(kAccountRefreshTokenPref).empty();
}

std::string NexusAccountService::Email() const {
  return profile_->GetPrefs()->GetString(kAccountEmailPref);
}

std::string NexusAccountService::Name() const {
  return profile_->GetPrefs()->GetString(kAccountNamePref);
}

std::string NexusAccountService::DeviceId() {
  PrefService* prefs = profile_->GetPrefs();
  std::string id = prefs->GetString(kAccountDeviceIdPref);
  if (id.empty()) {
    id = base::Uuid::GenerateRandomV4().AsLowercaseString();
    prefs->SetString(kAccountDeviceIdPref, id);
  }
  return id;
}

void NexusAccountService::StartSignIn(BrowserWindowInterface* browser) {
  pending_ = NewPendingSignIn();
  NavigateParams params(
      browser, AuthorizeUrl(Issuer(), *pending_, DeviceId(), DeviceName()),
      ui::PAGE_TRANSITION_AUTO_TOPLEVEL);
  params.disposition = WindowOpenDisposition::NEW_FOREGROUND_TAB;
  Navigate(&params);
}

void NexusAccountService::StartSignInIn(content::WebContents& contents) {
  pending_ = NewPendingSignIn();
  contents.GetController().LoadURL(
      AuthorizeUrl(Issuer(), *pending_, DeviceId(), DeviceName()),
      content::Referrer(), ui::PAGE_TRANSITION_AUTO_TOPLEVEL, std::string());
}

bool NexusAccountService::MaybeCompleteSignIn(const GURL& url) {
  if (!pending_) {
    return false;
  }
  std::optional<std::string> code =
      CodeFromCallback(url, Issuer(), pending_->state);
  if (!code) {
    return false;
  }
  const std::string body =
      CodeExchangeBody(Issuer(), *code, pending_->verifier);
  pending_.reset();
  PostForm(TokenUrl(), body,
           base::BindOnce(&NexusAccountService::OnCodeExchanged,
                          request_weak_factory_.GetWeakPtr()));
  return true;
}

void NexusAccountService::PostForm(const GURL& url,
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
      profile_->GetDefaultStoragePartition()
          ->GetURLLoaderFactoryForBrowserProcess()
          .get(),
      base::BindOnce(&NexusAccountService::OnFormResponse,
                     weak_factory_.GetWeakPtr(), raw, std::move(done)),
      kMaxResponseBytes);
}

void NexusAccountService::OnFormResponse(network::SimpleURLLoader* loader,
                                         FormCallback done,
                                         std::optional<std::string> body) {
  const int status = loader->ResponseInfo() && loader->ResponseInfo()->headers
                         ? loader->ResponseInfo()->headers->response_code()
                         : 0;
  if (auto it = loaders_.find(loader); it != loaders_.end()) {
    loaders_.erase(it);
  }
  std::move(done).Run(body && status == 200 ? ParseTokenResponse(*body)
                                            : std::nullopt);
}

void NexusAccountService::OnCodeExchanged(
    std::optional<TokenResponse> response) {
  if (!response || !response->refresh_token) {
    return;
  }
  // A refresh of the previous sign-in would store its own refresh token over
  // the new one.
  CancelRequests();
  access_tokens_.clear();
  StoreRefreshToken(*response->refresh_token);
  if (response->id_token) {
    if (std::optional<AccountClaims> claims =
            ClaimsFromIdToken(*response->id_token)) {
      PrefService* prefs = profile_->GetPrefs();
      prefs->SetString(kAccountSubPref, claims->sub);
      prefs->SetString(kAccountEmailPref, claims->email);
      prefs->SetString(kAccountNamePref, claims->name);
    }
  }
  account_changed_.Notify();
  // The exchanged token is valid for the Nexus API and for nexus-one-sync.
  access_tokens_[kNexusApiResource] = {
      response->access_token,
      base::Time::Now() + response->expires_in - kExpiryMargin};
  if (response->id_token) {
    ConnectSync(response->access_token, *response->id_token);
  }
  RefreshProfilePolicy();
  ProcessQueue();
}

void NexusAccountService::ConnectSync(const std::string& access_token,
                                      const std::string& id_token) {
  PostForm(GURL(base::StrCat(
               {GetServiceEndpoints().account_origin, "/oauth2/v4/token"})),
           SyncExchangeBody(BUILDFLAG(NEXUS_BROWSER_CLIENT_ID), access_token,
                            id_token, DeviceName()),
           base::BindOnce(&NexusAccountService::OnSyncSession,
                          request_weak_factory_.GetWeakPtr()));
}

void NexusAccountService::EnsureSyncConnected() {
  if (!IsSignedIn() || IdentityManagerFactory::GetForProfile(&profile_.get())
                           ->HasPrimaryAccount(signin::ConsentLevel::kSignin)) {
    return;
  }
  connect_sync_on_refresh_ = true;
  access_tokens_.erase(kNexusSyncResource);
  GetAccessToken(kNexusSyncResource, std::string(), base::DoNothing());
}

void NexusAccountService::OnSyncSession(std::optional<TokenResponse> response) {
  // Without Sync the Nexus account still works for the assistant and Cloud.
  if (!response || !response->refresh_token || !response->id_token) {
    LOG(ERROR) << "Nexus sign-in: Nexus One Account refused the Sync session";
    return;
  }
  std::optional<AccountClaims> claims = ClaimsFromIdToken(*response->id_token);
  if (!claims) {
    return;
  }
  SignInNexusAccount(&profile_.get(),
                     {.account_id = claims->sub,
                      .email = claims->email,
                      .refresh_token = *response->refresh_token});
}

void NexusAccountService::GetAccessToken(const std::string& resource,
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

void NexusAccountService::ProcessQueue() {
  if (refreshing_ || queue_.empty() || !encryptor_) {
    return;
  }
  // A token cached by an earlier refresh answers its waiting requests.
  const std::string& resource = queue_.front().resource;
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
  PostForm(TokenUrl(), RefreshBody(*refresh_token, resource),
           base::BindOnce(&NexusAccountService::OnRefreshed,
                          request_weak_factory_.GetWeakPtr()));
}

void NexusAccountService::OnRefreshed(std::optional<TokenResponse> response) {
  const std::string resource = *std::exchange(refreshing_, std::nullopt);
  if (!response) {
    // A refused refresh token is revoked or reused: the account must sign in
    // again.
    SignOut();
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

void NexusAccountService::StoreRefreshToken(const std::string& refresh_token) {
  if (!encryptor_) {
    unsaved_refresh_token_ = refresh_token;
    return;
  }
  std::string encrypted;
  if (!encryptor_->EncryptString(refresh_token, &encrypted)) {
    return;
  }
  profile_->GetPrefs()->SetString(kAccountRefreshTokenPref,
                                  base::Base64Encode(encrypted));
}

std::optional<std::string> NexusAccountService::RefreshToken() const {
  std::string encrypted;
  std::string token;
  if (!encryptor_ ||
      !base::Base64Decode(
          profile_->GetPrefs()->GetString(kAccountRefreshTokenPref),
          &encrypted) ||
      !encryptor_->DecryptString(encrypted, &token) || token.empty()) {
    return std::nullopt;
  }
  return token;
}

void NexusAccountService::CancelRequests() {
  request_weak_factory_.InvalidateWeakPtrs();
  loaders_.clear();
  refreshing_.reset();
}

void NexusAccountService::FailQueue() {
  for (Request& request : std::exchange(queue_, {})) {
    std::move(request.callback).Run(std::nullopt);
  }
}

void NexusAccountService::SignOut() {
  // One account: Sync signs out with it.
  SignOutNexusAccount(&profile_.get());
  unsaved_refresh_token_.reset();
  CancelRequests();
  FailQueue();
  access_tokens_.clear();
  PrefService* prefs = profile_->GetPrefs();
  for (const char* name : {kAccountRefreshTokenPref, kAccountSubPref,
                           kAccountEmailPref, kAccountNamePref}) {
    prefs->ClearPref(name);
  }
  account_changed_.Notify();
}

base::CallbackListSubscription NexusAccountService::AddAccountChangedCallback(
    base::RepeatingClosure callback) {
  return account_changed_.Add(std::move(callback));
}

void NexusAccountService::RefreshProfilePolicy() {
  if (!IsSignedIn() ||
      !ProfilePolicyProvider::ForProfile(profile_->GetPath())) {
    policy_timer_.Stop();
    return;
  }
  if (!policy_timer_.IsRunning()) {
    policy_timer_.Start(FROM_HERE, kPolicyRefreshInterval, this,
                        &NexusAccountService::RefreshProfilePolicy);
  }
  GetAccessToken(kNexusApiResource, std::string(),
                 base::BindOnce(&NexusAccountService::FetchProfilePolicy,
                                request_weak_factory_.GetWeakPtr()));
}

void NexusAccountService::FetchProfilePolicy(
    std::optional<std::string> access_token) {
  if (!access_token) {
    return;
  }
  auto request = std::make_unique<network::ResourceRequest>();
  request->url =
      GURL(base::StrCat({Issuer(), "/api/nexus-one/zasady-profilu"}));
  request->credentials_mode = network::mojom::CredentialsMode::kOmit;
  request->headers.SetHeader(net::HttpRequestHeaders::kAuthorization,
                             base::StrCat({"Bearer ", *access_token}));
  std::unique_ptr<network::SimpleURLLoader> loader =
      network::SimpleURLLoader::Create(std::move(request),
                                       kPolicyTrafficAnnotation);
  network::SimpleURLLoader* raw = loader.get();
  loaders_.insert(std::move(loader));
  raw->DownloadToString(profile_->GetDefaultStoragePartition()
                            ->GetURLLoaderFactoryForBrowserProcess()
                            .get(),
                        base::BindOnce(&NexusAccountService::OnProfilePolicy,
                                       request_weak_factory_.GetWeakPtr(), raw),
                        kMaxPolicyBytes);
}

void NexusAccountService::OnProfilePolicy(network::SimpleURLLoader* loader,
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
      ProfilePolicyProvider::ForProfile(profile_->GetPath());
  if (!policy || !provider) {
    return;
  }
  PrefService* prefs = profile_->GetPrefs();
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

// static
void NexusSignInThrottle::MaybeAdd(
    content::NavigationThrottleRegistry& registry) {
  if (registry.GetNavigationHandle().IsInPrimaryMainFrame()) {
    registry.AddThrottle(std::make_unique<NexusSignInThrottle>(registry));
  }
}

NexusSignInThrottle::NexusSignInThrottle(
    content::NavigationThrottleRegistry& registry)
    : content::NavigationThrottle(registry) {}

NexusSignInThrottle::~NexusSignInThrottle() = default;

content::NavigationThrottle::ThrottleCheckResult
NexusSignInThrottle::WillStartRequest() {
  return Check();
}

content::NavigationThrottle::ThrottleCheckResult
NexusSignInThrottle::WillRedirectRequest() {
  return Check();
}

const char* NexusSignInThrottle::GetNameForLogging() {
  return "NexusSignInThrottle";
}

content::NavigationThrottle::ThrottleCheckResult NexusSignInThrottle::Check() {
  content::WebContents* contents = navigation_handle()->GetWebContents();
  Profile* profile = Profile::FromBrowserContext(contents->GetBrowserContext());
  // Chromium's own sign-in entry points (avatar menu, "Turn on sync") open
  // Nexus One Account's authorize page, which has no sign-in of its own: the
  // account is the Nexus account (ADR-0045).
  const std::string add_account =
      base::StrCat({GetServiceEndpoints().account_origin, "/oauth2/authorize"});
  if (navigation_handle()->GetURL().spec().starts_with(add_account)) {
    base::SequencedTaskRunner::GetCurrentDefault()->PostTask(
        FROM_HERE,
        base::BindOnce(
            [](base::WeakPtr<content::WebContents> contents) {
              if (contents) {
                NexusAccountService::Get(
                    Profile::FromBrowserContext(contents->GetBrowserContext()))
                    .StartSignInIn(*contents);
              }
            },
            contents->GetWeakPtr()));
    return CANCEL_AND_IGNORE;
  }
  // The Nexus page "signed in" still loads; the code is single-use and
  // already exchanged by the browser.
  NexusAccountService::Get(profile).MaybeCompleteSignIn(
      navigation_handle()->GetURL());
  return PROCEED;
}

}  // namespace nexus
