// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl

#include "nexus/browser/account/nexus_account_core.h"

#include <map>
#include <memory>
#include <string>
#include <vector>

#include "base/base64url.h"
#include "base/run_loop.h"
#include "base/strings/strcat.h"
#include "base/strings/string_util.h"
#include "base/test/task_environment.h"
#include "base/test/test_future.h"
#include "components/prefs/testing_pref_service.h"
#include "net/base/url_util.h"
#include "net/http/http_status_code.h"
#include "nexus/browser/account/nexus_account_prefs.h"
#include "nexus/browser/profiles/profile_kind.h"
#include "services/network/public/cpp/resource_request.h"
#include "services/network/public/cpp/weak_wrapper_shared_url_loader_factory.h"
#include "services/network/test/test_url_loader_factory.h"
#include "services/network/test/test_utils.h"
#include "testing/gtest/include/gtest/gtest.h"

namespace nexus {
namespace {

constexpr char kIssuer[] = "https://test.danaco-nexus.pl";
constexpr char kAccountOrigin[] = "https://test.danaco-nexus.pl/account";
constexpr char kBrowserClient[] = "nexus-browser";

std::string IdToken(std::string_view sub,
                    std::string_view email,
                    std::string_view nonce = "") {
  std::string payload;
  const std::string nonce_claim =
      nonce.empty() ? std::string()
                    : base::StrCat({R"(,"nonce":")", nonce, "\""});
  base::Base64UrlEncode(base::StrCat({R"({"sub":")", sub, R"(","email":")",
                                      email, R"(","name":"Ala")", nonce_claim,
                                      "}"}),
                        base::Base64UrlEncodePolicy::OMIT_PADDING, &payload);
  return base::StrCat({"h.", payload, ".sig"});
}

std::string TokenAnswer(std::string_view access,
                        std::string_view refresh = "",
                        std::string_view id_token = "") {
  std::string json =
      base::StrCat({R"({"access_token":")", access, R"(","expires_in":900)"});
  if (!refresh.empty()) {
    base::StrAppend(&json, {R"(,"refresh_token":")", refresh, "\""});
  }
  if (!id_token.empty()) {
    base::StrAppend(&json, {R"(,"id_token":")", id_token, "\""});
  }
  return base::StrCat({json, "}"});
}

// Keeps tokens readable behind a marker, so a test can tell sealed from plain.
class FakeSealer : public TokenSealer {
 public:
  explicit FakeSealer(bool ready) : ready_(ready) {}

  void MakeReady() {
    ready_ = true;
    if (waiting_) {
      std::move(waiting_).Run();
    }
  }

  void WhenReady(base::OnceClosure ready) override {
    if (ready_) {
      std::move(ready).Run();
      return;
    }
    waiting_ = std::move(ready);
  }
  bool IsReady() const override { return ready_; }
  bool Seal(const std::string& plain, std::string* sealed) override {
    *sealed = "sealed:" + plain;
    return true;
  }
  bool Unseal(const std::string& sealed, std::string* plain) override {
    if (!sealed.starts_with("sealed:")) {
      return false;
    }
    *plain = sealed.substr(7);
    return true;
  }

 private:
  bool ready_;
  base::OnceClosure waiting_;
};

class FakeDelegate : public NexusAccountCore::Delegate {
 public:
  bool HasBrowserAccount() override { return has_account; }
  void SignInBrowserAccount(const BrowserAccount& account) override {
    signed_in.push_back(account);
    has_account = true;
  }
  void SignOutBrowserAccount() override {
    ++sign_outs;
    has_account = false;
  }

  bool has_account = false;
  std::vector<BrowserAccount> signed_in;
  int sign_outs = 0;
};

class NexusAccountCoreTest : public testing::Test {
 protected:
  NexusAccountCoreTest() {
    RegisterAccountProfilePrefs(prefs_.registry());
    RegisterProfileKindPrefs(prefs_.registry());
    factory_.SetInterceptor(base::BindRepeating(
        [](std::vector<std::pair<std::string, std::string>>* seen,
           const network::ResourceRequest& request) {
          seen->emplace_back(request.url.spec(),
                             network::GetUploadData(request));
        },
        &requests_));
  }

