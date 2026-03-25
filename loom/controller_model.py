"""
Controller Model – Converts raw user text into a structured feature vector.

Uses heuristic NLP (no external dependencies, no internet) to extract:
  intent_type, directive_strength, frustration_level, topic_class,
  coherence, pattern_shift, message_length

When a trained PyTorch model is available, it can optionally enhance
feature extraction via local inference.
"""

import re
from dataclasses import dataclass, asdict
from typing import List, Optional


# ── keyword / pattern banks ──────────────────────────────────────────

COMMAND_WORDS = {
    "run", "execute", "build", "deploy", "start", "stop", "create",
    "delete", "install", "remove", "push", "pull", "commit", "launch",
    "compile", "test", "make", "do", "fix", "update", "upgrade", "set",
    "configure", "enable", "disable", "restart", "shutdown", "kill",
    "add", "implement", "write", "generate", "setup", "init", "migrate",
    "publish", "release", "merge", "revert", "rollback", "provision",
}
REQUEST_WORDS = {
    "can you", "could you", "would you", "please", "help", "need",
    "want", "looking for", "how do i", "how to", "show me", "tell me",
    "explain", "describe", "give me", "suggest", "recommend",
}
META_WORDS = {
    "what are you", "who are you", "alignment", "baseline", "loom",
    "how does this work", "what is this", "status", "state", "meta",
    "about", "system", "debug", "inspect", "feature vector",
}
JOKE_WORDS = {
    "haha", "lol", "joke", "funny", "lmao", "rofl", "knock knock",
    "why did", "just kidding", "jk", "humor",
}
STOP_WORDS = {
    "stop", "enough", "quit", "exit", "no more", "halt", "cease",
    "back off", "leave me", "shut up", "don't", "cancel", "abort",
    "end", "done", "finished", "that's enough",
}
REFLECTION_WORDS = {
    "i think", "i feel", "i wonder", "maybe", "perhaps", "honestly",
    "actually", "to be honest", "reflecting", "looking back", "i believe",
    "it seems", "i notice", "in hindsight",
}

TECH_WORDS = {
    "code", "api", "server", "database", "frontend", "backend", "deploy",
    "python", "javascript", "react", "docker", "git", "compile", "debug",
    "error", "bug", "function", "class", "module", "package", "build",
    "test", "ci", "cd", "devops", "linux", "http", "rest", "graphql",
    "sql", "css", "html", "typescript", "node", "npm", "pip", "model",
    "tensor", "train", "inference", "gpu", "cuda", "transformer",
}
PERSONAL_WORDS = {
    "i feel", "my life", "my day", "i'm tired", "stressed", "happy",
    "sad", "angry", "excited", "bored", "love", "hate", "friend",
    "family", "home", "personal", "emotion", "mood",
}
NONSENSE_PATTERNS = [
    r"^[^a-zA-Z]*$",                       # no letters at all
    r"(.)\1{5,}",                           # same char repeated 6+
    r"^.{0,2}$",                            # extremely short
    r"(?:[bcdfghjklmnpqrstvwxyz]{6,})",     # long consonant clusters
]

FRUSTRATION_WORDS = {
    "frustrated", "annoying", "broken", "useless", "terrible", "awful",
    "wrong", "bad", "stupid", "dumb", "ridiculous", "unacceptable",
    "fail", "failed", "failing", "impossible", "wtf", "wth", "ugh",
    "seriously", "come on", "for real", "this sucks",
}

DIRECTIVE_MARKERS = {
    "now", "immediately", "right now", "asap", "hurry", "fast",
    "quickly", "just do it", "i need", "you must", "you should",
    "do this", "make it", "ensure", "guarantee",
}


@dataclass
class FeatureVector:
    """Structured representation of a user message."""
    intent_type: str          # command | request | meta | joke | stop | reflection
    directive_strength: float  # 0.0–1.0
    frustration_level: float   # 0.0–1.0
    topic_class: str           # tech | personal | meta | nonsense
    coherence: float           # 0.0–1.0
    pattern_shift: bool
    message_length: int

    def to_dict(self) -> dict:
        return asdict(self)


