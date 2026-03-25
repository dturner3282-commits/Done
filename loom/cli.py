"""
Loom CLI – Interactive terminal interface.

Provides a rich, offline chat interface where users can:
  - Send messages through the Loom pipeline
  - Inspect alignment state, feature vectors, baselines
  - Reset sessions
  - View model info

Commands:
  /state     — show current Loom baseline state
  /history   — show session history summary
  /features  — toggle feature vector display
  /drift     — toggle drift signal display
  /meta      — toggle full alignment metadata display
  /model     — show model summary
  /reset     — reset alignment baselines and history
  /help      — show available commands
  /quit      — exit Loom
"""

from __future__ import annotations

import json
import sys
from typing import Optional

from rich.console import Console
from rich.panel import Panel
from rich.table import Table
from rich.text import Text
from rich.columns import Columns
from rich.json import JSON
from rich import box

from loom.config import load_config
from loom.fusion_layer import FusionLayer
from loom.model import ModelManager


console = Console()

BANNER = r"""
[bold cyan]
  _       ___   ___  __  __
 | |     / _ \ / _ \|  \/  |
 | |    | | | | | | | \  / |
 | |    | | | | | | | |\/| |
 | |____| |_| | |_| | |  | |
 |______|\___/ \___/|_|  |_|
[/bold cyan]
[dim]Offline Alignment Engine v0.1.0[/dim]
[dim]Chaperone mode — observes, tracks, signals. Never controls.[/dim]
"""

HELP_TEXT = """
[bold]Commands:[/bold]
  [cyan]/state[/cyan]      Show current Loom baseline state
  [cyan]/history[/cyan]    Show session history summary
  [cyan]/features[/cyan]   Toggle feature vector display
  [cyan]/drift[/cyan]      Toggle drift signal display
  [cyan]/meta[/cyan]       Toggle full alignment metadata
  [cyan]/model[/cyan]      Show model summary
  [cyan]/reset[/cyan]      Reset alignment baselines and history
  [cyan]/export[/cyan]     Export session history to JSON file
  [cyan]/help[/cyan]       Show this help message
  [cyan]/quit[/cyan]       Exit Loom
"""