  void Create(bool sealer_ready = true,
              const OidcClient& client = kDesktopClient,
              bool keep_browser_session = false) {
    NexusAccountCore::Params params;
    params.prefs = &prefs_;
    params.profile_path = base::FilePath(FILE_PATH_LITERAL("/nonexistent"));
    params.url_loader_factory = factory_.GetSafeWeakWrapper();
    auto sealer = std::make_unique<FakeSealer>(sealer_ready);
    sealer_ = sealer.get();
    params.sealer = std::move(sealer);
    params.delegate = &delegate_;
    params.endpoints.issuer = kIssuer;
    params.endpoints.account_origin = kAccountOrigin;
    params.client = client;
    params.browser_client_id = kBrowserClient;
    params.keep_browser_session = keep_browser_session;
    core_ = std::make_unique<NexusAccountCore>(std::move(params));
  }

  void Answer(std::string_view url, std::string content, int status = 200) {
    factory_.AddResponse(std::string(url), std::move(content),
                         static_cast<net::HttpStatusCode>(status));
  }

  // Signs in through the authorize page and the callback of `client`.
  void SignIn(const OidcClient& client = kDesktopClient) {
    const GURL authorize = core_->BeginSignIn();
    std::string state;
    ASSERT_TRUE(net::GetValueForKeyInQuery(authorize, "state", &state));
    std::string nonce;
    ASSERT_TRUE(net::GetValueForKeyInQuery(authorize, "nonce", &nonce));
    Answer(base::StrCat({kIssuer, "/oauth/token"}),
           TokenAnswer("at-1", "rt-1",
                       IdToken("home-1", "ala@example.com", nonce)));
    Answer(base::StrCat({kAccountOrigin, "/oauth2/v4/token"}),
           TokenAnswer("browser-at", "browser-rt",
                       IdToken("one-1", "ala@example.com")));
    ASSERT_TRUE(core_->MaybeCompleteSignIn(GURL(base::StrCat(
        {kIssuer, client.callback_path, "?code=c-1&state=", state}))));
    base::RunLoop().RunUntilIdle();
  }

  std::optional<std::string> Token(const std::string& resource,
                                   const std::string& rejected = "") {
    base::test::TestFuture<std::optional<std::string>> token;
    core_->GetAccessToken(resource, rejected, token.GetCallback());
    return token.Get();
  }

  size_t Requests(std::string_view url) const {
    size_t count = 0;
    for (const auto& [seen_url, body] : requests_) {
      count += seen_url == url;
    }
    return count;
  }

  base::test::SingleThreadTaskEnvironment task_environment_;
  TestingPrefServiceSimple prefs_;
  network::TestURLLoaderFactory factory_;
  std::vector<std::pair<std::string, std::string>> requests_;
  FakeDelegate delegate_;
  raw_ptr<FakeSealer> sealer_ = nullptr;
  std::unique_ptr<NexusAccountCore> core_;
};

TEST_F(NexusAccountCoreTest, SignsInAndHandsTheBrowserAccountToChromium) {
  Create();
  ASSERT_FALSE(core_->IsSignedIn());
  EXPECT_EQ(Token(kNexusApiResource), std::nullopt);
  SignIn();

  EXPECT_TRUE(core_->IsSignedIn());
  EXPECT_EQ(core_->Email(), "ala@example.com");
  EXPECT_EQ(core_->Name(), "Ala");
  ASSERT_EQ(delegate_.signed_in.size(), 1u);
  EXPECT_EQ(delegate_.signed_in[0].account_id, "one-1");
  EXPECT_EQ(delegate_.signed_in[0].refresh_token, "browser-rt");
  // The code exchange and the Sync exchange, in this order.
  ASSERT_EQ(requests_.size(), 2u);
  EXPECT_NE(requests_[0].second.find("grant_type=authorization_code&code=c-1"),
            std::string::npos);
  EXPECT_NE(requests_[0].second.find("client_id=nexus-one-desktop"),
            std::string::npos);
  EXPECT_NE(requests_[1].second.find("subject_token=at-1"), std::string::npos);
  EXPECT_NE(requests_[1].second.find("client_id=nexus-browser"),
            std::string::npos);
  // The refresh token is stored sealed, never in the clear.
  const std::string stored = prefs_.GetString(kAccountRefreshTokenPref);
  EXPECT_FALSE(stored.empty());
  EXPECT_EQ(stored.find("rt-1"), std::string::npos);
  // A desktop core leaves the browser session to Chromium's token service.
  EXPECT_TRUE(prefs_.GetString(kAccountBrowserSessionPref).empty());
}

