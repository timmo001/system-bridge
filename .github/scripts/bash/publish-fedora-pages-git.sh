#!/usr/bin/env bash
# Push a static tree to the gh-pages branch for GitHub Pages.
#
# Usage: publish-fedora-pages-git.sh <tree-dir> <commit-message>
# Needs GITHUB_REPOSITORY and GITHUB_TOKEN in the environment.
set -euo pipefail

tree_dir="${1:?tree directory required}"
message="${2:?commit message required}"

: "${GITHUB_REPOSITORY:?GITHUB_REPOSITORY is required}"
: "${GITHUB_TOKEN:?GITHUB_TOKEN is required}"

if [[ ! -d "$tree_dir" ]]; then
  echo "::error::Tree directory not found: ${tree_dir}"
  exit 1
fi

git config --global user.name "github-actions[bot]"
git config --global user.email "41898282+github-actions[bot]@users.noreply.github.com"

work="$(mktemp -d)"
trap 'rm -rf "$work"' EXIT

repo_url="https://x-access-token:${GITHUB_TOKEN}@github.com/${GITHUB_REPOSITORY}.git"

if git clone --depth=1 --branch=gh-pages "$repo_url" "$work/repo" 2>/dev/null; then
  (
    cd "$work/repo"
    find . -mindepth 1 -maxdepth 1 ! -name '.git' -exec rm -rf {} +
    cp -a "$tree_dir"/. .
    git add -A
    if git diff --staged --quiet; then
      echo "gh-pages is already up to date"
      exit 0
    fi
    git commit -m "$message"
    git push origin gh-pages
  )
  exit 0
fi

git init "$work/repo"
(
  cd "$work/repo"
  git checkout -b gh-pages
  cp -a "$tree_dir"/. .
  git add -A
  git commit -m "$message"
  git remote add origin "$repo_url"
  git push -u origin gh-pages
)