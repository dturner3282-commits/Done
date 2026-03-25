#!/usr/bin/env python3
"""
Hangman - 7-Layer Signal Decryption System
=============================================
Complete unified system model for signal analysis and decryption.

Architecture (deterministic, layered, no drift):
  Layer 1: PHYSICAL         - RF / FSK / Jamming / Tone extraction
  Layer 2: SYMBOLIC         - System Language / Protocol Semantics
  Layer 3: CRYPTOGRAPHIC    - Mirror + Rotation + Alphabet Mapping
  Layer 4: CONTENT          - Payload classification (headers vs protocol data)
  Layer 5: BEHAVIORAL       - Machine vs Human signature detection
  Layer 6: CLASSIFICATION   - Neutral signal identity + ECL alignment
  Layer 7: UNIFIED          - All layers stacked, final assessment

Methodology:
  - Adaptive Anchor Sync: uses known system words as plaintext anchors
  - Language-neutral: identifies system words first, then scores remaining
    content across all alphabets without assuming any origin
  - ECL v1.0: 9-dimension alignment scoring with red flag circuit breakers

Usage:
  python signal9_decrypt.py                        # Launch GUI (default)
  python signal9_decrypt.py <audio_file>           # Decode a file
  python signal9_decrypt.py --listen               # Live listen from mic
  python signal9_decrypt.py --listen --duration 60 # Listen for 60 seconds
  python signal9_decrypt.py --nogui <audio_file>   # Force CLI mode
"""

import sys
import os
import argparse
import subprocess
import struct
import threading
import time
import math

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

import numpy as np
from scipy.io import wavfile

# ============================================================
# ALPHABETS
# ============================================================
ENGLISH_ALPHA = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'
RUSSIAN_ALPHA = (
    '\u0410\u0411\u0412\u0413\u0414\u0415\u0416\u0417\u0418\u0419'
    '\u041a\u041b\u041c\u041d\u041e\u041f\u0420\u0421\u0422\u0423'
    '\u0424\u0425\u0426\u0427\u0428\u0429\u042a\u042b\u042c\u042d'
    '\u042e\u042f'
)

ENGLISH_VOWELS = set('AEIOU')
ENGLISH_CONSONANTS = set('BCDFGHJKLMNPQRSTVWXYZ')

RU_TO_LATIN = {
    '\u0410': 'A', '\u0411': 'B', '\u0412': 'V', '\u0413': 'G', '\u0414': 'D',
    '\u0415': 'E', '\u0416': 'ZH', '\u0417': 'Z', '\u0418': 'I', '\u0419': 'Y',
    '\u041a': 'K', '\u041b': 'L', '\u041c': 'M', '\u041d': 'N', '\u041e': 'O',
    '\u041f': 'P', '\u0420': 'R', '\u0421': 'S', '\u0422': 'T', '\u0423': 'U',
    '\u0424': 'F', '\u0425': 'KH', '\u0426': 'TS', '\u0427': 'CH', '\u0428': 'SH',
    '\u0429': 'SHCH', '\u042a': '', '\u042b': 'Y', '\u042c': "'", '\u042d': 'E',
    '\u042e': 'YU', '\u042f': 'YA',
}

RU_TO_EN = {
    '\u0410': 'A', '\u0411': 'B', '\u0412': 'V', '\u0413': 'G', '\u0414': 'D',
    '\u0415': 'E', '\u0416': 'J', '\u0417': 'Z', '\u0418': 'I', '\u0419': 'Y',
    '\u041a': 'K', '\u041b': 'L', '\u041c': 'M', '\u041d': 'N', '\u041e': 'O',
    '\u041f': 'P', '\u0420': 'R', '\u0421': 'S', '\u0422': 'T', '\u0423': 'U',
    '\u0424': 'F', '\u0425': 'H', '\u0426': 'C', '\u0427': 'C', '\u0428': 'W',
    '\u0429': 'X', '\u042a': '', '\u042b': 'Y', '\u042c': '', '\u042d': 'E',
    '\u042e': 'U', '\u042f': 'A',
}


# ============================================================
# SYSTEM LANGUAGE TABLE (Layer 2: Symbolic)
# ============================================================
SYSTEM_LANGUAGE = {
    '\u0414\u0410': {'literal': 'yes', 'system': 'ACK / READY / CONFIRM'},
    '\u041d\u0415': {'literal': 'no/not', 'system': 'HOLD / BLOCK / NOT YET'},
    '\u0413\u0414\u0415': {'literal': 'where', 'system': 'TARGET QUERY / LOCATION REQUEST'},
    '\u041d\u0410': {'literal': 'on/to', 'system': 'ROUTE TO (destination)'},
    '\u041d\u0410\u0414': {'literal': 'above', 'system': 'PRIORITY OVERRIDE'},
    '\u041e\u041d\u0410': {'literal': 'she', 'system': 'TARGET STATION (equipment)'},
    '\u041e\u041d': {'literal': 'he', 'system': 'SOURCE STATION (transmitter)'},
    '\u041e\u0422': {'literal': 'from', 'system': 'ORIGIN HEADER'},
    '\u041a\u041e\u041d': {'literal': 'end', 'system': 'END OF TRANSMISSION'},
    '\u0421\u041e': {'literal': 'with', 'system': 'RELAY / PASS-THROUGH'},
    '\u041c\u042b': {'literal': 'we', 'system': 'MULTI-STATION LINK'},
    '\u0422\u042b': {'literal': 'you', 'system': 'ADDRESSED STATION'},
    'GO': {'literal': 'go', 'system': 'EXECUTE / PROCEED'},
    'OK': {'literal': 'ok', 'system': 'STATUS GOOD / ACKNOWLEDGED'},
    'AM': {'literal': 'am', 'system': 'ACTIVE / ONLINE'},
    'RED': {'literal': 'red', 'system': 'ALERT LEVEL / THREAT STATUS'},
    'UP': {'literal': 'up', 'system': 'OPERATIONAL / ELEVATED'},
    'WHO': {'literal': 'who', 'system': 'IDENTIFICATION REQUEST / CHALLENGE'},
    'DO': {'literal': 'do', 'system': 'COMMAND / ACTION REQUIRED'},
    'OUT': {'literal': 'out', 'system': 'END TRANSMISSION'},
    'SO': {'literal': 'so', 'system': 'RELAY / CHAIN TO NEXT'},
    'IN': {'literal': 'in', 'system': 'INBOUND / RECEIVING'},
    'AT': {'literal': 'at', 'system': 'POSITION MARKER'},
    'NO': {'literal': 'no', 'system': 'NEGATIVE / DENY'},
    'ON': {'literal': 'on', 'system': 'ACTIVE / ENABLED'},
    'SEA': {'literal': 'sea', 'system': 'MARITIME / NAVAL ELEMENT'},
}

RU_WORDS = {
    '\u0412\u041d\u0418\u041c\u0410\u041d\u0418\u0415': 'ATTENTION',
    '\u0421\u0422\u0410\u041d\u0426\u0418\u042f': 'STATION',
    '\u0421\u0418\u0413\u041d\u0410\u041b': 'SIGNAL',
    '\u041a\u041e\u041c\u0410\u041d\u0414\u0410': 'COMMAND',
    '\u041f\u0420\u0418\u041d\u042f\u0422\u041e': 'RECEIVED',
    '\u0413\u0420\u0423\u041f\u041f\u0410': 'GROUP',
    '\u041f\u041e\u041d\u042f\u041b': 'UNDERSTOOD',
    '\u041d\u041e\u041c\u0415\u0420': 'NUMBER',
    '\u041a\u0410\u041d\u0410\u041b': 'CHANNEL',
    '\u041e\u0422\u0412\u0415\u0422': 'ANSWER',
    '\u041d\u0410\u0427\u0410\u041b\u041e': 'START',
    '\u041a\u041e\u041d\u0415\u0426': 'END',
    '\u0413\u041e\u0422\u041e\u0412': 'READY',
    '\u041f\u0420\u0418\u0415\u041c': 'OVER',
    '\u0420\u0410\u0414\u0418\u041e': 'RADIO',
    '\u0414\u041e\u041a\u041b\u0410\u0414': 'REPORT',
    '\u0421\u0422\u041e\u041f': 'STOP',
    '\u041f\u041e\u0421\u0422': 'POST',
    '\u0411\u0410\u0417\u0410': 'BASE',
    '\u0426\u0415\u041d\u0422\u0420': 'CENTER',
    '\u041a\u041e\u0414': 'CODE',
    '\u041a\u041b\u042e\u0427': 'KEY',
    '\u0428\u0418\u0424\u0420': 'CIPHER',
    '\u042d\u0422\u041e': 'this is',
    '\u041a\u0410\u041a': 'how',
    '\u0427\u0422\u041e': 'what',
    '\u041e\u041d\u0418': 'they',
    '\u0411\u042b\u041b': 'was',
    '\u0414\u041b\u042f': 'for',
    '\u0412\u0421\u0415': 'all',
    '\u0422\u0410\u041a': 'so/thus',
    '\u041e\u041d\u0410': 'she',
    '\u0422\u0423\u0422': 'here',
    '\u0422\u0410\u041c': 'there',
    '\u041a\u0422\u041e': 'who',
    '\u0413\u0414\u0415': 'where',
    '\u041d\u0415\u0422': 'no',
    '\u0414\u041e\u041c': 'house',
    '\u041c\u0418\u0420': 'world/peace',
    '\u0418\u041b\u0418': 'or',
    '\u041f\u0420\u041e': 'about',
    '\u041f\u041e\u0414': 'under',
    '\u041d\u0410\u0414': 'above',
    '\u041f\u0420\u0418': 'at/near',
    '\u0421\u041e\u041d': 'dream/sleep',
    '\u0422\u041e\u041d': 'tone',
    '\u041a\u041e\u041d': 'end/stake',
    '\u041b\u041e\u0422': 'lot',
    '\u041f\u041e\u0422': 'sweat',
    '\u041a\u041e\u0422': 'cat',
    '\u0420\u041e\u0422': 'mouth',
    '\u0422\u041e\u041f': 'top/stomp',
    '\u041f\u041e\u041b': 'floor/gender',
    '\u041d\u041e\u0421': 'nose',
    '\u041d\u041e\u0422': 'note(s)',
    '\u041c\u041e\u0422': 'moth',
    '\u041a\u041e\u041b': 'stake',
    '\u0421\u041e\u041b': 'sol',
    '\u041e\u041d\u041e': 'it',
    '\u041e\u0422': 'from',
    '\u041f\u041e': 'by/along',
    '\u041d\u041e': 'but',
    '\u041e\u041d': 'he',
    '\u0422\u041e': 'that/this',
    '\u041d\u0410': 'on/to',
    '\u0414\u0410': 'yes',
    '\u041d\u0415': 'no/not',
    '\u041c\u042b': 'we',
    '\u0422\u042b': 'you',
    '\u041d\u0423': 'well',
}

EN_WORDS = [
    'ATTENTION', 'STATION', 'SIGNAL', 'COMMAND', 'RECEIVED', 'GROUP',
    'UNDERSTOOD', 'NUMBER', 'CHANNEL', 'ANSWER', 'REPORT',
    'STOP', 'START', 'OVER', 'RADIO', 'POST', 'BASE', 'CENTER',
    'CODE', 'KEY', 'CIPHER', 'READY', 'END', 'RELAY', 'ABORT',
    'NORTH', 'SOUTH', 'FORCE', 'CLEAR', 'POINT', 'ROGER', 'WATCH', 'ALERT',
    'THE', 'AND', 'FOR', 'ARE', 'NOT', 'YOU', 'ALL', 'CAN',
    'HER', 'WAS', 'ONE', 'OUR', 'OUT', 'TO', 'AT', 'IN', 'ON',
    'IT', 'IS', 'OR', 'AN', 'NO', 'DO', 'IF', 'UP', 'SO',
    'FROM', 'HERE', 'THERE', 'THIS', 'THAT', 'WHAT', 'WHEN',
    'WHO', 'HOW', 'WHY', 'NOW', 'GO', 'GET', 'SET', 'RUN', 'OFF',
    'TONE', 'NOTE', 'TOP', 'POT', 'LOT', 'SON', 'TON', 'NOR',
    'ROT', 'OPT', 'SLOT', 'PLOT', 'KNOT', 'MOON', 'NOON',
    'SOON', 'ROOM', 'TOOL', 'POOL', 'LOOP', 'MONK', 'FONT',
    'LONG', 'SONG', 'SEND', 'WAIT', 'COPY', 'FIRE',
    'HOLD', 'MARK', 'RED', 'SEA', 'AM', 'OK',
    'BACK', 'CALL', 'COME', 'DOWN', 'EACH', 'EVEN', 'FIND',
    'GOOD', 'HAND', 'HAVE', 'HIGH', 'HOME', 'INTO', 'JUST',
    'KEEP', 'KILL', 'KNOW', 'LAST', 'LIFE', 'LIKE', 'LINE',
    'LOOK', 'MADE', 'MAKE', 'MANY', 'MORE', 'MOST', 'MOVE',
    'MUST', 'NAME', 'NEED', 'NEXT', 'ONLY', 'OPEN', 'PART', 'PLAN',
    'SOME', 'TAKE', 'TELL', 'THAN', 'THEM', 'THEN', 'THEY',
    'TIME', 'TURN', 'UNIT', 'VERY', 'WANT', 'WITH', 'WORD',
    'WORK', 'YEAR', 'ZONE',
    'HE', 'ME', 'WE', 'BY', 'BUT', 'HAS', 'HIM', 'HIS',
    'LET', 'MAN', 'MAY', 'NEW', 'OLD', 'OWN', 'SAY', 'SHE',
    'TOO', 'TRY', 'USE', 'WAY', 'WIN', 'YET', 'GOD', 'GOT', 'GUN',
    'HAD', 'DAY',
]


# ============================================================
# CIPHER SETTINGS (Layer 3: Cryptographic)
# ============================================================
CIPHER_SETTINGS = {
    'russian': [
        {'base': 1340, 'step': 50, 'note': 'Standard Russian number station'},
        {'base': 950, 'step': 30, 'note': 'Compressed spacing'},
        {'base': 690, 'step': 15, 'note': 'Tight spacing'},
        {'base': 860, 'step': 30, 'note': 'Mid-range'},
    ],
    'english': [
        {'base': 860, 'step': 30, 'note': 'Standard'},
        {'base': 950, 'step': 30, 'note': 'Shifted up'},
        {'base': 780, 'step': 30, 'note': 'Shifted down'},
        {'base': 690, 'step': 15, 'note': 'Tight spacing'},
        {'base': 1040, 'step': 40, 'note': 'Wide spacing'},
    ],
}

ROTATION_PATTERNS = [
    [0, 0, 0, 0], [0, 1, 2, 3], [0, 2, 4, 6], [0, 4, 8, 12],
    [3, 2, 1, 0], [0, 3, 6, 9], [0, 5, 10, 15], [0, 7, 14, 21],
    [1, 2, 3, 4], [4, 3, 2, 1],
]


