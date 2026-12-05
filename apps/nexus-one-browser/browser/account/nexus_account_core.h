// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-one-browser/browser/account/nexus_account_core.h
// Responsibility:   Implements nexus_account_core.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl

#ifndef NEXUS_BROWSER_ACCOUNT_NEXUS_ACCOUNT_CORE_H_
#define NEXUS_BROWSER_ACCOUNT_NEXUS_ACCOUNT_CORE_H_

#include <map>
#include <memory>
#include <optional>
#include <set>
#include <string>
#include <vector>

#include "base/callback_list.h"
#include "base/containers/unique_ptr_adapters.h"
#include "base/files/file_path.h"
#include "base/functional/callback.h"
#include "base/memory/raw_ptr.h"
#include "base/memory/scoped_refptr.h"
#include "base/memory/weak_ptr.h"
#include "base/time/time.h"
#include "base/timer/timer.h"
#include "nexus/browser/account/nexus_oidc.h"
#include "nexus/browser/account/token_sealer.h"
#include "nexus/services/service_endpoints.h"
#include "url/gurl.h"

class PrefService;

namespace network {
class SharedURLLoaderFactory;
class SimpleURLLoader;
}  // namespace network

namespace nexus {

// The browser's own account (Nexus One Account, the identity stack of Chromium
// Sync) that the Nexus sign-in is traded for.
struct BrowserAccount {
  // Gaia id of the identity stack: the Nexus One account id.
  std::string account_id;
  std::string email;
  // Refresh token of the browser session; it does not rotate.
  std::string refresh_token;
};

// The profile's Nexus account (ADR-0043), the part that does not depend on
// //chrome/browser/ui: sign-in through the Nexus OIDC provider, access tokens
// for the Nexus API and the Sync server, the profile policies (ADR-0048).
// Refresh tokens rotate on every use, so refreshes run one at a time and the
// returned token is always stored.
//
// The desktop (//nexus/browser/ui/account) and Android
// (//nexus/browser/android) wrap it and supply what differs: how the sign-in
// page is opened, how the browser account is handed to Chromium and where the
// keys come from.
class NexusAccountCore {
 public:
  using TokenCallback =
      base::OnceCallback<void(std::optional<std::string> access_token)>;

  class Delegate {
   public:
    virtual ~Delegate() = default;

    // Whether Chromium already has the Nexus account as its primary account.
    virtual bool HasBrowserAccount() = 0;

    // Nexus One Account traded the Nexus sign-in for a browser session:
    // Chromium signs this account in and turns Sync on.
    virtual void SignInBrowserAccount(const BrowserAccount& account) = 0;

    // The Nexus account signed out: Chromium signs out with it.
    virtual void SignOutBrowserAccount() = 0;
  };

  struct Params {
    Params();
    Params(Params&&);
    Params& operator=(Params&&);
    ~Params();

    raw_ptr<PrefService> prefs;
    // Directory of the profile; locates the profile policy provider.
    base::FilePath profile_path;
    scoped_refptr<network::SharedURLLoaderFactory> url_loader_factory;
    std::unique_ptr<TokenSealer> sealer;
    raw_ptr<Delegate> delegate;
    ServiceEndpoints endpoints;
    // The OIDC client of this platform.
    OidcClient client = kDesktopClient;
    // Public client of Nexus One Account the browser session belongs to.
    std::string browser_client_id;
    // Keep the refresh token of the browser session (Android, where Chromium
    // has no token service of its own to hold it).
    bool keep_browser_session = false;
  };

  explicit NexusAccountCore(Params params);
  NexusAccountCore(const NexusAccountCore&) = delete;
  NexusAccountCore& operator=(const NexusAccountCore&) = delete;
  ~NexusAccountCore();

  bool IsSignedIn() const;
  std::string Email() const;
  std::string Name() const;

  // Starts a sign-in: the authorize page of the Nexus OIDC provider, which
  // the platform opens. A newer sign-in replaces a pending one.
  GURL BeginSignIn();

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

  // Access token of the browser session for the OAuth `scope` of a Chromium
  // consumer (Sync, user info); needs Params::keep_browser_session. A refused
  // session signs the account out.
  void GetBrowserAccessToken(const std::string& scope, TokenCallback callback);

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

  const ServiceEndpoints& endpoints() const { return params_.endpoints; }

 private:
  struct Request {
    std::string resource;
    TokenCallback callback;
  };

  // `status` is the HTTP status of the answer, 0 without one; `response` is
  // set only for a 200 with a token.
  using FormCallback =
      base::OnceCallback<void(int status, std::optional<TokenResponse>)>;

  void OnSealerReady();
  GURL TokenUrl() const;
  std::string DeviceName() const;
  std::string DeviceId();

  void PostForm(const GURL& url, const std::string& body, FormCallback done);
  // Trades the Nexus sign-in for a browser session: Nexus One Account is the
  // identity stack Chromium Sync uses (ADR-0045).
  void ConnectSync(const std::string& access_token,
                   const std::string& id_token);
  void OnSyncSession(int status, std::optional<TokenResponse> response);
  void OnFormResponse(network::SimpleURLLoader* loader,
                      FormCallback done,
                      std::optional<std::string> body);
  void OnCodeExchanged(int status, std::optional<TokenResponse> response);
  void ProcessQueue();
  void OnRefreshed(int status, std::optional<TokenResponse> response);
  void OnBrowserTokenRefreshed(TokenCallback callback,
                               int status,
                               std::optional<TokenResponse> response);
  // Drops token requests in flight; their responses are ignored.
  void CancelRequests();
  void FailQueue();
  void FetchProfilePolicy(std::optional<std::string> access_token);
  void OnProfilePolicy(network::SimpleURLLoader* loader,
                       std::optional<std::string> body);
  void StoreSealed(const char* pref, const std::string& token);
  std::optional<std::string> ReadSealed(const char* pref) const;
  void StoreRefreshToken(const std::string& refresh_token);
  std::optional<std::string> RefreshToken() const;

  Params params_;
  // A refresh token that arrived before the key; stored once it is there.
  std::optional<std::string> unsaved_refresh_token_;
  std::optional<std::string> unsaved_session_token_;
  std::optional<PendingSignIn> pending_;
  // Nonce of the sign-in whose code is being exchanged; the id_token of the
  // answer must carry it (OIDC Core 3.1.3.7).
  std::string expected_nonce_;
  std::map<std::string, std::pair<std::string, base::Time>> access_tokens_;
  base::RepeatingClosureList account_changed_;
  bool connect_sync_on_refresh_ = false;
  std::vector<Request> queue_;
  // Resource of the refresh in flight.
  std::optional<std::string> refreshing_;
  std::set<std::unique_ptr<network::SimpleURLLoader>, base::UniquePtrComparator>
      loaders_;
  base::RepeatingTimer policy_timer_;
  base::WeakPtrFactory<NexusAccountCore> request_weak_factory_{this};
  base::WeakPtrFactory<NexusAccountCore> weak_factory_{this};
};

}  // namespace nexus

#endif  // NEXUS_BROWSER_ACCOUNT_NEXUS_ACCOUNT_CORE_H_

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
