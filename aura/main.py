"""
Aura — Unified Signal Processing App
======================================
Kivy-based GUI. Offline, self-contained, no internet required.
Drop an audio file -> get a decoded answer with confidence score.
Technical details hidden until you ask for them.

Works on Android (Buildozer APK) and Desktop (Python).

Plugin architecture: new skills can be added as modules in aura/plugins/
"""

import os
import sys
import threading
from datetime import datetime

# Ensure engine is importable from same directory
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from kivy.app import App
from kivy.clock import Clock
from kivy.core.window import Window
from kivy.metrics import dp
from kivy.properties import StringProperty, BooleanProperty, NumericProperty
from kivy.uix.boxlayout import BoxLayout
from kivy.uix.button import Button
from kivy.uix.label import Label
from kivy.uix.popup import Popup
from kivy.uix.scrollview import ScrollView
from kivy.uix.filechooser import FileChooserListView
from kivy.uix.progressbar import ProgressBar
from kivy.uix.widget import Widget
from kivy.lang import Builder

from engine import decode_file, RU_TO_LATIN

# ============================================================
# KV LAYOUT
# ============================================================

KV = """
#:import dp kivy.metrics.dp

<AuraToolButton@Button>:
    size_hint: None, None
    size: dp(80), dp(36)
    font_size: dp(12)
    background_color: 0.15, 0.15, 0.25, 1
    background_normal: ''
    color: 0.6, 0.8, 1.0, 1

<AuraScreen>:
    orientation: 'vertical'
    canvas.before:
        Color:
            rgba: 0.04, 0.04, 0.08, 1
        Rectangle:
            pos: self.pos
            size: self.size

    # ── Top toolbar ──
    BoxLayout:
        size_hint_y: None
        height: dp(56)
        padding: dp(10)
        spacing: dp(8)
        canvas.before:
            Color:
                rgba: 0.06, 0.06, 0.12, 1
            Rectangle:
                pos: self.pos
                size: self.size

        Label:
            text: '[b]AURA[/b]'
            markup: True
            size_hint_x: None
            width: dp(80)
            font_size: dp(22)
            color: 0.4, 0.7, 1.0, 1

        Label:
            id: status_label
            text: 'Ready'
            font_size: dp(13)
            color: 0.5, 0.7, 0.5, 1
            halign: 'center'
            text_size: self.size
            valign: 'middle'

        AuraToolButton:
            text: 'Details'
            on_release: root.toggle_details()

        AuraToolButton:
            text: 'Save'
            on_release: root.save_output()

        AuraToolButton:
            text: 'Reset'
            on_release: root.reset()

    # ── Progress bar (hidden until decode starts) ──
    ProgressBar:
        id: progress_bar
        size_hint_y: None
        height: dp(4)
        max: 100
        value: 0

    # ── Main content area ──
    ScrollView:
        id: main_scroll
        do_scroll_x: False
        bar_width: dp(4)
        bar_color: 0.3, 0.5, 0.8, 0.5

        BoxLayout:
            id: content_area
            orientation: 'vertical'
            size_hint_y: None
            height: self.minimum_height
            padding: dp(16)
            spacing: dp(12)

            # ── Welcome / Instructions ──
            Label:
                id: welcome_label
                text: root.welcome_text
                markup: True
                size_hint_y: None
                height: self.texture_size[1] + dp(20)
                text_size: self.width - dp(32), None
                halign: 'center'
                valign: 'middle'
                color: 0.6, 0.7, 0.8, 1
                font_size: dp(14)

            # ── File picker button ──
            Button:
                id: pick_btn
                text: 'SELECT AUDIO FILE'
                size_hint_y: None
                height: dp(56)
                font_size: dp(16)
                background_color: 0.15, 0.35, 0.7, 1
                background_normal: ''
                color: 1, 1, 1, 1
                bold: True
                on_release: root.open_file_picker()

            # ── Selected file label ──
            Label:
                id: file_label
                text: root.selected_file_display
                size_hint_y: None
                height: dp(30) if root.selected_file_display else 0
                opacity: 1 if root.selected_file_display else 0
                font_size: dp(12)
                color: 0.5, 0.6, 0.7, 1
                halign: 'center'
                text_size: self.size
                valign: 'middle'

            # ── Decode button ──
            Button:
                id: decode_btn
                text: 'DECODE'
                size_hint_y: None
                height: dp(56) if root.selected_file else 0
                opacity: 1 if root.selected_file else 0
                disabled: not bool(root.selected_file) or root.is_decoding
                font_size: dp(18)
                bold: True
                background_color: 0.2, 0.6, 0.3, 1
                background_normal: ''
                color: 1, 1, 1, 1
                on_release: root.start_decode()

            # ── Result card ──
            BoxLayout:
                id: result_card
                orientation: 'vertical'
                size_hint_y: None
                height: self.minimum_height if root.has_result else 0
                opacity: 1 if root.has_result else 0
                padding: dp(16)
                spacing: dp(8)
                canvas.before:
                    Color:
                        rgba: 0.08, 0.1, 0.18, 1
                    RoundedRectangle:
                        pos: self.pos
                        size: self.size
                        radius: [dp(12)]

                Label:
                    text: 'DECODED'
                    size_hint_y: None
                    height: dp(24)
                    font_size: dp(12)
                    color: 0.4, 0.6, 0.4, 1
                    halign: 'center'
                    text_size: self.size
                    valign: 'middle'
                    bold: True

                Label:
                    id: decoded_word_label
                    text: root.decoded_word_display
                    markup: True
                    size_hint_y: None
                    height: self.texture_size[1] + dp(16)
                    text_size: self.width - dp(16), None
                    font_size: dp(28)
                    color: 0.9, 0.95, 1.0, 1
                    halign: 'center'
                    valign: 'middle'
                    bold: True

                Label:
                    id: meaning_label
                    text: root.meaning_display
                    markup: True
                    size_hint_y: None
                    height: self.texture_size[1] + dp(8)
                    text_size: self.width - dp(16), None
                    font_size: dp(18)
                    color: 0.7, 0.8, 0.9, 1
                    halign: 'center'
                    valign: 'middle'

                # ECL Score bar
                BoxLayout:
                    size_hint_y: None
                    height: dp(40)
                    spacing: dp(8)
                    padding: dp(20), 0

                    Label:
                        text: 'ECL'
                        size_hint_x: None
                        width: dp(40)
                        font_size: dp(13)
                        color: 0.5, 0.6, 0.7, 1
                        halign: 'right'
                        text_size: self.size
                        valign: 'middle'

                    ProgressBar:
                        id: ecl_bar
                        max: 7
                        value: root.ecl_score

                    Label:
                        id: ecl_label
                        text: root.ecl_display
                        size_hint_x: None
                        width: dp(70)
                        font_size: dp(14)
                        color: 0.6, 0.8, 0.6, 1
                        halign: 'left'
                        text_size: self.size
                        valign: 'middle'
                        bold: True

                Label:
                    id: confidence_label
                    text: root.confidence_display
                    size_hint_y: None
                    height: dp(24)
                    font_size: dp(13)
                    color: 0.5, 0.7, 0.5, 1
                    halign: 'center'
                    text_size: self.size
                    valign: 'middle'

                Label:
                    id: signal_type_label
                    text: root.signal_type_display
                    size_hint_y: None
                    height: dp(20)
                    font_size: dp(11)
                    color: 0.4, 0.5, 0.6, 1
                    halign: 'center'
                    text_size: self.size
                    valign: 'middle'

            # ── Technical Details (collapsible) ──
            BoxLayout:
                id: details_section
                orientation: 'vertical'
                size_hint_y: None
                height: self.minimum_height if root.show_details else 0
                opacity: 1 if root.show_details else 0

                Label:
                    text: '[b]TECHNICAL REPORT[/b]'
                    markup: True
                    size_hint_y: None
                    height: dp(30)
                    font_size: dp(13)
                    color: 0.5, 0.6, 0.7, 1
                    halign: 'left'
                    text_size: self.size
                    valign: 'middle'

                Label:
                    id: details_label
                    text: root.technical_report
                    size_hint_y: None
                    height: self.texture_size[1] + dp(20)
                    text_size: self.width - dp(16), None
                    font_size: dp(10)
                    color: 0.5, 0.6, 0.5, 1
                    halign: 'left'
                    valign: 'top'
"""