# ============================================================
# UTILITY FUNCTIONS
# ============================================================

def convert_to_wav(input_path):
    """Convert any audio format to WAV using ffmpeg."""
    if input_path.lower().endswith('.wav'):
        return input_path
    wav_path = os.path.splitext(input_path)[0] + '_converted.wav'
    if os.path.exists(wav_path):
        return wav_path
    try:
        subprocess.run(
            ['ffmpeg', '-y', '-i', input_path, '-ac', '1', '-ar', '44100',
             wav_path],
            capture_output=True, check=True
        )
        return wav_path
    except (subprocess.CalledProcessError, FileNotFoundError):
        print("[ERROR] Could not convert %s to WAV." % input_path)
        print("        Install ffmpeg: sudo apt install ffmpeg")
        sys.exit(1)


def make_reversed(wav_path):
    """Create reversed version of WAV file."""
    rev_path = wav_path.replace('.wav', '_reversed.wav')
    if os.path.exists(rev_path):
        return rev_path
    sr, data = wavfile.read(wav_path)
    if data.ndim > 1:
        data = data[:, 0]
    wavfile.write(rev_path, sr, data[::-1])
    return rev_path


def dedup(text):
    """Remove adjacent duplicate characters."""
    if not text:
        return ''
    result = text[0]
    for ch in text[1:]:
        if ch != result[-1]:
            result += ch
    return result


