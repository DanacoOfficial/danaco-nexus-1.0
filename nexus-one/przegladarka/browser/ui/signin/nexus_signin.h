// Copyright 2026 Danaco. All rights reserved.
// Use of this source code is governed by the license in the LICENSE file.

#ifndef NEXUS_BROWSER_UI_SIGNIN_NEXUS_SIGNIN_H_
#define NEXUS_BROWSER_UI_SIGNIN_NEXUS_SIGNIN_H_

#include <memory>
#include <optional>
#include <string>

#include "base/functional/callback.h"
#include "base/memory/weak_ptr.h"
#include "content/public/browser/web_contents_observer.h"
#include "content/public/browser/web_contents_user_data.h"
#include "nexus/browser/signin/signin_request.h"
#include "url/gurl.h"

class BrowserWindowInterface;
class Profile;

namespace network {
class SimpleURLLoader;
}

namespace nexus {

// Opens the Nexus Account sign-in in a new tab of `browser` (ADR-0019). When
// the account returns to the redirect URL, the code is exchanged, the account
// becomes the primary account of the profile and Sync starts against Nexus
// Sync.
void StartNexusSignin(BrowserWindowInterface* browser);

// Makes `account` the primary account of `profile` with Sync turned on.
void SignInNexusAccount(Profile* profile, const SignedInAccount& account);

// Watches the sign-in tab and finishes the sign-in.
class NexusSigninTabHelper
    : public content::WebContentsObserver,
      public content::WebContentsUserData<NexusSigninTabHelper> {
 public:
  ~NexusSigninTabHelper() override;

  // content::WebContentsObserver:
  void DidStartNavigation(content::NavigationHandle* navigation) override;
  void DidRedirectNavigation(content::NavigationHandle* navigation) override;

 private:
  friend class content::WebContentsUserData<NexusSigninTabHelper>;

  NexusSigninTabHelper(content::WebContents* contents,
                       SigninRequest request,
                       GURL account_origin);

  void MaybeFinish(const GURL& url);
  void OnToken(std::optional<std::string> body);
  void OnUserInfo(std::string refresh_token, std::optional<std::string> body);
  void Fetch(const GURL& url,
             std::optional<std::string> form_body,
             std::optional<std::string> bearer,
             base::OnceCallback<void(std::optional<std::string>)> callback);

  const SigninRequest request_;
  const GURL account_origin_;
  const GURL redirect_url_;
  bool finishing_ = false;
  std::unique_ptr<network::SimpleURLLoader> loader_;
  base::WeakPtrFactory<NexusSigninTabHelper> weak_factory_{this};

  WEB_CONTENTS_USER_DATA_KEY_DECL();
};

}  // namespace nexus

#endif  // NEXUS_BROWSER_UI_SIGNIN_NEXUS_SIGNIN_H_
