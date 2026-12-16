#!/usr/bin/env bash
# Build the Nix package's dependency derivations, replacing each hash in
# nix/package.nix that no longer matches with the one Nix reports, until they
# build. Only the Go modules and web client modules are built, as they're what
# the hashes pin, so this neither compiles System Bridge nor needs new files
# committed. Without
# Nix installed, mise fetches nix-portable, which runs Nix rootless in a user
# namespace with its store in ~/.nix-portable, so it needs neither root nor
# Docker, and later runs only fetch what changed.
set -euo pipefail

package="nix/package.nix"
nix_portable="github:DavHau/nix-portable@v012"

targets=(.#default.goModules .#default.webClientModules)

nix_cmd() {
  if command -v nix >/dev/null; then
    nix "$@"
    return
  fi
  mise exec "$nix_portable" -- nix-portable nix \
    --extra-experimental-features "nix-command flakes" "$@"
}

# Each dependency change leaves a full copy of the modules in the store, over
# a gigabyte for the web client. nix-portable's store is only used for this
# script and never collected, so remove the copies the current hashes replaced.
# A system Nix store is left to its own garbage collection.
prune_superseded() {
  if command -v nix >/dev/null; then
    return
  fi

  local current stale
  current=$(nix_cmd eval --raw .#default.goModules.outPath)$'\n'$(nix_cmd eval --raw .#default.webClientModules.outPath)
  stale=$(nix_cmd path-info --all |
    grep -E -- '-system-bridge-(.+-)?(web-client-modules|go-modules)(-[^/.]*)?$' |
    grep -vxF -- "$current" || true)

  if [ -z "$stale" ]; then
    return
  fi

  echo "Removing $(wc -l <<<"$stale") superseded dependency builds from the nix-portable store"
  # shellcheck disable=SC2086 # one store path per word
  nix_cmd store delete $stale >/dev/null 2>&1 ||
    echo "Couldn't remove every superseded dependency build" >&2
}

# The dependency builds' names stay the same across commits, so their store
# path only changes with their hash. Nix takes one already in the store as
# built even when the lock files now fetch something else, so rebuild those to
# check their hash.
build_targets() {
  local target
  for target in "${targets[@]}"; do
    if nix_cmd path-info "$target" >/dev/null 2>&1; then
      nix_cmd build "$target" --no-link --rebuild -L || return
    else
      nix_cmd build "$target" --no-link -L || return
    fi
  done
}

for _ in 1 2 3; do
  if output=$(build_targets 2>&1); then
    echo "The Nix dependency hashes are current"
    prune_superseded
    exit 0
  fi

  specified=$(grep -oP 'specified: +\Ksha256-\S+' <<<"$output" | head -n 1 || true)
  got=$(grep -oP 'got: +\Ksha256-\S+' <<<"$output" | head -n 1 || true)

  if [ -z "$specified" ] || [ -z "$got" ]; then
    echo "$output"
    echo "The Nix build failed for a reason other than a stale hash" >&2
    exit 1
  fi

  echo "Replacing $specified with $got"
  sed -i "s|$specified|$got|" "$package"
done

echo "The Nix dependencies still don't build after updating their hashes" >&2
exit 1