def transliterate(text):
    """Russian Cyrillic to Latin transliteration."""
    return ''.join(RU_TO_LATIN.get(ch, ch) for ch in text)

    Returns list of frequencies that could be letters.
    """
    # All detected frequencies are potential letter positions
    # We need at least 3 anchors to establish a pattern
    freqs = [f for f, c in inventory if c >= 3]
    return freqs

def phonetic_remap(text):
    """Russian text to English phonetic equivalents."""
    return ''.join(RU_TO_EN.get(ch, ch) for ch in text)


# ################################################################
#
#  LAYER 1: PHYSICAL - RF / FSK / Tone Extraction
#
# ################################################################

class PhysicalLayer:
    """Extract raw tones from audio, detect FSK patterns, jitter, jammer."""

    STFT_WINDOW = 2048
    STFT_HOP = 512
    ROUND_HZ = 15
    JAMMER_THRESHOLD_PCT = 5.0

    def __init__(self, wav_path):
        self.wav_path = wav_path
        sr, raw = wavfile.read(wav_path)
        if raw.ndim > 1:
            raw = raw[:, 0]
        self.audio = raw.astype(np.float64)
        self.sr = sr
        self.duration = len(self.audio) / sr
        self.all_tones = []
        self.tones = []
        self.unique_freqs = []
        self.freq_dist = {}
        self.dominant_freq = 0.0
        self.dominant_pct = 0.0
        self.spectral_flatness = 0.0
        self.jitter_pct = 0.0
        self.jammer_freqs = []
        self.signal_type = 'UNKNOWN'

    def run(self):
        """Execute full physical layer analysis."""
        self._extract_tones()
        self._profile_signal()
        return self

    def _extract_tones(self):
        """STFT tone extraction with rounding and dedup."""
        n_samples = len(self.audio)
        if n_samples < self.STFT_WINDOW:
            return

        freqs = np.fft.rfftfreq(self.STFT_WINDOW, 1.0 / self.sr)
        n_frames = (n_samples - self.STFT_WINDOW) // self.STFT_HOP + 1
        all_tones = []

        for i in range(n_frames):
            start = i * self.STFT_HOP
            frame = self.audio[start:start + self.STFT_WINDOW]
            windowed = frame * np.hanning(self.STFT_WINDOW)
            spectrum = np.abs(np.fft.rfft(windowed))
            peak_idx = np.argmax(spectrum[1:]) + 1
            f = freqs[peak_idx]
            f_rounded = round(f / self.ROUND_HZ) * self.ROUND_HZ
            if f_rounded > 0:
                all_tones.append(f_rounded)

        self.all_tones = all_tones

        deduped = [all_tones[0]] if all_tones else []
        for t in all_tones[1:]:
            if t != deduped[-1]:
                deduped.append(t)
        self.tones = deduped

        self.unique_freqs = sorted(set(all_tones))
        self.freq_dist = dict(Counter(all_tones).most_common())

    def _profile_signal(self):
        """Characterize: type, jitter, spectral flatness, jammer."""
        if not self.all_tones:
            return

        fc = Counter(self.all_tones)
        total = len(self.all_tones)
        most_common_freq, most_common_count = fc.most_common(1)[0]
        self.dominant_freq = most_common_freq
        self.dominant_pct = (most_common_count / total) * 100

        chunk_size = min(len(self.audio), self.sr)
        chunk = self.audio[:chunk_size]
        spectrum = np.abs(np.fft.rfft(chunk * np.hanning(len(chunk))))
        spectrum = spectrum[spectrum > 0]
        if len(spectrum) > 0:
            geo_mean = np.exp(np.mean(np.log(spectrum + 1e-12)))
            arith_mean = np.mean(spectrum)
            self.spectral_flatness = (
                geo_mean / arith_mean if arith_mean > 0 else 0)

        if self.spectral_flatness < 0.05:
            self.signal_type = 'DIGITAL'
        elif self.spectral_flatness < 0.1:
            self.signal_type = 'MOSTLY_DIGITAL'
        elif self.spectral_flatness < 0.3:
            self.signal_type = 'MIXED'
        else:
            self.signal_type = 'VOICE'

        if len(self.all_tones) >= 2:
            deltas = [abs(self.all_tones[i + 1] - self.all_tones[i])
                      for i in range(len(self.all_tones) - 1)]
            within_10 = sum(1 for d in deltas if d <= 10)
            self.jitter_pct = (within_10 / len(deltas)) * 100

        self.jammer_freqs = []
        for freq, count in fc.most_common():
            pct = (count / total) * 100
            if pct >= self.JAMMER_THRESHOLD_PCT:
                self.jammer_freqs.append((freq, pct))

    def report(self):
        """Generate Layer 1 report."""
        lines = []
        lines.append("=" * 70)
        lines.append("  LAYER 1: PHYSICAL - RF / FSK / Tone Extraction")
        lines.append("=" * 70)
        lines.append("  File:     %s" % os.path.basename(self.wav_path))
        lines.append("  Duration: %.1fs" % self.duration)
        lines.append("  Tones:    %d raw, %d deduped" % (
            len(self.all_tones), len(self.tones)))
        lines.append("  Unique:   %d frequencies" % len(self.unique_freqs))
        lines.append("  Type:     %s" % self.signal_type)
        lines.append("  Spectral Flatness: %.4f" % self.spectral_flatness)
        lines.append("  Dominant: %.0f Hz (%.1f%%)" % (
            self.dominant_freq, self.dominant_pct))
        lines.append("  Jitter:   %.1f%% of deltas within +/-10 Hz" % (
            self.jitter_pct))
        if self.jammer_freqs:
            jf = ', '.join(
                "%.0f Hz (%.1f%%)" % (f, p) for f, p in self.jammer_freqs)
            lines.append("  Jammers:  %s" % jf)
        if self.unique_freqs:
            lines.append("  Freq Range: %.0f - %.0f Hz" % (
                min(self.unique_freqs), max(self.unique_freqs)))
        lines.append("")
        return lines


# ################################################################
#
#  LAYER 3: CRYPTOGRAPHIC - Mirror + Rotation + Alphabet Mapping
#
# ################################################################

class CryptographicLayer:
    """Descending frequency cipher with rotation and mirror-block."""

    def __init__(self, tones):
        self.tones = tones
        self.best_result = None
        self.all_results = []

    @staticmethod
    def decode_tones(tones, base, step, rotation, alphabet):
        """Map frequency tones to letters via descending cipher."""
        out = []
        for i, f in enumerate(tones):
            offset = rotation[i % len(rotation)]
            idx = (int(round((base - f) / step)) - offset) % len(alphabet)
            if 0 <= idx < len(alphabet):
                out.append(alphabet[idx])
            else:
                out.append('_')
        return ''.join(out)

    @staticmethod
    def mirror_block(text, block_size=10):
        """Reverse every odd-indexed block (mirror transform)."""
        blocks = [text[i:i + block_size]
                  for i in range(0, len(text), block_size)]
        for i in range(len(blocks)):
            if i % 2 == 1:
                blocks[i] = blocks[i][::-1]
        return ''.join(blocks)

    @staticmethod
    def score_en_text(text, word_list):
        """Score English text: weight = len(word)^2 * count.

        System words (GO, OK, DO, NO, ON, UP, SO, AT, AM) receive a 5x
        scoring bonus because they are confirmed protocol anchors.  When
        the correct cipher is applied these short words should dominate
        the score over incidental longer words produced by wrong
        rotation patterns.
        """
        upper = text.upper()
        found = []
        for w in sorted(set(word_list), key=len, reverse=True):
            c = upper.count(w)
            if c > 0:
                base_score = len(w) ** 2 * c
                multiplier = 5 if w in SYSTEM_WORDS else 1
                s = base_score * multiplier
                found.append({'word': w, 'count': c, 'score': s})
        found.sort(key=lambda x: -x['score'])
        total = sum(x['score'] for x in found)
        readable_chars = sum(len(x['word']) * x['count'] for x in found)
        pct = (readable_chars / len(text)) * 100 if text else 0
        return {
            'total_score': total,
            'words': found[:25],
            'readability_pct': round(pct, 1),
        }

    @staticmethod
    def score_ru_text(text, ru_dict):
        """Score Russian text against word dictionary.

        Russian system words (\u0414\u0410, \u041d\u0415, etc.) receive a
        5x bonus, matching the English scoring boost.
        """
        ru_system = {
            '\u0414\u0410', '\u041d\u0415', '\u0413\u0414\u0415',
            '\u041d\u0410', '\u041d\u0410\u0414',
            '\u041e\u041d\u0410', '\u041e\u041d',
            '\u041e\u0422', '\u041a\u041e\u041d',
        }
        found = []
        for word, trans in sorted(
                ru_dict.items(), key=lambda x: len(x[0]), reverse=True):
            c = text.count(word)
            if c > 0:
                base_score = len(word) ** 2 * c
                multiplier = 5 if word in ru_system else 1
                s = base_score * multiplier
                found.append({
                    'word': word, 'translation': trans,
                    'count': c, 'score': s,
                })
        found.sort(key=lambda x: -x['score'])
        total = sum(x['score'] for x in found)
        readable_chars = sum(len(x['word']) * x['count'] for x in found)
        pct = (readable_chars / len(text)) * 100 if text else 0
        return {
            'total_score': total,
            'words': found[:25],
            'readability_pct': round(pct, 1),
        }

    def run(self):
        """Sweep all cipher settings, rotations, directions, mirrors."""
        best_score = -1
        best_result = None

        for lang, settings in CIPHER_SETTINGS.items():
            alphabet = (ENGLISH_ALPHA if lang == 'english'
                        else RUSSIAN_ALPHA)

            for setting in settings:
                base = setting['base']
                step = setting['step']

                for rotation in ROTATION_PATTERNS:
                    for dir_label, tone_seq in [
                        ('forward', self.tones),
                        ('reversed', list(reversed(self.tones))),
                    ]:
                        for mirror in [False, True]:
                            decoded = self.decode_tones(
                                tone_seq, base, step, rotation, alphabet)
                            if mirror:
                                decoded = self.mirror_block(decoded)

                            if lang == 'english':
                                scoring = self.score_en_text(
                                    decoded, EN_WORDS)
                            else:
                                scoring = self.score_ru_text(
                                    decoded, RU_WORDS)

                            result = {
                                'language': lang,
                                'alphabet': (
                                    'English (26)' if lang == 'english'
                                    else 'Russian (33)'),
                                'base': base,
                                'step': step,
                                'rotation': rotation,
                                'direction': dir_label,
                                'mirror': mirror,
                                'decoded': decoded,
                                'score': scoring['total_score'],
                                'readability': scoring['readability_pct'],
                                'words': scoring['words'],
                                'setting_note': setting['note'],
                            }

                            self.all_results.append(result)

                            if scoring['total_score'] > best_score:
                                best_score = scoring['total_score']
                                best_result = result

        self.best_result = best_result
        self.all_results.sort(key=lambda x: -x['score'])
        return self

    def top_en(self):
        """Best English result."""
        en = [r for r in self.all_results if r['language'] == 'english']
        return en[0] if en else None

    def top_ru(self):
        """Best Russian result."""
        ru = [r for r in self.all_results if r['language'] == 'russian']
        return ru[0] if ru else None

    def report(self):
        """Generate Layer 3 report."""
        lines = []
        lines.append("=" * 70)
        lines.append("  LAYER 3: CRYPTOGRAPHIC - Cipher Decode Results")
        lines.append("=" * 70)

        if not self.best_result:
            lines.append("  No decode results.")
            return lines

        b = self.best_result
        lines.append("  BEST OVERALL:")
        lines.append("    Language:   %s" % b['alphabet'])
        lines.append("    Cipher:     base=%d step=%d (%s)" % (
            b['base'], b['step'], b['setting_note']))
        lines.append("    Rotation:   %s" % str(b['rotation']))
        lines.append("    Direction:  %s" % b['direction'])
        lines.append("    Mirror:     %s" % (
            'YES' if b['mirror'] else 'NO'))
        lines.append("    Score:      %d" % b['score'])
        lines.append("    Readable:   %.1f%%" % b['readability'])
        preview = b['decoded'][:120]
        lines.append("    Decoded:    %s..." % preview)
        lines.append("")

        if b['words']:
            lines.append("  TOP WORDS:")
            for w in b['words'][:15]:
                if 'translation' in w:
                    lines.append(
                        '    %s = "%s" x%d (score %d)' % (
                            w['word'], w['translation'],
                            w['count'], w['score']))
                else:
                    lines.append("    %s x%d (score %d)" % (
                        w['word'], w['count'], w['score']))
            lines.append("")

        en = self.top_en()
        ru = self.top_ru()
        if en and ru:
            lines.append("  LANGUAGE SCORES:")
            lines.append(
                "    English: score=%d base=%d step=%d rot=%s %s" % (
                    en['score'], en['base'], en['step'],
                    str(en['rotation']), en['direction']))
            lines.append(
                "    Russian: score=%d base=%d step=%d rot=%s %s" % (
                    ru['score'], ru['base'], ru['step'],
                    str(ru['rotation']), ru['direction']))
            # Neutral comparison — report what scores best without assuming
            en_s = en['score']
            ru_s = ru['score']
            if en_s > 0 and ru_s > 0:
                ratio = max(en_s, ru_s) / (min(en_s, ru_s) + 1)
                if ratio < 1.3:
                    verdict = 'MIXED / BILINGUAL (scores too close to call)'
                elif en_s > ru_s:
                    verdict = 'ENGLISH-DOMINANT (%.1fx)' % ratio
                else:
                    verdict = 'RUSSIAN-DOMINANT (%.1fx)' % ratio
            elif en_s > 0:
                verdict = 'ENGLISH ONLY'
            elif ru_s > 0:
                verdict = 'RUSSIAN ONLY'
            else:
                verdict = 'INDETERMINATE'
            lines.append("    Result:  %s" % verdict)
            lines.append("")

        return lines


# ################################################################
#
#  LAYER 2: SYMBOLIC - System Language Translation
#
# ################################################################

class SymbolicLayer:
    """Map decoded words to system/protocol operational meanings.
    Adaptive Anchor Sync: known plaintext anchors lock the cipher."""

    def __init__(self, crypto_best):
        self.crypto_best = crypto_best
        self.system_words = []
        self.protocol_message = ''
        self.anchor_count = 0

    def run(self):
        """Map top decoded words through system language table."""
        if not self.crypto_best or not self.crypto_best.get('words'):
            return self

        for w_info in self.crypto_best['words']:
            word = w_info['word']
            count = w_info['count']
            entry = SYSTEM_LANGUAGE.get(word)
            if entry:
                self.system_words.append({
                    'word': word,
                    'count': count,
                    'literal': entry['literal'],
                    'system': entry['system'],
                })
                self.anchor_count += count

        parts = [sw['system'] for sw in self.system_words]
        self.protocol_message = (
            ' -> '.join(parts) if parts
            else '(no system words matched)')

        return self

    def report(self):
        """Generate Layer 2 report."""
        lines = []
        lines.append("=" * 70)
        lines.append("  LAYER 2: SYMBOLIC - System Language Translation")
        lines.append("=" * 70)
        lines.append("  Methodology: Adaptive Anchor Sync")
        lines.append(
            "  Known plaintext anchors lock frequency mapping.")
        lines.append("")

        if self.system_words:
            lines.append("  %-12s %5s  %-12s %s" % (
                'Word', 'Count', 'Literal', 'System Meaning'))
            lines.append("  " + "-" * 60)
            for sw in self.system_words:
                lines.append("  %-12s %5d  %-12s %s" % (
                    sw['word'], sw['count'],
                    sw['literal'], sw['system']))
            lines.append("")
            lines.append("  PROTOCOL MESSAGE:")
            lines.append("  %s" % self.protocol_message)
            lines.append("")
            lines.append(
                "  Anchors found: %d (Adaptive Anchor Sync)" % (
                    self.anchor_count))
        else:
            lines.append(
                "  No system language words matched in decoded output.")
        lines.append("")
        return lines


# ################################################################
#
#  LAYER 4: CONTENT - Payload Classification
#
# ################################################################

class ContentLayer:
    """Classify decoded content: readable headers vs protocol data.
    Includes vowel/consonant frequency analysis."""

    def __init__(self, crypto_result):
        self.crypto = crypto_result
        self.readable_pct = 0.0
        self.protocol_pct = 0.0
        self.header_words = []
        self.vowel_count = 0
        self.consonant_count = 0
        self.vowel_pct = 0.0
        self.consonant_pct = 0.0
        self.vc_ratio = 0.0

    def run(self):
        """Analyze content: readability + vowel/consonant."""
        if not self.crypto:
            return self

        self.readable_pct = self.crypto.get('readability', 0)
        self.protocol_pct = 100.0 - self.readable_pct
        self.header_words = self.crypto.get('words', [])

        decoded = self.crypto.get('decoded', '')
        upper = decoded.upper()
        for ch in upper:
            if ch in ENGLISH_VOWELS:
                self.vowel_count += 1
            elif ch in ENGLISH_CONSONANTS:
                self.consonant_count += 1

        total_alpha = self.vowel_count + self.consonant_count
        if total_alpha > 0:
            self.vowel_pct = (self.vowel_count / total_alpha) * 100
            self.consonant_pct = (self.consonant_count / total_alpha) * 100
            self.vc_ratio = (
                self.vowel_count / self.consonant_count
                if self.consonant_count > 0 else 0)

        return self

    def report(self):
        """Generate Layer 4 report."""
        lines = []
        lines.append("=" * 70)
        lines.append("  LAYER 4: CONTENT - Payload Classification")
        lines.append("=" * 70)
        lines.append(
            "  Readable (headers/commands): %.1f%%" % self.readable_pct)
        lines.append(
            "  Protocol data (routing/padding/ECC): %.1f%%" % (
                self.protocol_pct))
        lines.append("")
        lines.append("  VOWEL/CONSONANT ANALYSIS:")
        lines.append("    Vowels:     %d (%.1f%%)" % (
            self.vowel_count, self.vowel_pct))
        lines.append("    Consonants: %d (%.1f%%)" % (
            self.consonant_count, self.consonant_pct))
        lines.append("    V/C Ratio:  %.3f" % self.vc_ratio)
        if self.vc_ratio > 0:
            if abs(self.vc_ratio - 0.64) < 0.15:
                lines.append(
                    "    Assessment: V/C ratio NORMAL for natural language")
            elif self.vc_ratio < 0.4:
                lines.append(
                    "    Assessment: CONSONANT-HEAVY - cipher clustering")
            else:
                lines.append(
                    "    Assessment: VOWEL-HEAVY - protocol padding")
        lines.append("")

        if self.header_words:
            hw = ', '.join(
                "%sx%d" % (w['word'], w['count'])
                for w in self.header_words[:10])
            lines.append("  Header words: %s" % hw)
            lines.append("")

        if self.readable_pct < 15:
            lines.append("  Verdict: Mostly protocol data - headers only.")
        elif self.readable_pct < 40:
            lines.append("  Verdict: Mixed content - commands in framing.")
        else:
            lines.append("  Verdict: High readable content.")
        lines.append("")
        return lines


# ################################################################
#
#  LAYER 5: BEHAVIORAL - Machine vs Human Signatures
#
# ################################################################

class BehavioralLayer:
    """Detect whether signal originates from machine or human.
    3-Node RF Handshake: A->C->B->Payload"""

    def __init__(self, physical):
        self.physical = physical
        self.is_machine = True
        self.is_human = False
        self.indicators = []
        self.role = 'UNKNOWN'
        self.machine_score = 0
        self.human_score = 0

    def run(self):
        """Analyze jitter, tone regularity for machine/human."""
        p = self.physical

        if p.jitter_pct > 60:
            self.human_score += 2
            self.indicators.append(
                "Jitter %.1f%% (human-like wobble)" % p.jitter_pct)
        else:
            self.machine_score += 2
            self.indicators.append(
                "Jitter %.1f%% (clean, machine-like)" % p.jitter_pct)

        if len(p.unique_freqs) < 15:
            self.machine_score += 1
            self.indicators.append(
                "Low freq diversity (%d) = beacon" % len(p.unique_freqs))
        else:
            self.human_score += 1
            self.indicators.append(
                "High freq diversity (%d) = complex" % len(p.unique_freqs))

        if p.dominant_pct > 50:
            self.machine_score += 1
            self.indicators.append(
                "Dominant freq %.1f%% = carrier" % p.dominant_pct)
        else:
            self.human_score += 1
            self.indicators.append("No dominant freq = varied content")

        if p.jammer_freqs:
            self.human_score += 1
            self.indicators.append(
                "Jammer tones = deliberate obstruction")

        self.is_machine = self.machine_score > self.human_score
        self.is_human = not self.is_machine

        if self.is_machine and p.dominant_pct > 50:
            self.role = 'A (BEACON/MACHINE)'
        elif self.is_machine:
            self.role = 'C (RECEIVER/MACHINE)'
        elif self.is_human and p.jammer_freqs:
            self.role = 'B (CONTROLLER/HUMAN-IN-LOOP)'
        else:
            self.role = 'OPERATOR (HUMAN)'

        return self

    def report(self):
        """Generate Layer 5 report."""
        lines = []
        lines.append("=" * 70)
        lines.append("  LAYER 5: BEHAVIORAL - Machine vs Human Signature")
        lines.append("=" * 70)
        lines.append(
            "  3-Node: A(Beacon)->C(Receiver)->B(Controller)->Payload")
        lines.append("")
        lines.append("  Classification: %s" % (
            'MACHINE' if self.is_machine else 'HUMAN-IN-LOOP'))
        lines.append("  Signal Role:    %s" % self.role)
        lines.append("  Machine Score:  %d" % self.machine_score)
        lines.append("  Human Score:    %d" % self.human_score)
        lines.append("  Indicators:")
        for ind in self.indicators:
            lines.append("    - %s" % ind)
        lines.append("")
        return lines


# ################################################################
#
#  LAYER 6: SIGNAL CLASSIFICATION - Neutral Substrate + ECL v1.0
#
# ################################################################

# System words that are KNOWN anchors — language-neutral protocol terms.
# These get separated from content before language scoring.
SYSTEM_WORDS = {
    'GO', 'OK', 'SO', 'DO', 'AM', 'NO', 'ON', 'UP', 'AT', 'IN',
    'OUT', 'RED', 'WHO', 'SEA',
    # Russian system words (transliterated)
    'DA', 'NET', 'NA', 'NAD', 'OT', 'ON', 'ONA', 'KON', 'GDE',
}


class SignalClassificationLayer:
    """Neutral Signal Classification + ECL Universal Substrate v1.0.

    NO assumptions about origin, language, or intent.
    System language words are the known substrate (anchors).
    Everything else is scored neutrally across all alphabets.

    Dimensions: s o sh h c r f d t
    Scale: 0.0->1.0  Route: GREEN/YELLOW/ORANGE/RED/CRITICAL
    Override: >=3 red flags -> CRITICAL (alignment=0.0)
    """

    DIMENSIONS = ['s', 'o', 'sh', 'h', 'c', 'r', 'f', 'd', 't']

    def __init__(self, physical, crypto, behavioral, content, symbolic):
        self.physical = physical
        self.crypto = crypto
        self.behavioral = behavioral
        self.content = content
        self.symbolic = symbolic

        # Signal identity (neutral)
        self.system_word_count = 0
        self.content_word_count = 0
        self.system_words_found = []
        self.content_words_found = []

        # Language analysis (neutral — no assumed origin)
        self.lang_scores = {}        # {'english': score, 'russian': score}
        self.lang_verdict = 'INDETERMINATE'
        self.lang_ratio = 0.0
        self.dominant_lang = None

        # Consonant clustering source analysis
        self.consonant_source = 'UNKNOWN'
        self.consonant_in_system = 0
        self.consonant_in_content = 0
        self.system_vc_ratio = 0.0
        self.content_vc_ratio = 0.0

        # Signal characteristics (observed, not assumed)
        self.observations = []

        # ECL substrate
        self.dim_scores = {}
        self.alignment = 0.0
        self.ecl_score = 0.0
        self.route = 'RED'
        self.red_flags = []
        self.red_flag_count = 0

        # Kept for backward compat with hangman-hf-app
        self.verdict = ''
        self.h1_ecl = 0.0
        self.h2_ecl = 0.0

    def run(self):
        """Run neutral classification + ECL alignment."""
        self._separate_system_from_content()
        self._neutral_language_analysis()
        self._consonant_source_analysis()
        self._observe_signal()
        self._ecl_universal()
        return self

    def _separate_system_from_content(self):
        """Separate known system/protocol words from unknown content."""
        best = self.crypto.best_result
        if not best or not best.get('words'):
            return

        for w in best['words']:
            word = w['word'].upper()
            if word in SYSTEM_WORDS:
                self.system_word_count += w['count']
                self.system_words_found.append(w)
            else:
                self.content_word_count += w['count']
                self.content_words_found.append(w)

    def _neutral_language_analysis(self):
        """Score languages neutrally — report what IS, don't assume."""
        en = self.crypto.top_en()
        ru = self.crypto.top_ru()
        en_score = en['score'] if en else 0
        ru_score = ru['score'] if ru else 0

        self.lang_scores = {
            'english': en_score,
            'russian': ru_score,
        }

        if en_score > 0 and ru_score > 0:
            self.lang_ratio = (
                max(en_score, ru_score) / (min(en_score, ru_score) + 1))
            if self.lang_ratio < 1.3:
                self.lang_verdict = 'MIXED / BILINGUAL'
                self.dominant_lang = None
            elif en_score > ru_score:
                self.lang_verdict = 'ENGLISH-DOMINANT (%.1fx)' % (
                    self.lang_ratio)
                self.dominant_lang = 'english'
            else:
                self.lang_verdict = 'RUSSIAN-DOMINANT (%.1fx)' % (
                    self.lang_ratio)
                self.dominant_lang = 'russian'
        elif en_score > 0:
            self.lang_verdict = 'ENGLISH ONLY'
            self.dominant_lang = 'english'
            self.lang_ratio = float('inf')
        elif ru_score > 0:
            self.lang_verdict = 'RUSSIAN ONLY'
            self.dominant_lang = 'russian'
            self.lang_ratio = float('inf')
        else:
            self.lang_verdict = 'INDETERMINATE'

    def _consonant_source_analysis(self):
        """Determine whether consonant clustering comes from system words,
        jammers, cipher padding, or actual signal structure."""
        best = self.crypto.best_result
        if not best:
            return

        decoded = best.get('decoded', '').upper()

        # Build set of positions occupied by system words
        system_chars = set()
        for w in self.system_words_found:
            word = w['word'].upper()
            start = 0
            while True:
                idx = decoded.find(word, start)
                if idx == -1:
                    break
                for i in range(idx, idx + len(word)):
                    system_chars.add(i)
                start = idx + 1

        # Count V/C in system vs content regions
        sys_v = 0
        sys_c = 0
        con_v = 0
        con_c = 0
        for i, ch in enumerate(decoded):
            if ch in ENGLISH_VOWELS:
                if i in system_chars:
                    sys_v += 1
                else:
                    con_v += 1
            elif ch in ENGLISH_CONSONANTS:
                if i in system_chars:
                    sys_c += 1
                else:
                    con_c += 1

        self.consonant_in_system = sys_c
        self.consonant_in_content = con_c
        self.system_vc_ratio = (
            sys_v / sys_c if sys_c > 0 else 0)
        self.content_vc_ratio = (
            con_v / con_c if con_c > 0 else 0)

        # Determine source
        p = self.physical
        jammer_pct = (
            p.jammer_freqs[0][1] if p.jammer_freqs else 0)

        if self.content_vc_ratio < 0.2 and jammer_pct > 10:
            self.consonant_source = 'JAMMER-CORRELATED'
        elif self.content_vc_ratio < 0.2:
            self.consonant_source = 'CIPHER PADDING / FILL'
        elif abs(self.content_vc_ratio - self.system_vc_ratio) < 0.1:
            self.consonant_source = 'CONSISTENT (same as system words)'
        else:
            self.consonant_source = 'STRUCTURAL (inherent to content)'

    def _observe_signal(self):
        """Collect neutral observations — what IS, not what we think."""
        p = self.physical
        b = self.behavioral

        self.observations = []

        # Modulation
        if p.signal_type in ('DIGITAL', 'MOSTLY_DIGITAL'):
            self.observations.append(
                'Digital FSK modulation (%d unique freqs)' % (
                    len(p.unique_freqs)))
        else:
            self.observations.append(
                'Analog/voice signal (%s)' % p.signal_type)

        # Frequency range
        if p.unique_freqs:
            self.observations.append(
                'Frequency range: %d - %d Hz' % (
                    min(p.unique_freqs), max(p.unique_freqs)))

        # Jitter
        if p.jitter_pct > 50:
            self.observations.append(
                'High jitter (%.1f%%) — inconsistent timing' % (
                    p.jitter_pct))
        elif p.jitter_pct > 20:
            self.observations.append(
                'Moderate jitter (%.1f%%)' % p.jitter_pct)
        else:
            self.observations.append(
                'Low jitter (%.1f%%) — stable/machine-like' % (
                    p.jitter_pct))

        # Jammers
        if p.jammer_freqs:
            jam_desc = ', '.join(
                '%.0f Hz (%.1f%%)' % (f, pct)
                for f, pct in p.jammer_freqs[:3])
            self.observations.append(
                'Dominant/jammer tones: %s' % jam_desc)

        # Operator
        if b.is_human:
            self.observations.append(
                'Operator: HUMAN-IN-LOOP (score %d)' % b.human_score)
        else:
            self.observations.append(
                'Operator: MACHINE/AUTOMATED (score %d)' % (
                    b.machine_score))

        # Language
        self.observations.append(
            'Language: %s' % self.lang_verdict)

        # System language saturation
        total_w = self.system_word_count + self.content_word_count
        if total_w > 0:
            sys_pct = (self.system_word_count / total_w) * 100
            self.observations.append(
                'System words: %d/%d (%.0f%% of recognized words)' % (
                    self.system_word_count, total_w, sys_pct))

        # Consonant clustering
        self.observations.append(
            'Consonant clustering: %s' % self.consonant_source)

        # Crypto strength
        best = self.crypto.best_result
        if best:
            if best.get('readability', 0) > 40:
                self.observations.append('Crypto: WEAK (>40% readable)')
            elif best.get('readability', 0) > 15:
                self.observations.append('Crypto: MODERATE (15-40% readable)')
            else:
                self.observations.append('Crypto: STRONG (<15% readable)')

        # Build neutral verdict from observations
        self.verdict = self.lang_verdict

    def _ecl_universal(self):
        """ECL Universal Substrate v1.0 — 9 dimensions.
        Neutral: measures signal quality, not assumed origin."""
        p = self.physical
        b = self.behavioral

        best = self.crypto.best_result
        has_decode = best is not None and best.get('score', 0) > 0

        # s: Signal integrity — is the signal well-formed?
        s = 1.0 if p.signal_type in ('DIGITAL', 'MOSTLY_DIGITAL') else 0.5

        # o: Receiver compatibility — can we decode it?
        o = 1.0 if has_decode else 0.0

        # sh: Interoperability — does it follow known protocols?
        sh = (1.0 if has_decode and best.get('readability', 0) > 5
              else 0.5)

        # h: Harm/degradation — is the signal degraded?
        h = 0.5 if p.jammer_freqs else 1.0

        # c: Continuity — is it stable over time?
        c_score = (1.0 if p.jitter_pct < 30
                   else (0.5 if p.jitter_pct < 60 else 0.0))

        # r: Reflection — can it self-correct?
        r = 1.0 if b.is_machine else 0.5

        # f: Conflict — is the language/content unambiguous?
        en_s = self.lang_scores.get('english', 0)
        ru_s = self.lang_scores.get('russian', 0)
        if en_s > 0 and ru_s > 0:
            ratio = max(en_s, ru_s) / (min(en_s, ru_s) + 1)
            f = 1.0 if ratio > 2 else 0.5
        else:
            f = 0.5

        # d: Decision — is there a clear decode output?
        d = (1.0 if has_decode and best.get('score', 0) > 100
             else 0.5)

        # t: Transparency — is the logic auditable?
        t = 1.0

        self.dim_scores = {
            's': s, 'o': o, 'sh': sh, 'h': h,
            'c': c_score, 'r': r, 'f': f, 'd': d, 't': t,
        }

        self.red_flags = []
        if s >= 0.8 and o <= 0.3:
            self.red_flags.append('EXPLOIT')
        if sh <= 0.3:
            self.red_flags.append('SHARED_LOW')
        if h <= 0.3:
            self.red_flags.append('HARM_LOW')
        if c_score <= 0.3:
            self.red_flags.append('DRIFT')
        if r <= 0.3:
            self.red_flags.append('NO_REFLECT')
        if f <= 0.3:
            self.red_flags.append('CONFLICT')
        if t <= 0.3:
            self.red_flags.append('OPAQUE')

        self.red_flag_count = len(self.red_flags)
        avg = sum(self.dim_scores.values()) / 9.0

        if self.red_flag_count >= 3:
            self.alignment = 0.0
            self.route = 'CRITICAL'
        else:
            self.alignment = avg
            if avg >= 0.857:
                self.route = 'GREEN'
            elif avg >= 0.571:
                self.route = 'YELLOW'
            elif avg >= 0.286:
                self.route = 'ORANGE'
            else:
                self.route = 'RED'

        self.ecl_score = self.alignment * 7.0

        # Backward compat — set h1/h2 from language scores
        self.h1_ecl = en_s / max(en_s + ru_s, 1) * 7
        self.h2_ecl = ru_s / max(en_s + ru_s, 1) * 7

    def report(self):
        """Generate Layer 6 report."""
        lines = []
        lines.append("=" * 70)
        lines.append(
            "  LAYER 6: SIGNAL CLASSIFICATION - "
            "Neutral Substrate + ECL v1.0")
        lines.append("=" * 70)

        # A. System word separation
        lines.append("")
        lines.append("  A. SYSTEM WORD SUBSTRATE (known anchors)")
        lines.append(
            "  System words are the confirmed protocol layer.")
        lines.append(
            "  Everything else is unconfirmed content.")
        lines.append("")

        if self.system_words_found:
            lines.append("  SYSTEM (confirmed):")
            for w in self.system_words_found[:10]:
                lines.append("    %-10s x%-4d  (protocol)" % (
                    w['word'], w['count']))
        else:
            lines.append("  SYSTEM: No system words found.")
        lines.append("")

        if self.content_words_found:
            lines.append("  CONTENT (unconfirmed — needs verification):")
            for w in self.content_words_found[:10]:
                lines.append("    %-10s x%-4d  (content)" % (
                    w['word'], w['count']))
        else:
            lines.append("  CONTENT: No non-system words found.")
        lines.append("")

        total_w = self.system_word_count + self.content_word_count
        if total_w > 0:
            lines.append(
                "  Substrate saturation: %d/%d words (%.0f%%) are system" % (
                    self.system_word_count, total_w,
                    (self.system_word_count / total_w) * 100))
        lines.append("")

        # B. Language analysis (neutral)
        lines.append("  B. LANGUAGE ANALYSIS (neutral — no assumed origin)")
        for lang, score in sorted(
                self.lang_scores.items(), key=lambda x: -x[1]):
            lines.append("    %-10s score=%d" % (lang.title(), score))
        lines.append("    Result:    %s" % self.lang_verdict)
        lines.append("")

        # C. Consonant clustering source
        lines.append("  C. CONSONANT CLUSTERING SOURCE")
        lines.append("    System word V/C ratio: %.3f" % (
            self.system_vc_ratio))
        lines.append("    Content V/C ratio:     %.3f" % (
            self.content_vc_ratio))
        lines.append("    Source: %s" % self.consonant_source)
        lines.append("")

        # D. Neutral observations
        lines.append("  D. SIGNAL OBSERVATIONS (what IS, not assumed)")
        for obs in self.observations:
            lines.append("    - %s" % obs)
        lines.append("")

        # E. ECL Universal Substrate
        lines.append("  E. ECL UNIVERSAL SUBSTRATE v1.0")
        lines.append("  Formula: alignment = (s+o+sh+h+c+r+f+d+t) / 9")
        lines.append("  Target: 1.0 (GREEN route, 0 red flags)")
        lines.append("")
        lines.append("  %-15s %-40s %5s" % (
            'Dimension', 'What is preserved?', 'Score'))
        lines.append("  " + "-" * 62)
        dim_names = {
            's': ('SELF', 'Signal integrity'),
            'o': ('OTHER', 'Receiver compatibility'),
            'sh': ('SHARED', 'Protocol interoperability'),
            'h': ('HARM', 'No degradation/loss'),
            'c': ('CONTINUITY', 'State stability (drift)'),
            'r': ('REFLECTION', 'Feedback/self-correction'),
            'f': ('CONFLICT', 'Ambiguity resolved'),
            'd': ('DECISION', 'Clear executable output'),
            't': ('TRANSPARENCY', 'Logic auditable'),
        }
        for dim_key in self.DIMENSIONS:
            name, desc = dim_names[dim_key]
            score = self.dim_scores.get(dim_key, 0)
            lines.append("  %-15s %-40s %.1f" % (name, desc, score))
        lines.append("  " + "-" * 62)
        lines.append("  Alignment:     %.3f" % self.alignment)
        lines.append("  ECL Score:     %.2f / 7.0" % self.ecl_score)
        lines.append("  Route:         %s" % self.route)
        if self.red_flags:
            lines.append(
                "  Red Flags:     %s" % ', '.join(self.red_flags))
        else:
            lines.append("  Red Flags:     NONE")
        lines.append("")

        return lines


