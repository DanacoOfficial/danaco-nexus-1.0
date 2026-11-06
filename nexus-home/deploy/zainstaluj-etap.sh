#!/usr/bin/env bash
# Dawna nazwa deploy/install-stage.sh: runbooki i skrypty wołające starą nazwę działają dalej.
exec "$(dirname "${BASH_SOURCE[0]}")/install-stage.sh" "$@"
