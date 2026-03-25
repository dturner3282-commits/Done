import numpy as np
from scipy.io import wavfile
from scipy.signal import butter, filtfilt
import threading
import struct

# Morse code dictionary for English
morse_code_dict_english = {
    'A': '.-', 'B': '-...', 'C': '-.-.', 'D': '-..', 'E': '.', 'F': '..-.', 'G': '--.',
    'H': '....', 'I': '..', 'J': '.---', 'K': '-.-', 'L': '.-..', 'M': '--', 'N': '-.',
    'O': '---', 'P': '.--.', 'Q': '--.-', 'R': '.-.', 'S': '...', 'T': '-', 'U': '..-',
    'V': '...-', 'W': '.--', 'X': '-..-', 'Y': '-.--', 'Z': '--..',
    '0': '-----', '1': '.----', '2': '..---', '3': '...--', '4': '....-', '5': '.....',
    '6': '-....', '7': '--...', '8': '---..', '9': '----.', '.': '.-.-.-', ', ': '--..--',
    '?': '..--..', "'": '.----.', '!': '-.-.--', '/': '-..-.', '(': '-.--.', ')': '-.--.-',
    '&': '.-...', ':': '---...', ';': '-.-.-.', '=': '-...-', '+': '.-.-.', '-': '-....-',
    '_': '..--.-', '"': '.-..-.', '$': '...-..-', '@': '.--.-.', ' ': '/'
}

# Morse code dictionary for Russian
morse_code_dict_russian = {
    'А': '.-', 'Б': '-...', 'В': '.--', 'Г': '--.', 'Д': '-..', 'Е': '.',
    'Ж': '...-', 'З': '--..', 'И': '..', 'Й': '.—-', 'К': '-.-', 'Л': '.-..', 'М': '—', 'Н': '-.', 'О': '---', 'П': '.--.',
    'Р': '.-.', 'С': '...', 'Т': '-', 'У': '..-', 'Ф': '..-.—', 'Х': '....', 'Ц': '-.—.',
    'Ч': '---.', 'Ш': '----', 'Щ': '...-', 'Ъ': '--.--',
    'Ы': '-.--', 'Ь': '-.—-', 'Э': '....',
    '0': '-----',
    '1': '.----',
    '2': '..---',
    '3': '...--',
    '4': '....-',
    '5': '.....',
    '6': '-....',
    '7': '--...',
    '8': '---..',
    '9': '----.'
}

# GlyphTone frequency mapping
glyph_tone_mapping = {
    630.0: "🟢",  # Launch process
    455.1: "◧",   # Load weights
    482.6: "◲",   # Async distillation
    580.0: "✅",   # Confirm completion
    # Add more glyph mappings as needed
}

# --- Reverse lookup dictionaries (Morse -> Character) ---
# Built automatically from the user's original dictionaries
morse_to_english = {v: k for k, v in morse_code_dict_english.items()}
morse_to_russian = {v: k for k, v in morse_code_dict_russian.items()}

# --- Frequency analysis settings for live listening ---
SAMPLE_RATE = 44100       # Standard audio sample rate
CHUNK_SIZE = 2048         # Audio buffer chunk size
TONE_THRESHOLD = 500      # Amplitude threshold to detect a tone is present
DOT_DURATION = 0.1        # Expected duration of a dot in seconds
DASH_DURATION = 0.3       # Expected duration of a dash in seconds
SYMBOL_GAP = 0.15         # Gap between dots/dashes within a letter
LETTER_GAP = 0.45         # Gap between letters
WORD_GAP = 1.0            # Gap between words
FREQ_TOLERANCE = 30       # Hz tolerance for frequency matching

# Known signal frequencies to scan for (from glyph_tone_mapping + common Morse tones)
KNOWN_FREQUENCIES = [630.0, 455.1, 482.6, 580.0, 600.0, 700.0, 800.0, 1000.0]


def demodulate_fsk(signal, sample_rate, freq1, freq2):
    # Implement FSK demodulation logic here
    # This is a placeholder function
    return signal


def decode_morse(morse_code):
    decoded_message = ''
    for code in morse_code.split():
        if code in morse_code_dict_english:
            decoded_message += morse_code_dict_english[code]
        elif code in morse_code_dict_russian:
            decoded_message += morse_code_dict_russian[code]
        else:
            decoded_message += '*'
    return decoded_message


