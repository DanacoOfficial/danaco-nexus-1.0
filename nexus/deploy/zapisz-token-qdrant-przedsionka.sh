#!/usr/bin/env bash
# Dawna nazwa deploy/save-qdrant-token-staging.sh: runbooki i skrypty wołające starą nazwę działają dalej.
exec "$(dirname "${BASH_SOURCE[0]}")/save-qdrant-token-staging.sh" "$@"
