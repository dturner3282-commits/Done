"""
Configuration loader for Loom.

Reads a YAML config file (or uses sensible defaults) to configure
the model architecture, engine parameters, and UI preferences.
"""

from __future__ import annotations

import os
from pathlib import Path
from typing import Any, Dict, Optional

import yaml


DEFAULT_CONFIG: Dict[str, Any] = {
    "model": {
        "name": "BaseLM",
        "params": "350M",
        "layers": 12,
        "heads": 8,
        "dim": 512,
        "vocab": 32000,
    },
    "training": {
        "batch": 64,
        "steps": 50000,
        "lr": 2e-4,
    },
    "engine": {
        "alpha": 0.15,
        "tolerance": 0.35,
        "threshold": 0.6,
    },
    "cli": {
        "show_metadata": True,
        "show_drift": True,
        "show_features": False,
        "color_theme": "dark",
    },
}


def load_config(path: Optional[str] = None) -> Dict[str, Any]:
    """
    Load configuration from a YAML file, merging with defaults.

    Search order (if *path* is None):
      1. ./loom.yaml
      2. ./config.yaml
      3. ~/.config/loom/config.yaml
      4. fall back to DEFAULT_CONFIG
    """
    if path and os.path.isfile(path):
        return _merge(DEFAULT_CONFIG, _read(path))

    candidates = [
        Path("loom.yaml"),
        Path("config.yaml"),
        Path.home() / ".config" / "loom" / "config.yaml",
    ]
    for candidate in candidates:
        if candidate.is_file():
            return _merge(DEFAULT_CONFIG, _read(str(candidate)))

    return _merge(DEFAULT_CONFIG, {})


def _read(path: str) -> Dict[str, Any]:
    with open(path) as f:
        data = yaml.safe_load(f)
    return data if isinstance(data, dict) else {}


def _merge(base: Dict[str, Any], override: Dict[str, Any]) -> Dict[str, Any]:
    """Deep-merge *override* into *base* (non-destructive)."""
    result = dict(base)
    for key, val in override.items():
        if key in result and isinstance(result[key], dict) and isinstance(val, dict):
            result[key] = _merge(result[key], val)
        else:
            result[key] = val
    return result