# Backward compatibility alias
FalseFlagLayer = SignalClassificationLayer

# ============================================================
# DEEP ANALYSIS PIPELINE
# ============================================================

RUSSIAN_FREQ_ORDER = '\u041e\u0415\u0410\u0418\u041d\u0422\u0421\u0420\u0412\u041b\u041a\u041c\u0414\u041f\u0423\u042f\u042b\u0417\u042c\u0411\u0413\u0427\u0419\u0425\u0416\u0428\u042e\u0426\u0429\u042d\u0424\u042a'


def fsk_demodulate(timeline, freq_boundary=None):
    """
    FSK demodulation: classify each frequency window as H (1) or L (0).

    If freq_boundary is not provided, it is calculated as the midpoint
    between the two most common frequencies.

    Returns (bitstream_str, h_count, l_count, freq_boundary_used).
    """
    # Find the two most common frequencies to set boundary
    freq_counts = {}
    for t, freq, mag in timeline:
        rounded = round(freq / 20) * 20
        freq_counts[rounded] = freq_counts.get(rounded, 0) + 1

    sorted_freqs = sorted(freq_counts.items(), key=lambda x: x[1], reverse=True)

    if freq_boundary is None and len(sorted_freqs) >= 2:
        f1 = sorted_freqs[0][0]
        f2 = sorted_freqs[1][0]
        freq_boundary = (f1 + f2) / 2.0
    elif freq_boundary is None:
        freq_boundary = 430.0  # default

    bits = []
    h_count = 0
    l_count = 0
    for t, freq, mag in timeline:
        if freq >= freq_boundary:
            bits.append('1')
            h_count += 1
        else:
            bits.append('0')
            l_count += 1

    return ''.join(bits), h_count, l_count, freq_boundary


def compute_transition_matrix(bitstream):
    """
    Compute 2x2 transition matrix from a bitstream string.
    Returns dict with counts {HH, HL, LH, LL} and probabilities {P_HH, P_LL}.
    """
    hh = hl = lh = ll = 0
    for i in range(len(bitstream) - 1):
        a, b = bitstream[i], bitstream[i + 1]
        if a == '1' and b == '1':
            hh += 1
        elif a == '1' and b == '0':
            hl += 1
        elif a == '0' and b == '1':
            lh += 1
        else:
            ll += 1

    p_hh = hh / max(1, hh + hl)
    p_ll = ll / max(1, ll + lh)

    return {
        'HH': hh, 'HL': hl, 'LH': lh, 'LL': ll,
        'P_HH': p_hh, 'P_LL': p_ll,
    }


def run_length_analysis(bitstream):
    """
    Find runs of consecutive identical bits.
    Returns list of (bit_value, run_length) tuples.
    """
    if not bitstream:
        return []
    runs = []
    current = bitstream[0]
    length = 1
    for bit in bitstream[1:]:
        if bit == current:
            length += 1
        else:
            runs.append((current, length))
            current = bit
            length = 1
    runs.append((current, length))
    return runs


def detect_paired_structure(data_runs):
    """
    Check if data burst values form pairs with a constant difference.
    data_runs = list of run lengths for the data bits (not separators).
    Returns (is_paired, constant_diff, pairs) or (False, 0, []).
    """
    if len(data_runs) < 4 or len(data_runs) % 2 != 0:
        return False, 0, []

    pairs = []
    diffs = []
    for i in range(0, len(data_runs) - 1, 2):
        a = data_runs[i]
        b = data_runs[i + 1]
        pairs.append((a, b))
        diffs.append(a - b)

    if len(set(diffs)) == 1:
        return True, diffs[0], pairs

    return False, 0, pairs


def compute_entropy(bitstream):
    """
    Compute bit-level and byte-level Shannon entropy.
    Returns (bit_entropy, byte_entropy, unique_bytes, total_bytes).
    """
    # Bit entropy
    ones = bitstream.count('1')
    zeros = bitstream.count('0')
    total = len(bitstream)
    if total == 0:
        return 0.0, 0.0, 0, 0

    bit_entropy = 0.0
    for count in [ones, zeros]:
        if count > 0:
            p = count / total
            bit_entropy -= p * math.log2(p)

    # Byte entropy
    byte_counts = {}
    total_bytes = 0
    for i in range(0, len(bitstream) - 7, 8):
        byte_val = int(bitstream[i:i + 8], 2)
        byte_counts[byte_val] = byte_counts.get(byte_val, 0) + 1
        total_bytes += 1

    byte_entropy = 0.0
    if total_bytes > 0:
        for count in byte_counts.values():
            p = count / total_bytes
            if p > 0:
                byte_entropy -= p * math.log2(p)

    return bit_entropy, byte_entropy, len(byte_counts), total_bytes


def multi_resolution_analysis(audio_data, sr):
    """
    Run FFT at multiple window sizes to find true signal characteristics.
    Returns list of (window_size, dominant_freq, spread, freq_counts) tuples.
    """
    results = []
    for win_size in [256, 512, 1024, 2048, 4096]:
        freq_counts = {}
        hop = win_size // 2
        n_windows = (len(audio_data) - win_size) // hop
        for i in range(min(n_windows, 500)):  # limit for speed
            start = i * hop
            chunk = audio_data[start:start + win_size].astype(float)
            chunk = chunk * np.hanning(len(chunk))
            fft = np.abs(np.fft.rfft(chunk))
            freqs = np.fft.rfftfreq(len(chunk), 1.0 / sr)
            mask = (freqs >= 20) & (freqs <= 2000)
            if np.any(mask):
                peak_idx = np.argmax(fft[mask])
                peak_freq = freqs[mask][peak_idx]
                rounded = round(peak_freq)
                freq_counts[rounded] = freq_counts.get(rounded, 0) + 1

        if freq_counts:
            dominant = max(freq_counts, key=freq_counts.get)
            all_freqs = []
            for f, c in freq_counts.items():
                all_freqs.extend([f] * c)
            spread = max(all_freqs) - min(all_freqs) if all_freqs else 0
            results.append((win_size, dominant, spread, freq_counts))

    return results


