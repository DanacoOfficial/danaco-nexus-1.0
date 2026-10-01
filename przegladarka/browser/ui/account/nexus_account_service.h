// Copyright 2026 Danaco. All rights reserved.
// Use of this source code is governed by the license in the LICENSE file.

#ifndef NEXUS_BROWSER_UI_ACCOUNT_NEXUS_ACCOUNT_SERVICE_H_
#define NEXUS_BROWSER_UI_ACCOUNT_NEXUS_ACCOUNT_SERVICE_H_

#include <map>
#include <memory>
#include <optional>
#include <set>
#include <string>
#include <vector>

#include "base/callback_list.h"
#include "base/containers/unique_ptr_adapters.h"
#include "base/functional/callback.h"
#include "base/memory/raw_ref.h"
#include "base/memory/scoped_refptr.h"
#include "base/memory/weak_ptr.h"
#include "base/supports_user_data.h"
#include "base/time/time.h"
#include "base/timer/timer.h"
#include "components/os_crypt/async/common/encryptor.h"
#include "content/public/browser/navigation_throttle.h"
#include "nexus/browser/account/nexus_oidc.h"

class BrowserWindowInterface;
class Profile;

namespace content {
class NavigationThrottleRegistry;
class WebContents;
}  // namespace content

namespace network {
class SimpleURLLoader;
}

namespace nexus {

// The profile's Nexus account (ADR-0043): sign-in through the Nexus OIDC
// provider, access tokens for the Nexus API and the Sync server. Refresh
// tokens rotate on every use, so refreshes run one at a time and the returned
// token is always stored.
class NexusAccountService : public base::SupportsUserData::Data {
 public:
  using TokenCallback =
      base::OnceCallback<void(std::optional<std::string> access_token)>;

  // The service of `profile` (the original profile of an incognito one).
  static NexusAccountService& Get(Profile* profile);

  // Issuer of the Nexus OIDC provider (//nexus/services, --nexus-issuer).
  static std::string Issuer();

  explicit NexusAccountService(Profile& profile);
  NexusAccountService(const NexusAccountService&) = delete;
  NexusAccountService& operator=(const NexusAccountService&) = delete;
  ~NexusAccountService() override;

  bool IsSignedIn() const;
  std::string Email() const;
  std::string Name() const;

  // Opens the Nexus sign-in page in a tab of `browser`.
  void StartSignIn(BrowserWindowInterface* browser);
  // Opens the Nexus sign-in page in `contents`.
  void StartSignInIn(content::WebContents& contents);

  // Completes a pending sign-in when `url` is its callback; returns whether it
  // was.
  bool MaybeCompleteSignIn(const GURL& url);

  // Access token for `resource` (kNexusApiResource, kNexusSyncResource);
  // nullopt when signed out or when the provider refuses. A non-empty
  // `rejected_token` was refused by a service: it is dropped from the cache so
  // a new one is issued.
  void GetAccessToken(const std::string& resource,
                      const std::string& rejected_token,
                      TokenCallback callback);

  void SignOut();

  // Connects Chromium Sync when the Nexus account is signed in without it (a
  // sign-in of an earlier version, or a refused exchange): the next refresh
  // for nexus-one-sync brings the ID token the exchange needs.
  void EnsureSyncConnected();

  // Runs `callback` after every sign-in and sign-out.
  base::CallbackListSubscription AddAccountChangedCallback(
      base::RepeatingClosure callback);

  // Fetches the profile's policies from Nexus and applies them (ADR-0048);
  // repeats every few hours while the account is signed in. Policies stay
  // when the fetch fails or the account signs out.
  void RefreshProfilePolicy();

 private:
  struct Request {
    std::string resource;
    TokenCallback callback;
  };

  void OnEncryptor(scoped_refptr<os_crypt_async::Encryptor> encryptor);
  using FormCallback = base::OnceCallback<void(std::optional<TokenResponse>)>;

  void PostForm(const GURL& url, const std::string& body, FormCallback done);
  // Signs Chromium (Sync) in with the same account: Nexus One Account trades
  // the Nexus sign-in for a browser session (ADR-0045).
  void ConnectSync(const std::string& access_token,
                   const std::string& id_token);
  void OnSyncSession(std::optional<TokenResponse> response);
  void OnFormResponse(network::SimpleURLLoader* loader,
                      FormCallback done,
                      std::optional<std::string> body);
  void OnCodeExchanged(std::optional<TokenResponse> response);
  void ProcessQueue();
  void OnRefreshed(std::optional<TokenResponse> response);
  // Drops token requests in flight; their responses are ignored.
  void CancelRequests();
  void FailQueue();
  void FetchProfilePolicy(std::optional<std::string> access_token);
  void OnProfilePolicy(network::SimpleURLLoader* loader,
                       std::optional<std::string> body);
  void StoreRefreshToken(const std::string& refresh_token);
  std::optional<std::string> RefreshToken() const;
  std::string DeviceId();

  const raw_ref<Profile> profile_;
  scoped_refptr<os_crypt_async::Encryptor> encryptor_;
  // A refresh token that arrived before the OS key; stored once it is there.
  std::optional<std::string> unsaved_refresh_token_;
  std::optional<PendingSignIn> pending_;
  std::map<std::string, std::pair<std::string, base::Time>> access_tokens_;
  base::RepeatingClosureList account_changed_;
  bool connect_sync_on_refresh_ = false;
  std::vector<Request> queue_;
  // Resource of the refresh in flight.
  std::optional<std::string> refreshing_;
  std::set<std::unique_ptr<network::SimpleURLLoader>, base::UniquePtrComparator>
      loaders_;
  base::RepeatingTimer policy_timer_;
  base::WeakPtrFactory<NexusAccountService> request_weak_factory_{this};
  base::WeakPtrFactory<NexusAccountService> weak_factory_{this};
};

// Lets the sign-in callback page load and hands its code to the service.
class NexusSignInThrottle : public content::NavigationThrottle {
 public:
  static void MaybeAdd(content::NavigationThrottleRegistry& registry);

  explicit NexusSignInThrottle(content::NavigationThrottleRegistry& registry);
  ~NexusSignInThrottle() override;

  // content::NavigationThrottle:
  ThrottleCheckResult WillStartRequest() override;
  ThrottleCheckResult WillRedirectRequest() override;
  const char* GetNameForLogging() override;

 private:
  ThrottleCheckResult Check();
};

}  // namespace nexus

#endif  // NEXUS_BROWSER_UI_ACCOUNT_NEXUS_ACCOUNT_SERVICE_H_
