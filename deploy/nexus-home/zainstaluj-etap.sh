#!/usr/bin/env bash
# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
# Dawna nazwa deploy/install-stage.sh: runbooki i skrypty wołające starą nazwę działają dalej.
exec "$(dirname "${BASH_SOURCE[0]}")/install-stage.sh" "$@"