class LoomCLI:
    """Interactive terminal interface for Loom."""

    def __init__(self, config_path: Optional[str] = None) -> None:
        self.config = load_config(config_path)
        self.fusion = FusionLayer(config=self.config)
        self.model_mgr = ModelManager(self.config)

        # display toggles
        cli_cfg = self.config.get("cli", {})
        self._show_meta = cli_cfg.get("show_metadata", True)
        self._show_drift = cli_cfg.get("show_drift", True)
        self._show_features = cli_cfg.get("show_features", False)

        self._step = 0

    def run(self) -> None:
        """Main REPL loop."""
        console.print(BANNER)
        self._print_model_info()
        console.print(
            "[dim]Type a message to begin. Use /help for commands.[/dim]\n"
        )

        while True:
            try:
                user_input = console.input("[bold green]you>[/bold green] ")
            except (EOFError, KeyboardInterrupt):
                console.print("\n[dim]Goodbye.[/dim]")
                break

            user_input = user_input.strip()
            if not user_input:
                continue

            # handle commands
            if user_input.startswith("/"):
                if self._handle_command(user_input):
                    continue
                # if command not recognised, treat as normal message

            # process through pipeline
            self._step += 1
            result = self.fusion.process(user_input)
            self._display_result(result)

    # ── commands ──────────────────────────────────────────────────────

    def _handle_command(self, cmd: str) -> bool:
        """Handle a /command.  Returns True if handled."""
        cmd_lower = cmd.lower().split()[0]

        if cmd_lower in ("/quit", "/exit", "/q"):
            console.print("[dim]Goodbye.[/dim]")
            sys.exit(0)

        if cmd_lower == "/help":
            console.print(HELP_TEXT)
            return True

        if cmd_lower == "/state":
            self._show_state()
            return True

        if cmd_lower == "/history":
            self._show_history()
            return True

        if cmd_lower == "/features":
            self._show_features = not self._show_features
            status = "ON" if self._show_features else "OFF"
            console.print(f"[dim]Feature vector display: {status}[/dim]")
            return True

        if cmd_lower == "/drift":
            self._show_drift = not self._show_drift
            status = "ON" if self._show_drift else "OFF"
            console.print(f"[dim]Drift signal display: {status}[/dim]")
            return True

        if cmd_lower == "/meta":
            self._show_meta = not self._show_meta
            status = "ON" if self._show_meta else "OFF"
            console.print(f"[dim]Alignment metadata display: {status}[/dim]")
            return True

        if cmd_lower == "/model":
            self._print_model_info()
            return True

        if cmd_lower == "/reset":
            self.fusion.reset()
            self._step = 0
            console.print("[yellow]Session reset. Baselines cleared.[/yellow]")
            return True

        if cmd_lower == "/export":
            self._export_history()
            return True

        return False

    # ── display ───────────────────────────────────────────────────────

    def _display_result(self, result: dict) -> None:
        """Render a pipeline result to the terminal."""
        alignment = result["alignment"]
        score = alignment["alignment_score"]
        aligned = alignment["aligned"]

        # colour the alignment bar
        if score >= 0.8:
            color = "green"
        elif score >= 0.6:
            color = "yellow"
        else:
            color = "red"

        score_pct = round(score * 100)
        bar_len = 20
        filled = round(score * bar_len)
        bar = f"[{color}]{'█' * filled}[/{color}][dim]{'░' * (bar_len - filled)}[/dim]"

        # alignment header
        status = "[bold green]ALIGNED[/bold green]" if aligned else "[bold red]DRIFTED[/bold red]"
        header = f"  {status}  {bar}  {score_pct}%  [dim]step {self._step}[/dim]"
        console.print(header)

        # system response
        console.print(
            Panel(
                result["system_response"],
                title="[bold cyan]loom[/bold cyan]",
                border_style="cyan",
                padding=(0, 1),
            )
        )

        # drift signals
        if self._show_drift and result.get("drift_signals"):
            for sig in result["drift_signals"]:
                console.print(f"  [yellow]⚠ {sig}[/yellow]")

        # feature vector
        if self._show_features:
            fv = result["feature_vector"]
            table = Table(
                title="Feature Vector",
                box=box.SIMPLE,
                show_header=True,
                header_style="bold dim",
            )
            table.add_column("Feature", style="cyan")
            table.add_column("Value")
            for k, v in fv.items():
                table.add_row(k, str(v))
            console.print(table)

        # full metadata
        if self._show_meta:
            per_feature = alignment.get("per_feature", {})
            parts = []
            for feat, ok in per_feature.items():
                symbol = "[green]●[/green]" if ok else "[red]●[/red]"
                parts.append(f"{symbol} {feat}")
            console.print("  " + "  ".join(parts))

        console.print()

    def _show_state(self) -> None:
        """Display current Loom baseline state."""
        state = self.fusion.get_loom_state()
        console.print(
            Panel(
                JSON(json.dumps(state, indent=2, default=str)),
                title="[bold]Loom Baseline State[/bold]",
                border_style="blue",
            )
        )

    def _show_history(self) -> None:
        """Display session history summary."""
        history = self.fusion.get_history()
        if not history:
            console.print("[dim]No history yet.[/dim]")
            return

        table = Table(
            title=f"Session History ({len(history)} steps)",
            box=box.ROUNDED,
            show_header=True,
            header_style="bold",
        )
        table.add_column("#", style="dim", width=4)
        table.add_column("Intent", width=10)
        table.add_column("Topic", width=10)
        table.add_column("Score", width=8)
        table.add_column("Aligned", width=8)
        table.add_column("Drift", width=30)

        for i, entry in enumerate(history, 1):
            fv = entry["feature_vector"]
            al = entry["alignment"]
            score = f"{al['alignment_score'] * 100:.0f}%"
            aligned = "[green]yes[/green]" if al["aligned"] else "[red]no[/red]"
            drift = ", ".join(entry.get("drift_signals", [])) or "-"
            table.add_row(
                str(i),
                fv["intent_type"],
                fv["topic_class"],
                score,
                aligned,
                drift[:50],
            )
        console.print(table)

    def _print_model_info(self) -> None:
        """Display model summary."""
        summary = self.model_mgr.summary()
        info = (
            f"[dim]Model: {summary['parameters_human']} params | "
            f"dim={summary['dim']} | vocab={summary['vocab']} | "
            f"device={summary['device']}[/dim]"
        )
        console.print(info)

    def _export_history(self) -> None:
        """Export session history to a JSON file."""
        history = self.fusion.get_history()
        if not history:
            console.print("[dim]No history to export.[/dim]")
            return
        filename = "loom_session.json"
        with open(filename, "w") as f:
            json.dump(history, f, indent=2, default=str)
        console.print(f"[green]Exported {len(history)} steps to {filename}[/green]")


def main() -> None:
    """Entry point for the `loom` CLI command."""
    import argparse

    parser = argparse.ArgumentParser(
        prog="loom",
        description="LOOM — Offline Alignment Engine",
    )
    parser.add_argument(
        "-c", "--config",
        help="Path to config YAML file",
        default=None,
    )
    parser.add_argument(
        "--version",
        action="version",
        version="loom 0.1.0",
    )
    args = parser.parse_args()

    cli = LoomCLI(config_path=args.config)
    cli.run()


if __name__ == "__main__":
    main()