def decode_morse_to_text(morse_code, language='english'):
    """Decode Morse code string to readable text.

    Input format: dots and dashes separated by spaces for letters,
    ' / ' (slash with spaces) for word boundaries.
    Example: '.... . .-.. .-.. --- / .-- --- .-. .-.. -..'
    """
    lookup = morse_to_english if language == 'english' else morse_to_russian
    decoded_message = ''
    words = morse_code.strip().split(' / ')
    for word in words:
        letters = word.strip().split()
        for letter_code in letters:
            letter_code = letter_code.strip()
            if not letter_code:
                continue
            if letter_code in lookup:
                decoded_message += lookup[letter_code]
            else:
                decoded_message += '?'
        decoded_message += ' '
    return decoded_message.strip()


def translate_glyphs(glyph_sequence):
    translated_message = ''
    for glyph in glyph_sequence:
        translated_message += glyph
        # Add logic to translate glyphs to meaningful text
    return translated_message


def reconstruct_message(translated_message):
    # Combine and interpret the message
    return translated_message


def load_and_decode_signal(file_path):
    # Load the captured signal
    sample_rate, data = wavfile.read(file_path)

    # Demodulate FSK signal
    demodulated_data = demodulate_fsk(data, sample_rate, 630.0, 455.1)

    # Decode Morse code
    morse_text = decode_morse(demodulated_data)

    # Translate Glyphs
    translated_message = translate_glyphs(morse_text)

    # Reconstruct the final message
    final_message = reconstruct_message(translated_message)
    return final_message


def detect_dominant_frequency(audio_data, sample_rate):
    """Use FFT to find the dominant frequency in an audio chunk."""
    if len(audio_data) == 0:
        return 0.0, 0.0
    windowed = audio_data * np.hanning(len(audio_data))
    fft_data = np.fft.rfft(windowed)
    magnitudes = np.abs(fft_data)
    freqs = np.fft.rfftfreq(len(audio_data), 1.0 / sample_rate)
    peak_idx = np.argmax(magnitudes[1:]) + 1  # skip DC component
    peak_freq = freqs[peak_idx]
    peak_magnitude = magnitudes[peak_idx]
    return peak_freq, peak_magnitude


def detect_frequency_hopping(audio_data, sample_rate, hop_window=512):
    """Scan audio for frequency hopping patterns.

    Splits audio into small windows and tracks how the dominant
    frequency changes over time. Returns list of (time, frequency) pairs.
    """
    hops = []
    num_windows = len(audio_data) // hop_window
    for i in range(num_windows):
        start = i * hop_window
        end = start + hop_window
        chunk = audio_data[start:end]
        freq, mag = detect_dominant_frequency(chunk, sample_rate)
        if mag > TONE_THRESHOLD:
            time_offset = start / sample_rate
            hops.append((time_offset, freq, mag))
    return hops


def match_glyph_frequency(freq):
    """Match a detected frequency to a known glyph tone."""
    for known_freq, glyph in glyph_tone_mapping.items():
        if abs(freq - known_freq) <= FREQ_TOLERANCE:
            return glyph
    return None


def analyze_frequency_hops(hops):
    """Analyze frequency hop patterns to detect hidden signals."""
    if not hops:
        return "No frequency hops detected."
    lines = []
    lines.append(f"Detected {len(hops)} frequency hops:\n")
    prev_freq = None
    hop_count = 0
    unique_freqs = set()
    for time_offset, freq, mag in hops:
        unique_freqs.add(round(freq, 1))
        glyph = match_glyph_frequency(freq)
        glyph_str = f" -> Glyph: {glyph}" if glyph else ""
        if prev_freq is not None and abs(freq - prev_freq) > FREQ_TOLERANCE:
            hop_count += 1
        prev_freq = freq
    lines.append(f"  Unique frequencies: {len(unique_freqs)}")
    lines.append(f"  Frequency hops: {hop_count}")
    lines.append(f"  Frequency range: {min(f for _, f, _ in hops):.1f} Hz - {max(f for _, f, _ in hops):.1f} Hz")
    lines.append(f"\n  Frequencies found:")
    for f in sorted(unique_freqs):
        glyph = match_glyph_frequency(f)
        marker = f"  ** KNOWN GLYPH: {glyph} **" if glyph else ""
        lines.append(f"    {f:.1f} Hz{marker}")
    if hop_count > 5:
        lines.append(f"\n  ** FREQUENCY HOPPING DETECTED ** ({hop_count} hops)")
        lines.append("  Signal may be using spread-spectrum or hop pattern to hide data.")
    return "\n".join(lines)


# ============================================================
# Live Microphone Listening (uses PyAudio if available)
# ============================================================

