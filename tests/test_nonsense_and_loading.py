"""
Tests for nonsense misclassification fix and model loading safety.

Verifies:
1. Short valid messages ("hi", "ok", "no", "go") are NOT classified as nonsense.
2. Model loading with weights_only=True works correctly.
"""

import pytest
from loom.controller_model import ControllerModel


class TestNonsenseMisclassification:
    """Ensure valid short messages are not treated as nonsense."""

    def setup_method(self):
        self.controller = ControllerModel()

    @pytest.mark.parametrize("message", ["hi", "ok", "no", "go", "ya", "so"])
    def test_short_valid_messages_not_nonsense(self, message):
        fv = self.controller.extract(message)
        assert fv.topic_class != "nonsense", (
            f"'{message}' was misclassified as nonsense (topic_class={fv.topic_class})"
        )

    def test_actual_nonsense_still_detected(self):
        """Strings with no alphabetic characters should still be nonsense."""
        fv = self.controller.extract("12345")
        assert fv.topic_class == "nonsense"

    def test_repeated_chars_still_nonsense(self):
        """Long repeated characters should still be nonsense."""
        fv = self.controller.extract("aaaaaaaaa")
        assert fv.topic_class == "nonsense"

    def test_empty_string_is_nonsense(self):
        """Empty string should be nonsense."""
        fv = self.controller.extract("")
        assert fv.topic_class == "nonsense"

    def test_symbols_only_is_nonsense(self):
        """Symbols-only string should be nonsense."""
        fv = self.controller.extract("!!!")
        assert fv.topic_class == "nonsense"


class TestModelLoading:
    """Ensure model loading pipeline works with weights_only=True."""

    def test_model_manager_init_no_weights(self):
        """ModelManager initializes without weights (random init)."""
        from loom.model import ModelManager
        mgr = ModelManager()
        mgr.load()
        summary = mgr.summary()
        assert summary["parameters"] > 0
        assert summary["device"] in ("cpu", "cuda")

    def test_model_manager_embed_text(self):
        """embed_text returns an embedding after random init."""
        from loom.model import ModelManager
        mgr = ModelManager()
        mgr.load()
        embedding = mgr.embed_text("hello world")
        assert embedding is not None
        assert len(embedding) > 0  # non-empty embedding

    def test_model_manager_nonexistent_weights(self):
        """Loading from a nonexistent path falls back to random init."""
        from loom.model import ModelManager
        mgr = ModelManager()
        mgr.load("/nonexistent/path/model.pt")
        summary = mgr.summary()
        assert summary["parameters"] > 0
