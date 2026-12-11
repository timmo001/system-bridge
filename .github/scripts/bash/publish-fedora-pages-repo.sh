#!/usr/bin/env bash
# Build a static DNF/YUM repository tree for GitHub Pages (latest RPM only).
#
# Usage: publish-fedora-pages-repo.sh <rpm-source-dir> <pages-base-url> <output-dir> [release-tag]
set -euo pipefail

rpm_source_dir="${1:?rpm source directory required}"
pages_base_url="${2:?pages base URL required, without a trailing slash}"
output_dir="${3:?output directory required}"
release_tag="${4:-}"

rpm_dest="${output_dir}/rpm/x86_64"
mkdir -p "$rpm_dest"

shopt -s nullglob
rpms=("$rpm_source_dir"/system-bridge-*.rpm)
if ((${#rpms[@]} != 1)); then
  echo "::error::Expected exactly one system-bridge-*.rpm in ${rpm_source_dir}, found ${#rpms[@]}"
  exit 1
fi

rm -f "$rpm_dest"/system-bridge-*.rpm
cp -a "${rpms[0]}" "$rpm_dest/"

if ! command -v createrepo_c >/dev/null 2>&1; then
  echo "::error::createrepo_c is required"
  exit 1
fi

createrepo_c --update "$rpm_dest"

baseurl="${pages_base_url}/rpm/x86_64/"
write_repo_file() {
  local path="$1"
  cat >"$path" <<EOF
[system-bridge]
name=System Bridge (latest stable)
baseurl=${baseurl}
enabled=1
gpgcheck=0
metadata_expire=1h
EOF
}

write_repo_file "${output_dir}/system-bridge.repo"
write_repo_file "${output_dir}/rpm.repo"

touch "${output_dir}/.nojekyll"

if [[ -n "$release_tag" ]]; then
  printf '%s\n' "$release_tag" >"${output_dir}/rpm/LATEST"
fi