# ============================================================
# SCREEN CLASS
# ============================================================

class AuraScreen(BoxLayout):
    """Main Aura screen — file-in, report-out."""

    # Properties bound to UI
    selected_file = StringProperty('')
    selected_file_display = StringProperty('')
    decoded_word_display = StringProperty('')
    meaning_display = StringProperty('')
    ecl_display = StringProperty('')
    ecl_score = NumericProperty(0)
    confidence_display = StringProperty('')
    signal_type_display = StringProperty('')
    technical_report = StringProperty('')
    has_result = BooleanProperty(False)
    show_details = BooleanProperty(False)
    is_decoding = BooleanProperty(False)

    welcome_text = StringProperty(
        '[b]AURA[/b]\n\n'
        'Signal Processing Engine\n\n'
        'Select an audio file to decode.\n'
        'Aura will analyze the signal structure,\n'
        'map frequencies to letters, and return\n'
        'the most likely decoded message.\n\n'
        'All processing is local. No internet required.'
    )

    def __init__(self, **kwargs):
        super().__init__(**kwargs)
        self._result = None

    def open_file_picker(self):
        """Open a file chooser popup."""
        content = BoxLayout(orientation='vertical', spacing=dp(8))

        # Determine start path
        try:
            from android.storage import primary_external_storage_path
            start_path = primary_external_storage_path()
        except ImportError:
            start_path = os.path.expanduser('~')

        # File chooser
        chooser = FileChooserListView(
            path=start_path,
            filters=['*.wav', '*.m4a', '*.mp3', '*.ogg', '*.flac',
                     '*.WAV', '*.M4A', '*.MP3', '*.OGG', '*.FLAC'],
            size_hint_y=1,
        )

        # Bottom bar with buttons
        btn_bar = BoxLayout(size_hint_y=None, height=dp(48), spacing=dp(8))
        cancel_btn = Button(
            text='Cancel',
            background_color=(0.3, 0.3, 0.4, 1),
            background_normal='',
            color=(1, 1, 1, 1),
        )
        select_btn = Button(
            text='Select',
            background_color=(0.2, 0.5, 0.8, 1),
            background_normal='',
            color=(1, 1, 1, 1),
        )
        btn_bar.add_widget(cancel_btn)
        btn_bar.add_widget(select_btn)

        content.add_widget(chooser)
        content.add_widget(btn_bar)

        popup = Popup(
            title='Select Audio File',
            content=content,
            size_hint=(0.95, 0.9),
        )

        def on_select(instance):
            if chooser.selection:
                self.selected_file = chooser.selection[0]
                self.selected_file_display = os.path.basename(self.selected_file)
                self.ids.status_label.text = 'File selected'
            popup.dismiss()

        def on_cancel(instance):
            popup.dismiss()

        select_btn.bind(on_release=on_select)
        cancel_btn.bind(on_release=on_cancel)
        popup.open()

    def start_decode(self):
        """Start decoding in a background thread."""
        if not self.selected_file or self.is_decoding:
            return

        self.is_decoding = True
        self.has_result = False
        self.show_details = False
        self.ids.status_label.text = 'Decoding...'
        self.ids.status_label.color = (0.8, 0.7, 0.3, 1)

        # Animate progress bar
        self._progress_event = Clock.schedule_interval(self._pulse_progress, 0.05)

        # Run decode in background thread
        thread = threading.Thread(target=self._run_decode, daemon=True)
        thread.start()

    def _pulse_progress(self, dt):
        """Animate the progress bar while decoding."""
        bar = self.ids.progress_bar
        bar.value = (bar.value + 2) % 100

    def _run_decode(self):
        """Background thread: run the decode engine."""
        try:
            result = decode_file(self.selected_file)
            Clock.schedule_once(lambda dt: self._on_decode_complete(result), 0)
        except Exception as e:
            Clock.schedule_once(
                lambda dt: self._on_decode_error(str(e)), 0
            )

    def _on_decode_complete(self, result):
        """Called on main thread when decode finishes."""
        self._stop_progress()
        self._result = result
        self.is_decoding = False
        self.has_result = True

        # Update UI with results
        word = result.get('decoded_word', '')
        meaning = result.get('decoded_meaning', '')
        ecl = result.get('ecl', 0)
        confidence = result.get('confidence', 'LOW')
        signal_type = result.get('signal_type', 'Unknown')
        summary = result.get('summary', '')

        if word:
            latin = ''.join(RU_TO_LATIN.get(ch, ch) for ch in word)
            self.decoded_word_display = '%s  (%s)' % (word, latin)
        else:
            self.decoded_word_display = '---'

        self.meaning_display = '"%s"' % meaning if meaning else 'No word decoded'
        self.ecl_score = ecl
        self.ecl_display = '%.1f / 7' % ecl
        self.confidence_display = 'Confidence: %s' % confidence
        self.signal_type_display = signal_type
        self.technical_report = result.get('technical_report', '')

        # Color the confidence
        if confidence == 'HIGH':
            self.ids.status_label.color = (0.3, 0.8, 0.3, 1)
            self.ids.status_label.text = 'Decode complete — HIGH confidence'
        elif confidence == 'MODERATE':
            self.ids.status_label.color = (0.8, 0.7, 0.3, 1)
            self.ids.status_label.text = 'Decode complete — MODERATE confidence'
        else:
            self.ids.status_label.color = (0.8, 0.4, 0.3, 1)
            self.ids.status_label.text = 'Decode complete — LOW confidence'

    def _on_decode_error(self, error_msg):
        """Called on main thread when decode fails."""
        self._stop_progress()
        self.is_decoding = False
        self.ids.status_label.text = 'Error: %s' % error_msg[:60]
        self.ids.status_label.color = (0.9, 0.3, 0.3, 1)

    def _stop_progress(self):
        """Stop the progress bar animation."""
        if hasattr(self, '_progress_event'):
            self._progress_event.cancel()
        self.ids.progress_bar.value = 0

    def toggle_details(self):
        """Show/hide technical report."""
        if self.has_result:
            self.show_details = not self.show_details

    def save_output(self):
        """Save decode results to a text file."""
        if not self._result:
            self._show_popup('Save', 'No results to save. Decode a file first.')
            return

        # Determine save location
        try:
            from android.storage import primary_external_storage_path
            base_path = os.path.join(primary_external_storage_path(), 'Documents')
        except ImportError:
            base_path = os.path.join(os.path.expanduser('~'), 'Documents')

        os.makedirs(base_path, exist_ok=True)

        timestamp = datetime.now().strftime('%Y%m%d_%H%M%S')
        filename = 'aura_decode_%s.txt' % timestamp
        filepath = os.path.join(base_path, filename)

        # Build output
        lines = []
        lines.append('=' * 60)
        lines.append('AURA DECODE RESULT')
        lines.append('=' * 60)
        lines.append('File:       %s' % self._result.get('file_name', ''))
        lines.append('Word:       %s' % self._result.get('summary', ''))
        lines.append('ECL:        %.1f / 7.0' % self._result.get('ecl', 0))
        lines.append('Confidence: %s' % self._result.get('confidence', ''))
        lines.append('Signal:     %s' % self._result.get('signal_type', ''))
        lines.append('Date:       %s' % datetime.now().isoformat())
        lines.append('=' * 60)
        lines.append('')
        lines.append(self._result.get('technical_report', ''))

        with open(filepath, 'w', encoding='utf-8') as f:
            f.write('\n'.join(lines))

        self._show_popup('Saved', 'Output saved to:\n%s' % filepath)

    def reset(self):
        """Reset everything to initial state."""
        self.selected_file = ''
        self.selected_file_display = ''
        self.decoded_word_display = ''
        self.meaning_display = ''
        self.ecl_display = ''
        self.ecl_score = 0
        self.confidence_display = ''
        self.signal_type_display = ''
        self.technical_report = ''
        self.has_result = False
        self.show_details = False
        self.is_decoding = False
        self._result = None
        self.ids.status_label.text = 'Ready'
        self.ids.status_label.color = (0.5, 0.7, 0.5, 1)
        self.ids.progress_bar.value = 0

    def _show_popup(self, title, text):
        """Show a simple info popup."""
        content = BoxLayout(orientation='vertical', padding=dp(10), spacing=dp(8))
        lbl = Label(
            text=text,
            size_hint_y=1,
            text_size=(dp(300), None),
            font_size=dp(13),
            color=(0.8, 0.9, 1.0, 1),
            halign='center',
            valign='middle',
        )
        close_btn = Button(
            text='OK',
            size_hint_y=None,
            height=dp(44),
            background_color=(0.2, 0.5, 0.8, 1),
            background_normal='',
            color=(1, 1, 1, 1),
        )
        content.add_widget(lbl)
        content.add_widget(close_btn)
        popup = Popup(
            title=title,
            content=content,
            size_hint=(0.8, 0.4),
        )
        close_btn.bind(on_release=popup.dismiss)
        popup.open()


# ============================================================
# APP CLASS
# ============================================================

class AuraApp(App):
    """Aura — Offline Signal Processing Engine."""

    title = 'Aura'

    def build(self):
        Builder.load_string(KV)
        Window.clearcolor = (0.04, 0.04, 0.08, 1)
        return AuraScreen()

    def on_pause(self):
        """Allow app to pause on Android."""
        return True

    def on_resume(self):
        """Resume from pause."""
        pass


# ============================================================
# ENTRY POINT
# ============================================================

if __name__ == '__main__':
    AuraApp().run()
