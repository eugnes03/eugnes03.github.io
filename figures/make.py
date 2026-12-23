"""Builds every figure.

    python figures/make.py            all figures
    python figures/make.py hermite    just the ones named
    python figures/make.py --png      also a 1200x630 preview image of each (needs cairosvg)
    python figures/make.py --watch    rebuild when a file changes

figures/src/NAME.py  has a function draw() that returns a Figure  -> public/figures/NAME.svg
figures/src/NAME.tex holds a tikzpicture or tikzcd, no preamble   -> public/figures/NAME.svg
figures/preview.html shows them all in light and dark. Files starting with _ are skipped.
"""
from __future__ import annotations

import argparse
import importlib.util
import sys
import time
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
SRC, OUT = HERE / "src", HERE.parent / "public" / "figures"

THEMES = {
    "light": "--sheet:#fdfdfb;--ink:#1c2330;--ink-3:#687080;--rule:#d5dad9;--accent:#2d4f9e;--fig-soft:#7d98d6;--fig-faint:#b4bccb",
    "dark": "--sheet:#1a1f27;--ink:#e3e6eb;--ink-3:#8a93a4;--rule:#2c333e;--accent:#8fa9e6;--fig-soft:#5b78bd;--fig-faint:#5d6779",
}


def build(path: Path, png: bool):
    if path.suffix == ".tex":
        from tikz import tikz_svg

        svg = tikz_svg(path)
    else:
        spec = importlib.util.spec_from_file_location(f"fig_{path.stem}", path)
        module = importlib.util.module_from_spec(spec)
        spec.loader.exec_module(module)
        fig = module.draw()
        svg = fig.svg()
        if png:
            from figkit import png as write_png

            write_png(fig, OUT / f"{path.stem}.png")
    (OUT / f"{path.stem}.svg").write_text(svg, encoding="utf8")
    print(f"  {path.stem:<24}{len(svg.encode()) / 1024:6.1f} KB")


def preview():
    fonts = "../node_modules/katex/dist/katex.min.css"
    cards = "".join(
        f"<h2>{p.stem}</h2><div class=row>"
        + "".join(f'<div class=card style="{css}">{p.read_text(encoding="utf8")}</div>' for css in THEMES.values())
        + "</div>"
        for p in sorted(OUT.glob("*.svg"))
    )
    (HERE / "preview.html").write_text(
        f"""<!doctype html><html lang=en><meta charset=utf-8><title>Figures</title><link rel=stylesheet href="{fonts}">
<style>body{{font:15px system-ui;margin:2rem auto;max-width:1200px;background:#eee}}h2{{font-size:15px;margin:2rem 0 .5rem}}
.row{{display:grid;grid-template-columns:1fr 1fr;gap:12px}}.card{{background:var(--sheet);color:var(--ink);padding:24px}}svg{{display:block;width:100%;height:auto;max-height:460px}}</style>{cards}""",
        encoding="utf8",
    )


def sources(names):
    found = {p.stem: p for p in sorted(SRC.iterdir()) if p.suffix in (".py", ".tex") and not p.name.startswith("_")}
    missing = [n for n in names if n not in found]
    if missing:
        sys.exit(f"No figure called {', '.join(missing)} in figures/src. There are: {', '.join(found)}")
    return [found[n] for n in names] if names else list(found.values())


def run(paths, png) -> bool:
    ok = True
    for p in paths:
        try:
            build(p, png)
        except Exception as e:  # one broken figure should not hide the others
            ok = False
            print(f"  {p.stem:<24}FAILED: {type(e).__name__}: {e}", file=sys.stderr)
    preview()
    return ok


def main():
    ap = argparse.ArgumentParser(description="Build the site's figures.")
    ap.add_argument("names", nargs="*")
    ap.add_argument("--png", action="store_true")
    ap.add_argument("--watch", action="store_true")
    args = ap.parse_args()
    OUT.mkdir(parents=True, exist_ok=True)
    ok = run(sources(args.names), args.png)
    if not args.watch:
        sys.exit(0 if ok else 1)
    print("Watching figures/src. Ctrl+C stops.")
    seen = {p: p.stat().st_mtime for p in sources(args.names)}
    try:
        while True:
            time.sleep(0.5)
            now = {p: p.stat().st_mtime for p in sources(args.names)}
            changed = [p for p in now if now[p] != seen.get(p)]
            if changed:
                run(changed, args.png)
            seen = now
    except KeyboardInterrupt:
        pass


if __name__ == "__main__":
    main()
