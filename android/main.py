"""
Loom Android App — Kivy-based chat interface.

Loom is the main AI interface. The user talks to Loom like a normal AI chat.
Alignment tools (baselines, history, export, state) are accessible via
a toolbar / action bar at the top.

All processing is local — no internet required.
"""

import json
import os
import sys
from datetime import datetime

# Ensure the loom package is importable
sys.path.insert(0, os.path.join(os.path.dirname(__file__), ".."))

from kivy.app import App
from kivy.clock import Clock
from kivy.core.window import Window
from kivy.metrics import dp
from kivy.properties import (
    BooleanProperty,
    ListProperty,
    NumericProperty,
    ObjectProperty,
    StringProperty,
)
from kivy.uix.boxlayout import BoxLayout
from kivy.uix.button import Button
from kivy.uix.label import Label
from kivy.uix.popup import Popup
from kivy.uix.scrollview import ScrollView
from kivy.uix.textinput import TextInput
from kivy.uix.widget import Widget
from kivy.lang import Builder

from loom.fusion_layer import FusionLayer
from loom.config import load_config

# ── KV Layout ────────────────────────────────────────────────────────

KV = """
#:import dp kivy.metrics.dp

<ChatBubble@BoxLayout>:
    size_hint_y: None
    height: self.minimum_height
    padding: dp(8), dp(4)

<UserBubble@ChatBubble>:
    canvas.before:
        Color:
            rgba: 0.2, 0.5, 0.8, 0.9
        RoundedRectangle:
            pos: self.pos
            size: self.size
            radius: [dp(12)]
    Label:
        id: msg_label
        text: root.text if hasattr(root, 'text') else ''
        size_hint_y: None
        height: self.texture_size[1] + dp(16)
        text_size: self.width - dp(16), None
        halign: 'right'
        valign: 'middle'
        color: 1, 1, 1, 1
        font_size: dp(15)
        markup: True

<LoomBubble@ChatBubble>:
    canvas.before:
        Color:
            rgba: 0.15, 0.15, 0.2, 0.95
        RoundedRectangle:
            pos: self.pos
            size: self.size
            radius: [dp(12)]
    Label:
        id: msg_label
        text: root.text if hasattr(root, 'text') else ''
        size_hint_y: None
        height: self.texture_size[1] + dp(16)
        text_size: self.width - dp(16), None
        halign: 'left'
        valign: 'middle'
        color: 0.7, 0.9, 1.0, 1
        font_size: dp(15)
        markup: True

<AlignmentBadge@BoxLayout>:
    size_hint_y: None
    height: dp(24)
    padding: dp(8), dp(2)
    Label:
        text: root.text if hasattr(root, 'text') else ''
        font_size: dp(11)
        color: 0.5, 0.7, 0.5, 1
        halign: 'left'
        text_size: self.size
        valign: 'middle'

<ToolButton@Button>:
    size_hint: None, None
    size: dp(80), dp(36)
    font_size: dp(12)
    background_color: 0.25, 0.25, 0.35, 1
    color: 0.8, 0.9, 1.0, 1

<LoomScreen>:
    orientation: 'vertical'
    canvas.before:
        Color:
            rgba: 0.08, 0.08, 0.12, 1
        Rectangle:
            pos: self.pos
            size: self.size

    # ── Top toolbar ──
    BoxLayout:
        size_hint_y: None
        height: dp(48)
        padding: dp(6)
        spacing: dp(6)
        canvas.before:
            Color:
                rgba: 0.1, 0.1, 0.15, 1
            Rectangle:
                pos: self.pos
                size: self.size

        Label:
            text: '[b]LOOM[/b]'
            markup: True
            size_hint_x: None
            width: dp(60)
            font_size: dp(18)
            color: 0.4, 0.8, 1.0, 1

        Label:
            id: score_label
            text: 'Alignment: --'
            font_size: dp(13)
            color: 0.6, 0.8, 0.6, 1
            halign: 'center'
            text_size: self.size
            valign: 'middle'

        ToolButton:
            text: 'State'
            on_release: root.show_state()

        ToolButton:
            text: 'History'
            on_release: root.show_history()

        ToolButton:
            text: 'Export'
            on_release: root.export_session()

        ToolButton:
            text: 'Reset'
            on_release: root.reset_session()

    # ── Chat area ──
    ScrollView:
        id: scroll_view
        do_scroll_x: False
        bar_width: dp(4)
        bar_color: 0.4, 0.6, 0.8, 0.5

        BoxLayout:
            id: chat_area
            orientation: 'vertical'
            size_hint_y: None
            height: self.minimum_height
            padding: dp(8)
            spacing: dp(6)

    # ── Input bar ──
    BoxLayout:
        size_hint_y: None
        height: dp(52)
        padding: dp(6)
        spacing: dp(6)
        canvas.before:
            Color:
                rgba: 0.1, 0.1, 0.15, 1
            Rectangle:
                pos: self.pos
                size: self.size

        TextInput:
            id: msg_input
            hint_text: 'Talk to Loom...'
            multiline: False
            size_hint_x: 0.8
            font_size: dp(15)
            background_color: 0.15, 0.15, 0.2, 1
            foreground_color: 1, 1, 1, 1
            hint_text_color: 0.4, 0.4, 0.5, 1
            cursor_color: 0.4, 0.8, 1.0, 1
            padding: dp(12), dp(12)
            on_text_validate: root.send_message()

        Button:
            text: 'Send'
            size_hint_x: 0.2
            font_size: dp(15)
            background_color: 0.2, 0.5, 0.8, 1
            color: 1, 1, 1, 1
            on_release: root.send_message()
"""


