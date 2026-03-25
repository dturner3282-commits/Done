#!/data/data/com.termux/files/usr/bin/bash
# ─────────────────────────────────────────────────────────────────────
# Loom — Termux Install Script
#
# Run this inside Termux on your Android device:
#   curl -sL <raw-url-to-this-script> | bash
#
# Or clone the repo and run:
#   bash termux/install.sh
# ─────────────────────────────────────────────────────────────────────

set -e

echo "╔══════════════════════════════════════════╗"
echo "║    LOOM — Offline Alignment Engine       ║"
echo "║    Termux Installer                      ║"
echo "╚══════════════════════════════════════════╝"
echo ""

# ── 1. Update packages ──
echo "[1/5] Updating Termux packages..."
pkg update -y && pkg upgrade -y

# ── 2. Install Python ──
echo "[2/5] Installing Python and dependencies..."
pkg install -y python git

# ── 3. Install pip packages ──
echo "[3/5] Installing Python packages..."
pip install --upgrade pip
pip install pyyaml rich

# Note: PyTorch on Termux is optional and large.
# Loom works without it (heuristic mode only).
echo ""
echo "NOTE: PyTorch is optional for Loom (adds model inference)."
echo "To install it (large download): pip install torch --index-url https://download.pytorch.org/whl/cpu"
echo ""

# ── 4. Install Loom ──
echo "[4/5] Installing Loom..."
if [ -d "../loom" ]; then
    # Running from within the repo
    cd ..
    pip install -e .
elif [ -d "loom" ]; then
    cd loom
    pip install -e .
else
    # Clone and install
    echo "Cloning Loom repository..."
    git clone https://github.com/dturner3282-commits/s8.git loom-repo
    cd loom-repo
    pip install -e .
fi

# ── 5. Verify ──
echo "[5/5] Verifying installation..."
echo ""

if command -v loom &> /dev/null; then
    echo "SUCCESS! Loom is installed."
    echo ""
    echo "To run Loom, type:"
    echo "  loom"
    echo ""
    echo "Commands inside Loom:"
    echo "  /help     — Show all commands"
    echo "  /state    — View baseline state"
    echo "  /history  — See message history"
    echo "  /export   — Save session to JSON"
    echo "  /reset    — Clear baselines"
    echo "  /quit     — Exit Loom"
    echo ""
    echo "Loom runs 100% offline. No internet needed."
else
    echo "ERROR: Loom command not found. Try: pip install -e ."
    exit 1
fi
