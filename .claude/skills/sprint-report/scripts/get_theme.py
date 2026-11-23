"""Fetch the HUST Beamer theme into presentations/_theme/ (shared by every sprint deck).

The theme is not stored in this repository. This script downloads it from
GitHub at a pinned commit and applies the two changes it needs to compile
with a plain `lualatex` run (no shell-escape, older LaTeX kernels).

Usage (from anywhere inside the repository):
    python .claude/skills/sprint-report/scripts/get_theme.py
    python .claude/skills/sprint-report/scripts/get_theme.py --force   # download again
"""
from __future__ import annotations

import argparse
import shutil
import subprocess
import sys
import tempfile
from pathlib import Path

REPO_URL = "https://github.com/k1m1nonawa4869/HUST-Beamer-Theme.git"
BRANCH = "vanetta-fork"
# Pinned so that a change upstream cannot break a deck the night before a talk.
# To move to a newer theme: change the commit, run with --force, rebuild a deck.
COMMIT = "15102a2"

THEME_FILES = (
    "beamerthemeHUST.sty",
    "beamercolorthemeHUST.sty",
    "beamerfontthemeHUST.sty",
    "beamerinnerthemeHUST.sty",
    "beamerouterthemeHUST.sty",
    "hust-core.sty",
    "hust-setup.tex",
)
MARKER = ".theme-commit"

MINTED_BLOCK_START = "\\setminted{"
MINTED_BLOCK_END = "\\renewcommand{\\theFancyVerbLine}"


def repo_root() -> Path:
    out = subprocess.run(
        ["git", "rev-parse", "--path-format=absolute", "--git-common-dir"],
        capture_output=True, text=True, encoding="utf-8", check=True,
    ).stdout.strip()
    # The common dir is <main checkout>/.git, also when called from a worktree,
    # so every worktree shares one presentations/ folder.
    return Path(out).parent


def run(cmd: list[str], cwd: Path) -> None:
    result = subprocess.run(cmd, cwd=cwd, capture_output=True, text=True)
    if result.returncode != 0:
        raise SystemExit(f"Command failed: {' '.join(cmd)}\n{result.stderr.strip()}")


def patch_setup(path: Path) -> None:
    """Remove nicematrix (needs a recent kernel) and minted (needs shell-escape)."""
    lines = path.read_text(encoding="utf-8").splitlines(keepends=True)
    patched: list[str] = []
    skipping = False
    seen = {"nicematrix": False, "minted": False}
    for line in lines:
        stripped = line.strip()
        if stripped == "\\RequirePackage{nicematrix, nicefrac}":
            patched.append("\\RequirePackage{nicefrac} % nicematrix removed: needs a newer LaTeX kernel\n")
            seen["nicematrix"] = True
            continue
        if stripped.startswith("\\RequirePackage") and stripped.endswith("{minted}"):
            patched.append("% minted removed (no shell-escape needed)\n")
            seen["minted"] = True
            continue
        if stripped.startswith(MINTED_BLOCK_START):
            skipping = True
            continue
        if skipping:
            if stripped.startswith(MINTED_BLOCK_END):
                skipping = False
            continue
        patched.append(line)
    missing = [name for name, found in seen.items() if not found]
    if missing or skipping:
        raise SystemExit(
            "hust-setup.tex no longer matches the expected text "
            f"(not found: {', '.join(missing) or 'end of the minted block'}). "
            "The theme changed upstream: check the pinned commit."
        )
    path.write_text("".join(patched), encoding="utf-8")


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("--force", action="store_true", help="download again even if the theme is present")
    args = parser.parse_args()

    target = repo_root() / "presentations" / "_theme"
    marker = target / MARKER
    if marker.exists() and marker.read_text(encoding="utf-8").strip() == COMMIT and not args.force:
        print(f"Theme already present at {target} (commit {COMMIT}).")
        return
    if target.exists() and not marker.exists() and not args.force:
        sys.exit(
            f"ERROR: {target} exists but was not installed by this script (no {MARKER} file). "
            "Move it away, or run again with --force to replace it."
        )

    target.parent.mkdir(parents=True, exist_ok=True)
    # Stage next to the target (same drive), so the final step is a rename, not a copy
    # that can stop halfway.
    staging = target.with_name("_theme.new")
    if staging.exists():
        shutil.rmtree(staging)

    with tempfile.TemporaryDirectory() as tmp:
        clone = Path(tmp) / "theme"
        run(["git", "clone", "--quiet", "--branch", BRANCH, REPO_URL, str(clone)], cwd=Path(tmp))
        run(["git", "checkout", "--quiet", COMMIT], cwd=clone)

        staging.mkdir()
        for name in THEME_FILES:
            shutil.copy2(clone / name, staging / name)
        shutil.copytree(clone / "assets", staging / "assets")
        patch_setup(staging / "hust-setup.tex")
        (staging / MARKER).write_text(COMMIT + "\n", encoding="utf-8")  # last: marks a complete copy

    previous = target.with_name("_theme.old")
    if previous.exists():
        shutil.rmtree(previous)
    if target.exists():
        target.rename(previous)
    staging.rename(target)
    if previous.exists():
        shutil.rmtree(previous)

    print(f"Theme {BRANCH}@{COMMIT} installed at {target}")


if __name__ == "__main__":
    try:
        main()
    except FileNotFoundError:
        sys.exit("ERROR: `git` is not on PATH.")
    except subprocess.CalledProcessError as error:
        sys.exit(f"ERROR: git failed: {error.stderr or error}")
