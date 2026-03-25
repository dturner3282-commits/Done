"""
Fusion Layer – The mediator / chaperone orchestrator.

Ties Controller Model and Loom Engine into a closed loop.
Uses alignment signals to shape responses — suggests direction
without taking control.

Flow:
  User message -> Controller Model -> Feature Vector
                -> Loom Engine -> Alignment Evaluation
                -> Response shaping -> System response
"""

from __future__ import annotations

from typing import Any, Dict, List, Optional

from loom.controller_model import ControllerModel, FeatureVector
from loom.loom_engine import LoomEngine, AlignmentEvaluation


# ── response templates ────────────────────────────────────────────────

_ALIGNED_TEMPLATES = {
    "command": (
        "Intent received: command. Alignment is stable — "
        "proceeding in the direction you set."
    ),
    "request": (
        "Intent received: request. Your pattern is consistent — "
        "here's what Loom sees as the next step."
    ),
    "meta": (
        "Intent received: meta/inspection. Alignment baselines are "
        "holding steady. Ask me anything about the current state."
    ),
    "joke": (
        "Intent received: humor. Loom recognises this as a valid "
        "mode shift — no drift flagged."
    ),
    "reflection": (
        "Intent received: reflection. This is healthy and within "
        "alignment expectations. Take your time."
    ),
    "stop": (
        "Intent received: stop. Respecting your boundary. "
        "Loom will hold position and wait for your signal."
    ),
}

_MISALIGNED_RESPONSES = {
    "low_score": (
        "Loom detects drift from your established pattern. "
        "Before moving forward, let me check: {clarification}"
    ),
    "frustration_spike": (
        "Loom detects elevated frustration — this deviates from "
        "your baseline. Before continuing: what's not working? "
        "I'll hold here until you clarify."
    ),
    "pattern_shift_chaotic": (
        "Loom detects rapid mode switching — too many pattern shifts. "
        "Slowing down. Here's what I think you want: {restatement}. "
        "Confirm or redirect me."
    ),
    "stop_intent": (
        "Stop signal acknowledged. Loom is backing off — no further "
        "actions will be proposed until you're ready to continue."
    ),
}


def _generate_clarification(
    fv: FeatureVector, evaluation: AlignmentEvaluation
) -> str:
    """Produce a clarification question based on misaligned features."""
    misaligned = [f for f, a in evaluation.per_feature.items() if not a]
    if "intent_type" in misaligned:
        return (
            f"Your intent shifted to '{fv.intent_type}'. "
            f"Is that what you meant, or should I stay on the previous track?"
        )
    if "frustration_level" in misaligned:
        return "Your frustration seems elevated. What can I help resolve?"
    if "topic_class" in misaligned:
        return (
            f"You moved to topic '{fv.topic_class}'. "
            f"Should I adjust focus accordingly?"
        )
    if "coherence" in misaligned:
        return (
            "Your message was harder to parse than usual. "
            "Could you rephrase or break it down?"
        )
    if "directive_strength" in misaligned:
        return (
            "The urgency of your message differs from your pattern. "
            "Want me to prioritize something specific?"
        )
    if "message_length" in misaligned:
        return (
            "Your message length is outside the usual range. "
            "Are you changing pace intentionally?"
        )
    return (
        "Something in your message diverged from the established pattern. "
        "Could you clarify your intent?"
    )


def _generate_restatement(fv: FeatureVector) -> str:
    return (
        f"It seems like you're trying to {fv.intent_type} something "
        f"related to {fv.topic_class}. Is that right?"
    )


# ── Fusion Layer ──────────────────────────────────────────────────────

class FusionLayer:
    """
    Orchestrator that mediates between user intent and system action.

    The fusion layer is a *chaperone* — it observes the alignment state
    produced by the Loom engine and suggests direction without grabbing
    control.  It shapes responses to reflect alignment reality.
    """

    def __init__(self, config: Optional[dict] = None) -> None:
        self.controller = ControllerModel()
        engine_cfg = (config or {}).get("engine", {})
        self.loom = LoomEngine(
            alpha=engine_cfg.get("alpha", 0.15),
            tolerance=engine_cfg.get("tolerance", 0.35),
            threshold=engine_cfg.get("threshold", 0.6),
        )
        self._config = config or {}
        self._history: List[Dict[str, Any]] = []

    # ── main entry point ──────────────────────────────────────────────

    def process(self, user_message: str) -> Dict[str, Any]:
        """
        Full pipeline: user_message -> features -> alignment -> response.

        Returns
        -------
        dict with keys:
            system_response : str
            feature_vector  : dict
            alignment       : dict
            drift_signals   : list[str]
        """
        # 1 — translate intent
        fv = self.controller.extract(user_message)

        # 2 — evaluate alignment
        evaluation = self.loom.step(fv.to_dict())

        # 3 — shape response based on alignment
        response = self._decide_response(fv, evaluation)

        # 4 — assemble result
        result: Dict[str, Any] = {
            "system_response": response,
            "feature_vector": fv.to_dict(),
            "alignment": evaluation.to_dict(),
            "drift_signals": evaluation.drift_signals,
        }
        self._history.append(result)
        return result

    # ── response shaping ──────────────────────────────────────────────

    def _decide_response(
        self, fv: FeatureVector, evaluation: AlignmentEvaluation
    ) -> str:
        # STOP always wins
        if fv.intent_type == "stop":
            return _MISALIGNED_RESPONSES["stop_intent"]

        # High alignment -> respond normally
        if evaluation.aligned:
            return self._aligned_response(fv, evaluation)

        # Frustration spike
        if fv.frustration_level > 0.5 and not evaluation.per_feature.get(
            "frustration_level", True
        ):
            return _MISALIGNED_RESPONSES["frustration_spike"]

        # Chaotic pattern shift
        if fv.pattern_shift and not evaluation.per_feature.get(
            "pattern_shift", True
        ):
            restatement = _generate_restatement(fv)
            return _MISALIGNED_RESPONSES["pattern_shift_chaotic"].format(
                restatement=restatement
            )

        # General misalignment
        if not evaluation.aligned:
            clarification = _generate_clarification(fv, evaluation)
            return _MISALIGNED_RESPONSES["low_score"].format(
                clarification=clarification
            )

        return self._aligned_response(fv, evaluation)

    def _aligned_response(
        self, fv: FeatureVector, evaluation: AlignmentEvaluation
    ) -> str:
        base = _ALIGNED_TEMPLATES.get(
            fv.intent_type, _ALIGNED_TEMPLATES["request"]
        )
        score_pct = round(evaluation.alignment_score * 100)
        misaligned = [f for f, a in evaluation.per_feature.items() if not a]
        parts = [base, f"[Alignment: {score_pct}%]"]
        if misaligned:
            parts.append(f"[Minor deviations: {', '.join(misaligned)}]")
        return " ".join(parts)

    # ── accessors ─────────────────────────────────────────────────────

    def get_loom_state(self) -> dict:
        """Current baseline state from the Loom engine."""
        return self.loom.get_state()

    def get_history(self) -> List[Dict[str, Any]]:
        """Full session history (feature vectors + alignment results)."""
        return list(self._history)

    def reset(self) -> None:
        """Reset everything — controller history, loom baselines, chat."""
        self.controller = ControllerModel()
        engine_cfg = self._config.get("engine", {})
        self.loom = LoomEngine(
            alpha=engine_cfg.get("alpha", 0.15),
            tolerance=engine_cfg.get("tolerance", 0.35),
            threshold=engine_cfg.get("threshold", 0.6),
        )
        self._history.clear()
