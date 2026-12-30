#!/usr/bin/env bash
# Build the Nix package's dependency derivations, replacing each hash in
# nix/package.nix that no longer matches with the one Nix reports, until they
# build. Only the Go modules and web client modules are built, as they're what
# the hashes pin, so this neither compiles System Bridge nor needs new files
# committed. Without
# Nix installed, mise fetches nix-portable, which runs Nix rootless in a user
# namespace with its store in ~/.nix-portable, so it needs neither root nor
# Docker. The builds are removed from that store again, while the tools that
# make them stay for later runs.
# shellcheck disable=SC2329 # some functions only run from a trap or run_job
set -euo pipefail

package="nix/package.nix"
nix_portable="github:DavHau/nix-portable@v012"

targets=(.#default.goModules .#default.webClientModules)

system_nix() {
  command -v nix >/dev/null
}

nix_cmd() {
  if system_nix; then
    nix "$@"
    return
  fi
  mise exec "$nix_portable" -- nix-portable nix \
    --extra-experimental-features "nix-command flakes" "$@"
}

# Remove every build of the two dependency derivations, over a gigabyte each
# for the web client, from nix-portable's store. They're listed from the disk,
# as Nix doesn't register a build whose hash didn't match. Nix still deletes
# those, and keeps its database right for the registered ones.
clear_builds() {
  local entry error builds=()
  for entry in "$portable_dir"/nix/store/*; do
    entry=${entry##*/}
    if [[ $entry =~ ^[0-9a-z]{32}-system-bridge-(web-client|go)-modules(\.lock|\.check)?$ ]]; then
      builds+=("/nix/store/$entry")
    fi
  done

  if [ "${#builds[@]}" -eq 0 ]; then
    return
  fi
  if ! error=$(nix_cmd store delete "${builds[@]}" 2>&1 >/dev/null); then
    echo "Couldn't remove the dependency builds from the nix-portable store:" >&2
    echo "$error" >&2
  fi
}

# Bash only handles a signal once the command in front ends, so run a long one
# in the background, in its own process group for stop_job to stop all of it
job=""
run_job() {
  local status=0
  set -m
  "$@" </dev/null &
  job=$!
  set +m
  wait "$job" || status=$?
  job=""
  return "$status"
}

stop_job() {
  if [ -z "$job" ]; then
    return
  fi
  kill -TERM -- "-$job" 2>/dev/null || true
  for _ in {1..50}; do
    if ! kill -0 -- "-$job" 2>/dev/null; then
      return
    fi
    sleep 0.1
  done
  kill -KILL -- "-$job" 2>/dev/null || true
}

# Nix builds in TMPDIR, and leaves its build folder there when interrupted
tmp=$(mktemp -d)
log="$tmp/build.log"
export TMPDIR="$tmp"
locked=""

on_exit() {
  local status=$?
  trap '' HUP INT TERM
  stop_job
  if [ -n "$locked" ]; then
    clear_builds
  fi
  # The Go module cache is read-only
  chmod -R u+w "$tmp" || true
  rm -rf "$tmp" || true
  exit "$status"
}
trap on_exit EXIT
trap 'exit 129' HUP
trap 'exit 130' INT
trap 'exit 143' TERM

# A system Nix store is left to its own garbage collection. nix-portable's is
# shared by every worktree, so a lock keeps one run from removing another's
# builds. The first clean-up is for a run that was killed before its own.
if ! system_nix; then
  portable_dir="$(readlink -f "${NP_LOCATION:-$HOME}")/.nix-portable"
  mkdir -p "$portable_dir"
  exec {lock}>"$portable_dir/system-bridge-nix-hashes.lock"
  if ! flock --nonblock "$lock"; then
    echo "Waiting for another run to finish with the nix-portable store"
    run_job flock "$lock"
  fi
  locked=1
  clear_builds
fi

# The dependency builds' names stay the same across commits, so their store
# path only changes with their hash. Nix takes one already in the store as
# built even when the lock files now fetch something else, so rebuild those to
# check their hash. A system Nix keeps them, and a clean-up can fail.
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
  if run_job build_targets >"$log" 2>&1; then
    echo "The Nix dependency hashes are current"
    exit 0
  fi
  output=$(<"$log")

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
