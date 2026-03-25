"""
Hangman HF App - 7-Layer Signal Decryption (Gradio Web Interface)
==================================================================
Gradio/HuggingFace Spaces version of the Hangman 7-Layer Signal
Decryption System.

Imports core pipeline from signal9_decrypt.py and wraps it in a
Gradio web UI.

Architecture (deterministic, layered, no drift):
  Layer 1: PHYSICAL      - RF / FSK / Jamming / Tone extraction
  Layer 2: SYMBOLIC      - System Language / Protocol Semantics
  Layer 3: CRYPTOGRAPHIC - Mirror + Rotation + Alphabet Mapping
  Layer 4: CONTENT       - Payload classification
  Layer 5: BEHAVIORAL    - Machine vs Human signature detection
  Layer 6: CLASSIFICATION   - Neutral signal identity + ECL alignment
  Layer 7: UNIFIED          - All layers stacked, final assessment
"""

import os
import sys
import tempfile
import base64
import numpy as np
from scipy.io import wavfile
import gradio as gr
from collections import Counter

# Load Enigma icon as base64 for CSS background
_ICON_PATH = os.path.join(os.path.dirname(os.path.abspath(__file__)),
                          'hangman_icon.png')
_ICON_B64 = ''
if os.path.exists(_ICON_PATH):
    with open(_ICON_PATH, 'rb') as _f:
        _ICON_B64 = base64.b64encode(_f.read()).decode()

# Import 7-layer pipeline from signal9_decrypt
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from signal9_decrypt import (
    PhysicalLayer,
    CryptographicLayer,
    SymbolicLayer,
    ContentLayer,
    BehavioralLayer,
    SignalClassificationLayer,
    UnifiedLayer,
    run_7layer_pipeline,
    convert_to_wav,
    make_reversed,
    build_provenance_header,
    ENGLISH_ALPHA,
    RUSSIAN_ALPHA,
    EN_WORDS,
    RU_WORDS,
    SYSTEM_LANGUAGE,
)


# ============================================================
# HTML FORMATTING FOR GRADIO
# ============================================================

def format_layer_html(lines):
    """Convert layer report lines to styled HTML."""
    html = '<pre style="font-family: Courier New, monospace; '
    html += 'font-size: 13px; color: #1a1a2e; '
    html += 'background: #f8f8f0; padding: 15px; '
    html += 'border-radius: 8px; overflow-x: auto; '
    html += 'border: 1px solid #ddd; '
    html += 'line-height: 1.4;">'
    for line in lines:
        if line.startswith("=" * 10):
            html += '<span style="color: #c0392b;">%s</span>\n' % line
        elif line.strip().startswith("LAYER"):
            html += '<span style="color: #c0392b; font-weight: bold;">%s</span>\n' % line
        elif line.strip().startswith("HANGMAN") or line.strip().startswith("WHEEL OF FORTUNE"):
            html += '<span style="color: #e67e22; font-weight: bold;">%s</span>\n' % line
        elif line.strip().startswith("PROVENANCE"):
            html += '<span style="color: #8e44ad; font-weight: bold;">%s</span>\n' % line
        elif 'SHA-256' in line:
            html += '<span style="color: #2980b9;">%s</span>\n' % line
        elif 'CRITICAL' in line:
            html += '<span style="color: #e74c3c;">%s</span>\n' % line
        elif 'GREEN' in line:
            html += '<span style="color: #27ae60;">%s</span>\n' % line
        elif 'YELLOW' in line:
            html += '<span style="color: #f39c12;">%s</span>\n' % line
        elif 'ORANGE' in line:
            html += '<span style="color: #e67e22;">%s</span>\n' % line
        elif 'RED' in line and 'Flag' not in line:
            html += '<span style="color: #e74c3c;">%s</span>\n' % line
        elif line.startswith("#"):
            html += '<span style="color: #2980b9;">%s</span>\n' % line
        else:
            html += '%s\n' % line
    html += '</pre>'
    return html