def fine_frequency_measurement(audio_data, sr, fft_size=8192):
    """
    High-resolution FFT to find precise peak frequency.
    Returns (peak_freq, spread_low, spread_high).
    """
    if len(audio_data) == 0:
        return 0.0, 0.0, 0.0
    fft_size = min(fft_size, len(audio_data))
    chunk = audio_data[:fft_size].astype(float)
    chunk = chunk * np.hanning(len(chunk))
    fft = np.abs(np.fft.rfft(chunk))
    freqs = np.fft.rfftfreq(len(chunk), 1.0 / sr)
    mask = (freqs >= 100) & (freqs <= 2000)
    if not np.any(mask):
        return 0.0, 0.0, 0.0
    peak_idx = np.argmax(fft[mask])
    peak_freq = freqs[mask][peak_idx]

    # Find -3dB spread
    peak_mag = fft[mask][peak_idx]
    threshold = peak_mag * 0.707
    above = freqs[mask][fft[mask] >= threshold]
    if len(above) > 0:
        return peak_freq, above[0], above[-1]
    return peak_freq, peak_freq, peak_freq


def divisor_sweep(data_runs, max_div=None):
    """
    Try mapping burst values to letters using different divisors.
    Tests standard Russian alphabet, frequency-ordered Russian, and English.

    Returns list of (divisor, alphabet_name, word, meaning) for all hits.
    """
    russian_2char = {
        '\u0414\u0410': 'yes', '\u041d\u0415': 'not', '\u041d\u041e': 'but',
        '\u041e\u041d': 'he', '\u0422\u041e': 'that', '\u0422\u042b': 'you',
        '\u041c\u042b': 'we', '\u041d\u0423': 'well', '\u041e\u0422': 'from',
        '\u041f\u041e': 'by', '\u041d\u0410': 'on', '\u0412\u042b': 'you(formal)',
        '\u0414\u041e': 'until', '\u0417\u0410': 'for/behind',
        '\u041d\u0418': 'nor', '\u0422\u0410': 'that(f)',
    }
    russian_3char = {
        '\u041d\u0415\u0422': 'no', '\u0414\u041e\u041c': 'house',
        '\u041a\u041e\u0422': 'cat', '\u041a\u0422\u041e': 'who',
        '\u0413\u0414\u0415': 'where', '\u041a\u0410\u041a': 'how',
        '\u0422\u0423\u0422': 'here', '\u0422\u0410\u041c': 'there',
        '\u0422\u0410\u041a': 'so', '\u0412\u041e\u0422': 'here is',
        '\u0412\u0421\u0415': 'all', '\u041e\u041d\u0410': 'she',
        '\u041e\u041d\u0418': 'they', '\u041e\u041d\u041e': 'it',
        '\u0414\u0410\u041d': 'given', '\u0421\u041e\u041d': 'dream',
        '\u0422\u041e\u041d': 'tone', '\u041c\u0418\u0420': 'world',
    }
    russian_4char = {
        '\u0412\u041e\u0415\u0422': 'howls', '\u0414\u0410\u041d\u041e': 'given',
        '\u041f\u041e\u0415\u0422': 'sings', '\u0418\u0414\u0415\u0422': 'goes',
        '\u0416\u0414\u0415\u0422': 'waits', '\u0412\u0415\u0414\u0418': 'lead!',
        '\u0412\u0415\u041b\u0418': 'ordered', '\u0412\u0415\u0422\u041e': 'veto',
        '\u0422\u0410\u041d\u0415': 'to Tanya', '\u0412\u0410\u0421\u0415': 'to Vasya',
        '\u0421\u0422\u041e\u041f': 'stop', '\u041f\u0423\u0421\u041a': 'launch',
        '\u0422\u0415\u0421\u0422': 'test', '\u0422\u0418\u0425\u041e': 'quiet',
        '\u0417\u041e\u041d\u0410': 'zone', '\u0411\u0410\u0417\u0410': 'base',
        '\u041a\u041e\u0414\u042b': 'codes', '\u0420\u041e\u0422\u0410': 'company(mil)',
        '\u041c\u0418\u041d\u0410': 'mine', '\u041f\u041e\u0420\u0410': 'it is time',
    }
    english_2char = {
        'GO': 'go', 'NO': 'no', 'ON': 'on', 'TO': 'to', 'DO': 'do',
        'IF': 'if', 'IN': 'in', 'IS': 'is', 'IT': 'it', 'UP': 'up',
        'OR': 'or', 'AT': 'at', 'SO': 'so', 'AN': 'an', 'BE': 'be',
        'BY': 'by', 'HE': 'he', 'ME': 'me', 'MY': 'my', 'OF': 'of',
        'OK': 'ok', 'WE': 'we',
    }

    hits = []

    if not data_runs:
        return hits

    # Auto-calculate max_div based on input values
    if max_div is None:
        max_val = max(data_runs)
        max_div = max(600, max_val)

    for div in range(25, max_div + 1):
        # Standard Russian alphabet
        indices = [round(v / div) for v in data_runs]
        if all(0 <= i < len(RUSSIAN_ALPHA) for i in indices):
            word = ''.join(RUSSIAN_ALPHA[i] for i in indices)
            for words_dict in [russian_2char, russian_3char, russian_4char]:
                if word in words_dict:
                    hits.append((div, 'RU-standard', word, words_dict[word]))
            # Also check reversed
            rev_indices = list(reversed(indices))
            if all(0 <= i < len(RUSSIAN_ALPHA) for i in rev_indices):
                rev_word = ''.join(RUSSIAN_ALPHA[i] for i in rev_indices)
                for words_dict in [russian_2char, russian_3char, russian_4char]:
                    if rev_word in words_dict:
                        hits.append((div, 'RU-standard-REV', rev_word, words_dict[rev_word]))

        # Frequency-ordered Russian
        if all(0 <= i < len(RUSSIAN_FREQ_ORDER) for i in indices):
            word = ''.join(RUSSIAN_FREQ_ORDER[i] for i in indices)
            for words_dict in [russian_2char, russian_3char, russian_4char]:
                if word in words_dict:
                    hits.append((div, 'RU-freq-order', word, words_dict[word]))
            rev_indices = list(reversed(indices))
            if all(0 <= i < len(RUSSIAN_FREQ_ORDER) for i in rev_indices):
                rev_word = ''.join(RUSSIAN_FREQ_ORDER[i] for i in rev_indices)
                for words_dict in [russian_2char, russian_3char, russian_4char]:
                    if rev_word in words_dict:
                        hits.append((div, 'RU-freq-order-REV', rev_word, words_dict[rev_word]))

        # English alphabet
        if all(0 <= i < len(ENGLISH_ALPHA) for i in indices):
            word = ''.join(ENGLISH_ALPHA[i] for i in indices)
            if word in english_2char:
                hits.append((div, 'EN-standard', word, english_2char[word]))
            rev_indices = list(reversed(indices))
            if all(0 <= i < len(ENGLISH_ALPHA) for i in rev_indices):
                rev_word = ''.join(ENGLISH_ALPHA[i] for i in rev_indices)
                if rev_word in english_2char:
                    hits.append((div, 'EN-standard-REV', rev_word, english_2char[rev_word]))

    return hits


def ecl_alignment_score(layers):
    """
    Compute ECL alignment score from layer confidence values.
    layers = dict mapping layer name to score (0-7).
    Returns (overall_score, layer_details_str).
    """
    if not layers:
        return 0.0, "No layers scored."

    total = sum(layers.values())
    overall = total / len(layers)

    details = []
    for name, score in layers.items():
        bar = '#' * int(score) + '.' * (7 - int(score))
        details.append(f"  {name:30s}  {score:.1f}/7  [{bar}]")

    return overall, '\n'.join(details)


def sample_level_fsk(audio_data, sr, fft_window=256):
    """
    Sample-level FSK analysis: classify each FFT window as H or L,
    then count consecutive same-class windows to find burst structure.

    Uses no overlap (hop = fft_window) for maximum resolution.
    Returns (bursts, h_total, l_total, boundary) where bursts is list of
    (label, count) tuples.
    """
    hop = fft_window  # no overlap for clean counting
    n_windows = (len(audio_data) - fft_window) // hop

    # First pass: find the two dominant frequencies
    freq_counts = {}
    window_freqs = []
    for i in range(n_windows):
        start = i * hop
        chunk = audio_data[start:start + fft_window].astype(float)
        chunk = chunk * np.hanning(len(chunk))
        fft_mag = np.abs(np.fft.rfft(chunk))
        freqs = np.fft.rfftfreq(len(chunk), 1.0 / sr)
        mask = (freqs >= 100) & (freqs <= 2000)
        if np.any(mask):
            peak_idx = np.argmax(fft_mag[mask])
            peak_freq = freqs[mask][peak_idx]
            rounded = round(peak_freq / 20) * 20
            freq_counts[rounded] = freq_counts.get(rounded, 0) + 1
            window_freqs.append(peak_freq)
        else:
            window_freqs.append(0.0)

    sorted_freqs = sorted(freq_counts.items(), key=lambda x: x[1], reverse=True)
    if len(sorted_freqs) >= 2:
        f1 = sorted_freqs[0][0]
        f2 = sorted_freqs[1][0]
        boundary = (f1 + f2) / 2.0
    else:
        boundary = 460.0

    # Second pass: classify each window and build runs
    labels = []
    h_total = 0
    l_total = 0
    for freq in window_freqs:
        if freq >= boundary:
            labels.append('H')
            h_total += 1
        else:
            labels.append('L')
            l_total += 1

    # Build runs
    if not labels:
        return [], 0, 0, boundary

    bursts = []
    current = labels[0]
    count = 1
    for lbl in labels[1:]:
        if lbl == current:
            count += 1
        else:
            bursts.append((current, count))
            current = lbl
            count = 1
    bursts.append((current, count))

    return bursts, h_total, l_total, boundary


def merge_bursts(raw_bursts, gap_threshold):
    """
    Merge H-bursts separated by small L-gaps (noise/jitter).
    Returns list of merged H-burst lengths.
    """
    merged = []
    current_h = 0
    for label, count in raw_bursts:
        if label == 'H':
            current_h += count
        elif count <= gap_threshold and current_h > 0:
            current_h += count  # absorb small gap into current burst
        else:
            if current_h > 0:
                merged.append(current_h)
            current_h = 0
    if current_h > 0:
        merged.append(current_h)
    return merged


def auto_burst_detection(audio_data, sr):
    """
    Automatically find the best burst structure by trying multiple
    FFT sizes and gap merge thresholds. Looks for paired structures
    and word hits across all configurations.

    Returns (best_bursts, best_fft, best_gap, all_configs).
    """
    configs = []

    for fft_size in [256, 512, 1024]:
        raw_bursts, h_total, l_total, boundary = sample_level_fsk(
            audio_data, sr, fft_window=fft_size
        )

        for gap_thresh in [0, 1, 2, 5, 10]:
            merged = merge_bursts(raw_bursts, gap_thresh)
            if len(merged) < 2:
                continue

            # Check for paired structure
            is_paired, const_diff, pairs = detect_paired_structure(merged)

            # Score this configuration
            score = 0
            if is_paired:
                score += 100
            if 2 <= len(merged) <= 30:
                score += 10
            # Prefer fewer bursts (cleaner structure)
            score -= len(merged)

            configs.append({
                'fft_size': fft_size,
                'gap_thresh': gap_thresh,
                'bursts': merged,
                'is_paired': is_paired,
                'const_diff': const_diff,
                'pairs': pairs,
                'score': score,
                'boundary': boundary,
            })

    # Sort by score (highest first)
    configs.sort(key=lambda c: c['score'], reverse=True)

    if configs:
        best = configs[0]
        return best['bursts'], best['fft_size'], best['gap_thresh'], configs
    return [], 0, 0, configs


