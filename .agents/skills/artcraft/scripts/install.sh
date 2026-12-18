#!/usr/bin/env bash
# On-demand installer for ArtCraft headless CLIs (PhotoCraft, VectorCraft).
# Idempotent: an app whose CLI is already on PATH is skipped.
#
# Usage: install.sh [photocraft] [vectorcraft]   (default: both)
# Override pinned versions: PHOTOCRAFT_VERSION=0.24.6 VECTORCRAFT_VERSION=0.26.0
set -euo pipefail

PHOTOCRAFT_VERSION="${PHOTOCRAFT_VERSION:-0.24.6}"
VECTORCRAFT_VERSION="${VECTORCRAFT_VERSION:-0.26.0}"

apps=("$@")
[ ${#apps[@]} -eq 0 ] && apps=(photocraft vectorcraft)

case "$(uname -m)" in
  x86_64|amd64)   arch=x86_64 ;;
  aarch64|arm64)  arch=aarch64 ;;
  riscv64)        arch=riscv64 ;;
  *) echo "artcraft: unsupported architecture $(uname -m)" >&2; exit 1 ;;
esac

SUDO=""
[ "$(id -u)" -ne 0 ] && SUDO="sudo"

if ! command -v apt-get >/dev/null 2>&1; then
  echo "artcraft: this installer uses the .deb build and needs apt-get (Debian/Ubuntu)." >&2
  exit 1
fi

for app in "${apps[@]}"; do
  case "$app" in
    photocraft)  ver="$PHOTOCRAFT_VERSION" ;;
    vectorcraft) ver="$VECTORCRAFT_VERSION" ;;
    *) echo "artcraft: unknown app '$app' (expected photocraft or vectorcraft)" >&2; exit 1 ;;
  esac
  cli="${app}-cli"

  if command -v "$cli" >/dev/null 2>&1; then
    echo "artcraft: $cli already installed, skipping"
    continue
  fi

  base="https://github.com/storytold/${app}/releases/download/v${ver}"
  file="${app}-${ver}-linux-${arch}.deb"
  tmp="$(mktemp -d)"
  trap 'rm -rf "$tmp"' EXIT

  echo "artcraft: downloading $file"
  curl -fsSL --retry 3 -o "$tmp/$file"        "$base/$file"
  curl -fsSL --retry 3 -o "$tmp/SHA256SUMS.txt" "$base/SHA256SUMS.txt"
  (cd "$tmp" && grep " ${file}\$" SHA256SUMS.txt | sha256sum -c -)

  # apt resolves the package's Depends (libxkbcommon, libvulkan/libegl, X11/Wayland libs).
  if ! $SUDO env DEBIAN_FRONTEND=noninteractive apt-get install -y --no-install-recommends "$tmp/$file"; then
    $SUDO apt-get update -qq
    $SUDO env DEBIAN_FRONTEND=noninteractive apt-get install -y --no-install-recommends "$tmp/$file"
  fi
  rm -rf "$tmp"; trap - EXIT
done

for app in "${apps[@]}"; do
  echo "artcraft: $(dpkg-query -W -f='${Package} ${Version}' "$app" 2>/dev/null) -> $(command -v "${app}-cli")"
  "${app}-cli" --version 2>/dev/null || true
done
