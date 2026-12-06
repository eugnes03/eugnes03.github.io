---
title: How to write a Markdown post
date: 2026-12-06
description: A template. Copy this file, rename it, and set draft to false.
tags: [meta]
draft: true
---

Drafts only show while you run `npm run dev`, never on the live site.[^drafts]

[^drafts]: Footnotes like this one appear in the right margin on wide screens, and at the end of the post on narrow ones.

Inline math works like $\E{X^2} = \Var{X} + \E{X}^2$, and display math like

$$
\int_{\R} e^{-x^2/2} \, \mathrm{d}x = \sqrt{2\pi}.
$$

## Sections

Use `##` for sections and `###` for subsections. Posts with three or more get a table of contents in the left margin.

The macros in `src/macros.tex` work here too. For theorems, references and anything else that needs real LaTeX, write a `.tex` post instead.