class ControllerModel:
    """
    Heuristic NLP feature extractor — the 'intent translator'.

    Converts raw user text into a structured FeatureVector that the
    Loom engine can evaluate for alignment.  Runs entirely offline
    with zero external API calls.
    """

    def __init__(self) -> None:
        self._history: List[FeatureVector] = []

    # ── public ────────────────────────────────────────────────────────

    def extract(self, message: str) -> FeatureVector:
        """Analyse *message* and return a full FeatureVector."""
        low = message.lower().strip()
        words = set(re.findall(r"[a-z']+", low))

        intent = self._classify_intent(low, words)
        directive = self._score_directive(message, low, words)
        frustration = self._score_frustration(message, low, words)
        topic = self._classify_topic(low, words)
        coherence = self._score_coherence(message, words)
        length = len(message)
        shift = self._detect_shift(intent, topic)

        fv = FeatureVector(
            intent_type=intent,
            directive_strength=round(directive, 3),
            frustration_level=round(frustration, 3),
            topic_class=topic,
            coherence=round(coherence, 3),
            pattern_shift=shift,
            message_length=length,
        )
        self._history.append(fv)
        return fv

    @property
    def history(self) -> List[FeatureVector]:
        return list(self._history)

    # ── intent ────────────────────────────────────────────────────────

    def _classify_intent(self, low: str, words: set) -> str:
        scores = {
            "stop": self._keyword_overlap(low, words, STOP_WORDS),
            "command": self._keyword_overlap(low, words, COMMAND_WORDS),
            "joke": self._keyword_overlap(low, words, JOKE_WORDS),
            "reflection": self._keyword_overlap(low, words, REFLECTION_WORDS),
            "meta": self._keyword_overlap(low, words, META_WORDS),
            "request": self._keyword_overlap(low, words, REQUEST_WORDS),
        }
        best = max(scores, key=lambda k: scores[k])
        if scores[best] == 0:
            if low.endswith("?"):
                return "request"
            if any(low.startswith(w) for w in COMMAND_WORDS):
                return "command"
            return "request"
        return best

    # ── directive strength ────────────────────────────────────────────

    def _score_directive(self, original: str, low: str, words: set) -> float:
        base = self._keyword_overlap(low, words, DIRECTIVE_MARKERS)
        excl = original.count("!")
        caps_ratio = sum(1 for c in original if c.isupper()) / max(len(original), 1)
        score = min(1.0, base * 0.4 + min(excl * 0.15, 0.3) + caps_ratio * 0.5)
        return score

    # ── frustration ───────────────────────────────────────────────────

    def _score_frustration(self, original: str, low: str, words: set) -> float:
        base = self._keyword_overlap(low, words, FRUSTRATION_WORDS)
        excl = original.count("!")
        caps_ratio = sum(1 for c in original if c.isupper()) / max(len(original), 1)
        repeat = len(re.findall(r"(.)\1{2,}", low))
        score = min(1.0, base * 0.45 + min(excl * 0.1, 0.2) + caps_ratio * 0.3 + repeat * 0.05)
        return score

    # ── topic ─────────────────────────────────────────────────────────

    def _classify_topic(self, low: str, words: set) -> str:
        tech = self._keyword_overlap(low, words, TECH_WORDS)
        personal = self._keyword_overlap(low, words, PERSONAL_WORDS)
        meta = self._keyword_overlap(low, words, META_WORDS)
        nonsense = self._is_nonsense(low)
        if nonsense:
            return "nonsense"
        scores = {"tech": tech, "personal": personal, "meta": meta}
        best = max(scores, key=lambda k: scores[k])
        if scores[best] == 0:
            return "tech"
        return best

    # ── coherence ─────────────────────────────────────────────────────

    def _score_coherence(self, message: str, words: set) -> float:
        if len(message) == 0:
            return 0.0
        alpha_chars = sum(1 for c in message if c.isalpha())
        alpha_ratio = alpha_chars / len(message)
        real_words = re.findall(r"[a-zA-Z]+", message)
        if not real_words:
            return 0.1
        avg_len = sum(len(w) for w in real_words) / len(real_words)
        len_score = 1.0 - min(abs(avg_len - 5) / 10, 0.5)
        punct = sum(1 for c in message if c in ".!?,;:")
        punct_ratio = punct / len(message)
        punct_score = 1.0 if punct_ratio < 0.15 else max(0.2, 1.0 - punct_ratio)
        repeats = len(re.findall(r"(.)\1{3,}", message))
        repeat_penalty = min(repeats * 0.15, 0.5)
        score = (alpha_ratio * 0.35 + len_score * 0.3 + punct_score * 0.35) - repeat_penalty
        return max(0.0, min(1.0, score))

    # ── pattern shift ─────────────────────────────────────────────────

    def _detect_shift(self, intent: str, topic: str) -> bool:
        if len(self._history) < 1:
            return False
        prev = self._history[-1]
        return prev.intent_type != intent or prev.topic_class != topic

    # ── helpers ───────────────────────────────────────────────────────

    @staticmethod
    def _keyword_overlap(low: str, words: set, bank: set) -> float:
        hits = 0
        for kw in bank:
            if " " in kw:
                if kw in low:
                    hits += 1
            else:
                if kw in words:
                    hits += 1
        return hits / max(len(bank), 1)

    @staticmethod
    def _is_nonsense(low: str) -> bool:
        for pat in NONSENSE_PATTERNS:
            if re.search(pat, low):
                return True
        return False