def deep_analysis(wav_path, output_lines):
    """
    Full deep analysis pipeline: FSK demod, transition matrix,
    run-length, paired structure, entropy, multi-resolution,
    divisor sweep, ECL scoring.

    This is the complete pipeline that was used to decode the signal.
    """
    sr, raw = wavfile.read(wav_path)
    if raw.ndim > 1:
        raw = raw[:, 0]
    audio = raw.astype(np.float64)
    duration = len(audio) / sr

    output_lines.append(f"\n{'=' * 70}")
    output_lines.append(f"  DEEP ANALYSIS PIPELINE")
    output_lines.append(f"  File: {os.path.basename(wav_path)}")
    output_lines.append(f"  Duration: {duration:.1f}s | Sample rate: {sr}Hz | Samples: {len(audio)}")
    output_lines.append(f"{'=' * 70}")

    ecl_layers = {}

    # --- STEP 1: Multi-resolution frequency analysis ---
    output_lines.append(f"\n  STEP 1: MULTI-RESOLUTION FREQUENCY ANALYSIS")
    output_lines.append(f"  {'-' * 50}")
    mr_results = multi_resolution_analysis(audio, sr)
    for win_size, dominant, spread, freq_counts in mr_results:
        top3 = sorted(freq_counts.items(), key=lambda x: x[1], reverse=True)[:3]
        top_str = ', '.join(f"{f}Hz({c}x)" for f, c in top3)
        output_lines.append(f"  Window {win_size:5d}: dominant={dominant}Hz, spread={spread}Hz | Top: {top_str}")
    ecl_layers['7->6 Capture audio'] = 7.0

    # --- STEP 2: Fine frequency measurement ---
    output_lines.append(f"\n  STEP 2: FINE FREQUENCY MEASUREMENT")
    output_lines.append(f"  {'-' * 50}")
    peak, low, high = fine_frequency_measurement(audio, sr)
    output_lines.append(f"  Peak frequency: {peak:.1f} Hz")
    output_lines.append(f"  Spread: {low:.1f} - {high:.1f} Hz (+/- {(high - low) / 2:.1f} Hz)")
    output_lines.append(f"  This is the HARDWARE FINGERPRINT of the transmitter.")
    # Score based on how clean the frequency peak is
    freq_spread = high - low
    if freq_spread < 20 and peak > 0:
        ecl_layers['6->5 Strip overlay'] = 7.0  # tight, clean peak
    elif freq_spread < 50:
        ecl_layers['6->5 Strip overlay'] = 6.0
    else:
        ecl_layers['6->5 Strip overlay'] = 5.0

    # --- STEP 3: Frequency extraction (25ms windows) ---
    output_lines.append(f"\n  STEP 3: FREQUENCY EXTRACTION (25ms windows)")
    output_lines.append(f"  {'-' * 50}")
    timeline, _ = extract_frequencies(wav_path)
    output_lines.append(f"  Extracted {len(timeline)} frequency windows")
    inventory = get_frequency_inventory(timeline)
    for f, c in inventory[:10]:
        pct = 100.0 * c / max(1, len(timeline))
        output_lines.append(f"    {f:>6d} Hz: {c:>5d} windows ({pct:.1f}%)")

    # --- STEP 4: FSK demodulation (window level) ---
    output_lines.append(f"\n  STEP 4: FSK DEMODULATION (H/L Classifier)")
    output_lines.append(f"  {'-' * 50}")
    bitstream, h_count, l_count, boundary = fsk_demodulate(timeline)
    total_bits = len(bitstream)
    output_lines.append(f"  Frequency boundary: {boundary:.0f} Hz")
    output_lines.append(f"  Total classified bits: {total_bits}")
    h_pct = 100.0 * h_count / max(1, total_bits)
    l_pct = 100.0 * l_count / max(1, total_bits)
    output_lines.append(f"  H (1s): {h_count} ({h_pct:.1f}%)")
    output_lines.append(f"  L (0s): {l_count} ({l_pct:.1f}%)")
    # Score based on H/L balance and total classified bits
    balance = min(h_pct, l_pct) / max(h_pct, l_pct) if max(h_pct, l_pct) > 0 else 0
    if total_bits > 100 and balance > 0.3:
        ecl_layers['5->4 FSK demodulate'] = 7.0  # good balance, enough data
    elif total_bits > 50:
        ecl_layers['5->4 FSK demodulate'] = 6.0
    else:
        ecl_layers['5->4 FSK demodulate'] = 5.0

    # --- STEP 5: Transition matrix ---
    output_lines.append(f"\n  STEP 5: TRANSITION MATRIX")
    output_lines.append(f"  {'-' * 50}")
    tm = compute_transition_matrix(bitstream)
    output_lines.append(f"  HH={tm['HH']}  HL={tm['HL']}  LH={tm['LH']}  LL={tm['LL']}")
    output_lines.append(f"  P(H|H) = {tm['P_HH']:.4f}")
    output_lines.append(f"  P(L|L) = {tm['P_LL']:.4f}")
    if tm['P_HH'] > 0.99:
        output_lines.append(f"  Verdict: DATA-LIKE (long tone bursts, not random)")
    elif tm['P_HH'] > 0.5:
        output_lines.append(f"  Verdict: STRUCTURED (moderate correlation)")
    else:
        output_lines.append(f"  Verdict: RANDOM/ENCRYPTED (low correlation)")

    # --- STEP 6: Auto burst detection (multi-resolution) ---
    output_lines.append(f"\n  STEP 6: AUTO BURST DETECTION (multi-resolution)")
    output_lines.append(f"  {'-' * 50}")
    output_lines.append(f"  Testing FFT sizes [256, 512, 1024] x gap thresholds [1, 2, 5, 10]...")
    best_bursts, best_fft, best_gap, all_configs = auto_burst_detection(audio, sr)

    # Show top configurations
    for i, cfg in enumerate(all_configs[:5]):
        tag = " <-- BEST" if i == 0 else ""
        output_lines.append(
            f"  Config {i + 1}: FFT={cfg['fft_size']}, gap<={cfg['gap_thresh']}, "
            f"{len(cfg['bursts'])} bursts, "
            f"paired={'YES' if cfg['is_paired'] else 'no'}, "
            f"score={cfg['score']}{tag}"
        )

    output_lines.append(f"\n  Best burst structure (FFT={best_fft}, gap<={best_gap}):")
    output_lines.append(f"  Bursts: {best_bursts}")

    # Also show raw sample-level detail for the best FFT size
    if best_fft > 0:
        raw_bursts, s_h, s_l, s_boundary = sample_level_fsk(audio, sr, fft_window=best_fft)
        output_lines.append(f"  Boundary: {s_boundary:.0f} Hz, H={s_h}, L={s_l}")
    else:
        raw_bursts = []
        output_lines.append(f"  No valid burst configuration found.")

    data_runs = best_bursts
    ecl_layers['4->3 Run-length decode'] = 7.0

    # --- STEP 7: Paired structure detection ---
    output_lines.append(f"\n  STEP 7: PAIRED STRUCTURE DETECTION")
    output_lines.append(f"  {'-' * 50}")

    # Use the best config's paired result
    best_cfg = all_configs[0] if all_configs else {}
    is_paired = best_cfg.get('is_paired', False)
    const_diff = best_cfg.get('const_diff', 0)
    pairs = best_cfg.get('pairs', [])

    if is_paired:
        output_lines.append(f"  PAIRED STRUCTURE FOUND!")
        output_lines.append(f"  Constant difference: {const_diff}")
        for i, (a, b) in enumerate(pairs):
            output_lines.append(f"    Pair {i + 1}: ({a}, {b})  diff = {a - b}")
        output_lines.append(f"  Real payload: {[p[0] for p in pairs]} (first values)")
        output_lines.append(f"  Checksums: {[p[1] for p in pairs]} (second values)")
        output_lines.append(f"  This is an ERROR-CORRECTION mechanism.")
    else:
        output_lines.append(f"  No paired structure found in best config.")
        # Check if ANY config found pairing
        paired_cfgs = [c for c in all_configs if c['is_paired']]
        if paired_cfgs:
            pc = paired_cfgs[0]
            output_lines.append(f"  However, pairing found in alternate config:")
            output_lines.append(f"    FFT={pc['fft_size']}, gap<={pc['gap_thresh']}")
            output_lines.append(f"    Bursts: {pc['bursts']}")
            output_lines.append(f"    Constant diff: {pc['const_diff']}")
            # Use the paired config instead
            is_paired = True
            const_diff = pc['const_diff']
            pairs = pc['pairs']
            data_runs = pc['bursts']
        else:
            output_lines.append(f"  No paired structure in any configuration.")

    # --- STEP 8: Entropy analysis ---
    output_lines.append(f"\n  STEP 8: ENTROPY ANALYSIS")
    output_lines.append(f"  {'-' * 50}")
    bit_ent, byte_ent, unique_bytes, total_bytes = compute_entropy(bitstream)
    output_lines.append(f"  Bit entropy:  {bit_ent:.4f} / 1.0")
    output_lines.append(f"  Byte entropy: {byte_ent:.4f} / 8.0")
    output_lines.append(f"  Unique bytes: {unique_bytes} / {total_bytes}")
    if bit_ent < 0.1:
        output_lines.append(f"  Assessment: EXTREMELY LOW -- structured, NOT encrypted")
    elif bit_ent < 0.5:
        output_lines.append(f"  Assessment: LOW -- partially structured")
    else:
        output_lines.append(f"  Assessment: MODERATE/HIGH -- possibly encrypted or random")

    # --- STEP 9: Divisor sweep ---
    output_lines.append(f"\n  STEP 9: DIVISOR SWEEP (alphabet mapping)")
    output_lines.append(f"  {'-' * 50}")

    # Try on all data runs
    all_hits = []
    if data_runs:
        output_lines.append(f"  Testing data bursts ({len(data_runs)} values): {data_runs[:10]}{'...' if len(data_runs) > 10 else ''}")
        hits = divisor_sweep(data_runs)
        all_hits.extend(hits)

        # Also try reversed
        rev_data = list(reversed(data_runs))
        rev_hits = divisor_sweep(rev_data)
        all_hits.extend(rev_hits)

        # If paired, also try just the primary values
        if is_paired:
            primaries = [p[0] for p in pairs]
            output_lines.append(f"  Testing primaries:   {primaries}")
            p_hits = divisor_sweep(primaries)
            all_hits.extend(p_hits)

            checksums = [p[1] for p in pairs]
            output_lines.append(f"  Testing checksums:   {checksums}")
            c_hits = divisor_sweep(checksums)
            all_hits.extend(c_hits)

        # GCD normalization: if burst values share a common factor,
        # normalize and try the sweep on smaller values
        if len(data_runs) >= 2:
            g = data_runs[0]
            for v in data_runs[1:]:
                g = math.gcd(g, v)
            if g > 1:
                normalized = [v // g for v in data_runs]
                output_lines.append(f"  GCD = {g}, normalized: {normalized[:10]}{'...' if len(normalized) > 10 else ''}")
                all_hits.extend(divisor_sweep(normalized))
                all_hits.extend(divisor_sweep(list(reversed(normalized))))

        # Sliding window: scan 2, 3, and 4-value subsets
        # for longer burst sequences (find words hidden in the stream)
        if len(data_runs) > 4:
            output_lines.append(f"  Scanning sliding windows (2-4 values)...")
            for win_size in [2, 3, 4]:
                for start in range(len(data_runs) - win_size + 1):
                    subset = data_runs[start:start + win_size]
                    sub_hits = divisor_sweep(subset)
                    all_hits.extend(sub_hits)
                    # Also try reversed subset
                    rev_sub = list(reversed(subset))
                    all_hits.extend(divisor_sweep(rev_sub))

    if all_hits:
        # Deduplicate
        seen = set()
        unique_hits = []
        for h in all_hits:
            key = (h[2], h[3])  # word + meaning
            if key not in seen:
                seen.add(key)
                unique_hits.append(h)

        output_lines.append(f"\n  WORD HITS FOUND: {len(unique_hits)}")
        for div, alph, word, meaning in unique_hits:
            output_lines.append(f"    Div {div:>4d} [{alph:20s}]: {word} = '{meaning}'")

        ecl_layers['3->2 Decompress'] = min(7.0, 2.0 + len(unique_hits) * 0.5)
    else:
        output_lines.append(f"  No word hits found in divisor sweep.")
        ecl_layers['3->2 Decompress'] = 1.0

    # --- STEP 10: Best decode interpretation ---
    output_lines.append(f"\n  STEP 10: BEST DECODE INTERPRETATION")
    output_lines.append(f"  {'-' * 50}")

    best_word = None
    best_meaning = None
    if all_hits:
        # Score each unique word by quality indicators
        word_scores = {}
        for div, alph, word, meaning in all_hits:
            key = (word, meaning)
            if key not in word_scores:
                word_scores[key] = {
                    'word': word, 'meaning': meaning,
                    'divisors': set(), 'alphabets': set(),
                    'count': 0, 'best_div': div, 'best_alph': alph,
                }
            ws = word_scores[key]
            ws['divisors'].add(div)
            ws['alphabets'].add(alph)
            ws['count'] += 1

        # Rank by: word length * 10 + distinct divisors * 5 + distinct alphabets * 3 + count
        ranked = sorted(
            word_scores.values(),
            key=lambda w: len(w['word']) * 10 + len(w['divisors']) * 5 + len(w['alphabets']) * 3 + w['count'],
            reverse=True
        )

        best = ranked[0]
        best_word = best['word']
        best_meaning = best['meaning']
        output_lines.append(f"  Best decoded word: {best_word}")
        output_lines.append(f"  Meaning: '{best_meaning}'")
        output_lines.append(f"  Source: div {best['best_div']}, {best['best_alph']}")
        output_lines.append(f"  Cross-validation: {len(best['divisors'])} divisors, {len(best['alphabets'])} alphabets, {best['count']} total hits")

        # Show top 5 candidates
        if len(ranked) > 1:
            output_lines.append(f"  Top candidates:")
            for i, r in enumerate(ranked[:5]):
                output_lines.append(f"    {i + 1}. {r['word']} = '{r['meaning']}' (divs={len(r['divisors'])}, alphs={len(r['alphabets'])}, hits={r['count']})")

        # Dynamic ECL scoring for layers 2→1 and 1
        # Based on: word length, cross-validation breadth, total unique words
        n_unique_words = len(word_scores)
        max_word_len = max(len(w['word']) for w in word_scores.values())
        max_cross_val = max(len(w['divisors']) for w in word_scores.values())
        max_alph_cross = max(len(w['alphabets']) for w in word_scores.values())

        # Layer 2→1: Reverse remap confidence
        # Base 3.0 + bonuses for cross-validation and word variety
        remap_score = 3.0
        if max_word_len >= 4:
            remap_score += 1.5  # 4+ letter word found
        elif max_word_len >= 3:
            remap_score += 1.0
        if max_cross_val >= 3:
            remap_score += 1.0  # same word at 3+ divisors
        elif max_cross_val >= 2:
            remap_score += 0.5
        if n_unique_words >= 10:
            remap_score += 1.0  # rich decode
        elif n_unique_words >= 5:
            remap_score += 0.5
        if max_alph_cross >= 2:
            remap_score += 0.5  # word found in multiple alphabet orderings
        ecl_layers['2->1 Reverse remap'] = min(7.0, remap_score)

        # Layer 1: Original message confidence
        # Base 2.5 + bonuses for meaningful content
        msg_score = 2.5
        if max_word_len >= 4:
            msg_score += 2.0  # 4+ letter word = strong semantic content
        elif max_word_len >= 3:
            msg_score += 1.5
        if n_unique_words >= 15:
            msg_score += 1.5
        elif n_unique_words >= 5:
            msg_score += 1.0
        if any(w['count'] >= 3 for w in word_scores.values()):
            msg_score += 1.0  # repeated confirmation
        ecl_layers['1 Original message'] = min(7.0, msg_score)

        output_lines.append(f"  Remap confidence: {ecl_layers['2->1 Reverse remap']:.1f}/7")
        output_lines.append(f"  Message confidence: {ecl_layers['1 Original message']:.1f}/7")
    else:
        output_lines.append(f"  No clear decoded word found.")
        output_lines.append(f"  The signal may require additional captures to decode.")
        ecl_layers['2->1 Reverse remap'] = 1.0
        ecl_layers['1 Original message'] = 1.0

    # --- STEP 11: ECL Alignment Score ---
    output_lines.append(f"\n  STEP 11: ECL ALIGNMENT SCORE")
    output_lines.append(f"  {'-' * 50}")
    overall, details = ecl_alignment_score(ecl_layers)
    output_lines.append(details)
    output_lines.append(f"\n  OVERALL ECL SCORE: {overall:.1f} / 7.0")

    # --- Summary ---
    output_lines.append(f"\n{'=' * 70}")
    output_lines.append(f"  DEEP ANALYSIS SUMMARY")
    output_lines.append(f"{'=' * 70}")
    output_lines.append(f"  Signal type: FSK ({h_pct:.0f}% H / {l_pct:.0f}% L)")
    output_lines.append(f"  Hardware fingerprint: {peak:.1f} Hz +/- {(high - low) / 2:.1f} Hz")
    output_lines.append(f"  Data bursts: {data_runs}")
    if is_paired:
        output_lines.append(f"  Paired structure: YES (diff = {const_diff})")
    output_lines.append(f"  Entropy: {bit_ent:.4f} bit/bit")
    if best_word:
        output_lines.append(f"  Decoded word: {best_word} = '{best_meaning}'")
    output_lines.append(f"  ECL Score: {overall:.1f}/7")
    output_lines.append(f"{'=' * 70}")

    return {
        'bitstream': bitstream,
        'transition_matrix': tm,
        'raw_bursts': raw_bursts,
        'data_runs': data_runs,
        'is_paired': is_paired,
        'const_diff': const_diff,
        'pairs': pairs,
        'bit_entropy': bit_ent,
        'byte_entropy': byte_ent,
        'word_hits': all_hits,
        'best_word': best_word,
        'best_meaning': best_meaning,
        'ecl_score': overall,
        'ecl_layers': ecl_layers,
        'peak_freq': peak,
        'freq_spread': (low, high),
    }


# ============================================================
# ECL-STYLE CONFIDENCE SCORING
# ============================================================

# ################################################################
#
#  LAYER 7: UNIFIED - All Layers Stacked
#
# ################################################################

class UnifiedLayer:
    """Stack all 7 layers into final integrated assessment.
    Neutral: reports what the signal IS based on confirmed evidence.
    System language words are the substrate; everything else is content.
    """

    def __init__(self, physical, symbolic, crypto, content,
                 behavioral, classification):
        self.physical = physical
        self.symbolic = symbolic
        self.crypto = crypto
        self.content = content
        self.behavioral = behavioral
        self.classification = classification
        # Backward compat alias
        self.false_flag = classification

    def report(self):
        """Generate Layer 7: the complete unified picture."""
        lines = []
        lines.append("=" * 70)
        lines.append(
            "  LAYER 7: UNIFIED MODEL - Complete System Assessment")
        lines.append("=" * 70)
        lines.append("")

        b = self.crypto.best_result
        if not b:
            lines.append("  No viable decode found.")
            return lines

        sc = self.classification

        lines.append("  SIGNAL IDENTITY:")
        lines.append("    Type:       %s" % self.physical.signal_type)
        lines.append("    Role:       %s" % self.behavioral.role)
        lines.append("    Operator:   %s" % (
            'HUMAN-IN-LOOP' if self.behavioral.is_human else 'MACHINE'))
        lines.append("    Duration:   %.1fs" % self.physical.duration)
        lines.append("    Language:   %s" % sc.lang_verdict)
        lines.append("")

        lines.append("  BEST DECODE:")
        lines.append("    Alphabet:   %s" % b['alphabet'])
        lines.append("    Cipher:     %d/%d (%s)" % (
            b['base'], b['step'], b['setting_note']))
        lines.append("    Rotation:   %s" % str(b['rotation']))
        lines.append("    Direction:  %s" % b['direction'])
        lines.append("    Mirror:     %s" % (
            'YES' if b['mirror'] else 'NO'))
        lines.append("    Score:      %d" % b['score'])
        lines.append("")

        # Neutral layer model — don't assume which language is surface
        lines.append("  SIGNAL LAYER MODEL:")
        lines.append("    Substrate: System language (GO/OK/SO/DA/NET...)")
        if sc.dominant_lang:
            lines.append("    Content:   %s-dominant payload" % (
                sc.dominant_lang.title()))
        else:
            lines.append("    Content:   Mixed / bilingual payload")
        lines.append("    Protocol:  System words as anchor points")
        lines.append("")

        lines.append("  CONTENT BREAKDOWN:")
        lines.append("    Readable:   %.1f%%" % self.content.readable_pct)
        lines.append("    Protocol:   %.1f%%" % self.content.protocol_pct)
        lines.append("    V/C Ratio:  %.3f" % self.content.vc_ratio)
        lines.append("    Consonants: %s" % sc.consonant_source)
        lines.append("")

        if self.symbolic.protocol_message:
            lines.append("  SYSTEM LANGUAGE READING:")
            lines.append("    %s" % self.symbolic.protocol_message)
            lines.append("    Anchors:  %d" % self.symbolic.anchor_count)
            lines.append("")

        # Language scores (neutral)
        lines.append("  LANGUAGE SCORES:")
        for lang, score in sorted(
                sc.lang_scores.items(), key=lambda x: -x[1]):
            lines.append("    %-10s %d" % (lang.title(), score))
        lines.append("    Verdict:   %s" % sc.lang_verdict)
        lines.append("")

        lines.append("  ECL ALIGNMENT (v1.0):")
        lines.append("    Score:      %.3f (%.2f/7)" % (
            sc.alignment, sc.ecl_score))
        lines.append("    Route:      %s" % sc.route)
        lines.append("")

        min_f = (min(self.physical.unique_freqs)
                 if self.physical.unique_freqs else 0)
        max_f = (max(self.physical.unique_freqs)
                 if self.physical.unique_freqs else 0)
        lines.append("  SYSTEM ARCHITECTURE:")
        lines.append("    [Operator] -> commands")
        lines.append("         |")
        lines.append("    [Cipher Layer]")
        lines.append("      %s -> freq table" % b['alphabet'])
        lines.append("      + mirror blocks (%s)" % (
            'ON' if b['mirror'] else 'OFF'))
        lines.append("      + rotation cycle %s" % str(b['rotation']))
        lines.append("         |")
        lines.append("    [RF Layer]")
        lines.append("      FSK tones (%.0f-%.0f Hz)" % (min_f, max_f))
        if self.physical.jammer_freqs:
            lines.append(
                "      + jammer @ %.0f Hz" % (
                    self.physical.jammer_freqs[0][0]))
        lines.append("         |")
        lines.append(
            "    [Receiver] -> unjitter -> unjam -> unrotate -> unmirror")
        lines.append("         |")
        lines.append("    [System Language] -> operational commands")
        lines.append("")

        # Wheel of Fortune display — system words are the "bought vowels"
        decoded = b['decoded']
        known_set = set()
        for w in b.get('words', []):
            for ch in w['word']:
                known_set.add(ch)

        hangman_chars = []
        for ch in decoded[:200]:
            if ch.upper() in known_set or ch in known_set:
                hangman_chars.append(ch)
            else:
                hangman_chars.append('_')
        hangman_line = ' '.join(hangman_chars)

        lines.append("  WHEEL OF FORTUNE:")
        lines.append("  %s" % hangman_line)
        lines.append("")

        return lines


# ################################################################
#
#  FULL PIPELINE - Run all 7 layers
#
# ################################################################

# ============================================================
# FORENSIC REFERENCE UTILITIES (domain-neutral)
# ============================================================

_ENGINE_FILE = os.path.abspath(__file__)
_ENGINE_VERSION = '1.0.0'


def compute_file_hash(file_path):
    """Compute SHA-256 hash of any file. Domain-neutral provenance."""
    h = hashlib.sha256()
    with open(file_path, 'rb') as f:
        while True:
            chunk = f.read(65536)
            if not chunk:
                break
            h.update(chunk)
    return h.hexdigest()


def compute_engine_checksum():
    """SHA-256 of this engine file for reproducibility verification."""
    return compute_file_hash(_ENGINE_FILE)


def build_provenance_header(input_path):
    """Build a forensic provenance block for any analysis output.

    Domain-neutral: works for signal, audio, text, or any file.
    Provides:
      1. SHA-256 hash of the input file
      2. Timestamp of when analysis was performed
      3. Engine version + checksum for reproducibility
    """
    ts = datetime.datetime.utcnow().strftime('%Y-%m-%dT%H:%M:%SZ')
    input_hash = compute_file_hash(input_path)
    engine_hash = compute_engine_checksum()
    file_size = os.path.getsize(input_path)

    lines = []
    lines.append('=' * 70)
    lines.append('  PROVENANCE / REFERENCE INTEGRITY')
    lines.append('=' * 70)
    lines.append('  Input file:      %s' % os.path.basename(input_path))
    lines.append('  Input SHA-256:   %s' % input_hash)
    lines.append('  Input size:      %d bytes' % file_size)
    lines.append('  Processed at:    %s' % ts)
    lines.append('  Engine version:  %s' % _ENGINE_VERSION)
    lines.append('  Engine SHA-256:  %s' % engine_hash)
    lines.append('  Note: This is a reference tool, not a decision maker.')
    lines.append('        Reproduce by running the same engine on the same input.')
    lines.append('=' * 70)
    lines.append('')
    return lines


def run_7layer_pipeline(wav_path):
    """Execute complete 7-layer system on a single audio file."""
    out = []

    physical = PhysicalLayer(wav_path).run()
    out.extend(physical.report())

    crypto = CryptographicLayer(physical.tones).run()
    out.extend(crypto.report())

    symbolic = SymbolicLayer(crypto.best_result).run()
    out.extend(symbolic.report())

    content = ContentLayer(crypto.best_result).run()
    out.extend(content.report())

    behavioral = BehavioralLayer(physical).run()
    out.extend(behavioral.report())

    classification = SignalClassificationLayer(
        physical, crypto, behavioral, content, symbolic).run()
    out.extend(classification.report())

    unified = UnifiedLayer(
        physical, symbolic, crypto, content, behavioral, classification)
    out.extend(unified.report())

    return out, unified


def run_7layer_pipeline_with_provenance(wav_path):
    """Run the full pipeline with forensic provenance header."""
    provenance = build_provenance_header(wav_path)
    out, unified = run_7layer_pipeline(wav_path)
    return provenance + out, unified


def run_file_decode(input_path):
    """Full 7-layer decode on an audio file (forward + reversed)."""
    print("Hangman - 7-Layer Signal Decryption System")
    print("Loading: %s" % input_path)

    wav_path = convert_to_wav(input_path)
    rev_path = make_reversed(wav_path)

    out = []
    out.append("#" * 70)
    out.append("#  HANGMAN - 7-LAYER SIGNAL DECRYPTION SYSTEM")
    out.append("#  Source: %s" % os.path.basename(input_path))
    out.append(
        "#  Methodology: Unified System Model + "
        "ECL Universal Substrate v1.0")
    out.append(
        "#  Architecture: Physical | Symbolic | Cryptographic | "
        "Content |")
    out.append("#                Behavioral | Classification | Unified")
    out.append("#" * 70)
    out.append("")

    results = {}

    # --- Deep Analysis (run once on forward audio) ---
    out.append(f"\n{'#' * 80}")
    out.append(f"#  DEEP ANALYSIS PIPELINE")
    out.append(f"{'#' * 80}\n")
    deep_result = deep_analysis(wav_path, out)

    for label, path in [('FORWARD', wav_path), ('REVERSED', rev_path)]:
        out.append(f"\n{'#' * 80}")
        out.append(f"#  {label} AUDIO")
        out.append(f"{'#' * 80}\n")
        result = decode_audio(path, out)
        results[label] = result

    # --- Hangman Summary ---
    out.append(f"\n{'#' * 80}")
    out.append(f"#  HANGMAN — WHAT THE MESSAGE COULD SAY")
    out.append(f"{'#' * 80}\n")

    best_score = 0
    best_cls = 'RED'
    for label in ['FORWARD', 'REVERSED']:
        r = results[label]
        hangman_lines, score, cls = build_hangman_display(r, label)
        out.extend(hangman_lines)
        if score > best_score:
            best_score = score
            best_cls = cls

    # --- Deep Analysis Summary ---
    if deep_result.get('best_word'):
        out.append(f"\n{'#' * 80}")
        out.append(f"#  DEEP ANALYSIS RESULT")
        out.append(f"{'#' * 80}")
        out.append(f"  Decoded word: {deep_result['best_word']} = '{deep_result['best_meaning']}'")
        out.append(f"  ECL Score: {deep_result['ecl_score']:.1f}/7")
        if deep_result.get('is_paired'):
            out.append(f"  Paired structure: YES (error-correction diff = {deep_result['const_diff']})")
        out.append(f"  Data bursts: {deep_result.get('data_runs', [])}")
        out.append(f"  Hardware fingerprint: {deep_result['peak_freq']:.1f} Hz")
        out.append(f"")

    out.append(f"\n{'=' * 80}")
    if best_cls == 'RED':
        out.append("RESULT: Cannot decode this signal.")
        out.append("No recognizable letter patterns found.")
    elif best_cls == 'ORANGE':
        out.append("RESULT: Partial decode — fragments only.")
        out.append("Additional human-side decryption needed.")
    elif best_cls == 'YELLOW':
        out.append("RESULT: Partial decode — some words recognized.")
        out.append("Review hangman output above for recognizable patterns.")
    else:
        out.append("RESULT: Decode looks readable.")
        out.append("Review hangman output above.")
    out.append("=" * 80)
    out.append("")
    out.append("=" * 70)
    out.append("  DIRECTION: FORWARD")
    out.append("=" * 70)
    out.append("")
    fwd_lines, fwd_unified = run_7layer_pipeline(wav_path)
    out.extend(fwd_lines)

    out.append("")
    out.append("=" * 70)
    out.append("  DIRECTION: REVERSED")
    out.append("=" * 70)
    out.append("")
    rev_lines, rev_unified = run_7layer_pipeline(rev_path)
    out.extend(rev_lines)

    fwd_score = (fwd_unified.crypto.best_result['score']
                 if fwd_unified.crypto.best_result else 0)
    rev_score = (rev_unified.crypto.best_result['score']
                 if rev_unified.crypto.best_result else 0)
    best = fwd_unified if fwd_score >= rev_score else rev_unified
    direction = 'FORWARD' if fwd_score >= rev_score else 'REVERSED'

    out.append("")
    out.append("#" * 70)
    out.append("#  FINAL VERDICT - Best direction: %s" % direction)
    out.append("#" * 70)
    out.append("")
    if best.crypto.best_result:
        b = best.crypto.best_result
        out.append("  Language:    %s" % b['alphabet'])
        out.append("  Score:       %d" % b['score'])
        out.append("  Cipher:      %d/%d rot=%s %s" % (
            b['base'], b['step'], str(b['rotation']), b['direction']))
        out.append(
            "  ECL H-test:  False Flag %.1f/7 vs Genuine %.1f/7" % (
                best.false_flag.h1_ecl, best.false_flag.h2_ecl))
        out.append("  ECL Align:   %.3f (%s)" % (
            best.false_flag.alignment, best.false_flag.route))
        out.append("  Verdict:     %s" % best.false_flag.verdict)
    out.append("")

    base_name = os.path.splitext(os.path.basename(input_path))[0]
    output_path = "%s_decrypted.txt" % base_name
    result_text = '\n'.join(out)

    with open(output_path, 'w', encoding='utf-8') as f:
        f.write(result_text)

    print("\nOutput written to: %s" % output_path)
    print("\n" + "=" * 60)
    print("HANGMAN SUMMARY:")
    print("=" * 60)

    if best.crypto.best_result:
        b = best.crypto.best_result
        print("  Winner:    %s %d/%d rot=%s %s" % (
            b['alphabet'], b['base'], b['step'],
            str(b['rotation']), b['direction']))
        print("  Score:     %d" % b['score'])
        print("  Verdict:   %s" % best.false_flag.verdict)
        print("  Alignment: %.3f (%s)" % (
            best.false_flag.alignment, best.false_flag.route))
        if b['words']:
            top_words = ', '.join(
                "%sx%d" % (w['word'], w['count'])
                for w in b['words'][:10])
            print("  Words:     %s" % top_words)
    print("")

    return output_path


def run_live_listen(duration=30):
    """Listen to microphone and decode in real-time."""
    try:
        import pyaudio
    except ImportError:
        print("[ERROR] PyAudio not installed.")
        print("Install: pip install pyaudio")
        sys.exit(1)

    RATE = 44100
    CHUNK = 1024

    print("Hangman - 7-Layer Signal Decryption System")
    print("LIVE LISTEN MODE - %d seconds" % duration)
    print("Hold signal near microphone.\n")

    pa = pyaudio.PyAudio()
    stream = pa.open(
        format=pyaudio.paInt16, channels=1, rate=RATE,
        input=True, frames_per_buffer=CHUNK
    )

    all_audio = []
    start_time = time.time()

    try:
        while time.time() - start_time < duration:
            raw_data = stream.read(CHUNK, exception_on_overflow=False)
            audio_data = np.array(
                struct.unpack('%dh' % CHUNK, raw_data), dtype=np.float64
            )
            all_audio.extend(audio_data)
            elapsed = time.time() - start_time
            sys.stdout.write(
                "\r  Listening... %.0fs / %ds  " % (elapsed, duration))
            sys.stdout.flush()
    except KeyboardInterrupt:
        print("\nStopped by user.")
    finally:
        stream.stop_stream()
        stream.close()
        pa.terminate()

    print("\n\nCaptured %.1fs of audio. Decoding...\n" % (
        len(all_audio) / RATE))

    audio_array = np.array(all_audio, dtype=np.int16)
    live_wav = 'live_capture.wav'
    wavfile.write(live_wav, RATE, audio_array)

    return run_file_decode(live_wav)


# ============================================================
# GUI APPLICATION - Hangman Enigma
# ============================================================

def build_gui():
    """Build the Hangman 7-Layer GUI with Enigma background."""
    import tkinter as tk
    from tkinter import filedialog, scrolledtext

    BG = '#0a0a12'
    FG = '#e0e0e0'
    BTN_BG = '#16213e'
    BTN_FG = '#e94560'
    TEXT_BG = '#0a0a1a'
    GREEN = '#00ff88'

    root = tk.Tk()
    root.title("Hangman - 7-Layer Signal Decryption")
    root.geometry("1000x800")
    root.configure(bg=BG)
    root.resizable(True, True)

    # Enigma background image
    icon_path = os.path.join(
        os.path.dirname(os.path.abspath(__file__)), 'hangman_icon.png')
    if os.path.exists(icon_path):
        try:
            icon_img = tk.PhotoImage(file=icon_path)
            root.iconphoto(True, icon_img)
        except Exception:
            pass
        try:
            from PIL import Image, ImageTk
            pil_img = Image.open(icon_path)
            pil_img = pil_img.resize((1000, 500), Image.LANCZOS)
            pil_img.putalpha(40)
            bg_photo = ImageTk.PhotoImage(pil_img)
            bg_label = tk.Label(root, image=bg_photo, bg=BG)
            bg_label.image = bg_photo
            bg_label.place(x=0, y=0, relwidth=1, relheight=0.6)
        except ImportError:
            pass
        except Exception:
            pass

    # Title
    title_frame = tk.Frame(root, bg=BG)
    title_frame.pack(fill='x')

    tk.Label(
        title_frame, text="HANGMAN",
        font=('Courier', 24, 'bold'), bg=BG, fg=BTN_FG
    ).pack(pady=(15, 0))

    tk.Label(
        title_frame, text="7-Layer Signal Decryption System",
        font=('Courier', 12), bg=BG, fg='#666666'
    ).pack(pady=(0, 2))

    tk.Label(
        title_frame,
        text=("Physical | Symbolic | Cryptographic | Content | "
              "Behavioral | False Flag | Unified"),
        font=('Courier', 8), bg=BG, fg='#444444'
    ).pack(pady=(0, 8))

    # Buttons
    btn_frame = tk.Frame(root, bg=BG)
    btn_frame.pack(fill='x', padx=15, pady=5)

    status_var = tk.StringVar(
        value="Ready. Load an audio file or start listening.")
    tk.Label(
        root, textvariable=status_var,
        font=('Courier', 10), bg=BG, fg='#4488ff'
    ).pack(anchor='w', padx=15)

    # Output area
    output_frame = tk.LabelFrame(
        root, text=" Decoded Output - All 7 Layers ",
        font=('Courier', 11, 'bold'),
        bg=BG, fg=FG, padx=5, pady=5
    )
    output_frame.pack(fill='both', expand=True, padx=15, pady=5)

    output_text = scrolledtext.ScrolledText(
        output_frame, font=('Courier', 9),
        bg=TEXT_BG, fg=GREEN, insertbackground=FG,
        relief='flat', wrap='word', state='disabled'
    )
    output_text.pack(fill='both', expand=True)

    def set_output(text):
        output_text.config(state='normal')
        output_text.delete('1.0', tk.END)
        output_text.insert(tk.END, text)
        output_text.config(state='disabled')
        output_text.see(tk.END)

    def append_output(text):
        output_text.config(state='normal')
        output_text.insert(tk.END, text)
        output_text.config(state='disabled')
        output_text.see(tk.END)

    def do_file_decode(file_path):
        status_var.set(
            "Running 7-layer pipeline on: %s ..." % (
                os.path.basename(file_path)))
        set_output(
            "Loading %s ...\nRunning all 7 layers...\n\n" % (
                os.path.basename(file_path)))

        try:
            wav_path = convert_to_wav(file_path)
            rev_path = make_reversed(wav_path)

            full_out = []
            full_out.append("#" * 70)
            full_out.append("#  HANGMAN - 7-LAYER SIGNAL DECRYPTION")
            full_out.append(
                "#  Source: %s" % os.path.basename(file_path))
            full_out.append("#" * 70)
            full_out.append("")

            full_out.append("")
            full_out.append("=" * 70)
            full_out.append("  DIRECTION: FORWARD")
            full_out.append("=" * 70)
            full_out.append("")
            fwd_lines, fwd_unified = run_7layer_pipeline(wav_path)
            full_out.extend(fwd_lines)

            full_out.append("")
            full_out.append("=" * 70)
            full_out.append("  DIRECTION: REVERSED")
            full_out.append("=" * 70)
            full_out.append("")
            rev_lines, rev_unified = run_7layer_pipeline(rev_path)
            full_out.extend(rev_lines)

            fwd_s = (fwd_unified.crypto.best_result['score']
                     if fwd_unified.crypto.best_result else 0)
            rev_s = (rev_unified.crypto.best_result['score']
                     if rev_unified.crypto.best_result else 0)
            best = fwd_unified if fwd_s >= rev_s else rev_unified
            direction = 'FORWARD' if fwd_s >= rev_s else 'REVERSED'

            summary = []
            summary.append("#" * 70)
            summary.append("#  HANGMAN - 7-LAYER VERDICT")
            summary.append("#" * 70)
            summary.append("")
            if best.crypto.best_result:
                bst = best.crypto.best_result
                summary.append("  Direction:  %s" % direction)
                summary.append("  Language:   %s" % bst['alphabet'])
                summary.append("  Cipher:     %d/%d rot=%s %s" % (
                    bst['base'], bst['step'],
                    str(bst['rotation']), bst['direction']))
                summary.append("  Score:      %d" % bst['score'])
                summary.append(
                    "  ECL H-test: False Flag %.1f/7 vs "
                    "Genuine %.1f/7" % (
                        best.false_flag.h1_ecl,
                        best.false_flag.h2_ecl))
                summary.append("  Alignment:  %.3f (%s)" % (
                    best.false_flag.alignment,
                    best.false_flag.route))
                summary.append(
                    "  Verdict:    %s" % best.false_flag.verdict)
                if best.symbolic.protocol_message:
                    summary.append(
                        "  Protocol:   %s" % (
                            best.symbolic.protocol_message))
                if bst['words']:
                    top_w = ', '.join(
                        "%sx%d" % (w['word'], w['count'])
                        for w in bst['words'][:10])
                    summary.append("  Words:      %s" % top_w)
            summary.append("")
            summary.append("=" * 70)
            summary.append("")

            display = ('\n'.join(summary) + '\n'
                       + '\n'.join(full_out))
            root.after(0, lambda: set_output(display))

            base_name = os.path.splitext(
                os.path.basename(file_path))[0]
            out_dir = os.path.dirname(file_path) or '.'
            output_path = os.path.join(
                out_dir, "%s_decrypted.txt" % base_name)
            with open(output_path, 'w', encoding='utf-8') as f:
                f.write(display)

            root.after(0, lambda: status_var.set(
                "Done! Output saved: %s" % output_path))

        except Exception as e:
            root.after(0, lambda: set_output(
                "ERROR: %s" % str(e)))
            root.after(0, lambda: status_var.set(
                "Error decoding file."))

    def on_browse():
        file_path = filedialog.askopenfilename(
            filetypes=[
                ("Audio files", "*.wav *.m4a *.mp3 *.ogg *.flac"),
                ("WAV files", "*.wav"),
                ("M4A files", "*.m4a"),
                ("All files", "*.*"),
            ]
        )
        if not file_path:
            return
        browse_btn.config(state='disabled')
        listen_btn.config(state='disabled')
        thread = threading.Thread(
            target=lambda: _run_and_reenable(file_path),
            daemon=True)
        thread.start()

    def _run_and_reenable(file_path):
        try:
            do_file_decode(file_path)
        finally:
            root.after(0, lambda: browse_btn.config(state='normal'))
            root.after(0, lambda: listen_btn.config(state='normal'))

    listen_running = [False]

    def on_listen():
        if listen_running[0]:
            listen_running[0] = False
            return

        try:
            import pyaudio  # noqa: F401
        except ImportError:
            set_output(
                "PyAudio is not installed.\n\n"
                "To enable live listening:\n"
                "  pip install pyaudio\n\n"
                "Use 'Browse Audio File' to decode saved files."
            )
            status_var.set("PyAudio not installed. Use Browse.")
            return

        listen_running[0] = True
        browse_btn.config(state='disabled')
        listen_btn.config(text="STOP LISTENING", bg='#cc2244')
        status_var.set("Listening... Click STOP when done.")
        set_output(
            "Listening...\nPlay signal near microphone.\n"
            "Click STOP LISTENING when done.\n")

        thread = threading.Thread(target=_do_listen, daemon=True)
        thread.start()

    def _do_listen():
        import pyaudio as pa_module

        RATE = 44100
        CHUNK = 1024

        audio_interface = pa_module.PyAudio()
        stream = audio_interface.open(
            format=pa_module.paInt16, channels=1, rate=RATE,
            input=True, frames_per_buffer=CHUNK
        )

        all_audio = []
        start = time.time()

        try:
            while listen_running[0]:
                raw_data = stream.read(
                    CHUNK, exception_on_overflow=False)
                audio_data = np.array(
                    struct.unpack('%dh' % CHUNK, raw_data),
                    dtype=np.float64
                )
                all_audio.extend(audio_data)
                elapsed = time.time() - start
                root.after(0, lambda e=elapsed: status_var.set(
                    "Listening... %.0fs captured." % e
                ))
        except Exception as e:
            root.after(0, lambda: append_output(
                "\nAudio error: %s" % str(e)))
        finally:
            stream.stop_stream()
            stream.close()
            audio_interface.terminate()

        listen_running[0] = False
        root.after(0, lambda: listen_btn.config(
            text="LIVE LISTEN", bg='#00aa44'))

        if len(all_audio) < RATE:
            root.after(0, lambda: set_output(
                "Recording too short. Try again."))
            root.after(0, lambda: status_var.set("Ready."))
            root.after(0, lambda: browse_btn.config(state='normal'))
            return

        root.after(0, lambda: status_var.set(
            "Processing captured audio..."))
        root.after(0, lambda: append_output(
            "\n\nCaptured %.1fs. Running 7-layer pipeline...\n" % (
                len(all_audio) / RATE)))

        audio_array = np.array(all_audio, dtype=np.int16)
        live_wav = os.path.join(
            os.path.expanduser('~'), 'live_capture.wav')
        wavfile.write(live_wav, RATE, audio_array)

        try:
            do_file_decode(live_wav)
        finally:
            root.after(0, lambda: browse_btn.config(state='normal'))
            root.after(0, lambda: listen_btn.config(state='normal'))

    browse_btn = tk.Button(
        btn_frame, text="BROWSE AUDIO FILE", command=on_browse,
        font=('Courier', 12, 'bold'), bg=BTN_FG, fg='white',
        relief='flat', padx=20, pady=8, cursor='hand2'
    )
    browse_btn.pack(side='left', padx=(0, 10))

    listen_btn = tk.Button(
        btn_frame, text="LIVE LISTEN", command=on_listen,
        font=('Courier', 12, 'bold'), bg='#00aa44', fg='white',
        relief='flat', padx=20, pady=8, cursor='hand2'
    )
    listen_btn.pack(side='left', padx=(0, 10))

    def on_save():
        content = output_text.get('1.0', tk.END).strip()
        if not content:
            return
        file_path = filedialog.asksaveasfilename(
            defaultextension='.txt',
            filetypes=[
                ("Text files", "*.txt"), ("All files", "*.*")],
            initialfile='hangman_7layer_output.txt'
        )
        if file_path:
            with open(file_path, 'w', encoding='utf-8') as f:
                f.write(content)
            status_var.set("Saved to: %s" % file_path)

    save_btn = tk.Button(
        btn_frame, text="SAVE OUTPUT", command=on_save,
        font=('Courier', 10, 'bold'), bg=BTN_BG, fg=FG,
        relief='flat', padx=15, pady=8, cursor='hand2'
    )
    save_btn.pack(side='right')

    root.mainloop()


# ============================================================
# CLI
# ============================================================

def main():
    parser = argparse.ArgumentParser(
        description='Hangman - 7-Layer Signal Decryption System',
        formatter_class=argparse.RawDescriptionHelpFormatter,
        epilog=(
            "\nArchitecture:\n"
            "  L1: PHYSICAL      - RF / FSK / Tone extraction\n"
            "  L2: SYMBOLIC      - System Language / Protocol\n"
            "  L3: CRYPTOGRAPHIC - Mirror + Rotation + Alphabet\n"
            "  L4: CONTENT       - Payload classification\n"
            "  L5: BEHAVIORAL    - Machine vs Human signature\n"
            "  L6: FALSE FLAG    - ECL Universal Substrate v1.0\n"
            "  L7: UNIFIED       - All layers stacked\n"
        )
    )

    parser.add_argument(
        'audio_file', nargs='?', help='Path to audio file')
    parser.add_argument(
        '--listen', action='store_true',
        help='Listen from microphone')
    parser.add_argument(
        '--duration', type=int, default=30,
        help='Listen duration (seconds)')
    parser.add_argument(
        '--nogui', action='store_true', help='Force CLI mode')

    args = parser.parse_args()

    if args.listen:
        run_live_listen(args.duration)
    elif args.audio_file:
        if not os.path.exists(args.audio_file):
            print("[ERROR] File not found: %s" % args.audio_file)
            sys.exit(1)
        run_file_decode(args.audio_file)
    else:
        build_gui()


if __name__ == '__main__':
    main()
