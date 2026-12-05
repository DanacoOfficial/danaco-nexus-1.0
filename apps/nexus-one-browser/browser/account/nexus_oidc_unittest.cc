// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl

#include "nexus/browser/account/nexus_oidc.h"

#include "base/base64url.h"
#include "net/base/url_util.h"
#include "testing/gtest/include/gtest/gtest.h"

namespace nexus {
namespace {

constexpr char kIssuer[] = "https://test.danaco-nexus.pl";

TEST(NexusOidcTest, BuildsTheAuthorizationRequestWithPkce) {
  // RFC 7636 appendix B.
  EXPECT_EQ(CodeChallenge("dBjftJeZ4CVP-mB92K27uhbUJU1p1r_wW1gFWFOEjXk"),
            "E9Melhoa2OwvFrEMTJguCHaoeK1t8URWbuGJSstw-cM");
  const PendingSignIn pending = NewPendingSignIn();
  EXPECT_GE(pending.verifier.size(), 43u);
  EXPECT_NE(pending.state, NewPendingSignIn().state);
  const GURL url =
      AuthorizeUrl(kIssuer, kDesktopClient, pending, "device-1", "Laptop Ani");
  EXPECT_EQ(url.GetWithoutRef().spec().substr(0, 45),
            "https://test.danaco-nexus.pl/oauth/authorize?");
  std::string value;
  ASSERT_TRUE(net::GetValueForKeyInQuery(url, "redirect_uri", &value));
  EXPECT_EQ(value, "https://test.danaco-nexus.pl/oauth/nexus-one/callback");
  ASSERT_TRUE(net::GetValueForKeyInQuery(url, "code_challenge", &value));
  EXPECT_EQ(value, CodeChallenge(pending.verifier));
  ASSERT_TRUE(net::GetValueForKeyInQuery(url, "client_id", &value));
  EXPECT_EQ(value, "nexus-one-desktop");
  ASSERT_TRUE(net::GetValueForKeyInQuery(url, "device_name", &value));
  EXPECT_EQ(value, "Laptop Ani");
}

TEST(NexusOidcTest, AcceptsOnlyTheIssuerCallbackWithItsState) {
  const GURL ok(
      "https://test.danaco-nexus.pl/oauth/nexus-one/callback?code=abc&state=s1"
      "&iss=https%3A%2F%2Ftest.danaco-nexus.pl");
  EXPECT_EQ(CodeFromCallback(ok, kIssuer, kDesktopClient, "s1"), "abc");
  EXPECT_FALSE(CodeFromCallback(ok, kIssuer, kDesktopClient, "other"));
  EXPECT_FALSE(CodeFromCallback(
      GURL("https://evil.example/oauth/nexus-one/callback?code=abc&state=s1"),
      kIssuer, kDesktopClient, "s1"));
  EXPECT_FALSE(CodeFromCallback(
      GURL("https://test.danaco-nexus.pl/oauth/nexus-one/callback?error=x&"
           "state=s1"),
      kIssuer, kDesktopClient, "s1"));
  // The callback of one client is not the callback of the other.
  EXPECT_FALSE(CodeFromCallback(ok, kIssuer, kAndroidClient, "s1"));
}

TEST(NexusOidcTest, TheAndroidAppIsAClientOfItsOwn) {
  const PendingSignIn pending = NewPendingSignIn();
  const GURL url =
      AuthorizeUrl(kIssuer, kAndroidClient, pending, "device-2", "Telefon Ani");
  std::string value;
  ASSERT_TRUE(net::GetValueForKeyInQuery(url, "client_id", &value));
  EXPECT_EQ(value, "nexus-one-android");
  ASSERT_TRUE(net::GetValueForKeyInQuery(url, "redirect_uri", &value));
  EXPECT_EQ(value, "https://test.danaco-nexus.pl/oauth/nexus-one/android");
  const GURL callback(
      "https://test.danaco-nexus.pl/oauth/nexus-one/android?code=xyz&state=s2");
  EXPECT_EQ(CodeFromCallback(callback, kIssuer, kAndroidClient, "s2"), "xyz");
  EXPECT_FALSE(CodeFromCallback(callback, kIssuer, kDesktopClient, "s2"));
  EXPECT_EQ(CodeExchangeBody(kIssuer, kAndroidClient, "c", "v"),
            "grant_type=authorization_code&code=c&redirect_uri=https%3A%2F%2F"
            "test.danaco-nexus.pl%2Foauth%2Fnexus-one%2Fandroid&client_id="
            "nexus-one-android&code_verifier=v");
}

TEST(NexusOidcTest, FormsTokenRequests) {
  EXPECT_EQ(CodeExchangeBody(kIssuer, kDesktopClient, "c d", "v"),
            "grant_type=authorization_code&code=c+d&redirect_uri=https%3A%2F%"
            "2Ftest.danaco-nexus.pl%2Foauth%2Fnexus-one%2Fcallback&client_id="
            "nexus-one-desktop&code_verifier=v");
  EXPECT_EQ(RefreshBody(kDesktopClient, "r/1", kNexusSyncResource),
            "grant_type=refresh_token&refresh_token=r%2F1&client_id=nexus-one-"
            "desktop&resource=nexus-one-sync");
}

TEST(NexusOidcTest, FormsTheSyncTokenExchange) {
  EXPECT_EQ(
      SyncExchangeBody("nexus-browser", "a.b.c", "i.d.t", "Nexus One (pc)"),
      "grant_type=urn%3Aietf%3Aparams%3Aoauth%3Agrant-type%3Atoken-"
      "exchange&client_id=nexus-browser&subject_token=a.b.c&subject_"
      "token_type=urn%3Aietf%3Aparams%3Aoauth%3Atoken-type%3Aaccess_"
      "token&actor_token=i.d.t&actor_token_type=urn%3Aietf%3Aparams%3A"
      "oauth%3Atoken-type%3Aid_token&device_name=Nexus+One+%28pc%29");
}

TEST(NexusOidcTest, FormsTheRefreshOfTheBrowserSession) {
  EXPECT_EQ(
      BrowserRefreshBody("nexus-browser", "r/1", "https://scope.example/sync"),
      "grant_type=refresh_token&refresh_token=r%2F1&client_id=nexus-"
      "browser&scope=https%3A%2F%2Fscope.example%2Fsync");
}

TEST(NexusOidcTest, ParsesTokensAndAccountClaims) {
  EXPECT_FALSE(ParseTokenResponse("{}"));
  EXPECT_FALSE(ParseTokenResponse("not json"));
  const auto response = ParseTokenResponse(
      R"({"access_token":"a","expires_in":600,"refresh_token":"r",)"
      R"("id_token":"x.y.z"})");
  ASSERT_TRUE(response);
  EXPECT_EQ(response->access_token, "a");
  EXPECT_EQ(response->expires_in, base::Seconds(600));
  EXPECT_EQ(response->refresh_token, "r");
  EXPECT_EQ(ParseTokenResponse(R"({"access_token":"a"})")->expires_in,
            base::Seconds(900));

  std::string payload;
  base::Base64UrlEncode(
      R"({"sub":"u-1","email":"ania@example.com","name":"Ania","nonce":"n-1"})",
      base::Base64UrlEncodePolicy::OMIT_PADDING, &payload);
  const auto claims = ClaimsFromIdToken("h." + payload + ".sig");
  ASSERT_TRUE(claims);
  EXPECT_EQ(claims->sub, "u-1");
  EXPECT_EQ(claims->email, "ania@example.com");
  EXPECT_EQ(claims->name, "Ania");
  EXPECT_EQ(claims->nonce, "n-1");
  EXPECT_FALSE(ClaimsFromIdToken("not-a-jwt"));
  std::string no_sub;
  base::Base64UrlEncode(R"({"email":"x"})",
                        base::Base64UrlEncodePolicy::OMIT_PADDING, &no_sub);
  EXPECT_FALSE(ClaimsFromIdToken("h." + no_sub + ".s"));
}

}  // namespace
}  // namespace nexus
