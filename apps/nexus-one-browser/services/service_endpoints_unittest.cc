// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl

#include "nexus/services/service_endpoints.h"

#include "base/command_line.h"
#include "nexus/services/buildflags.h"
#include "testing/gtest/include/gtest/gtest.h"

namespace nexus {
namespace {

TEST(ServiceEndpointsTest, BuiltInWithoutSwitches) {
  const ServiceEndpoints endpoints =
      ServiceEndpointsFor(base::CommandLine(base::CommandLine::NO_PROGRAM));
  EXPECT_EQ(endpoints.issuer, BUILDFLAG(NEXUS_ISSUER));
  EXPECT_EQ(endpoints.account_origin, BUILDFLAG(NEXUS_ACCOUNT_ORIGIN));
  EXPECT_EQ(endpoints.sync_url, BUILDFLAG(NEXUS_SYNC_URL));
  EXPECT_EQ(endpoints.portal_origin, BUILDFLAG(NEXUS_PORTAL_ORIGIN));
  EXPECT_EQ(endpoints.assistant_api, BUILDFLAG(NEXUS_ASSISTANT_API));
  EXPECT_EQ(endpoints.cloud_api, BUILDFLAG(NEXUS_CLOUD_API));
  EXPECT_EQ(endpoints.protection_list_url,
            ProtectionListUrlFor(BUILDFLAG(NEXUS_UPDATE_CHECK_URL)));
}

TEST(ServiceEndpointsTest, IssuerMovesTheNexusApi) {
  base::CommandLine command_line(base::CommandLine::NO_PROGRAM);
  command_line.AppendSwitchASCII(kIssuerSwitch, "https://test.nexus.example/");
  ServiceEndpoints endpoints = ServiceEndpointsFor(command_line);
  EXPECT_EQ(endpoints.issuer, "https://test.nexus.example");
  EXPECT_EQ(endpoints.assistant_api, "https://test.nexus.example");
  EXPECT_EQ(endpoints.cloud_api, "https://test.nexus.example");
  // An API switch still wins over the issuer.
  command_line.AppendSwitchASCII(kCloudApiSwitch, "http://localhost:9000");
  endpoints = ServiceEndpointsFor(command_line);
  EXPECT_EQ(endpoints.assistant_api, "https://test.nexus.example");
  EXPECT_EQ(endpoints.cloud_api, "http://localhost:9000");
}

TEST(ServiceEndpointsTest, ProtectionListComesFromTheUpdateServer) {
  EXPECT_EQ(ProtectionListUrlFor("https://update.example/service/update2/json"),
            "https://update.example/protection/hosts.txt");
  EXPECT_EQ(ProtectionListUrlFor("http://127.0.0.1:47304"),
            "http://127.0.0.1:47304/protection/hosts.txt");
  EXPECT_EQ(ProtectionListUrlFor(
                "https://nexus.example/nexus-one2/update/service/update2/json"),
            "https://nexus.example/nexus-one2/update/protection/hosts.txt");
  base::CommandLine command_line(base::CommandLine::NO_PROGRAM);
  command_line.AppendSwitchASCII(kProtectionListUrlSwitch,
                                 "http://localhost:9000/hosts.txt");
  EXPECT_EQ(ServiceEndpointsFor(command_line).protection_list_url,
            "http://localhost:9000/hosts.txt");
}

TEST(ServiceEndpointsTest, ProtectionReportGoesToTheUpdateServer) {
  EXPECT_EQ(ProtectionReportUrlFor("https://update.example/service/update2/json"),
            "https://update.example/protection/report");
  EXPECT_EQ(ProtectionReportUrlFor(
                "https://nexus.example/nexus-one2/update/service/update2/json"),
            "https://nexus.example/nexus-one2/update/protection/report");
  base::CommandLine command_line(base::CommandLine::NO_PROGRAM);
  EXPECT_EQ(ServiceEndpointsFor(command_line).protection_report_url,
            ProtectionReportUrlFor(BUILDFLAG(NEXUS_UPDATE_CHECK_URL)));
  command_line.AppendSwitchASCII(kProtectionReportUrlSwitch,
                                 "http://localhost:9000/report");
  EXPECT_EQ(ServiceEndpointsFor(command_line).protection_report_url,
            "http://localhost:9000/report");
}

TEST(ServiceEndpointsTest, SwitchesPointAtALocalStack) {
  base::CommandLine command_line(base::CommandLine::NO_PROGRAM);
  command_line.AppendSwitchASCII(kAccountOriginSwitch,
                                 "http://localhost:47301/");
  command_line.AppendSwitchASCII(kSyncUrlSwitch,
                                 "http://127.0.0.1:47302/chrome-sync");
  command_line.AppendSwitchASCII(kPortalOriginSwitch, "http://[::1]:8443");
  command_line.AppendSwitchASCII(kAssistantApiSwitch,
                                 "https://assistant.staging.example");
  command_line.AppendSwitchASCII(kCloudApiSwitch, "http://localhost");
  const ServiceEndpoints endpoints = ServiceEndpointsFor(command_line);
  EXPECT_EQ(endpoints.account_origin, "http://localhost:47301");
  EXPECT_EQ(endpoints.sync_url, "http://127.0.0.1:47302/chrome-sync");
  EXPECT_EQ(endpoints.portal_origin, "http://[::1]:8443");
  EXPECT_EQ(endpoints.assistant_api, "https://assistant.staging.example");
  EXPECT_EQ(endpoints.cloud_api, "http://localhost");
}

TEST(ServiceEndpointsTest, IgnoresUnsafeValues) {
  base::CommandLine command_line(base::CommandLine::NO_PROGRAM);
  command_line.AppendSwitchASCII(kAccountOriginSwitch, "http://example.com");
  command_line.AppendSwitchASCII(kPortalOriginSwitch,
                                 "http://localhost.example.com");
  command_line.AppendSwitchASCII(kCloudApiSwitch, "http://localhost@evil.test");
  command_line.AppendSwitchASCII(kAssistantApiSwitch, "https://");
  command_line.AppendSwitchASCII(kSyncUrlSwitch, "ftp://localhost/");
  command_line.AppendSwitchASCII(kIssuerSwitch, "http://nexus.example");
  const ServiceEndpoints endpoints = ServiceEndpointsFor(command_line);
  EXPECT_EQ(endpoints.issuer, BUILDFLAG(NEXUS_ISSUER));
  EXPECT_EQ(endpoints.account_origin, BUILDFLAG(NEXUS_ACCOUNT_ORIGIN));
  EXPECT_EQ(endpoints.portal_origin, BUILDFLAG(NEXUS_PORTAL_ORIGIN));
  EXPECT_EQ(endpoints.cloud_api, BUILDFLAG(NEXUS_CLOUD_API));
  EXPECT_EQ(endpoints.assistant_api, BUILDFLAG(NEXUS_ASSISTANT_API));
  EXPECT_EQ(endpoints.sync_url, BUILDFLAG(NEXUS_SYNC_URL));
}

TEST(ServiceEndpointsTest, RejectsUserInfoAndCspSeparators) {
  // User info hides the real host behind a loopback-looking prefix.
  EXPECT_FALSE(IsAcceptedEndpoint("http://localhost:1@evil.test"));
  EXPECT_FALSE(IsAcceptedEndpoint("http://127.0.0.1:80@evil.test/"));
  EXPECT_FALSE(IsAcceptedEndpoint("https://user@nexus.example"));
  EXPECT_FALSE(IsAcceptedEndpoint("http://localhost:abc"));
  EXPECT_FALSE(IsAcceptedEndpoint("http://localhost:"));
  EXPECT_FALSE(IsAcceptedEndpoint("https://:443"));
  // The endpoint becomes a connect-src source of the WebUI CSP.
  EXPECT_FALSE(IsAcceptedEndpoint("https://nexus.example;script-src *"));
  EXPECT_FALSE(IsAcceptedEndpoint("https://nexus.example 'unsafe-eval'"));
  EXPECT_FALSE(IsAcceptedEndpoint("https://nexus.example,https://evil.test"));
  EXPECT_FALSE(IsAcceptedEndpoint("https://nexus.example/?q=1"));
  EXPECT_FALSE(IsAcceptedEndpoint("https://nexus.example/\n"));
  EXPECT_TRUE(IsAcceptedEndpoint("https://nexus.example/api"));
  EXPECT_TRUE(IsAcceptedEndpoint("http://[::1]:8443/cloud-api/"));

  base::CommandLine command_line(base::CommandLine::NO_PROGRAM);
  command_line.AppendSwitchASCII(kCloudApiSwitch,
                                 "http://localhost:1@evil.test");
  command_line.AppendSwitchASCII(kAssistantApiSwitch,
                                 "https://nexus.example;script-src *");
  const ServiceEndpoints endpoints = ServiceEndpointsFor(command_line);
  EXPECT_EQ(endpoints.cloud_api, BUILDFLAG(NEXUS_CLOUD_API));
  EXPECT_EQ(endpoints.assistant_api, BUILDFLAG(NEXUS_ASSISTANT_API));
}

TEST(ServiceEndpointsTest, CspSourcesCoverPathsBelowAGatewayPrefix) {
  EXPECT_EQ(CspSourceFor("https://cloud.nexus-one.app"),
            "https://cloud.nexus-one.app");
  EXPECT_EQ(CspSourceFor("http://localhost:8443/cloud-api"),
            "http://localhost:8443/cloud-api/");
  EXPECT_EQ(CspSourceFor("http://localhost:8443/cloud-api/"),
            "http://localhost:8443/cloud-api/");
}

}  // namespace
}  // namespace nexus
