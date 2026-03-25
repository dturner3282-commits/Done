#!/usr/bin/env bash
# ─────────────────────────────────────────────────────────────────────
# Loom Android Build Script
#
# Prerequisites:
#   pip install buildozer cython
#   # On Ubuntu/Debian:
#   sudo apt install -y python3-pip build-essential git \
#     python3-dev ffmpeg libsdl2-dev libsdl2-image-dev \
#     libsdl2-mixer-dev libsdl2-ttf-dev libportmidi-dev \
#     libswscale-dev libavformat-dev libavcodec-dev zlib1g-dev \
#     libgstreamer1.0-dev gstreamer1.0-plugins-base \
#     libgstreamer-plugins-base1.0-dev openjdk-17-jdk \
#     autoconf automake libtool pkg-config
#
# Usage:
#   cd <repo-root>
#   bash android/build.sh
# ─────────────────────────────────────────────────────────────────────

set -e

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
REPO_ROOT="$(dirname "$SCRIPT_DIR")"

echo "╔══════════════════════════════════════════╗"
echo "║    LOOM — Android APK Builder            ║"
echo "╚══════════════════════════════════════════╝"
echo ""

# ── 1. Copy loom package into android/ for buildozer ──
echo "[1/3] Copying loom package into android/ ..."
rm -rf "$SCRIPT_DIR/loom"
cp -r "$REPO_ROOT/loom" "$SCRIPT_DIR/loom"

# Also copy data and config files
cp -r "$REPO_ROOT/data" "$SCRIPT_DIR/data" 2>/dev/null || true
cp -r "$REPO_ROOT/weights" "$SCRIPT_DIR/weights" 2>/dev/null || true
cp "$REPO_ROOT/loom.yaml" "$SCRIPT_DIR/loom.yaml" 2>/dev/null || true

echo "   Done."

# ── 2. Run buildozer ──
echo "[2/3] Running buildozer (this takes a while the first time)..."
cd "$REPO_ROOT"
buildozer android debug

# ── 3. Report ──
echo "[3/3] Build complete!"
echo ""
APK_PATH=$(find "$REPO_ROOT/bin" -name "*.apk" 2>/dev/null | head -1)
if [ -n "$APK_PATH" ]; then
    echo "APK ready at: $APK_PATH"
    echo ""
    echo "To install on your phone:"
    echo "  adb install $APK_PATH"
    echo ""
    echo "Or copy the APK to your phone and install it."
else
    echo "WARNING: No APK found in bin/. Check buildozer output above."
fi