class LiveMorseDecoder:
    """Listens to microphone audio and decodes Morse code tones in real-time."""

    def __init__(self, callback=None, freq_callback=None):
        self.running = False
        self.callback = callback          # called with decoded text updates
        self.freq_callback = freq_callback  # called with frequency analysis
        self.morse_buffer = ''
        self.decoded_text = ''
        self.tone_on = False
        self.tone_start = 0.0
        self.silence_start = 0.0
        self.current_time = 0.0
        self.stream = None
        self.pa = None

    def start(self):
        """Start listening on the microphone in a background thread."""
        try:
            import pyaudio
        except ImportError:
            if self.callback:
                self.callback(
                    "[ERROR] PyAudio not installed.\n"
                    "Install it with: pip install pyaudio\n"
                    "(On Linux you may also need: sudo apt-get install portaudio19-dev)\n\n"
                    "You can still paste Morse code manually below."
                )
            return
        self.running = True
        self.pa = pyaudio.PyAudio()
        self.stream = self.pa.open(
            format=pyaudio.paInt16,
            channels=1,
            rate=SAMPLE_RATE,
            input=True,
            frames_per_buffer=CHUNK_SIZE
        )
        thread = threading.Thread(target=self._listen_loop, daemon=True)
        thread.start()

    def stop(self):
        """Stop listening."""
        self.running = False
        if self.stream:
            self.stream.stop_stream()
            self.stream.close()
            self.stream = None
        if self.pa:
            self.pa.terminate()
            self.pa = None

    def _listen_loop(self):
        """Main listening loop — reads audio chunks and processes them."""
        while self.running:
            try:
                raw_data = self.stream.read(CHUNK_SIZE, exception_on_overflow=False)
                audio_data = np.array(
                    struct.unpack(f'{CHUNK_SIZE}h', raw_data),
                    dtype=np.float64
                )
                self._process_chunk(audio_data)
            except Exception as e:
                if self.running and self.callback:
                    self.callback(f"[Audio Error] {e}")
                break

    def _process_chunk(self, audio_data):
        """Process a single audio chunk — detect tones and build Morse symbols."""
        chunk_duration = CHUNK_SIZE / SAMPLE_RATE
        freq, magnitude = detect_dominant_frequency(audio_data, SAMPLE_RATE)

        # Report frequency info
        if self.freq_callback and magnitude > TONE_THRESHOLD * 0.5:
            glyph = match_glyph_frequency(freq)
            self.freq_callback(freq, magnitude, glyph)

        if magnitude > TONE_THRESHOLD:
            # Tone is ON
            if not self.tone_on:
                # Tone just started
                silence_duration = self.current_time - self.silence_start
                if self.morse_buffer and silence_duration > WORD_GAP:
                    # Word gap — decode what we have and add space
                    self._decode_current_letter()
                    self.decoded_text += ' '
                    if self.callback:
                        self.callback(self.decoded_text)
                elif self.morse_buffer and silence_duration > LETTER_GAP:
                    # Letter gap — decode current letter
                    self._decode_current_letter()
                self.tone_on = True
                self.tone_start = self.current_time
        else:
            # Tone is OFF
            if self.tone_on:
                # Tone just ended — determine dot or dash
                tone_duration = self.current_time - self.tone_start
                if tone_duration >= DASH_DURATION * 0.6:
                    self.morse_buffer += '-'
                elif tone_duration >= DOT_DURATION * 0.3:
                    self.morse_buffer += '.'
                self.tone_on = False
                self.silence_start = self.current_time

        self.current_time += chunk_duration

        # Check for trailing silence to decode last letter
        if not self.tone_on and self.morse_buffer:
            silence_duration = self.current_time - self.silence_start
            if silence_duration > LETTER_GAP:
                self._decode_current_letter()

    def _decode_current_letter(self):
        """Decode the current Morse buffer into a character."""
        if not self.morse_buffer:
            return
        code = self.morse_buffer
        if code in morse_to_english:
            self.decoded_text += morse_to_english[code]
        elif code in morse_to_russian:
            self.decoded_text += morse_to_russian[code]
        else:
            self.decoded_text += '?'
        self.morse_buffer = ''
        if self.callback:
            self.callback(self.decoded_text)


# ============================================================
# GUI Application
# ============================================================