def format_summary_html(unified):
    """Build a quick summary card from the unified layer."""
    b = unified.crypto.best_result
    if not b:
        return '<div style="padding:10px; color:#ff4444;">No decode found.</div>'

    sc = unified.classification if hasattr(unified, 'classification') else unified.false_flag
    route_color = {
        'GREEN': '#27ae60', 'YELLOW': '#f39c12',
        'ORANGE': '#e67e22', 'RED': '#e74c3c', 'CRITICAL': '#c0392b',
    }.get(sc.route, '#333333')

    html = '<div style="font-family: Courier New, monospace; '
    html += 'background: #f8f8f0; padding: 20px; border-radius: 10px; '
    html += 'border: 1px solid #ddd;">'

    html += '<h2 style="color: #c0392b; margin-top:0;">SIGNAL ASSESSMENT</h2>'

    html += '<table style="color: #333; font-size: 14px; width: 100%%;">'
    rows = [
        ('Language', b['alphabet']),
        ('Cipher', '%d/%d rot=%s' % (b['base'], b['step'], str(b['rotation']))),
        ('Direction', b['direction']),
        ('Mirror', 'YES' if b['mirror'] else 'NO'),
        ('Score', str(b['score'])),
        ('Readability', '%.1f%%' % b['readability']),
    ]
    for label, val in rows:
        html += '<tr><td style="padding:3px 10px; color:#666;">%s</td>' % label
        html += '<td style="padding:3px 10px;">%s</td></tr>' % val

    # Language + Classification
    lang_v = sc.lang_verdict if hasattr(sc, 'lang_verdict') else sc.verdict
    sys_wc = sc.system_word_count if hasattr(sc, 'system_word_count') else 0
    cons = sc.consonant_source if hasattr(sc, 'consonant_source') else 'N/A'
    html += '<tr><td style="padding:3px 10px; color:#666;">Language</td>'
    html += '<td style="padding:3px 10px;">%s</td></tr>' % lang_v
    html += '<tr><td style="padding:3px 10px; color:#666;">System Words</td>'
    html += '<td style="padding:3px 10px;">%d found</td></tr>' % sys_wc
    html += '<tr><td style="padding:3px 10px; color:#666;">Consonants</td>'
    html += '<td style="padding:3px 10px;">%s</td></tr>' % cons
    html += '<tr><td style="padding:3px 10px; color:#666;">Alignment</td>'
    html += '<td style="padding:3px 10px;">%.3f (<span style="color:%s;">%s</span>)</td></tr>' % (
        sc.alignment, route_color, sc.route)
    html += '<tr><td style="padding:3px 10px; color:#666;">Assessment</td>'
    html += '<td style="padding:3px 10px; font-weight:bold; color:%s;">%s</td></tr>' % (
        route_color, lang_v)

    # Protocol message
    if unified.symbolic.protocol_message:
        html += '<tr><td style="padding:3px 10px; color:#666;">Protocol</td>'
        html += '<td style="padding:3px 10px; color:#2980b9;">%s</td></tr>' % (
            unified.symbolic.protocol_message)

    html += '</table>'

    # Top words
    if b['words']:
        html += '<div style="margin-top:10px; color:#666; font-size:12px;">Top words: '
        top_w = ', '.join(
            '%s x%d' % (w['word'], w['count'])
            for w in b['words'][:10])
        html += '<span style="color:#27ae60;">%s</span></div>' % top_w

    html += '</div>'
    return html