TEST_F(NexusAccountCoreTest, TheExchangedTokenServesTheApiAndRefreshesRotate) {
  Create();
  SignIn();
  requests_.clear();
  EXPECT_EQ(Token(kNexusApiResource), "at-1");
  EXPECT_EQ(Token(kNexusApiResource, "other"), "at-1");
  EXPECT_TRUE(requests_.empty());

  Answer(base::StrCat({kIssuer, "/oauth/token"}), TokenAnswer("at-2", "rt-2"));
  EXPECT_EQ(Token(kNexusApiResource, "at-1"), "at-2");
  ASSERT_EQ(requests_.size(), 1u);
  EXPECT_NE(requests_[0].second.find("refresh_token=rt-1"), std::string::npos);
  EXPECT_NE(requests_[0].second.find("resource=nexus-api"), std::string::npos);

  // Each resource has its own token and the rotated refresh token is used.
  Answer(base::StrCat({kIssuer, "/oauth/token"}), TokenAnswer("at-3", "rt-3"));
  EXPECT_EQ(Token(kNexusSyncResource), "at-3");
  EXPECT_NE(requests_[1].second.find("refresh_token=rt-2"), std::string::npos);
}

TEST_F(NexusAccountCoreTest, QueuedRequestsOfTwoResourcesGetTheirOwnTokens) {
  Create();
  SignIn();
  requests_.clear();
  const std::string token_url = base::StrCat({kIssuer, "/oauth/token"});
  base::test::TestFuture<std::optional<std::string>> sync;
  base::test::TestFuture<std::optional<std::string>> api_first;
  base::test::TestFuture<std::optional<std::string>> api_second;

  // Three requests are queued before the first refresh ends; the two for the
  // API wait behind the one for Sync and must not receive the Sync token.
  Answer(token_url, TokenAnswer("at-sync", "rt-2"));
  core_->GetAccessToken(kNexusSyncResource, "", sync.GetCallback());
  core_->GetAccessToken(kNexusApiResource, "at-1", api_first.GetCallback());
  core_->GetAccessToken(kNexusApiResource, "", api_second.GetCallback());
  EXPECT_EQ(sync.Get(), "at-sync");

  Answer(token_url, TokenAnswer("at-api", "rt-3"));
  EXPECT_EQ(api_first.Get(), "at-api");
  EXPECT_EQ(api_second.Get(), "at-api");
  EXPECT_EQ(Requests(token_url), 2u);
}

TEST_F(NexusAccountCoreTest, AServerErrorKeepsTheAccountARefusalSignsOut) {
  Create();
  SignIn();
  Answer(base::StrCat({kIssuer, "/oauth/token"}), "", 503);
  EXPECT_EQ(Token(kNexusApiResource, "at-1"), std::nullopt);
  EXPECT_TRUE(core_->IsSignedIn());
  EXPECT_EQ(delegate_.sign_outs, 0);

  Answer(base::StrCat({kIssuer, "/oauth/token"}),
         R"({"error":"invalid_grant"})", 400);
  EXPECT_EQ(Token(kNexusApiResource, "at-1"), std::nullopt);
  EXPECT_FALSE(core_->IsSignedIn());
  EXPECT_EQ(delegate_.sign_outs, 1);
  EXPECT_EQ(core_->Email(), "");
  EXPECT_TRUE(prefs_.GetString(kAccountRefreshTokenPref).empty());
}

