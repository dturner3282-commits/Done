"""
Hangman HF Spaces Entry Point
==============================
This file is the entry point for Hugging Face Spaces.
It imports and launches the Gradio app from hangman-hf-app.py.
"""

import importlib
import sys
import os

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

# Import the hangman-hf-app module (hyphenated filename requires importlib)
hf_app = importlib.import_module("hangman-hf-app")

app = hf_app.build_app()

if __name__ == "__main__":
    app.launch(
        server_name="0.0.0.0",
        server_port=7860,
        share=False,
    )
