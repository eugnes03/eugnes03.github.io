# eugnes03.github.io

Personal site. Astro, Markdown and LaTeX posts, the Organon "Typeset" look.

## How it fits together

Astro reads the files in `src/`, builds every page once, and writes plain HTML to `dist/`. GitHub Pages serves that folder. Nothing runs on a server.

```
src/
  content/            what you write
    posts/            blog posts, .tex or .md
    projects/         one file per portfolio item
    pages/            about.md, cv.md
  content.config.ts   what fields each kind of content has, and how .tex posts are loaded
  lib/
    tex.js            .tex post -> HTML (theorem environments, Pandoc, KaTeX)
    macros.js         reads macros.tex for KaTeX
    svg.js            puts figures into the page as SVG
    posts.ts          getPosts(), tags, headings
  pages/              one file per URL (writing/[slug].astro makes one page per post)
  layouts/Base.astro  the frame around every page
  components/         header, footer, post list, table of contents, search
  scripts/notes.ts    sidenotes, theorem previews and formulas that fit the screen
  styles/             global.css (colours, type, theorems), post.css (sidenotes, previews)
  macros.tex          LaTeX macros for all posts
  site.ts             your name, links, menu, tag spellings
public/               copied as is: PDFs, images, favicon, finished figures
figures/              draws the figures, see below
.github/workflows/    builds and deploys on every push to main
```

How a `.tex` post becomes a page: `content.config.ts` finds the file, `lib/tex.js` turns the LaTeX into HTML with Pandoc and renders the math with KaTeX, and `pages/writing/[slug].astro` puts that HTML into the layout. `.md` posts take the same route, except Astro converts them itself.

## Run it locally

```bash
brew install pandoc   # once, needed for .tex posts
npm install           # once
npm run dev           # http://localhost:4321, reloads as you edit
```

## Write a post

Drop a file into `src/content/posts/`. The file name becomes the URL (`my-post.tex` → `/writing/my-post/`).

**LaTeX** (`.tex`): a YAML header, then ordinary LaTeX.

```latex
---
title: "A title"
date: 2026-12-06
description: "One sentence for the listing."
tags: [probability]
draft: false
figure: hermite     # optional, a name from public/figures, shown on the home page and in lists
---

\section{Introduction}

\begin{theorem}[Name]\label{main}
...
\end{theorem}

\begin{proof}
See Theorem \ref{main}.
\end{proof}
```

Supported: sections, math (via KaTeX), lists, quotes, `\emph`/`\textbf`, `\footnote`, and the environments definition, theorem, lemma, proposition, corollary, conjecture, example, exercise, remark, proof. `\label` inside one of them plus `\ref` gives a numbered link, and hovering that link shows the theorem. No preamble or `\begin{document}`.

Images go in `public/images/` and are referenced as `\includegraphics[width=0.5\textwidth]{images/name.png}`. Diagrams in `public/images/tikz/` (black lines, transparent background) are flipped to light ink in dark mode automatically.

Figures drawn with the toolkit (next section) go straight into the page and follow light and dark mode. With a caption they are numbered, and `\ref` to their label works:

```latex
\begin{figure}
\includegraphics[width=0.8\textwidth]{figures/hermite.svg}
\caption{Degree $n$ crosses zero $n$ times.}\label{fig:hermite}
\end{figure}
```

Small figures go in the right margin with `marginfigure` in place of `figure`. Put it just before the paragraph it belongs to. On narrow screens it moves into the text.

Mistakes that would show on the page (math KaTeX can't read, a `\ref` to nothing, LaTeX that Pandoc drops) stop `npm run build` and print a warning in `npm run dev`.

**Markdown** (`.md`): same header, math with `$...$` and `$$...$$`, footnotes with `[^1]`. See `src/content/posts/markdown-template.md`.

What you get for free on every post: a table of contents at the top of the right margin once there are three or more sections, footnotes shown as sidenotes on wide screens (tap to open on phones), tag pages, the post in the ⌘K search and in the RSS feed.

Tags are lowercase with hyphens (`malliavin-calculus`) and are shown as "Malliavin calculus". Special spellings go in `TAG_LABELS` in `src/site.ts`.

`draft: true` shows a post in `npm run dev` only.

**Macros** for both formats live in `src/macros.tex`.

## Draw a figure

One Python file per figure in `figures/src/`, with a function `draw()`. Needs `numpy`.

```bash
cp figures/src/_template.py figures/src/my-figure.py
python figures/make.py --watch      # rebuilds on save
open figures/preview.html           # every figure, light and dark
```

The result is `public/figures/my-figure.svg`. To show it on the Figures page, add a line to `src/figures.ts`. Commit it with the post: GitHub only runs Node, not Python.

- `figures/figkit.py` draws: `line`, `fill`, `bars`, `dots`, `arrow`, `circle`, `text`, `hline`, `vline`, and `fig.panels(3, ...)` for several plots side by side. `with fig.fade(0.3):` fades several lines as one piece. Colours are roles. Use `accent` for the one thing to look at and `faint` or `muted` for the rest.
- `figures/stochastic.py` simulates: Brownian motion on the line, on SO(3) and on U(n), and the heat kernel on the circle. Pass `np.random.default_rng(seed)` so a figure can be redrawn exactly.
- `figures/src/name.tex` holds a `tikzpicture` or `tikzcd`, for commuting diagrams. Black follows the text colour and `accent` the site's blue. The first line, a comment, is the description for screen readers. Uses `dvisvgm` from MacTeX, Ghostscript is not needed.
- `--png` also writes a 1200 by 630 image (needs `pip install cairosvg`). Link previews don't need it: the build draws them from each post's `figure`, see `src/pages/og/`.
- `python -m pytest figures` checks the simulations against theory.

## Add to the portfolio

One `.md` file per item in `src/content/projects/`:

```yaml
---
title: Name
kind: paper        # or software
summary: One or two sentences.
year: "2026"       # optional
pdf: /files/name.pdf          # optional, put the PDF in public/files/
repo: https://github.com/...  # optional
status: In progress           # optional
order: 5                      # lower comes first
featured: true                # optional, also show it on the home page
---
Optional longer text.
```

## Other pages

- About: `src/content/pages/about.md`
- CV: `src/content/pages/cv.md` (to offer a PDF again, put it at `public/files/cv.pdf` and link it from that page)
- Name, email and links: `src/site.ts`
- Colours and type: `src/styles/global.css`
- Home page: `src/pages/index.astro`. The newest post and its figure lead. A drawing more than 2.2 times as wide as it is tall runs from edge to edge

A new page is a new file in `src/pages/` (e.g. `src/pages/reading.astro` → `/reading/`).

## Everyday workflow

```bash
npm run dev                  # preview while you write
git add . && git commit -m "Post: title" && git push   # publish
```

## Publish

The repo must be named `eugnes03.github.io`. In its GitHub settings, under Pages, set the source to GitHub Actions. Every push to `main` builds and deploys.