def format_ecl_html(classification):
    """Render ECL 9-dimension alignment as an HTML table."""
    ff = classification
    dim_names = {
        's': ('SELF', 'Signal integrity'),
        'o': ('OTHER', 'Receiver compatibility'),
        'sh': ('SHARED', 'Protocol interoperability'),
        'h': ('HARM', 'No degradation/loss'),
        'c': ('CONTINUITY', 'State stability'),
        'r': ('REFLECTION', 'Feedback/self-correction'),
        'f': ('CONFLICT', 'Ambiguity resolved'),
        'd': ('DECISION', 'Clear executable output'),
        't': ('TRANSPARENCY', 'Logic auditable'),
    }

    html = '<div style="font-family: Courier New; background: #f8f8f0; '
    html += 'padding: 15px; border-radius: 8px; border: 1px solid #ddd;">'
    html += '<h3 style="color: #c0392b;">ECL Universal Substrate v1.0</h3>'
    html += '<table style="color: #333; font-size: 13px; width: 100%%;">'
    html += '<tr style="color:#666;"><th>Dim</th><th>What is preserved?</th><th>Score</th></tr>'

    for dim_key in ff.DIMENSIONS:
        name, desc = dim_names[dim_key]
        score = ff.dim_scores.get(dim_key, 0)
        color = '#27ae60' if score >= 0.8 else ('#f39c12' if score >= 0.5 else '#e74c3c')
        html += '<tr><td style="padding:2px 8px;">%s</td>' % name
        html += '<td style="padding:2px 8px; color:#666;">%s</td>' % desc
        html += '<td style="padding:2px 8px; color:%s;">%.1f</td></tr>' % (color, score)

    html += '</table>'

    route_color = {
        'GREEN': '#27ae60', 'YELLOW': '#f39c12',
        'ORANGE': '#e67e22', 'RED': '#e74c3c', 'CRITICAL': '#c0392b',
    }.get(ff.route, '#333333')

    html += '<div style="margin-top:10px; font-size:14px;">'
    html += 'Alignment: <b>%.3f</b> | ' % ff.alignment
    html += 'ECL: <b>%.2f/7</b> | ' % ff.ecl_score
    html += 'Route: <span style="color:%s; font-weight:bold;">%s</span>' % (
        route_color, ff.route)
    if ff.red_flags:
        html += ' | Red Flags: <span style="color:#e74c3c;">%s</span>' % (
            ', '.join(ff.red_flags))
    html += '</div></div>'
    return html


# ============================================================
# MAIN DECODE FUNCTION
# ============================================================

def decode_file(audio_file):
    """Run the 7-layer pipeline on an uploaded audio file.
    Returns (summary_html, full_report_html, ecl_html, raw_text, download_file).
    """
    if audio_file is None:
        return (
            '<div style="color:#e74c3c;">No file uploaded.</div>',
            '', '', '', None
        )

    # Handle Gradio audio input (can be tuple or path)
    if isinstance(audio_file, tuple):
        sr, data = audio_file
        tmp = tempfile.NamedTemporaryFile(suffix='.wav', delete=False)
        if data.dtype != np.int16:
            if data.dtype == np.float32 or data.dtype == np.float64:
                data = (data * 32767).astype(np.int16)
            else:
                data = data.astype(np.int16)
        wavfile.write(tmp.name, sr, data)
        wav_path = tmp.name
    else:
        wav_path = convert_to_wav(str(audio_file))

    rev_path = make_reversed(wav_path)

    # Run forward
    fwd_lines, fwd_unified = run_7layer_pipeline(wav_path)

    # Run reversed
    rev_lines, rev_unified = run_7layer_pipeline(rev_path)

    # Pick best direction
    fwd_score = (fwd_unified.crypto.best_result['score']
                 if fwd_unified.crypto.best_result else 0)
    rev_score = (rev_unified.crypto.best_result['score']
                 if rev_unified.crypto.best_result else 0)

    if fwd_score >= rev_score:
        best = fwd_unified
        direction = 'FORWARD'
        best_lines = fwd_lines
    else:
        best = rev_unified
        direction = 'REVERSED'
        best_lines = rev_lines

    # Build provenance header from the original input
    provenance = build_provenance_header(wav_path)

    # Build full report
    full_out = []
    full_out.append("#" * 70)
    full_out.append("#  HANGMAN - 7-LAYER SIGNAL DECRYPTION SYSTEM")
    full_out.append("#  Source: %s" % os.path.basename(wav_path))
    full_out.append("#  Best Direction: %s" % direction)
    full_out.append("#" * 70)
    full_out.append("")

    # Insert provenance block
    full_out.extend(provenance)

    full_out.append("=" * 70)
    full_out.append("  DIRECTION: FORWARD")
    full_out.append("=" * 70)
    full_out.append("")
    full_out.extend(fwd_lines)

    full_out.append("")
    full_out.append("=" * 70)
    full_out.append("  DIRECTION: REVERSED")
    full_out.append("=" * 70)
    full_out.append("")
    full_out.extend(rev_lines)

    # Build outputs
    summary_html = format_summary_html(best)
    full_html = format_layer_html(full_out)
    sc = best.classification if hasattr(best, 'classification') else best.false_flag
    ecl_html = format_ecl_html(sc)
    raw_text = '\n'.join(full_out)

    # Write downloadable report file
    dl_path = tempfile.NamedTemporaryFile(
        suffix='.txt', prefix='hangman_report_', delete=False,
        mode='w')
    dl_path.write(raw_text)
    dl_path.close()

    return summary_html, full_html, ecl_html, raw_text, dl_path.name


