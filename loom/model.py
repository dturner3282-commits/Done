"""
Local PyTorch transformer backbone for Loom.

This module wraps the user's transformer model architecture and provides
local inference capabilities.  No internet required — everything runs
on the local device (CPU or CUDA).

The model can optionally enhance feature extraction by providing
embeddings / logits that inform the controller model's heuristics.
When no trained weights are available, Loom falls back to pure
heuristic mode (which is fully functional on its own).
"""

from __future__ import annotations

import os
from pathlib import Path
from typing import Optional, List

import torch
import torch.nn as nn


class LoomModel(nn.Module):
    """
    Transformer language model — Loom's local backbone.

    Architecture matches the user's spec:
      Embedding -> TransformerEncoder -> LayerNorm -> Linear head
    """

    def __init__(
        self,
        vocab: int = 32000,
        dim: int = 512,
        layers: int = 12,
        heads: int = 8,
    ) -> None:
        super().__init__()
        self.vocab = vocab
        self.dim = dim
        self.emb = nn.Embedding(vocab, dim)
        layer = nn.TransformerEncoderLayer(
            d_model=dim, nhead=heads, batch_first=True
        )
        self.trunk = nn.TransformerEncoder(layer, num_layers=layers)
        self.ln = nn.LayerNorm(dim)
        self.head = nn.Linear(dim, vocab)

    def forward(self, x: torch.Tensor) -> torch.Tensor:
        x = self.emb(x)
        x = self.trunk(x)
        x = self.ln(x)
        return self.head(x)

    def encode(self, x: torch.Tensor) -> torch.Tensor:
        """Return hidden-state embeddings (before the LM head)."""
        x = self.emb(x)
        x = self.trunk(x)
        x = self.ln(x)
        return x


class ModelManager:
    """
    Manages model loading, inference, and device placement.

    Usage::

        mgr = ModelManager()
        mgr.load("path/to/model.pt")          # load trained weights
        mgr.load()                             # or use random init
        embedding = mgr.embed_text("hello")    # get embedding vector
    """

    def __init__(self, config: Optional[dict] = None) -> None:
        cfg = config or {}
        model_cfg = cfg.get("model", {})
        self._model = LoomModel(
            vocab=model_cfg.get("vocab", 32000),
            dim=model_cfg.get("dim", 512),
            layers=model_cfg.get("layers", 12),
            heads=model_cfg.get("heads", 8),
        )
        self._device = torch.device(
            "cuda" if torch.cuda.is_available() else "cpu"
        )
        self._loaded = False
        self._vocab_size = model_cfg.get("vocab", 32000)

    def load(self, weights_path: Optional[str] = None) -> None:
        """Load model weights.  If no path given, use random init."""
        if weights_path and os.path.isfile(weights_path):
            state = torch.load(weights_path, map_location=self._device, weights_only=True)
            self._model.load_state_dict(state)
        self._model.to(self._device)
        self._model.eval()
        self._loaded = True

    @property
    def is_loaded(self) -> bool:
        return self._loaded

    @property
    def device(self) -> torch.device:
        return self._device

    def _tokenize_simple(self, text: str, max_len: int = 128) -> torch.Tensor:
        """
        Minimal character-level tokenizer.

        A real deployment would use a proper tokenizer (sentencepiece, etc).
        This is sufficient for embedding-based feature extraction.
        """
        ids = [ord(c) % self._vocab_size for c in text[:max_len]]
        if len(ids) < max_len:
            ids += [0] * (max_len - len(ids))
        return torch.tensor([ids], dtype=torch.long, device=self._device)

    @torch.no_grad()
    def embed_text(self, text: str) -> List[float]:
        """
        Get a mean-pooled embedding vector for *text*.

        Returns a plain Python list of floats (dimension = model dim).
        """
        if not self._loaded:
            self.load()
        tokens = self._tokenize_simple(text)
        hidden = self._model.encode(tokens)       # (1, seq_len, dim)
        pooled = hidden.mean(dim=1).squeeze(0)     # (dim,)
        return pooled.cpu().tolist()

    @torch.no_grad()
    def get_logits(self, text: str) -> torch.Tensor:
        """Run forward pass and return raw logits."""
        if not self._loaded:
            self.load()
        tokens = self._tokenize_simple(text)
        return self._model(tokens)

    def param_count(self) -> int:
        """Total number of model parameters."""
        return sum(p.numel() for p in self._model.parameters())

    def summary(self) -> dict:
        """Model summary as a dict."""
        return {
            "vocab": self._vocab_size,
            "dim": self._model.dim,
            "parameters": self.param_count(),
            "parameters_human": f"{self.param_count() / 1e6:.1f}M",
            "device": str(self._device),
            "loaded": self._loaded,
        }
