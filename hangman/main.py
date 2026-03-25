"""
Hangman APK — Offline 7-Layer Signal Decryption (Kivy)
======================================================
Full offline Android app. Bundles the signal9_decrypt engine
with a Kivy UI. No internet required.
"""

import os
import sys
import tempfile
import threading

from kivy.app import App
from kivy.uix.boxlayout import BoxLayout
from kivy.uix.button import Button
from kivy.uix.label import Label
from kivy.uix.scrollview import ScrollView
from kivy.uix.textinput import TextInput
from kivy.uix.popup import Popup
from kivy.uix.image import Image
from kivy.uix.filechooser import FileChooserListView
from kivy.clock import Clock
from kivy.core.window import Window
from kivy.utils import platform

# Set dark theme
Window.clearcolor = (0.04, 0.04, 0.07, 1)

# Add parent dir to path so we can import signal9_decrypt
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

try:
    from signal9_decrypt import run_7layer_pipeline, convert_to_wav, make_reversed
    ENGINE_OK = True
except ImportError as e:
    ENGINE_OK = False
    ENGINE_ERR = str(e)


class HangmanApp(App):
    """Hangman 7-Layer Signal Decryption — Offline Android App."""

    title = 'Hangman'

    def build(self):
        self.root_layout = BoxLayout(orientation='vertical', padding=10, spacing=8)

        # Header with icon
        header = BoxLayout(size_hint_y=None, height=80, spacing=10)
        icon_path = os.path.join(
            os.path.dirname(os.path.abspath(__file__)),
            '..', 'hangman_icon.png')
        if os.path.exists(icon_path):
            header.add_widget(Image(
                source=icon_path,
                size_hint_x=None, width=70,
                allow_stretch=True))

        title_box = BoxLayout(orientation='vertical')
        title_box.add_widget(Label(
            text='HANGMAN',
            font_size='28sp', bold=True,
            color=(0.91, 0.27, 0.38, 1),
            size_hint_y=None, height=40,
            halign='left', valign='middle'))
        title_box.add_widget(Label(
            text='7-Layer Signal Decryption',
            font_size='14sp',
            color=(0.6, 0.6, 0.6, 1),
            size_hint_y=None, height=25,
            halign='left', valign='middle'))
        for w in title_box.children:
            w.bind(size=w.setter('text_size'))
        header.add_widget(title_box)
        self.root_layout.add_widget(header)

        # File picker button
        self.file_btn = Button(
            text='SELECT AUDIO FILE',
            size_hint_y=None, height=50,
            background_color=(0.91, 0.27, 0.38, 1),
            color=(1, 1, 1, 1),
            bold=True,
            font_size='16sp')
        self.file_btn.bind(on_press=self.open_file_chooser)
        self.root_layout.add_widget(self.file_btn)

        # Status label
        self.status_label = Label(
            text='No file selected',
            size_hint_y=None, height=30,
            font_size='13sp',
            color=(0.5, 0.5, 0.5, 1),
            halign='left', valign='middle')
        self.status_label.bind(size=self.status_label.setter('text_size'))
        self.root_layout.add_widget(self.status_label)

        # Decode button
        self.decode_btn = Button(
            text='DECODE SIGNAL',
            size_hint_y=None, height=55,
            background_color=(0.1, 0.53, 0.44, 1),
            color=(1, 1, 1, 1),
            bold=True,
            font_size='18sp',
            disabled=True)
        self.decode_btn.bind(on_press=self.run_decode)
        self.root_layout.add_widget(self.decode_btn)

        # Output area (scrollable)
        scroll = ScrollView()
        self.output = TextInput(
            text='',
            readonly=True,
            font_size='12sp',
            font_name='RobotoMono',
            background_color=(0.06, 0.06, 0.1, 1),
            foreground_color=(0, 1, 0.53, 1),
            size_hint_y=None,
            multiline=True)
        self.output.bind(minimum_height=self.output.setter('height'))
        scroll.add_widget(self.output)
        self.root_layout.add_widget(scroll)

        # Save button
        self.save_btn = Button(
            text='SAVE REPORT',
            size_hint_y=None, height=45,
            background_color=(0.1, 0.4, 0.7, 1),
            color=(1, 1, 1, 1),
            bold=True,
            disabled=True)
        self.save_btn.bind(on_press=self.save_report)
        self.root_layout.add_widget(self.save_btn)

        if not ENGINE_OK:
            self.output.text = 'ENGINE ERROR: %s' % ENGINE_ERR
            self.status_label.text = 'Engine failed to load'

        self.selected_file = None
        self.report_text = ''

        return self.root_layout

    def open_file_chooser(self, instance):
        """Open a file chooser popup."""
        content = BoxLayout(orientation='vertical')

        # Determine start path
        if platform == 'android':
            from android.storage import primary_external_storage_path
            start_path = primary_external_storage_path()
        else:
            start_path = os.path.expanduser('~')

        chooser = FileChooserListView(
            path=start_path,
            filters=['*.wav', '*.mp3', '*.m4a', '*.ogg', '*.flac',
                     '*.WAV', '*.MP3', '*.M4A', '*.OGG', '*.FLAC'])

        btn_row = BoxLayout(size_hint_y=None, height=45, spacing=5)
        select_btn = Button(
            text='SELECT',
            background_color=(0.1, 0.53, 0.44, 1))
        cancel_btn = Button(
            text='CANCEL',
            background_color=(0.5, 0.2, 0.2, 1))

        btn_row.add_widget(select_btn)
        btn_row.add_widget(cancel_btn)

        content.add_widget(chooser)
        content.add_widget(btn_row)

        popup = Popup(
            title='Select Audio File',
            content=content,
            size_hint=(0.95, 0.9))

        def on_select(inst):
            if chooser.selection:
                self.selected_file = chooser.selection[0]
                fname = os.path.basename(self.selected_file)
                self.status_label.text = 'Selected: %s' % fname
                self.decode_btn.disabled = False
            popup.dismiss()

        select_btn.bind(on_press=on_select)
        cancel_btn.bind(on_press=popup.dismiss)
        popup.open()

    def run_decode(self, instance):
        """Run the 7-layer pipeline in a background thread."""
        if not self.selected_file or not ENGINE_OK:
            return

        self.decode_btn.disabled = True
        self.save_btn.disabled = True
        self.output.text = 'Decoding... please wait.\n'
        self.status_label.text = 'Processing...'

        threading.Thread(target=self._decode_thread, daemon=True).start()

    def _decode_thread(self):
        """Background decode thread."""
        try:
            wav_path = convert_to_wav(self.selected_file)
            rev_path = make_reversed(wav_path)

            fwd_lines, fwd_unified = run_7layer_pipeline(wav_path)
            rev_lines, rev_unified = run_7layer_pipeline(rev_path)

            fwd_score = (fwd_unified.crypto.best_result['score']
                         if fwd_unified.crypto.best_result else 0)
            rev_score = (rev_unified.crypto.best_result['score']
                         if rev_unified.crypto.best_result else 0)

            if fwd_score >= rev_score:
                direction = 'FORWARD'
                best_lines = fwd_lines
            else:
                direction = 'REVERSED'
                best_lines = rev_lines

            out = []
            out.append('#' * 60)
            out.append('#  HANGMAN - 7-LAYER SIGNAL DECRYPTION')
            out.append('#  Source: %s' % os.path.basename(self.selected_file))
            out.append('#  Best Direction: %s' % direction)
            out.append('#' * 60)
            out.append('')

            out.append('=' * 60)
            out.append('  DIRECTION: FORWARD')
            out.append('=' * 60)
            out.append('')
            out.extend(fwd_lines)

            out.append('')
            out.append('=' * 60)
            out.append('  DIRECTION: REVERSED')
            out.append('=' * 60)
            out.append('')
            out.extend(rev_lines)

            self.report_text = '\n'.join(out)
            Clock.schedule_once(lambda dt: self._update_output(self.report_text))

        except Exception as e:
            err = 'ERROR: %s' % str(e)
            Clock.schedule_once(lambda dt: self._update_output(err))

    def _update_output(self, text):
        """Update output on main thread."""
        self.output.text = text
        self.decode_btn.disabled = False
        self.save_btn.disabled = False
        self.status_label.text = 'Decode complete!'

    def save_report(self, instance):
        """Save the report to a file."""
        if not self.report_text:
            return

        if platform == 'android':
            from android.storage import primary_external_storage_path
            save_dir = os.path.join(
                primary_external_storage_path(), 'Download')
        else:
            save_dir = os.path.expanduser('~/Downloads')

        os.makedirs(save_dir, exist_ok=True)

        fname = 'hangman_report_%s.txt' % (
            os.path.basename(self.selected_file or 'unknown').split('.')[0])
        save_path = os.path.join(save_dir, fname)

        with open(save_path, 'w') as f:
            f.write(self.report_text)

        self.status_label.text = 'Saved: %s' % save_path

        popup = Popup(
            title='Report Saved',
            content=Label(text='Saved to:\n%s' % save_path),
            size_hint=(0.8, 0.3))
        popup.open()


if __name__ == '__main__':
    HangmanApp().run()