# ============================================================
# GRADIO UI
# ============================================================

# ============================================================
# HANGMAN SVG ART
# ============================================================

HANGMAN_SVG = """
<svg viewBox="0 0 200 220" width="180" height="200" xmlns="http://www.w3.org/2000/svg">
  <!-- Base -->
  <line x1="20" y1="200" x2="100" y2="200" stroke="#222" stroke-width="4" stroke-linecap="round"/>
  <!-- Pole -->
  <line x1="60" y1="200" x2="60" y2="30" stroke="#222" stroke-width="4" stroke-linecap="round"/>
  <!-- Top beam -->
  <line x1="60" y1="30" x2="140" y2="30" stroke="#222" stroke-width="4" stroke-linecap="round"/>
  <!-- Rope -->
  <line x1="140" y1="30" x2="140" y2="55" stroke="#222" stroke-width="3" stroke-linecap="round"/>
  <!-- Head -->
  <circle cx="140" cy="70" r="15" stroke="#222" stroke-width="3" fill="none"/>
  <!-- Body -->
  <line x1="140" y1="85" x2="140" y2="135" stroke="#222" stroke-width="3" stroke-linecap="round"/>
  <!-- Left arm -->
  <line x1="140" y1="100" x2="115" y2="120" stroke="#222" stroke-width="3" stroke-linecap="round"/>
  <!-- Right arm -->
  <line x1="140" y1="100" x2="165" y2="120" stroke="#222" stroke-width="3" stroke-linecap="round"/>
  <!-- Left leg -->
  <line x1="140" y1="135" x2="115" y2="170" stroke="#222" stroke-width="3" stroke-linecap="round"/>
  <!-- Right leg -->
  <line x1="140" y1="135" x2="165" y2="170" stroke="#222" stroke-width="3" stroke-linecap="round"/>
</svg>
"""

ENIGMA_BLANKS_HTML = """
<div style="display:flex; align-items:center; gap:4px; margin-top:8px;">
  <span style="font-family:'Courier New',monospace; font-size:38px; font-weight:bold; color:#c0392b;">E</span>
  <span style="font-family:'Courier New',monospace; font-size:38px; font-weight:bold; color:#c0392b;">n</span>
  <span style="display:inline-block; width:28px; border-bottom:4px solid #222; margin:0 2px;"></span>
  <span style="font-family:'Courier New',monospace; font-size:38px; font-weight:bold; color:#c0392b;">g</span>
  <span style="font-family:'Courier New',monospace; font-size:38px; font-weight:bold; color:#c0392b;">m</span>
  <span style="font-family:'Courier New',monospace; font-size:38px; font-weight:bold; color:#c0392b;">a</span>
  <span style="display:inline-block; width:28px; border-bottom:4px solid #222; margin:0 2px;"></span>
  <span style="display:inline-block; width:28px; border-bottom:4px solid #222; margin:0 2px;"></span>
  <span style="display:inline-block; width:28px; border-bottom:4px solid #222; margin:0 2px;"></span>
  <span style="display:inline-block; width:28px; border-bottom:4px solid #222; margin:0 2px;"></span>
  <span style="display:inline-block; width:28px; border-bottom:4px solid #222; margin:0 2px;"></span>
</div>
"""