TEST_F(NexusAccountCoreTest,
       IgnoresACallbackWithAForeignStateOrOfAnotherClient) {
  Create();
  const GURL authorize = core_->BeginSignIn();
  std::string state;
  ASSERT_TRUE(net::GetValueForKeyInQuery(authorize, "state", &state));
  EXPECT_FALSE(core_->MaybeCompleteSignIn(GURL(
      base::StrCat({kIssuer, "/oauth/nexus-one/callback?code=x&state=no"}))));
  EXPECT_FALSE(core_->MaybeCompleteSignIn(GURL(base::StrCat(
      {kIssuer, "/oauth/nexus-one/android?code=x&state=", state}))));
  EXPECT_TRUE(requests_.empty());
}

// A token answer whose nonce is not the one of the authorize request, or has
// none, is not this sign-in: nothing is stored and Sync is not contacted.
TEST_F(NexusAccountCoreTest, RejectsAnIdTokenWithAForeignOrMissingNonce) {
  for (const std::string_view nonce : {"foreign-nonce", ""}) {
    Create();
    const GURL authorize = core_->BeginSignIn();
    std::string state;
    ASSERT_TRUE(net::GetValueForKeyInQuery(authorize, "state", &state));
    Answer(base::StrCat({kIssuer, "/oauth/token"}),
           TokenAnswer("at-1", "rt-1",
                       IdToken("home-1", "ala@example.com", nonce)));
    ASSERT_TRUE(core_->MaybeCompleteSignIn(GURL(base::StrCat(
        {kIssuer, "/oauth/nexus-one/callback?code=c-1&state=", state}))));
    base::RunLoop().RunUntilIdle();
    EXPECT_FALSE(core_->IsSignedIn());
    EXPECT_EQ(Requests(base::StrCat({kAccountOrigin, "/oauth2/v4/token"})),
              0u);
  }
}

TEST_F(NexusAccountCoreTest, RejectsASignInWithoutAnIdToken) {
  Create();
  const GURL authorize = core_->BeginSignIn();
  std::string state;
  ASSERT_TRUE(net::GetValueForKeyInQuery(authorize, "state", &state));
  Answer(base::StrCat({kIssuer, "/oauth/token"}), TokenAnswer("at-1", "rt-1"));
  ASSERT_TRUE(core_->MaybeCompleteSignIn(GURL(base::StrCat(
      {kIssuer, "/oauth/nexus-one/callback?code=c-1&state=", state}))));
  base::RunLoop().RunUntilIdle();
  EXPECT_FALSE(core_->IsSignedIn());
}

TEST_F(NexusAccountCoreTest, ConnectsSyncOfAnAccountSignedInWithoutIt) {
  Create();
  const GURL authorize = core_->BeginSignIn();
  std::string state;
  ASSERT_TRUE(net::GetValueForKeyInQuery(authorize, "state", &state));
  std::string nonce;
  ASSERT_TRUE(net::GetValueForKeyInQuery(authorize, "nonce", &nonce));
  Answer(base::StrCat({kIssuer, "/oauth/token"}),
         TokenAnswer("at-1", "rt-1",
                     IdToken("home-1", "ala@example.com", nonce)));
  Answer(base::StrCat({kAccountOrigin, "/oauth2/v4/token"}), "", 503);
  ASSERT_TRUE(core_->MaybeCompleteSignIn(GURL(base::StrCat(
      {kIssuer, "/oauth/nexus-one/callback?code=c-1&state=", state}))));
  base::RunLoop().RunUntilIdle();
  EXPECT_TRUE(core_->IsSignedIn());
  EXPECT_TRUE(delegate_.signed_in.empty());

  // The refresh for nexus-one-sync brings the ID token the exchange needs.
  Answer(base::StrCat({kIssuer, "/oauth/token"}),
         TokenAnswer("at-2", "rt-2", IdToken("home-1", "ala@example.com")));
  Answer(base::StrCat({kAccountOrigin, "/oauth2/v4/token"}),
         TokenAnswer("browser-at", "browser-rt",
                     IdToken("one-1", "ala@example.com")));
  core_->EnsureSyncConnected();
  base::RunLoop().RunUntilIdle();
  ASSERT_EQ(delegate_.signed_in.size(), 1u);
  EXPECT_EQ(delegate_.signed_in[0].account_id, "one-1");

  // Nothing more to do once Chromium has the account.
  const size_t requests = requests_.size();
  core_->EnsureSyncConnected();
  base::RunLoop().RunUntilIdle();
  EXPECT_EQ(requests_.size(), requests);
}

