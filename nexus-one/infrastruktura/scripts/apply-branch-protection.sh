#!/usr/bin/env bash
# Branch protection as code (F12): applies github/branch-protection.json to `main` of every
# repository in github/repositories.json, with that repository's required checks.
#   scripts/apply-branch-protection.sh [--dry-run]
# Needs `gh` authenticated as an organisation admin.
set -euo pipefail
root="$(cd "$(dirname "$0")/.." && pwd)"
dry_run=false
[[ "${1:-}" == --dry-run ]] && dry_run=true

owner="$(jq -r .owner "${root}/github/repositories.json")"
for repo in $(jq -r '.repositories | keys[]' "${root}/github/repositories.json"); do
  body="$(jq --argjson checks "$(jq ".repositories[\"${repo}\"]" "${root}/github/repositories.json")" \
    '.required_status_checks.contexts = $checks' "${root}/github/branch-protection.json")"
  if ${dry_run}; then
    echo "== ${owner}/${repo}"
    echo "${body}"
  else
    echo "${body}" | gh api --method PUT "repos/${owner}/${repo}/branches/main/protection" --input -
    # Signed commits have their own endpoint.
    gh api --method POST "repos/${owner}/${repo}/branches/main/protection/required_signatures"
  fi
done
