"""
Loom Engine – Multi-feature alignment evaluator (the chaperone).

Maintains baselines per feature using:
  - EMA (exponential moving average) for numeric features
  - Frequency tracking for categorical features
Computes per-feature alignment and an overall alignment score.

The engine never controls — it observes, tracks, and signals direction.
"""

from __future__ import annotations

from collections import Counter
from dataclasses import dataclass, field, asdict
from typing import Any, Dict, List, Optional


# ── configuration defaults ────────────────────────────────────────────

DEFAULT_ALPHA = 0.15          # EMA smoothing factor
DEFAULT_TOLERANCE = 0.35      # fraction of baseline for "aligned" band
CATEGORICAL_WINDOW = 10       # recent entries to track mode
ALIGNMENT_THRESHOLD = 0.6     # overall score >= this -> aligned


# ── data classes ──────────────────────────────────────────────────────

@dataclass
class NumericBaseline:
    ema: float = 0.0
    count: int = 0
    min_val: float = float("inf")
    max_val: float = float("-inf")

    def to_dict(self) -> dict:
        return {
            "ema": round(self.ema, 4),
            "count": self.count,
            "min": self.min_val if self.min_val != float("inf") else None,
            "max": self.max_val if self.max_val != float("-inf") else None,
        }


@dataclass
class CategoricalBaseline:
    recent: List[str] = field(default_factory=list)
    window: int = CATEGORICAL_WINDOW
    counts: Dict[str, int] = field(default_factory=dict)

    @property
    def mode(self) -> Optional[str]:
        if not self.recent:
            return None
        c = Counter(self.recent[-self.window :])
        return c.most_common(1)[0][0]

    def to_dict(self) -> dict:
        return {
            "mode": self.mode,
            "recent_window": list(self.recent[-self.window :]),
            "total_counts": dict(self.counts),
        }


@dataclass
class AlignmentEvaluation:
    """Result of one Loom evaluation step."""

    aligned: bool
    alignment_score: float
    per_feature: Dict[str, bool]
    baseline_state: Dict[str, Any]
    drift_signals: List[str]          # human-readable drift descriptions

    def to_dict(self) -> dict:
        return {
            "aligned": self.aligned,
            "alignment_score": round(self.alignment_score, 4),
            "per_feature": self.per_feature,
            "baseline_state": self.baseline_state,
            "drift_signals": self.drift_signals,
        }


# ── allowed transitions for categorical features ─────────────────────

ALLOWED_INTENT_TRANSITIONS = {
    ("command", "meta"), ("meta", "command"),
    ("request", "meta"), ("meta", "request"),
    ("command", "request"), ("request", "command"),
    ("reflection", "meta"), ("meta", "reflection"),
    ("joke", "request"), ("request", "joke"),
    ("command", "reflection"), ("reflection", "command"),
}

ALLOWED_TOPIC_TRANSITIONS = {
    ("tech", "meta"), ("meta", "tech"),
    ("tech", "personal"), ("personal", "tech"),
    ("personal", "meta"), ("meta", "personal"),
    ("tech", "nonsense"), ("nonsense", "tech"),
    ("meta", "nonsense"), ("nonsense", "meta"),
    ("personal", "nonsense"), ("nonsense", "personal"),
}


# ── engine ────────────────────────────────────────────────────────────

