#!/usr/bin/env bash
set -euo pipefail

ARCH="${1:-arm64}"
ROOT_DIR="$(cd "$(dirname "$0")/.." && pwd)"
cd "$ROOT_DIR"

VERSION="$(node -p "require('./package.json').version")"
if [ "$ARCH" = "x64" ]; then
  APP_DIR="$ROOT_DIR/release/mac/CreatorDock.app"
else
  APP_DIR="$ROOT_DIR/release/mac-${ARCH}/CreatorDock.app"
fi

if [ ! -d "$APP_DIR" ]; then
  echo "Error: $APP_DIR not found. Run electron-builder --mac --dir first." >&2
  exit 1
fi

DMG_OUT="$ROOT_DIR/release/CreatorDock-${VERSION}-${ARCH}.dmg"
STAGE_DIR="$(mktemp -d)"
HYBRID_DMG="$(mktemp -u /tmp/creatordock-hybrid-XXXXXX.dmg)"
cleanup() {
  rm -rf "$STAGE_DIR" "$HYBRID_DMG"
}
trap cleanup EXIT

ditto "$APP_DIR" "$STAGE_DIR/CreatorDock.app"
ln -s /Applications "$STAGE_DIR/Applications"

rm -f "$DMG_OUT"
hdiutil makehybrid -hfs -hfs-volume-name "CreatorDock" -o "$HYBRID_DMG" "$STAGE_DIR"
hdiutil convert "$HYBRID_DMG" -format UDZO -o "$DMG_OUT"
hdiutil verify "$DMG_OUT"

echo "Built & verified DMG: $DMG_OUT"
