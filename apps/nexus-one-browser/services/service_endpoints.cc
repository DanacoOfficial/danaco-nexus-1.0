// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl

#include "nexus/services/service_endpoints.h"

#include <algorithm>
#include <string>
#include <string_view>
#include <utility>

#include "base/command_line.h"
#include "base/logging.h"
#include "base/strings/strcat.h"
#include "base/strings/string_util.h"
#include "nexus/services/buildflags.h"

namespace nexus {

namespace {

// Hosts that may be reached over plain http (a local stack).
constexpr std::string_view kLoopbackHosts[] = {"localhost", "127.0.0.1",
                                               "[::1]"};

void Override(const base::CommandLine& command_line,
              const char* name,
              std::string& value) {
  if (!command_line.HasSwitch(name)) {
    return;
  }
  std::string url = command_line.GetSwitchValueASCII(name);
  if (!IsAcceptedEndpoint(url)) {
    LOG(ERROR) << "Ignoring --" << name << "=" << url
               << ": expected an https URL or an http URL of localhost.";
    return;
  }
  // Origins are joined with paths, so a trailing slash would double it.
  while (url.ends_with('/')) {
    url.pop_back();
  }
  value = std::move(url);
}

}  // namespace

bool IsAcceptedEndpoint(std::string_view url) {
  // An endpoint is a scheme, a host with an optional port and an optional
  // path. User info would hide the real host ("http://localhost:1@remote"),
  // and separators or quotes would end the source list of the CSP built from
  // the endpoint (CspSourceFor()).
  constexpr std::string_view kForbidden = "@;,'\"\\<>`{}|^?# ";
  for (const char c : url) {
    if (!base::IsAsciiPrintable(c) ||
        kForbidden.find(c) != std::string_view::npos) {
      return false;
    }
  }
  constexpr std::string_view kHttps = "https://";
  constexpr std::string_view kHttp = "http://";
  const bool https = url.starts_with(kHttps);
  if (!https && !url.starts_with(kHttp)) {
    return false;
  }
  const std::string_view rest =
      url.substr(https ? kHttps.size() : kHttp.size());
  const std::string_view authority = rest.substr(0, rest.find('/'));
  if (authority.empty() || authority.front() == ':') {
    return false;
  }
  if (https) {
    return true;
  }
  for (std::string_view host : kLoopbackHosts) {
    if (authority == host) {
      return true;
    }
    if (authority.starts_with(host) && authority[host.size()] == ':') {
      const std::string_view port = authority.substr(host.size() + 1);
      return !port.empty() && std::ranges::all_of(port, [](char c) {
        return base::IsAsciiDigit(c);
      });
    }
  }
  return false;
}

std::string CspSourceFor(std::string_view endpoint) {
  const size_t scheme_end = endpoint.find("://");
  const size_t path_start = scheme_end == std::string_view::npos
                                ? std::string_view::npos
                                : endpoint.find('/', scheme_end + 3);
  std::string source(endpoint);
  if (path_start != std::string_view::npos && !source.ends_with('/')) {
    source.push_back('/');
  }
  return source;
}

namespace {

std::string UpdateServerUrlFor(std::string_view update_check_url,
                               std::string_view path) {
  // The update server may live below a path prefix of a shared host.
  constexpr std::string_view kUpdateCheckPath = "/service/update2/json";
  if (update_check_url.ends_with(kUpdateCheckPath)) {
    return base::StrCat(
        {update_check_url.substr(
             0, update_check_url.size() - kUpdateCheckPath.size()),
         path});
  }
  const size_t scheme_end = update_check_url.find("://");
  const size_t path_start = scheme_end == std::string_view::npos
                                ? std::string_view::npos
                                : update_check_url.find('/', scheme_end + 3);
  return base::StrCat({update_check_url.substr(0, path_start), path});
}

}  // namespace

std::string ProtectionListUrlFor(std::string_view update_check_url) {
  return UpdateServerUrlFor(update_check_url, "/protection/hosts.txt");
}

std::string ProtectionReportUrlFor(std::string_view update_check_url) {
  return UpdateServerUrlFor(update_check_url, "/protection/report");
}

ServiceEndpoints ServiceEndpointsFor(const base::CommandLine& command_line) {
  ServiceEndpoints endpoints{
      .issuer = BUILDFLAG(NEXUS_ISSUER),
      .account_origin = BUILDFLAG(NEXUS_ACCOUNT_ORIGIN),
      .sync_url = BUILDFLAG(NEXUS_SYNC_URL),
      .portal_origin = BUILDFLAG(NEXUS_PORTAL_ORIGIN),
      .assistant_api = BUILDFLAG(NEXUS_ASSISTANT_API),
      .cloud_api = BUILDFLAG(NEXUS_CLOUD_API),
      .protection_list_url =
          ProtectionListUrlFor(BUILDFLAG(NEXUS_UPDATE_CHECK_URL)),
      .protection_report_url =
          ProtectionReportUrlFor(BUILDFLAG(NEXUS_UPDATE_CHECK_URL)),
  };
  Override(command_line, kIssuerSwitch, endpoints.issuer);
  if (endpoints.issuer != BUILDFLAG(NEXUS_ISSUER)) {
    endpoints.assistant_api = endpoints.issuer;
    endpoints.cloud_api = endpoints.issuer;
  }
  Override(command_line, kAccountOriginSwitch, endpoints.account_origin);
  Override(command_line, kSyncUrlSwitch, endpoints.sync_url);
  Override(command_line, kPortalOriginSwitch, endpoints.portal_origin);
  Override(command_line, kAssistantApiSwitch, endpoints.assistant_api);
  Override(command_line, kCloudApiSwitch, endpoints.cloud_api);
  Override(command_line, kProtectionListUrlSwitch,
           endpoints.protection_list_url);
  Override(command_line, kProtectionReportUrlSwitch,
           endpoints.protection_report_url);
  return endpoints;
}

ServiceEndpoints GetServiceEndpoints() {
  return ServiceEndpointsFor(*base::CommandLine::ForCurrentProcess());
}

}  // namespace nexus
