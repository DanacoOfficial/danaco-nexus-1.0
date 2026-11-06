#!/usr/bin/env bash
# Dawna nazwa deploy/wydania/staging-setup.sh: runbooki i skrypty wołające starą nazwę działają dalej.
exec "$(dirname "${BASH_SOURCE[0]}")/staging-setup.sh" "$@"
