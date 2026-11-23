"""Build a sprint report deck: PDF, one PNG per slide, preview sheets and a PPTX.

The PPTX holds one full-slide image per page, so the LaTeX layout is kept
exactly, and the text of every \\speak{...} goes into the speaker notes.

Usage:
    python .claude/skills/sprint-report/scripts/build.py presentations/sprint-2-report
    python .claude/skills/sprint-report/scripts/build.py presentations/sprint-2-report --pdf-only

Needs: lualatex and pdftoppm/pdftotext (MiKTeX or TeX Live), python-pptx, Pillow.
Exit code 1 when the deck does not compile or a slide overflows.
"""
from __future__ import annotations

import argparse
import os
import re
import shutil
import subprocess
import sys
from pathlib import Path

MAX_WORDS_PER_SLIDE = 140         # English words, title and footer included
MIN_PAGES, MAX_PAGES = 20, 25    # whole deck: cover, contents and thank-you slide included
SLIDE_PX_WIDTH = 2560            # sharp on a projector, still a small file
SHEET_COLUMNS, SHEET_ROWS, SHEET_THUMB_WIDTH = 3, 3, 800
OVERFULL_VBOX = re.compile(r"Overfull \\vbox \(([\d.]+)pt too high\)")
OVERFULL_HBOX = re.compile(r"Overfull \\hbox \(([\d.]+)pt too wide\)")
# TeX prints "[<page>" when it ships a page, anywhere on a line, after that page's warnings.
PAGE_MARK = re.compile(r"(?<![\w\\\]])\[(\d+)(?=[\]\s<{])")
HBOX_TOLERANCE_PT = 8.0
TEMPLATE_MARKER = "%% TEMPLATE-CONTENT"   # written by new_deck.py


def fail(message: str) -> None:
    sys.exit(f"ERROR: {message}")


TOOL_SOURCE = {
    "lualatex": "MiKTeX or TeX Live",
    "pdftoppm": "poppler (part of MiKTeX and TeX Live; also `poppler-utils`)",
    "pdftotext": "poppler (part of MiKTeX and TeX Live; also `poppler-utils`)",
}


def need(tool: str) -> str:
    path = shutil.which(tool)
    if not path:
        fail(f"`{tool}` is not on PATH. It comes with {TOOL_SOURCE.get(tool, 'your TeX distribution')}.")
    return path


def compile_pdf(deck: Path, theme: Path) -> None:
    env = dict(os.environ)
    # Trailing separator = "then the default search path".
    env["TEXINPUTS"] = f"{theme}{os.pathsep}{env.get('TEXINPUTS', '')}{os.pathsep}"
    cmd = [need("lualatex"), "-interaction=nonstopmode", "-halt-on-error", "main.tex"]
    # Run 2 resolves the contents slides and page totals; run 3 only if LaTeX still asks for it.
    for run_number in (1, 2, 3):
        result = subprocess.run(
            cmd, cwd=deck, env=env, capture_output=True, text=True, encoding="utf-8", errors="replace"
        )
        if result.returncode != 0:
            tail = "\n".join(result.stdout.splitlines()[-30:])
            fail(f"lualatex run {run_number} failed. End of the output:\n{tail}\nFull log: {deck / 'main.log'}")
        if run_number == 2 and "Rerun to get" not in result.stdout:
            break


def slide_of(log: str, position: int) -> str:
    """Slide a warning belongs to: the first page shipped after it in the log."""
    shipped = PAGE_MARK.search(log, position)
    return shipped.group(1) if shipped else "?"


def check_log(deck: Path) -> list[str]:
    log = (deck / "main.log").read_text(encoding="utf-8", errors="replace")
    problems = [
        f"slide {slide_of(log, m.end())}: content is {m.group(1)}pt taller than the slide"
        for m in OVERFULL_VBOX.finditer(log)
    ]
    problems += [
        f"slide {slide_of(log, m.end())}: a line is {m.group(1)}pt wider than its box"
        for m in OVERFULL_HBOX.finditer(log)
        if float(m.group(1)) > HBOX_TOLERANCE_PT
    ]
    if "Missing character" in log:
        problems.append("a character is missing from the font (see `Missing character` in main.log)")
    return problems


def words_per_slide(deck: Path) -> list[int]:
    result = subprocess.run(
        [need("pdftotext"), "-enc", "UTF-8", "main.pdf", "-"],
        cwd=deck, capture_output=True, text=True, encoding="utf-8", errors="replace", check=True,
    )
    # pdftotext ends every page with a form feed, so the last piece is empty. Keep pages
    # without text (an image-only slide), or every later slide number would shift.
    pages = result.stdout.split("\f")[:-1]
    return [len(page.split()) for page in pages]


def render_pngs(deck: Path) -> list[Path]:
    out = deck / "slides"
    if out.exists():
        shutil.rmtree(out)
    out.mkdir()
    subprocess.run(
        [need("pdftoppm"), "-png", "-scale-to-x", str(SLIDE_PX_WIDTH), "-scale-to-y", "-1", "main.pdf", "slides/slide"],
        cwd=deck, check=True,
    )
    return sorted(out.glob("slide-*.png"))


