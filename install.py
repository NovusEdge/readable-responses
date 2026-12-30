#!/usr/bin/env python3
"""Install readable-responses for Claude Code.

    ./install.py              register the marketplace from GitHub
    ./install.py --local      register it from this checkout instead
"""

import argparse
import shutil
import subprocess
import sys
from pathlib import Path

REPO = "NovusEdge/readable-responses"
HERE = Path(__file__).resolve().parent


def install_claude(local: bool) -> int:
    if not shutil.which("claude"):
        print("Error: the 'claude' CLI is not on PATH.", file=sys.stderr)
        print("Install Claude Code first: https://claude.com/claude-code", file=sys.stderr)
        return 1

    source = str(HERE) if local else REPO
    print(f"Adding marketplace from {source} ...")
    # `add` fails when the marketplace is already registered. Grepping the list
    # output instead ties the installer to a format that is not a contract.
    added = subprocess.run(
        ["claude", "plugin", "marketplace", "add", source, "--scope", "user"],
        capture_output=True,
    )
    if added.returncode != 0:
        subprocess.run(["claude", "plugin", "marketplace", "update", "readable-responses"], check=True)

    print("Installing plugin ...")
    plugin = "readable-responses@readable-responses"
    subprocess.run(["claude", "plugin", "uninstall", plugin, "--scope", "user"], capture_output=True)
    subprocess.run(["claude", "plugin", "install", plugin, "--scope", "user"], check=True)

    print()
    print("Installed. Restart Claude Code.")
    print()
    print("  /plugin disable readable-responses    turn the plugin off")
    print("  /readable-responses:report            load the report skill")
    if local:
        print()
        print(f"The report check needs its dependencies: run `npm ci` in {HERE}.")
    return 0


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--local", action="store_true", help="install from this checkout")
    args = parser.parse_args()
    return install_claude(args.local)


if __name__ == "__main__":
    sys.exit(main())
