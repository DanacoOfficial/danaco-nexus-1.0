#!/usr/bin/env bash
# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
# Dawna nazwa deploy/wydania/staging-setup.sh: runbooki i skrypty wołające starą nazwę działają dalej.
exec "$(dirname "${BASH_SOURCE[0]}")/staging-setup.sh" "$@"