def build_app():
    """Build and run the full Signal 9 Decryption Toolkit GUI."""
    import tkinter as tk
    from tkinter import filedialog

    live_decoder = LiveMorseDecoder()

    root = tk.Tk()
    root.title("Signal 9 Decryption Toolkit")
    root.geometry("800x700")
    root.configure(bg='#1a1a2e')

    # --- Style constants ---
    BG = '#1a1a2e'
    FG = '#e0e0e0'
    ACCENT = '#0f3460'
    BTN_BG = '#16213e'
    BTN_FG = '#e94560'
    ENTRY_BG = '#0f3460'
    ENTRY_FG = '#e0e0e0'

    # --- Title ---
    title_label = tk.Label(
        root, text="Signal 9 Decryption Toolkit",
        font=('Courier', 18, 'bold'), bg=BG, fg=BTN_FG
    )
    title_label.pack(pady=(15, 5))

    subtitle = tk.Label(
        root, text="Morse Decoder | Frequency Analyzer | Live Signal Listener",
        font=('Courier', 10), bg=BG, fg=FG
    )
    subtitle.pack(pady=(0, 10))

    # ============ SECTION 1: Manual Morse Input ============
    section1 = tk.LabelFrame(
        root, text=" Paste Morse Code ", font=('Courier', 11, 'bold'),
        bg=BG, fg=FG, padx=10, pady=10
    )
    section1.pack(fill='x', padx=15, pady=5)

    help_text = tk.Label(
        section1,
        text="Format: dots(.) and dashes(-) separated by spaces. Use / for word breaks.\n"
             "Example: .... . .-.. .-.. --- / .-- --- .-. .-.. -..",
        font=('Courier', 9), bg=BG, fg='#888888', justify='left'
    )
    help_text.pack(anchor='w')

    morse_input = tk.Text(
        section1, height=3, font=('Courier', 12),
        bg=ENTRY_BG, fg=ENTRY_FG, insertbackground=FG, relief='flat'
    )
    morse_input.pack(fill='x', pady=(5, 5))

    lang_frame = tk.Frame(section1, bg=BG)
    lang_frame.pack(fill='x')

    lang_var = tk.StringVar(value='english')
    tk.Radiobutton(
        lang_frame, text="English", variable=lang_var, value='english',
        bg=BG, fg=FG, selectcolor=ACCENT, font=('Courier', 10)
    ).pack(side='left')
    tk.Radiobutton(
        lang_frame, text="Russian", variable=lang_var, value='russian',
        bg=BG, fg=FG, selectcolor=ACCENT, font=('Courier', 10)
    ).pack(side='left', padx=10)

    def on_decode_click():
        morse_text = morse_input.get("1.0", tk.END).strip()
        if not morse_text:
            decode_output.config(state='normal')
            decode_output.delete("1.0", tk.END)
            decode_output.insert(tk.END, "Please enter Morse code above.")
            decode_output.config(state='disabled')
            return
        result = decode_morse_to_text(morse_text, language=lang_var.get())
        decode_output.config(state='normal')
        decode_output.delete("1.0", tk.END)
        decode_output.insert(tk.END, result)
        decode_output.config(state='disabled')

    decode_btn = tk.Button(
        lang_frame, text="DECODE", command=on_decode_click,
        font=('Courier', 11, 'bold'), bg=BTN_FG, fg='white',
        relief='flat', padx=20
    )
    decode_btn.pack(side='right')

    decode_output = tk.Text(
        section1, height=2, font=('Courier', 12),
        bg='#0a0a1a', fg='#00ff88', relief='flat', state='disabled'
    )
    decode_output.pack(fill='x', pady=(5, 0))

    # ============ SECTION 2: Live Microphone Listener ============
    section2 = tk.LabelFrame(
        root, text=" Live Signal Listener ", font=('Courier', 11, 'bold'),
        bg=BG, fg=FG, padx=10, pady=10
    )
    section2.pack(fill='x', padx=15, pady=5)

    live_status = tk.Label(
        section2, text="Status: IDLE",
        font=('Courier', 10), bg=BG, fg='#888888'
    )
    live_status.pack(anchor='w')

    freq_display = tk.Label(
        section2, text="Frequency: -- Hz | Magnitude: -- | Glyph: --",
        font=('Courier', 10), bg=BG, fg='#4488ff'
    )
    freq_display.pack(anchor='w')

    live_output = tk.Text(
        section2, height=4, font=('Courier', 12),
        bg='#0a0a1a', fg='#00ff88', relief='flat', state='disabled'
    )
    live_output.pack(fill='x', pady=(5, 5))

    def update_live_text(text):
        """Callback from LiveMorseDecoder to update the live output."""
        def _update():
            live_output.config(state='normal')
            live_output.delete("1.0", tk.END)
            live_output.insert(tk.END, text)
            live_output.config(state='disabled')
        root.after(0, _update)

    def update_freq_display(freq, mag, glyph):
        """Callback to show current frequency info."""
        def _update():
            glyph_str = glyph if glyph else "--"
            freq_display.config(
                text=f"Frequency: {freq:.1f} Hz | Magnitude: {mag:.0f} | Glyph: {glyph_str}"
            )
        root.after(0, _update)

    live_decoder.callback = update_live_text
    live_decoder.freq_callback = update_freq_display

    def on_start_listening():
        live_status.config(text="Status: LISTENING...", fg='#00ff88')
        start_btn.config(state='disabled')
        stop_btn.config(state='normal')
        live_decoder.start()

    def on_stop_listening():
        live_decoder.stop()
        live_status.config(text="Status: STOPPED", fg='#ff4444')
        start_btn.config(state='normal')
        stop_btn.config(state='disabled')

    btn_frame = tk.Frame(section2, bg=BG)
    btn_frame.pack(fill='x')

    start_btn = tk.Button(
        btn_frame, text="START LISTENING", command=on_start_listening,
        font=('Courier', 11, 'bold'), bg='#00aa44', fg='white',
        relief='flat', padx=15
    )
    start_btn.pack(side='left')

    stop_btn = tk.Button(
        btn_frame, text="STOP", command=on_stop_listening,
        font=('Courier', 11, 'bold'), bg='#cc2244', fg='white',
        relief='flat', padx=15, state='disabled'
    )
    stop_btn.pack(side='left', padx=10)

    clear_btn = tk.Button(
        btn_frame, text="CLEAR", command=lambda: (
            live_output.config(state='normal'),
            live_output.delete("1.0", tk.END),
            live_output.config(state='disabled'),
            setattr(live_decoder, 'decoded_text', ''),
            setattr(live_decoder, 'morse_buffer', '')
        ),
        font=('Courier', 10), bg=BTN_BG, fg=FG, relief='flat', padx=10
    )
    clear_btn.pack(side='right')

    # ============ SECTION 3: Signal File Analysis ============
    section3 = tk.LabelFrame(
        root, text=" Signal File Analysis ", font=('Courier', 11, 'bold'),
        bg=BG, fg=FG, padx=10, pady=10
    )
    section3.pack(fill='x', padx=15, pady=5)

    file_output = tk.Text(
        section3, height=5, font=('Courier', 11),
        bg='#0a0a1a', fg='#ffaa00', relief='flat', state='disabled'
    )
    file_output.pack(fill='x', pady=(0, 5))

    def browse_file():
        file_path = filedialog.askopenfilename(
            filetypes=[("WAV files", "*.wav"), ("All files", "*.*")]
        )
        if not file_path:
            return
        try:
            sample_rate, data = wavfile.read(file_path)
            # If stereo, take first channel
            if len(data.shape) > 1:
                data = data[:, 0]
            audio = data.astype(np.float64)

            # Run frequency hop analysis
            hops = detect_frequency_hopping(audio, sample_rate)
            analysis = analyze_frequency_hops(hops)

            # Also try FSK demodulation and Morse decode
            demodulated = demodulate_fsk(audio, sample_rate, 630.0, 455.1)

            file_output.config(state='normal')
            file_output.delete("1.0", tk.END)
            file_output.insert(tk.END, f"File: {file_path}\n")
            file_output.insert(tk.END, f"Sample Rate: {sample_rate} Hz | Duration: {len(data)/sample_rate:.2f}s\n\n")
            file_output.insert(tk.END, analysis)
            file_output.config(state='disabled')
        except Exception as e:
            file_output.config(state='normal')
            file_output.delete("1.0", tk.END)
            file_output.insert(tk.END, f"Error loading file: {e}")
            file_output.config(state='disabled')

    browse_button = tk.Button(
        section3, text="BROWSE SIGNAL FILE", command=browse_file,
        font=('Courier', 11, 'bold'), bg=BTN_BG, fg=BTN_FG,
        relief='flat', padx=15
    )
    browse_button.pack(anchor='w')

    # --- Cleanup on close ---
    def on_close():
        live_decoder.stop()
        root.destroy()

    root.protocol("WM_DELETE_WINDOW", on_close)

    # Run the application
    root.mainloop()


# ============================================================
# Entry point
# ============================================================
if __name__ == '__main__':
    build_app()