def contact_sheets(images: list[Path], deck: Path) -> list[Path]:
    """Low-resolution overview pages, made for a quick look at the whole deck."""
    from PIL import Image

    out = deck / "preview"
    if out.exists():
        shutil.rmtree(out)
    out.mkdir()
    per_sheet = SHEET_COLUMNS * SHEET_ROWS
    gap = 8
    sheets: list[Path] = []
    for start in range(0, len(images), per_sheet):
        chunk = images[start:start + per_sheet]
        thumbs = []
        for path in chunk:
            with Image.open(path) as image:
                ratio = SHEET_THUMB_WIDTH / image.width
                thumbs.append(image.convert("RGB").resize((SHEET_THUMB_WIDTH, round(image.height * ratio))))
        width, height = thumbs[0].size
        rows = (len(thumbs) + SHEET_COLUMNS - 1) // SHEET_COLUMNS
        sheet = Image.new("RGB", (SHEET_COLUMNS * (width + gap) + gap, rows * (height + gap) + gap), "#888888")
        for index, thumb in enumerate(thumbs):
            x = gap + (index % SHEET_COLUMNS) * (width + gap)
            y = gap + (index // SHEET_COLUMNS) * (height + gap)
            sheet.paste(thumb, (x, y))
        target = out / f"sheet-{start // per_sheet + 1}.png"
        sheet.save(target)
        sheets.append(target)
    return sheets


def read_notes(deck: Path) -> dict[int, str]:
    notes_file = deck / "main.notes"
    notes: dict[int, str] = {}
    if not notes_file.exists():
        return notes
    for line in notes_file.read_text(encoding="utf-8", errors="replace").splitlines():
        page, separator, text = line.partition("|")
        if separator and page.strip().isdigit():
            cleaned = re.sub(r"\\([%&_#$])", r"\1", text)          # \% -> %
            cleaned = re.sub(r"\\[a-zA-Z]+\s*|[{}]", "", cleaned).replace("~", " ")
            cleaned = re.sub(r"\s+", " ", cleaned.replace("---", "–").replace("--", "–")).strip()
            number = int(page)
            notes[number] = f"{notes[number]} {cleaned}" if number in notes else cleaned
    return notes


def build_pptx(images: list[Path], notes: dict[int, str], target: Path) -> None:
    from pptx import Presentation
    from pptx.util import Emu

    presentation = Presentation()
    presentation.slide_width, presentation.slide_height = Emu(12192000), Emu(6858000)  # 16:9
    blank = presentation.slide_layouts[6]
    for number, image in enumerate(images, start=1):
        slide = presentation.slides.add_slide(blank)
        slide.shapes.add_picture(str(image), 0, 0, width=presentation.slide_width, height=presentation.slide_height)
        if number in notes:
            slide.notes_slide.notes_text_frame.text = notes[number]
    presentation.save(target)


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("deck", type=Path, help="deck folder, for example presentations/sprint-2-report")
    parser.add_argument("--name", help="file name of the PPTX (default: from the folder, e.g. Sprint2_Nhom9_LMS.pptx)")
    parser.add_argument("--pdf-only", action="store_true", help="compile and check only; no images, no PPTX")
    args = parser.parse_args()

    deck = args.deck.resolve()
    if not (deck / "main.tex").exists():
        fail(f"{deck} has no main.tex")
    theme = deck.parent / "_theme"
    if not (theme / "beamerthemeHUST.sty").exists():
        fail(f"theme not found at {theme}. Run get_theme.py first.")
    for tool in ("lualatex", "pdftotext") + (() if args.pdf_only else ("pdftoppm",)):
        need(tool)  # before the slow compile, and before any old output is removed

    compile_pdf(deck, theme)
    problems = check_log(deck)
    counts = words_per_slide(deck)
    crowded = [(page, count) for page, count in enumerate(counts, start=1) if count > MAX_WORDS_PER_SLIDE]

    source = (deck / "main.tex").read_text(encoding="utf-8")
    still_template = TEMPLATE_MARKER in source
    figures = deck / "figures"
    unused = sorted(p.name for p in figures.iterdir() if p.stem not in source) if figures.is_dir() else []

    print(f"main.pdf: {len(counts)} slides")
    if not MIN_PAGES <= len(counts) <= MAX_PAGES:
        print(f"WARNING: the team wants {MIN_PAGES} to {MAX_PAGES} pages in total; this deck has {len(counts)}.")
    if unused:
        print(f"NOTE: figures not used by main.tex (delete them): {', '.join(unused)}")
    if not args.pdf_only:
        images = render_pngs(deck)
        sheets = contact_sheets(images, deck)
        print("Look at every preview sheet before you call the deck done:")
        for sheet in sheets:
            print(f"  {sheet}")
        if not still_template and not problems:
            notes = read_notes(deck)
            match = re.search(r"sprint-(\d+)", deck.name)
            name = args.name or (f"Sprint{match.group(1)}_Nhom9_LMS.pptx" if match else f"{deck.name}.pptx")
            build_pptx(images, notes, deck / name)
            silent = [page for page in range(1, len(images) + 1) if page not in notes]
            print(f"{name}: {len(images)} slides, speaker notes on {len(notes)}")
            if silent:
                print(f"No \\speak on slides: {', '.join(map(str, silent))} (fine for contents slides)")

    for page, count in crowded:
        print(
            f"WARNING: slide {page} has {count} words (limit {MAX_WORDS_PER_SLIDE}). "
            "Only a slide that is one table may stay above the limit; otherwise split it or cut text."
        )
    for problem in problems:
        print(f"OVERFLOW: {problem}")
    if problems:
        fail("content does not fit on the slides listed above. Fix them and build again. No PPTX was written.")
    if still_template:
        fail(
            f"main.tex still has the `{TEMPLATE_MARKER}` line, so it may still hold the Sprint 1 text. "
            "Rewrite every frame, delete that line and build again. No PPTX was written."
        )


if __name__ == "__main__":
    main()
