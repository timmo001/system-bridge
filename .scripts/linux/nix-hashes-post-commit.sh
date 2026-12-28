#!/usr/bin/env bash
# Run by the post-commit hook mise generates (mise run install:hooks). After a
# commit that changes Go or Bun dependencies, refresh the Nix package's
# dependency hashes and commit them, so the Nix build on dev keeps working.
# Renovate's pull requests get theirs from the Nix workflow instead.
set -euo pipefail

# The hash commit itself, and commits replayed by a rebase, are left alone
if [ -n "${SYSTEM_BRIDGE_NIX_HASHES:-}" ] ||
  [ -d "$(git rev-parse --git-path rebase-merge)" ] ||
  [ -d "$(git rev-parse --git-path rebase-apply)" ]; then
  exit 0
fi

if ! grep -qE '^(go\.(mod|sum)|bun\.lock|(.+/)?package\.json)$' \
  < <(git diff-tree --no-commit-id --name-only -r HEAD); then
  exit 0
fi

package="nix/package.nix"
if ! git diff --quiet HEAD -- "$package"; then
  echo "Dependencies changed, but $package has uncommitted edits, so its hashes weren't refreshed. Run mise run nix:hashes." >&2
  exit 0
fi

echo "Dependencies changed, so refreshing the Nix package's hashes"
# A download can hang, so stop after 10 minutes
if ! timeout --kill-after=30s 10m .scripts/linux/update-nix-hashes.sh; then
  # The package had no edits before this, and any left would skip the next
  # refresh, so put back a hash the stopped run had already replaced
  git restore -- "$package"
  echo "Couldn't refresh the Nix hashes. Run mise run nix:hashes, and commit $package." >&2
  exit 0
fi

if git diff --quiet -- "$package"; then
  exit 0
fi
SYSTEM_BRIDGE_NIX_HASHES=1 git commit --no-verify --quiet -m "Update Nix dependency hashes" -- "$package"
echo "Committed the new Nix hashes"