class ChatBubble(BoxLayout):
    text = StringProperty("")


class UserBubble(ChatBubble):
    pass


class LoomBubble(ChatBubble):
    pass


class AlignmentBadge(BoxLayout):
    text = StringProperty("")


class ToolButton(Button):
    pass


class LoomScreen(BoxLayout):
    """Main screen — chat interface with Loom as the AI."""

    def __init__(self, **kwargs):
        super().__init__(**kwargs)
        config = load_config()
        self.fusion = FusionLayer(config=config)
        self._show_alignment = True
        # Welcome message
        Clock.schedule_once(self._add_welcome, 0.5)

    def _add_welcome(self, dt):
        welcome = (
            "[b]Loom Alignment Engine[/b]\n\n"
            "I'm Loom -- your alignment chaperone. "
            "Talk to me naturally. I track your behavioral patterns, "
            "baselines, and signal drift without taking control.\n\n"
            "Use the toolbar above for tools:\n"
            "  [b]State[/b] - View current baselines\n"
            "  [b]History[/b] - See message history\n"
            "  [b]Export[/b] - Save session to file\n"
            "  [b]Reset[/b] - Clear all baselines"
        )
        self._add_loom_bubble(welcome)

    def send_message(self):
        """Process user input through the Loom fusion pipeline."""
        text_input = self.ids.msg_input
        message = text_input.text.strip()
        if not message:
            return

        text_input.text = ""

        # Add user bubble
        self._add_user_bubble(message)

        # Process through Loom
        result = self.fusion.process(message)

        # Add Loom response
        response = result["system_response"]
        self._add_loom_bubble(response)

        # Add alignment badge
        if self._show_alignment:
            score = result["alignment"]["alignment_score"]
            score_pct = round(score * 100)
            aligned = result["alignment"]["aligned"]
            status = "ALIGNED" if aligned else "DRIFTED"
            intent = result["feature_vector"]["intent_type"]
            topic = result["feature_vector"]["topic_class"]
            frustration = result["feature_vector"]["frustration_level"]

            badge_text = (
                f"[{status}] Score: {score_pct}% | "
                f"Intent: {intent} | Topic: {topic} | "
                f"Frustration: {round(frustration * 100)}%"
            )
            self._add_alignment_badge(badge_text)

            # Drift signals
            if result["drift_signals"]:
                drift_text = "Drift: " + ", ".join(result["drift_signals"])
                self._add_alignment_badge(drift_text)

        # Update toolbar score
        score = result["alignment"]["alignment_score"]
        score_pct = round(score * 100)
        aligned = result["alignment"]["aligned"]
        color = "66cc66" if aligned else "ff6666"
        self.ids.score_label.text = (
            f"Alignment: [color={color}]{score_pct}%[/color]"
        )
        self.ids.score_label.markup = True

        # Auto-scroll to bottom
        Clock.schedule_once(self._scroll_bottom, 0.1)

    def _add_user_bubble(self, text):
        bubble = UserBubble()
        bubble.text = text
        self.ids.chat_area.add_widget(bubble)

    def _add_loom_bubble(self, text):
        bubble = LoomBubble()
        bubble.text = text
        self.ids.chat_area.add_widget(bubble)

    def _add_alignment_badge(self, text):
        badge = AlignmentBadge()
        badge.text = text
        self.ids.chat_area.add_widget(badge)

    def _scroll_bottom(self, dt):
        sv = self.ids.scroll_view
        sv.scroll_y = 0

    # ── Tool actions ──────────────────────────────────────────────────

    def show_state(self):
        """Show current Loom baseline state."""
        state = self.fusion.get_loom_state()
        text = json.dumps(state, indent=2, default=str)
        self._show_popup("Loom State", text)

    def show_history(self):
        """Show message history with alignment data."""
        history = self.fusion.get_history()
        if not history:
            self._show_popup("History", "No messages yet.")
            return

        lines = []
        for i, entry in enumerate(history, 1):
            fv = entry["feature_vector"]
            al = entry["alignment"]
            lines.append(
                f"#{i}: intent={fv['intent_type']}, "
                f"topic={fv['topic_class']}, "
                f"score={round(al['alignment_score'] * 100)}%, "
                f"aligned={al['aligned']}"
            )
        self._show_popup("History", "\n".join(lines))

    def export_session(self):
        """Export session to a JSON file."""
        history = self.fusion.get_history()
        state = self.fusion.get_loom_state()
        export_data = {
            "exported_at": datetime.now().isoformat(),
            "baseline_state": state,
            "history": history,
        }
        # Save to app storage or sdcard
        try:
            from android.storage import primary_external_storage_path
            base_path = primary_external_storage_path()
        except ImportError:
            base_path = os.path.expanduser("~")

        export_dir = os.path.join(base_path, "Loom")
        os.makedirs(export_dir, exist_ok=True)
        filename = f"loom_session_{datetime.now().strftime('%Y%m%d_%H%M%S')}.json"
        filepath = os.path.join(export_dir, filename)

        with open(filepath, "w") as f:
            json.dump(export_data, f, indent=2, default=str)

        self._show_popup("Exported", f"Session saved to:\n{filepath}")

    def reset_session(self):
        """Reset all Loom baselines and history."""
        self.fusion.reset()
        self.ids.chat_area.clear_widgets()
        self.ids.score_label.text = "Alignment: --"
        self._add_welcome(0)
        self._show_popup("Reset", "All baselines and history cleared.")

    def _show_popup(self, title, text):
        content = BoxLayout(orientation="vertical", padding=dp(10))
        scroll = ScrollView()
        label = Label(
            text=text,
            size_hint_y=None,
            text_size=(dp(350), None),
            font_size=dp(13),
            color=(0.8, 0.9, 1.0, 1),
            halign="left",
            valign="top",
        )
        label.bind(texture_size=label.setter("size"))
        scroll.add_widget(label)
        content.add_widget(scroll)
        close_btn = Button(
            text="Close",
            size_hint_y=None,
            height=dp(40),
            background_color=(0.2, 0.5, 0.8, 1),
        )
        content.add_widget(close_btn)
        popup = Popup(
            title=title,
            content=content,
            size_hint=(0.9, 0.8),
        )
        close_btn.bind(on_release=popup.dismiss)
        popup.open()


class LoomApp(App):
    """Loom — Offline Alignment Engine for Android."""

    title = "Loom"

    def build(self):
        Builder.load_string(KV)
        Window.clearcolor = (0.08, 0.08, 0.12, 1)
        return LoomScreen()

    def on_pause(self):
        """Allow app to pause on Android."""
        return True

    def on_resume(self):
        """Resume from pause."""
        pass


if __name__ == "__main__":
    LoomApp().run()