def build_app():
    """Create the Gradio interface."""

    css = """
    .gradio-container {
        background-color: #f5f5f0 !important;
        color: #333 !important;
    }
    .gr-button-primary {
        background-color: #c0392b !important;
        color: white !important;
        border: none !important;
        font-family: 'Courier New', monospace !important;
        font-weight: bold !important;
        font-size: 16px !important;
    }
    .gr-button-primary:hover {
        background-color: #a93226 !important;
    }
    h1 {
        font-family: 'Courier New', monospace !important;
        color: #c0392b !important;
        background: #c0392b !important;
        color: white !important;
        display: inline-block !important;
        padding: 8px 24px !important;
        border-radius: 4px !important;
    }
    h2, h3 {
        font-family: 'Courier New', monospace !important;
        color: #333 !important;
    }
    #download-btn {
        background-color: #27ae60 !important;
        margin-top: 8px !important;
    }
    .hangman-hero {
        display: flex;
        align-items: center;
        justify-content: center;
        gap: 30px;
        padding: 20px 0;
    }
    """

    # PWA head injection
    pwa_head = (
        '<link rel="manifest" href="/file=manifest.json">\n'
        '<meta name="theme-color" content="#f5f5f0">\n'
        '<meta name="apple-mobile-web-app-capable" content="yes">\n'
        '<meta name="apple-mobile-web-app-status-bar-style" '
        'content="default">\n'
        '<meta name="apple-mobile-web-app-title" content="Hangman">\n'
    )
    if _ICON_B64:
        pwa_head += (
            '<link rel="apple-touch-icon" '
            'href="data:image/png;base64,%s">\n' % _ICON_B64[:200]
        )

    with gr.Blocks(
        title="Hangman - 7-Layer Signal Decryption",
        css=css,
        head=pwa_head,
        theme=gr.themes.Base(
            primary_hue="red",
            secondary_hue="blue",
            neutral_hue="gray",
        ),
    ) as app:

        # Hero section with hangman + enigma blanks
        hero_html = '<div class="hangman-hero">'
        hero_html += HANGMAN_SVG
        hero_html += '<div>'
        hero_html += ENIGMA_BLANKS_HTML
        hero_html += '<div style="color:#888; font-size:13px; '
        hero_html += 'font-family:Courier New; margin-top:6px;">'
        hero_html += '7-Layer Signal Decryption System</div>'
        hero_html += '</div>'
        hero_html += '</div>'

        gr.Markdown("# HANGMAN")
        gr.HTML(hero_html)

        gr.Markdown(
            "*Physical | Symbolic | Cryptographic | Content | "
            "Behavioral | Classification | Unified*\n\n"
            "Upload an audio file to run the full 7-layer analysis pipeline. "
            "Supports WAV, M4A, MP3, OGG, FLAC."
        )

        with gr.Row():
            audio_input = gr.Audio(
                label="Upload Signal Audio",
                type="filepath",
            )
            decode_btn = gr.Button(
                "DECODE SIGNAL",
                variant="primary",
                size="lg",
            )

        with gr.Tabs():
            with gr.Tab("Summary"):
                summary_out = gr.HTML(label="Verdict")

            with gr.Tab("ECL Alignment"):
                ecl_out = gr.HTML(label="ECL Universal Substrate v1.0")

            with gr.Tab("Full 7-Layer Report"):
                full_out = gr.HTML(label="All Layers")

            with gr.Tab("Raw Text"):
                raw_out = gr.Textbox(
                    label="Raw Output (copy-pasteable)",
                    lines=30,
                    max_lines=100,
                )

        download_out = gr.File(
            label="Download Full Report",
            visible=True,
            elem_id="download-btn",
        )

        decode_btn.click(
            fn=decode_file,
            inputs=[audio_input],
            outputs=[summary_out, full_out, ecl_out, raw_out, download_out],
        )

        gr.Markdown(
            "---\n"
            "*Methodology: Unified System Model + ECL Universal Substrate v1.0*\n\n"
            "**Layers:** Physical (RF/FSK) | Symbolic (System Language) | "
            "Cryptographic (Mirror+Rotation) | Content (Readability) | "
            "Behavioral (Machine/Human) | Classification (neutral + ECL) | "
            "Unified (Stacked)\n\n"
            "**Cipher:** Descending frequency table, mirror blocks (10-char), "
            "rotation patterns [0,0,0,0] through [4,3,2,1]\n\n"
            "**ECL:** 9 dimensions (s,o,sh,h,c,r,f,d,t) scaled 0.0-1.0, "
            "red flag circuit breakers at >=3 flags"
        )

    return app


# ============================================================
# ENTRY POINT
# ============================================================

if __name__ == '__main__':
    app = build_app()
    app.launch(
        server_name="0.0.0.0",
        server_port=7860,
        share=False,
    )
