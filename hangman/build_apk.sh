#!/bin/bash
# Build Hangman APK
# Run from the hangman/ directory: ./build_apk.sh
#
# Prerequisites:
#   pip install buildozer
#   sudo apt install -y build-essential libffi-dev python3-dev
#   (buildozer handles Android SDK/NDK automatically)

set -e

SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"
cd "$SCRIPT_DIR"

# Copy engine into build dir so buildozer can package it
echo "Copying signal9_decrypt.py into build..."
cp ../signal9_decrypt.py ./signal9_decrypt.py

# Copy icon
cp ../hangman_icon.png ./hangman_icon.png 2>/dev/null || true

echo "Starting buildozer..."
buildozer -v android debug

echo ""
echo "APK built! Find it in: hangman/bin/"
echo "Install on phone: adb install bin/*.apk"
echo "Or copy the .apk file to your phone and install directly."

# Cleanup copied files
rm -f signal9_decrypt.py
