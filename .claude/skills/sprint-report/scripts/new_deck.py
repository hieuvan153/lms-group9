"""Start the report deck of a sprint from the template.

Copies .claude/skills/sprint-report/template/ to presentations/sprint-<N>-report/
and marks main.tex as template content. The template is the finished Sprint 1
report: keep its preamble and structure, rewrite every frame with the facts of
sprint <N>, then delete the marker line. build.py refuses to make the PPTX while
the marker is there.

Usage:
    python .claude/skills/sprint-report/scripts/new_deck.py 2
"""
from __future__ import annotations

import argparse
import shutil
import subprocess
import sys
from pathlib import Path

MARKER = "%% TEMPLATE-CONTENT"
MARKER_LINE = (
    f"{MARKER}: everything below is the Sprint 1 report. Rewrite every frame for this sprint, "
    "then delete this line.\n"
)


def main_checkout() -> Path:
    out = subprocess.run(
        ["git", "rev-parse", "--path-format=absolute", "--git-common-dir"],
        capture_output=True, text=True, encoding="utf-8", check=True,
    ).stdout.strip()
    return Path(out).parent


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("sprint", type=int, help="sprint number, for example 2")
    args = parser.parse_args()

    if args.sprint < 0:
        sys.exit("ERROR: the sprint number cannot be negative.")

    template = Path(__file__).resolve().parent.parent / "template"
    target = main_checkout() / "presentations" / f"sprint-{args.sprint}-report"
    if target.exists():
        sys.exit(f"ERROR: {target} already exists. Edit it, or move it away first; nothing was copied.")

    # Copy under a temporary name and add the marker before the folder gets its real
    # name, so a deck can never exist without the marker.
    staging = target.with_name(target.name + ".new")
    if staging.exists():
        shutil.rmtree(staging)
    target.parent.mkdir(parents=True, exist_ok=True)
    shutil.copytree(template, staging)
    main_tex = staging / "main.tex"
    main_tex.write_text(MARKER_LINE + main_tex.read_text(encoding="utf-8"), encoding="utf-8")
    staging.rename(target)
    print(f"Created {target}")
    print("Next: rewrite main.tex and data/burndown.csv, replace the figures, then run build.py.")


if __name__ == "__main__":
    main()
