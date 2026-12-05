// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-one-browser/services/nexus_services_export.h
// Responsibility:   Implements nexus_services_export.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl

#ifndef NEXUS_SERVICES_NEXUS_SERVICES_EXPORT_H_
#define NEXUS_SERVICES_NEXUS_SERVICES_EXPORT_H_

#if defined(COMPONENT_BUILD)
#if defined(WIN32)
#if defined(IS_NEXUS_SERVICES_IMPL)
#define NEXUS_SERVICES_EXPORT __declspec(dllexport)
#else
#define NEXUS_SERVICES_EXPORT __declspec(dllimport)
#endif  // defined(IS_NEXUS_SERVICES_IMPL)
#else   // defined(WIN32)
#if defined(IS_NEXUS_SERVICES_IMPL)
#define NEXUS_SERVICES_EXPORT __attribute__((visibility("default")))
#else
#define NEXUS_SERVICES_EXPORT
#endif  // defined(IS_NEXUS_SERVICES_IMPL)
#endif  // defined(WIN32)
#else   // defined(COMPONENT_BUILD)
#define NEXUS_SERVICES_EXPORT
#endif  // defined(COMPONENT_BUILD)

#endif  // NEXUS_SERVICES_NEXUS_SERVICES_EXPORT_H_

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