class LoomEngine:
    """
    Per-feature alignment tracker — the chaperone layer.

    Observes feature vectors produced by the Controller Model,
    maintains rolling baselines, and signals when behaviour drifts
    from established patterns.  Never controls — only observes.
    """

    NUMERIC_FEATURES = [
        "directive_strength",
        "frustration_level",
        "coherence",
        "message_length",
    ]
    CATEGORICAL_FEATURES = ["intent_type", "topic_class"]
    BOOLEAN_FEATURES = ["pattern_shift"]

    def __init__(
        self,
        alpha: float = DEFAULT_ALPHA,
        tolerance: float = DEFAULT_TOLERANCE,
        threshold: float = ALIGNMENT_THRESHOLD,
    ) -> None:
        self.alpha = alpha
        self.tolerance = tolerance
        self.threshold = threshold

        self._numeric: Dict[str, NumericBaseline] = {
            f: NumericBaseline() for f in self.NUMERIC_FEATURES
        }
        self._categorical: Dict[str, CategoricalBaseline] = {
            f: CategoricalBaseline() for f in self.CATEGORICAL_FEATURES
        }
        self._pattern_shift_history: List[bool] = []
        self._step_count = 0

    # ── public ────────────────────────────────────────────────────────

    def step(self, feature_vector: dict) -> AlignmentEvaluation:
        """Evaluate one feature vector and update baselines."""
        self._step_count += 1
        per_feature: Dict[str, bool] = {}
        drift_signals: List[str] = []

        # numeric features
        for feat in self.NUMERIC_FEATURES:
            value = feature_vector.get(feat, 0)
            if not isinstance(value, (int, float)):
                value = 0
            aligned = self._update_numeric(feat, float(value))
            per_feature[feat] = aligned
            if not aligned:
                bl = self._numeric[feat]
                drift_signals.append(
                    f"{feat} drifted: value={value:.3f}, baseline={bl.ema:.3f}"
                )

        # categorical features
        for feat in self.CATEGORICAL_FEATURES:
            value = feature_vector.get(feat, "")
            aligned = self._update_categorical(feat, str(value))
            per_feature[feat] = aligned
            if not aligned:
                bl = self._categorical[feat]
                drift_signals.append(
                    f"{feat} shifted: '{value}' (baseline mode='{bl.mode}')"
                )

        # pattern_shift
        shift = bool(feature_vector.get("pattern_shift", False))
        shift_aligned = self._evaluate_shift(shift, feature_vector)
        per_feature["pattern_shift"] = shift_aligned
        if not shift_aligned:
            drift_signals.append("pattern_shift: chaotic shift detected")
        self._pattern_shift_history.append(shift)

        # overall score
        total = len(per_feature)
        aligned_count = sum(1 for v in per_feature.values() if v)
        score = aligned_count / total if total > 0 else 0.0
        overall = score >= self.threshold

        return AlignmentEvaluation(
            aligned=overall,
            alignment_score=score,
            per_feature=per_feature,
            baseline_state=self._snapshot(),
            drift_signals=drift_signals,
        )

    def get_state(self) -> dict:
        """Return full baseline state for inspection."""
        return self._snapshot()

    def reset(self) -> None:
        """Reset all baselines to empty."""
        self.__init__(self.alpha, self.tolerance, self.threshold)  # type: ignore[misc]

    @property
    def step_count(self) -> int:
        return self._step_count

    # ── numeric alignment ─────────────────────────────────────────────

    def _update_numeric(self, feat: str, value: float) -> bool:
        bl = self._numeric[feat]
        bl.count += 1
        bl.min_val = min(bl.min_val, value)
        bl.max_val = max(bl.max_val, value)

        if bl.count == 1:
            bl.ema = value
            return True  # first value always aligned

        old_ema = bl.ema
        bl.ema = self.alpha * value + (1 - self.alpha) * old_ema

        # alignment: is value within tolerance band of the old ema?
        if feat == "message_length":
            band = max(self.tolerance * abs(old_ema), 20)
        elif old_ema == 0:
            band = self.tolerance
        else:
            band = self.tolerance * abs(old_ema)

        return abs(value - old_ema) <= band

    # ── categorical alignment ─────────────────────────────────────────

    def _update_categorical(self, feat: str, value: str) -> bool:
        bl = self._categorical[feat]
        prev_mode = bl.mode

        bl.recent.append(value)
        bl.counts[value] = bl.counts.get(value, 0) + 1

        if prev_mode is None:
            return True  # first value always aligned

        if value == prev_mode:
            return True

        transition = (prev_mode, value)
        if feat == "intent_type" and transition in ALLOWED_INTENT_TRANSITIONS:
            return True
        if feat == "topic_class" and transition in ALLOWED_TOPIC_TRANSITIONS:
            return True

        return False

    # ── pattern_shift evaluation ──────────────────────────────────────

    def _evaluate_shift(self, shift: bool, fv: dict) -> bool:
        if not shift:
            return True  # no shift -> aligned

        intent = fv.get("intent_type", "")
        if intent in ("joke", "reflection", "meta"):
            return True

        recent = self._pattern_shift_history[-5:]
        shift_rate = sum(1 for s in recent if s) / max(len(recent), 1)
        if shift_rate > 0.6:
            return False  # too many consecutive shifts -> chaotic

        return True  # single shift is tolerable

    # ── state snapshot ────────────────────────────────────────────────

    def _snapshot(self) -> dict:
        state: Dict[str, Any] = {"step_count": self._step_count}
        for feat, bl in self._numeric.items():
            state[feat] = bl.to_dict()
        for feat, bl in self._categorical.items():
            state[feat] = bl.to_dict()
        state["pattern_shift"] = {
            "recent_history": list(self._pattern_shift_history[-10:]),
        }
        return state
