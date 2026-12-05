// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-one-browser/services/gaia_config.h
// Responsibility:   Implements gaia_config.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl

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
NEXUS_SERVICES_EXPORT std::string GaiaConfigJsonFor(
    std::string_view account_origin,
    std::string_view sync_url,
    std::string_view client_id);

}  // namespace nexus

#endif  // NEXUS_SERVICES_GAIA_CONFIG_H_

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
