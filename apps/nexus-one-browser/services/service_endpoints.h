// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-one-browser/services/service_endpoints.h
// Responsibility:   Implements service_endpoints.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl

#ifndef NEXUS_SERVICES_SERVICE_ENDPOINTS_H_
#define NEXUS_SERVICES_SERVICE_ENDPOINTS_H_

#include <string>
#include <string_view>

#include "nexus/services/nexus_services_export.h"

namespace base {
class CommandLine;
}

namespace nexus {

// Switches that replace the built-in endpoints for development and end-to-end
// tests against a local stack (ADR-0034). Each takes an origin or URL.
inline constexpr char kIssuerSwitch[] = "nexus-issuer";
inline constexpr char kAccountOriginSwitch[] = "nexus-account-origin";
inline constexpr char kSyncUrlSwitch[] = "nexus-sync-url";
inline constexpr char kPortalOriginSwitch[] = "nexus-portal-origin";
inline constexpr char kAssistantApiSwitch[] = "nexus-assistant-api";
inline constexpr char kCloudApiSwitch[] = "nexus-cloud-api";
inline constexpr char kProtectionListUrlSwitch[] = "nexus-protection-list-url";
inline constexpr char kProtectionReportUrlSwitch[] =
    "nexus-protection-report-url";

// Endpoints of the Nexus services the browser talks to.
struct NEXUS_SERVICES_EXPORT ServiceEndpoints {
  // Danaco Nexus OIDC provider; --nexus-issuer also moves the Nexus API
  // (assistant_api, cloud_api) unless their own switches are given.
  std::string issuer;
  std::string account_origin;
  std::string sync_url;
  std::string portal_origin;
  std::string assistant_api;
  std::string cloud_api;
  // Open threat list for the protection against dangerous sites (ADR-0044),
  // published by the update server.
  std::string protection_list_url;
  // Where a user reports a host wrongly put on that list, at the same server.
  std::string protection_report_url;
};

// Built-in endpoints (//nexus/build/config/nexus_services.gni) with the
// switches of `command_line` applied. A switch value is used only when it is
// an https URL, or an http URL of the loopback host, without user info, query,
// fragment or CSP separators; anything else is ignored with an error in the
// log, so a mistyped switch cannot send credentials to an unencrypted remote
// host or widen the CSP of the Nexus pages.
NEXUS_SERVICES_EXPORT ServiceEndpoints
ServiceEndpointsFor(const base::CommandLine& command_line);

// ServiceEndpointsFor() of the browser process command line.
NEXUS_SERVICES_EXPORT ServiceEndpoints GetServiceEndpoints();

// Whether `url` is accepted as an endpoint (see ServiceEndpointsFor()).
NEXUS_SERVICES_EXPORT bool IsAcceptedEndpoint(std::string_view url);

// The threat list URL of the update server whose update check is
// `update_check_url`: "<base>/protection/hosts.txt", where <base> is the URL
// without "/service/update2/json", or the origin of other URLs.
NEXUS_SERVICES_EXPORT std::string ProtectionListUrlFor(
    std::string_view update_check_url);

// The same for reports of wrongly listed hosts: "<base>/protection/report".
NEXUS_SERVICES_EXPORT std::string ProtectionReportUrlFor(
    std::string_view update_check_url);

// CSP source expression that allows requests below `endpoint`. A source with a
// path matches only that exact path unless it ends with "/", so an endpoint
// with a path (a gateway prefix such as /cloud-api) gets a trailing slash.
NEXUS_SERVICES_EXPORT std::string CspSourceFor(std::string_view endpoint);

}  // namespace nexus

#endif  // NEXUS_SERVICES_SERVICE_ENDPOINTS_H_

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
