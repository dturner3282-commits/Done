"""
LOOM – Offline alignment engine.

Observes system behavior, tracks baselines per feature, and signals
when patterns drift. Runs fully local with a PyTorch transformer backbone.
No internet required.
"""

__version__ = "0.1.0"

from loom.controller_model import ControllerModel, FeatureVector
from loom.loom_engine import LoomEngine, AlignmentEvaluation
from loom.fusion_layer import FusionLayer

__all__ = [
    "ControllerModel",
    "FeatureVector",
    "LoomEngine",
    "AlignmentEvaluation",
    "FusionLayer",
]
