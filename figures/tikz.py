"""Turns a TikZ picture into an SVG that follows the site's colours.

Black becomes the ink colour and the colour `accent` becomes the accent, in light and dark mode.
Start the file with a comment that says what the picture shows: it becomes the alt text.
Uses latex + dvisvgm (both come with MacTeX), or pdflatex + pdftocairo if dvisvgm is missing.
With dvisvgm, TikZ writes its lines as SVG. Otherwise it writes PostScript, which dvisvgm leaves out
without a word if it can't find Ghostscript: the arrows disappear and their labels pile up.
"""
from __future__ import annotations

import html
import re
import shutil
import subprocess
import tempfile
from pathlib import Path

from figkit import colour

MACROS = Path(__file__).resolve().parent.parent / "src" / "macros.tex"
PREAMBLE = r"""\documentclass[%sborder=2pt]{standalone}
\usepackage{amsmath,amssymb,tikz,tikz-cd}
\usetikzlibrary{arrows.meta,calc,positioning}
\definecolor{accent}{RGB}{45,79,158}
%s
\begin{document}
%s
\end{document}
"""


def _run(cmd, cwd):
    r = subprocess.run(cmd, cwd=cwd, capture_output=True, text=True, errors="replace")
    if r.returncode:
        errors = [l for l in r.stdout.splitlines() if l.startswith("!") or l.startswith("l.")]
        raise RuntimeError(f"{cmd[0]}: " + (" ".join(errors[:3]) or r.stderr.strip()[-300:]))


def tikz_svg(path: Path) -> str:
    source = path.read_text(encoding="utf8")
    alt = re.match(r"\s*%\s*(.+)", source)
    if not alt:
        raise ValueError("start the file with a comment that says what the picture shows")
    with tempfile.TemporaryDirectory() as tmp:
        macros = MACROS.read_text(encoding="utf8") if MACROS.exists() else ""
        macros = macros.replace(r"\newcommand", r"\providecommand")  # LaTeX already has a few of them
        dvisvgm = shutil.which("dvisvgm")
        (Path(tmp) / "f.tex").write_text(PREAMBLE % ("dvisvgm," if dvisvgm else "", macros, source), encoding="utf8")
        tex = ["-interaction=nonstopmode", "-halt-on-error", "f.tex"]
        if dvisvgm:
            _run(["latex", *tex], tmp)
            _run(["dvisvgm", "--no-fonts", "--bbox=papersize", "-o", "f.svg", "f.dvi"], tmp)
        elif shutil.which("pdftocairo"):
            _run(["pdflatex", *tex], tmp)
            _run(["pdftocairo", "-svg", "f.pdf", "f.svg"], tmp)
        else:
            raise RuntimeError("needs dvisvgm (part of MacTeX) or pdftocairo (brew install poppler)")
        svg = (Path(tmp) / "f.svg").read_text(encoding="utf8")
    if re.search(r"\\(arrow|ar|draw)\b", source) and "stroke" not in svg:
        raise RuntimeError("the lines are missing from the drawing")
    return _theme(svg, alt[1].strip(), path.stem)


def _theme(svg: str, alt: str, name: str) -> str:
    svg = svg[svg.index("<svg") :]
    ink, accent = colour("ink"), colour("accent")
    black = r"(?:#000000|#000|black|rgb\(0%, ?0%, ?0%\))"
    blue = r"(?:#2d4f9e|rgb\(17\.6\d*%, ?3[01]\.\d+%, ?6[12]\.\d+%\))"
    for old, new in ((black, ink), (blue, accent)):
        svg = re.sub(rf"((?:fill|stroke)=['\"]){old}(['\"])", rf"\g<1>{new}\2", svg)
        svg = re.sub(rf"((?:fill|stroke): ?){old}", rf"\g<1>{new}", svg)
    # Ids must stay unique once several figures sit on one page.
    svg = re.sub(r"\bid=(['\"])", rf"id=\g<1>{name}-", svg)
    svg = re.sub(r"href=(['\"])#", rf"href=\g<1>#{name}-", svg)
    svg = svg.replace("url(#", f"url(#{name}-")
    size = re.search(r"viewBox=['\"]([^'\"]+)", svg)[1]
    head = (f'<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" viewBox="{size}" '
            f'role="img" aria-label="{html.escape(alt)}" fill="{ink}">')
    return head + svg[svg.index(">") + 1 :]
