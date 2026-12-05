# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           services/nexus-api/nexus/onnx_runtime_env.py
# Responsibility:   Implements onnx_runtime_env.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0, 2026-12-05
# License:          see the LICENSE file or https://www.danaco-group.pl
"""Switches ONNX Runtime telemetry off; import this module before onnxruntime is loaded.

The Privacy.md of the onnxruntime package documents ORT_DISABLE_TELEMETRY=1, set before
initialization: it stops the uploader, the events and the device identifier. Without it every
process leaves mat-debug-<pid>.log and ``:memory:.ses`` files in the temporary directory.
"""

from __future__ import annotations

import os

TELEMETRY_VARIABLE = "ORT_DISABLE_TELEMETRY"
TELEMETRY_OFF = "1"


def apply() -> None:
    """Set the variable unless the environment already defines it."""
    os.environ.setdefault(TELEMETRY_VARIABLE, TELEMETRY_OFF)


apply()

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
