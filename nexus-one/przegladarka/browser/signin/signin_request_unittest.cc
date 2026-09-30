// Copyright 2026 Danaco. All rights reserved.
// Use of this source code is governed by the license in the LICENSE file.

#include "nexus/browser/signin/signin_request.h"

#include <string>

#include "net/base/url_util.h"
#include "testing/gtest/include/gtest/gtest.h"

namespace nexus {
namespace {

GURL Account() {
  return GURL("https://account.example");
}

std::string Query(const GURL& url, const std::string& key) {
  std::string value;
  EXPECT_TRUE(net::GetValueForKeyInQuery(url, key, &value)) << key;
  return value;
}

TEST(NexusSigninRequestTest, CreatesRandomRequestsWithPkceChallenge) {
  const SigninRequest first = SigninRequest::Create();
  const SigninRequest second = SigninRequest::Create();
  EXPECT_NE(first.state, second.state);
  EXPECT_NE(first.code_verifier, second.code_verifier);
  EXPECT_EQ(first.code_verifier.size(), 43u);
  // RFC 7636 appendix B test vector.
  SigninRequest vector{"state", "dBjftJeZ4CVP-mB92K27uhbUJU1p1r_wW1gFWFOEjXk"};
  EXPECT_EQ(vector.CodeChallenge(),
            "E9Melhoa2OwvFrEMTJguCHaoeK1t8URWbuGJSstw-cM");
}

TEST(NexusSigninRequestTest, BuildsTheAuthorizeUrl) {
  const SigninRequest request{"st4te-value", "verifier"};
  const GURL url = AuthorizeUrl(GURL("https://my.example"), Account(),
                                "nexus-browser", request);
  EXPECT_EQ(url.host(), "my.example");
  EXPECT_EQ(url.path(), "/oauth2/authorize");
  EXPECT_EQ(Query(url, "response_type"), "code");
  EXPECT_EQ(Query(url, "client_id"), "nexus-browser");
  EXPECT_EQ(Query(url, "redirect_uri"),
            "https://account.example/browser-signin/complete");
  EXPECT_EQ(Query(url, "scope"), kBrowserScopes);
  EXPECT_EQ(Query(url, "state"), "st4te-value");
  EXPECT_EQ(Query(url, "code_challenge"), request.CodeChallenge());
  EXPECT_EQ(Query(url, "code_challenge_method"), "S256");
}

TEST(NexusSigninRequestTest, AcceptsOnlyTheMatchingRedirect) {
  const SigninRequest request{"expected-state", "verifier"};
  const GURL redirect = RedirectUrl(Account());
  EXPECT_EQ(CodeFromRedirect(GURL("https://account.example/browser-signin/"
                                  "complete?code=abc&state=expected-state"),
                             redirect, request),
            "abc");
  for (const char* url :
       {"https://account.example/browser-signin/complete?code=abc&state=other",
        "https://account.example/browser-signin/complete?state=expected-state",
        "https://account.example/browser-signin/"
        "complete?code=&state=expected-state",
        "https://evil.example/browser-signin/"
        "complete?code=abc&state=expected-state",
        "https://account.example/other?code=abc&state=expected-state",
        "http://account.example/browser-signin/"
        "complete?code=abc&state=expected-state",
        "not a url"}) {
    EXPECT_EQ(CodeFromRedirect(GURL(url), redirect, request), std::nullopt)
        << url;
  }
}

TEST(NexusSigninRequestTest, EncodesTheTokenRequest) {
  const SigninRequest request{"state", "ver+ifier"};
  EXPECT_EQ(TokenRequestBody("nexus-browser", "c/d&e", request,
                             RedirectUrl(Account())),
            "grant_type=authorization_code&client_id=nexus-browser&code=c/"
            "d%26e&code_verifier=ver%2Bifier&redirect_uri=https://"
            "account.example/browser-signin/complete");
}

TEST(NexusSigninRequestTest, ParsesTokenAndUserInfoResponses) {
  const std::optional<TokenResponse> token = ParseTokenResponse(
      R"({"access_token":"at","refresh_token":"rt","expires_in":600})");
  ASSERT_TRUE(token);
  EXPECT_EQ(token->access_token, "at");
  EXPECT_EQ(token->refresh_token, "rt");
  EXPECT_FALSE(ParseTokenResponse(R"({"access_token":"at"})"));
  EXPECT_FALSE(
      ParseTokenResponse(R"({"access_token":"","refresh_token":"r"})"));
  EXPECT_FALSE(ParseTokenResponse("not json"));

  const std::optional<SignedInAccount> account =
      ParseUserInfo(R"({"id":"0199-account","email":"ada@example.com"})", "rt");
  ASSERT_TRUE(account);
  EXPECT_EQ(account->account_id, "0199-account");
  EXPECT_EQ(account->email, "ada@example.com");
  EXPECT_EQ(account->refresh_token, "rt");
  EXPECT_FALSE(ParseUserInfo(R"({"id":"x"})", "rt"));
  EXPECT_FALSE(ParseUserInfo(R"({"id":"","email":"a@b"})", "rt"));
  EXPECT_FALSE(ParseUserInfo("[]", "rt"));
}

}  // namespace
}  // namespace nexus
