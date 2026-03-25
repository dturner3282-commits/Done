#!/bin/bash
# ============================================================================
# GapDet — Termux Installation Script
# ============================================================================
# Installs GapDet on Android via Termux.
# 100% offline after installation.
#
# Usage:
#   bash install_termux.sh
#
# Requirements:
#   - Termux (from F-Droid, NOT Google Play)
#   - ~500MB storage for Python + PyTorch
# ============================================================================

set -euo pipefail

echo "╔══════════════════════════════════════════════════════════╗"
echo "║  GapDet — Termux Installation                          ║"
echo "║  David's Brain: Offline AI Compiler/Patcher/Detector   ║"
echo "╚══════════════════════════════════════════════════════════╝"
echo ""

# Update Termux packages
echo "[1/6] Updating Termux packages..."
pkg update -y
pkg upgrade -y

# Install Python and build tools
echo "[2/6] Installing Python and build tools..."
pkg install -y python python-pip git clang cmake make rust golang

# Install PyTorch (CPU-only for Termux)
echo "[3/6] Installing PyTorch (this may take a few minutes)..."
pip install --upgrade pip
pip install torch --extra-index-url https://download.pytorch.org/whl/cpu 2>/dev/null || \
    pip install torch

# Install GapDet dependencies
echo "[4/6] Installing GapDet dependencies..."
pip install pyyaml

# Install optional dependencies
echo "[5/6] Installing optional dependencies..."
pip install gradio 2>/dev/null || echo "  (Gradio optional — skip if fails)"
pip install vosk sounddevice 2>/dev/null || echo "  (Vosk optional — skip if fails)"

# Clone and install GapDet
echo "[6/6] Installing GapDet..."
if [ -d "$HOME/s8" ]; then
    cd "$HOME/s8"
    git pull || true
else
    git clone https://github.com/dturner3282-commits/s8.git "$HOME/s8"
    cd "$HOME/s8"
fi

cd esp32_gap_model
pip install -e .

# Create convenience aliases
echo "" >> "$HOME/.bashrc"
echo "# GapDet aliases" >> "$HOME/.bashrc"
echo "alias gd='gapdet'" >> "$HOME/.bashrc"
echo "alias gdf='gapdet fix'" >> "$HOME/.bashrc"
echo "alias gdd='gapdet detect'" >> "$HOME/.bashrc"
echo "alias gdt='gapdet translate'" >> "$HOME/.bashrc"
echo "alias gda='gapdet analyze'" >> "$HOME/.bashrc"

echo ""
echo "╔══════════════════════════════════════════════════════════╗"
echo "║  Installation Complete!                                 ║"
echo "╠══════════════════════════════════════════════════════════╣"
echo "║                                                        ║"
echo "║  Quick start:                                          ║"
echo "║    gapdet info          — Show system info              ║"
echo "║    gapdet detect file.c — Find gaps in code             ║"
echo "║    gapdet fix file.py   — Fix broken code               ║"
echo "║    gapdet train         — Train the model               ║"
echo "║    gapdet ui            — Launch web UI                 ║"
echo "║                                                        ║"
echo "║  Aliases: gd, gdf, gdd, gdt, gda                      ║"
echo "║                                                        ║"
echo "║  First time? Run: gapdet train --steps 500             ║"
echo "║                                                        ║"
echo "╚══════════════════════════════════════════════════════════╝"