TEST_F(NexusAccountCoreTest, HoldsTokensUntilTheKeyArrives) {
  Create(/*sealer_ready=*/false);
  SignIn();
  // Not sealed yet: the account is signed in on the strength of memory alone.
  EXPECT_TRUE(core_->IsSignedIn());
  EXPECT_TRUE(prefs_.GetString(kAccountRefreshTokenPref).empty());
  sealer_->MakeReady();
  EXPECT_FALSE(prefs_.GetString(kAccountRefreshTokenPref).empty());
  EXPECT_TRUE(core_->IsSignedIn());
}

TEST_F(NexusAccountCoreTest, TheAndroidClientKeepsTheBrowserSession) {
  Create(/*sealer_ready=*/true, kAndroidClient,
         /*keep_browser_session=*/true);
  SignIn(kAndroidClient);
  EXPECT_NE(requests_[0].second.find("client_id=nexus-one-android"),
            std::string::npos);
  EXPECT_NE(requests_[0].second.find(
                "redirect_uri=https%3A%2F%2Ftest.danaco-nexus.pl%2Foauth%2F"
                "nexus-one%2Fandroid"),
            std::string::npos);
  // The session token is kept sealed, never in the clear.
  EXPECT_FALSE(prefs_.GetString(kAccountBrowserSessionPref).empty());
  EXPECT_EQ(prefs_.GetString(kAccountBrowserSessionPref).find("browser-rt"),
            std::string::npos);

  // Tokens for Chromium's consumers come from the kept session.
  requests_.clear();
  Answer(base::StrCat({kAccountOrigin, "/oauth2/v4/token"}),
         TokenAnswer("sync-at"));
  base::test::TestFuture<std::optional<std::string>> token;
  core_->GetBrowserAccessToken("sync-scope", token.GetCallback());
  EXPECT_EQ(token.Get(), "sync-at");
  ASSERT_EQ(requests_.size(), 1u);
  EXPECT_EQ(requests_[0].second,
            "grant_type=refresh_token&refresh_token=browser-rt&client_id="
            "nexus-browser&scope=sync-scope");

  // A revoked session signs the whole account out.
  Answer(base::StrCat({kAccountOrigin, "/oauth2/v4/token"}),
         R"({"error":"invalid_grant"})", 400);
  base::test::TestFuture<std::optional<std::string>> refused;
  core_->GetBrowserAccessToken("sync-scope", refused.GetCallback());
  EXPECT_EQ(refused.Get(), std::nullopt);
  EXPECT_FALSE(core_->IsSignedIn());
  EXPECT_TRUE(prefs_.GetString(kAccountBrowserSessionPref).empty());
}

TEST_F(NexusAccountCoreTest, WithoutASessionThereIsNoBrowserToken) {
  Create(/*sealer_ready=*/true, kAndroidClient,
         /*keep_browser_session=*/true);
  base::test::TestFuture<std::optional<std::string>> token;
  core_->GetBrowserAccessToken("sync-scope", token.GetCallback());
  EXPECT_EQ(token.Get(), std::nullopt);
  EXPECT_TRUE(requests_.empty());
}

TEST_F(NexusAccountCoreTest, TellsSubscribersOfSignInAndSignOut) {
  Create();
  int changes = 0;
  base::CallbackListSubscription subscription =
      core_->AddAccountChangedCallback(base::BindRepeating(
          [](int* count) { ++*count; }, base::Unretained(&changes)));
  SignIn();
  EXPECT_EQ(changes, 1);
  core_->SignOut();
  EXPECT_EQ(changes, 2);
  EXPECT_FALSE(core_->IsSignedIn());
  EXPECT_EQ(delegate_.sign_outs, 1);
}

}  // namespace
}  // namespace nexus
