// Copyright 2026 Danaco. All rights reserved.
// Use of this source code is governed by the license in the LICENSE file.

#ifndef NEXUS_SERVICES_GAIA_CONFIG_H_
#define NEXUS_SERVICES_GAIA_CONFIG_H_

#include <string>
#include <string_view>

#include "nexus/services/nexus_services_export.h"

namespace nexus {

// Gaia configuration in the format of the --gaia-config switch that points the
// identity stack at Nexus Account and Sync at Nexus Sync (ADR-0019). Origins
// come from the GN arguments in //nexus/build/config/nexus_services.gni.
NEXUS_SERVICES_EXPORT std::string BuiltInGaiaConfigJson();

// Same document for explicit endpoints; used by tests and by builds that
// derive the endpoints at run time.
NEXUS_SERVICES_EXPORT std::string GaiaConfigJsonFor(std::string_view account_origin,
                                                    std::string_view sync_url,
                                                    std::string_view client_id);

}  // namespace nexus

#endif  // NEXUS_SERVICES_GAIA_CONFIG_H_
