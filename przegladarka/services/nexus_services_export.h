// Copyright 2026 Danaco. All rights reserved.
// Use of this source code is governed by the license in the LICENSE file.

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
