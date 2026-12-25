"""Draw figures for the site: numbers in, one small SVG out.

    from figkit import Figure
    fig = Figure("A parabola", 420, 260)
    ax = fig.axes(x=(-2, 2), y=(-0.5, 4))
    ax.line(x, x**2, "accent")
    ax.text(1.4, 2.4, "y = x^2")

Colours are roles, not values. The site fills them in, so a figure follows light and dark mode:
accent (the one thing to look at), soft (its paler sibling), ink, muted, faint, rule, paper.
"""
from __future__ import annotations

import html
import re
from contextlib import contextmanager
from pathlib import Path

import numpy as np

# role -> (CSS variable on the site, value used outside the site)
ROLES = {
    "accent": ("--accent", "#2d4f9e"),
    "soft": ("--fig-soft", "#7b99d6"),
    "ink": ("--ink", "#1c2330"),
    "muted": ("--ink-3", "#656d7c"),
    "faint": ("--fig-faint", "#b4bccb"),
    "rule": ("--rule", "#d5d9e1"),
    "paper": ("--sheet", "#fcfdff"),
}
MATH_FONT = "KaTeX_Math, 'Latin Modern Math', serif"
TEXT_FONT = "KaTeX_Main, 'CMU Serif', serif"
UI_FONT = "'IBM Plex Sans', system-ui, sans-serif"


def colour(role: str) -> str:
    if role == "none":
        return role
    if role not in ROLES:
        raise ValueError(f"Unknown colour {role!r}. Use one of: {', '.join(ROLES)}")
    var, value = ROLES[role]
    return f"var({var}, {value})"


def _n(v: float) -> str:
    s = f"{v:.1f}"
    return "0" if s in ("-0.0", "0.0") else s.removesuffix(".0")


def _path(pts: np.ndarray) -> str:
    """Path data in tenths of a pixel, written as steps from point to point, which is much shorter."""
    q = np.rint(np.asarray(pts) * 10).astype(int)
    steps = [(a, b) for a, b in np.diff(q, axis=0).tolist() if a or b] or [(0, 0)]
    out = f"M{_n(q[0, 0] / 10)} {_n(q[0, 1] / 10)}l"
    for i, v in enumerate(c for step in steps for c in step):
        s = _n(v / 10).replace("0.", ".", 1) if abs(v) < 10 else _n(v / 10)
        out += s if i == 0 or s[0] == "-" else " " + s
    return out


def simplify(pts: np.ndarray, tol: float = 0.2) -> np.ndarray:
    """Drop points that move the line by less than `tol` pixels (Douglas-Peucker)."""
    if len(pts) < 3:
        return pts
    keep = np.zeros(len(pts), bool)
    keep[[0, -1]] = True
    stack = [(0, len(pts) - 1)]
    while stack:
        a, b = stack.pop()
        if b - a < 2:
            continue
        seg, mid = pts[b] - pts[a], pts[a + 1 : b]
        length = np.hypot(*seg)
        off = mid - pts[a]
        d = np.hypot(*off.T) if length == 0 else np.abs(seg[0] * off[:, 1] - seg[1] * off[:, 0]) / length
        i = int(d.argmax())
        if d[i] > tol:
            k = a + 1 + i
            keep[k] = True
            stack += [(a, k), (k, b)]
    return pts[keep]


# ---- labels -------------------------------------------------------------------------------------

GREEK = dict(
    alpha="α", beta="β", gamma="γ", delta="δ", epsilon="ε", theta="θ", lambda_="λ", mu="μ", nu="ν",
    xi="ξ", pi="π", rho="ρ", sigma="σ", tau="τ", phi="φ", varphi="φ", chi="χ", psi="ψ", omega="ω",
    Gamma="Γ", Delta="Δ", Theta="Θ", Lambda="Λ", Sigma="Σ", Phi="Φ", Psi="Ψ", Omega="Ω",
    infty="∞", to="→", le="≤", ge="≥", ne="≠", cdot="·", times="×", sqrt="√", int="∫", sum="∑",
    circ="∘", partial="∂", dots="…", in_="∈",
)
_TOKEN = re.compile(r"\\([A-Za-z]+) ?|([_^])(\{[^}]*\}|\\[A-Za-z]+|.)|([A-Za-z]+)|(.)", re.S)


def _spans(tex: str) -> list[tuple[str, bool, int]]:
    """'H_{n}(x)' -> [(text, italic, level)], level -1 for subscripts and 1 for superscripts."""
    out = []
    for name, shift, arg, letters, other in _TOKEN.findall(tex):
        if name:
            char = GREEK.get(name) or GREEK.get(name + "_")
            if not char:
                raise ValueError(f"\\{name} is not known to figkit. Draw this label with TikZ instead.")
            out.append((char, char.isalpha() and char.islower(), 0))
        elif shift:
            for text, italic, level in _spans(arg.strip("{}")):
                if level:
                    raise ValueError(f"{tex!r}: one level of sub- or superscripts only.")
                out.append((text, italic, -1 if shift == "_" else 1))
        elif letters:
            out.append((letters, True, 0))
        else:
            out.append((other, False, 0))
    return out


def _label(tex: str, size: float) -> str:
    """tspans for a small maths label. Handles sub- and superscripts and Greek."""
    out, at = "", 0.0
    for text, italic, level in _spans(tex):
        y = {0: 0.0, -1: 0.22 * size, 1: -0.38 * size}[level]
        dy = f' dy="{_n(y - at)}"' if y != at else ""
        small = f' font-size="{_n(size * 0.7)}"' if level else ""
        style = f"font-family: {MATH_FONT}; font-style: italic" if italic else f"font-family: {TEXT_FONT}; font-style: normal"
        out += f'<tspan{dy}{small} style="{style}">{html.escape(text)}</tspan>'
        at = y
    return out


# ---- figure and axes ----------------------------------------------------------------------------


class Figure:
    """A canvas of `width` x `height` units. `alt` says what it shows, for people who can't see it."""

    def __init__(self, alt: str, width: float = 560, height: float = 320):
        if not alt.strip():
            raise ValueError("Give the figure a sentence describing what it shows.")
        self.alt, self.width, self.height = alt, width, height
        self.parts: list[str] = []

    def axes(self, x: tuple, y: tuple, box: tuple | None = None, equal: bool = False) -> "Axes":
        """A plotting area. `box` is (left, top, right, bottom), the whole figure by default.
        `equal` keeps circles round."""
        return Axes(self, x, y, box or (0, 0, self.width, self.height), equal)

    def panels(self, n: int, x: tuple, y: tuple, gap: float = 24, equal: bool = False) -> list["Axes"]:
        """`n` axes side by side, on the same scale."""
        w = (self.width - gap * (n - 1)) / n
        return [self.axes(x, y, (i * (w + gap), 0, i * (w + gap) + w, self.height), equal) for i in range(n)]

    @contextmanager
    def fade(self, opacity: float):
        """Fades everything drawn inside as one piece, so it doesn't get darker where lines cross:

            with fig.fade(0.3):
                ax.line(...)
                ax.line(...)
        """
        self.parts.append(f'<g opacity="{opacity}">')
        yield
        self.parts.append("</g>")

    def svg(self, resolve: bool = False) -> str:
        """`resolve` writes plain colours instead of CSS variables, for use outside the site."""
        out = (
            f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {_n(self.width)} {_n(self.height)}" '
            f'role="img" aria-label="{html.escape(self.alt)}" fill="none" '
            f'stroke-linejoin="round" stroke-linecap="round">\n' + "\n".join(self.parts) + "\n</svg>\n"
        )
        return re.sub(r"var\([^,]+, ([^)]+)\)", r"\1", out) if resolve else out


class Axes:
    def __init__(self, fig: Figure, x: tuple, y: tuple, box: tuple, equal: bool):
        self.fig, self.xlim, self.ylim = fig, x, y
        l, t, r, b = box
        self.sx, self.sy = (r - l) / (x[1] - x[0]), (b - t) / (y[1] - y[0])
        if equal:
            self.sx = self.sy = min(self.sx, self.sy)
        self.ox = (l + r) / 2 - self.sx * (x[0] + x[1]) / 2
        self.oy = (t + b) / 2 + self.sy * (y[0] + y[1]) / 2

    def px(self, x, y) -> np.ndarray:
        """Maths coordinates to pixels. SVG's y axis points down, hence the minus."""
        return np.column_stack(np.broadcast_arrays(self.ox + self.sx * np.asarray(x, float),
                                                   self.oy - self.sy * np.asarray(y, float)))

    def _d(self, x, y, close=False) -> str:
        """Path data. NaN lifts the pen."""
        pts, d = self.px(x, y), ""
        good = np.isfinite(pts).all(axis=1)
        for run in np.split(np.arange(len(pts)), np.flatnonzero(np.diff(good.astype(int))) + 1):
            if len(run) and good[run[0]]:
                p = simplify(pts[run])
                d += _path(p) + ("Z" if close else "")
        return d

    def _add(self, tag: str, attrs: dict, inner: str | None = None):
        a = "".join(f' {k.replace("_", "-")}="{v}"' for k, v in attrs.items() if v is not None)
        self.fig.parts.append(f"<{tag}{a}/>" if inner is None else f"<{tag}{a}>{inner}</{tag}>")

    def line(self, x, y, role="ink", width=1.4, dash=None, opacity=None, close=False):
        """A curve through the points. `dash` is e.g. "5 4"."""
        self._add("path", dict(d=self._d(x, y, close), stroke=colour(role), stroke_width=width,
                               stroke_dasharray=dash, stroke_opacity=opacity))

    def fill(self, x, y, role="accent", opacity=0.14, base=0.0):
        """The area between a curve and the height `base`."""
        x, y = np.asarray(x, float), np.asarray(y, float)
        self._add("path", dict(d=self._d([x[0], *x, x[-1]], [base, *y, base], True), fill=colour(role), fill_opacity=opacity))

    def bars(self, edges, heights, role="faint", opacity=1, gap=1.0):
        """A histogram, from np.histogram(...)."""
        d = ""
        for a, b, h in zip(edges[:-1], edges[1:], heights):
            (x0, y0), (x1, y1) = self.px([a, b], [0, h])
            if abs(y1 - y0) > 0.05:
                d += f"M{_n(x0 + gap / 2)} {_n(y0)}V{_n(y1)}H{_n(x1 - gap / 2)}V{_n(y0)}Z"
        self._add("path", dict(d=d, fill=colour(role), fill_opacity=opacity))

    def hline(self, y=0.0, role="rule", width=1, dash=None):
        self.line(self.xlim, [y, y], role, width, dash)

    def vline(self, x=0.0, role="rule", width=1, dash=None):
        self.line([x, x], self.ylim, role, width, dash)

    def circle(self, x=0.0, y=0.0, r=1.0, role="rule", width=1, fill="none"):
        """A circle with its radius in maths units. Use `equal=True` axes."""
        (cx, cy), = self.px([x], [y])
        self._add("circle", dict(cx=_n(cx), cy=_n(cy), r=_n(r * self.sx), stroke=colour(role), stroke_width=width, fill=colour(fill)))

    def dots(self, x, y, role="accent", r=4, hollow=False):
        """Points, with the radius in pixels."""
        for cx, cy in self.px(np.atleast_1d(x), np.atleast_1d(y)):
            self._add("circle", dict(cx=_n(cx), cy=_n(cy), r=r, fill=colour("paper" if hollow else role),
                                     stroke=colour(role if hollow else "paper"), stroke_width=1.8))

    def arrow(self, start, end, role="ink", width=1.4, dash=None, trim=(0, 0), head=8):
        """An arrow between two points. `trim` leaves that many pixels free at each end."""
        a, b = self.px(*start)[0], self.px(*end)[0]
        u = (b - a) / np.hypot(*(b - a))
        a, b = a + trim[0] * u, b - trim[1] * u
        v = np.array([-u[1], u[0]])
        p, q = b - head * u + 0.5 * head * v, b - head * u - 0.5 * head * v
        self._add("path", dict(d=f"M{_n(a[0])} {_n(a[1])}L{_n(b[0])} {_n(b[1])}", stroke=colour(role), stroke_width=width, stroke_dasharray=dash))
        self._add("path", dict(d=f"M{_n(p[0])} {_n(p[1])}L{_n(b[0])} {_n(b[1])}L{_n(q[0])} {_n(q[1])}", stroke=colour(role), stroke_width=width))

    def text(self, x, y, label, role="ink", size=17, anchor="middle", words=False, dx=0, dy=0):
        """A label centred on the point. Maths by default ("H_{n}", "e^{x}", "\\theta").
        `words=True` sets plain text in the interface font. `dx`, `dy` nudge it in pixels."""
        (px, py), = self.px([x], [y])
        inner = html.escape(label) if words else _label(label, size)
        self._add("text", dict(x=_n(px + dx), y=_n(py + dy + size * 0.33), fill=colour(role), font_size=size, text_anchor=anchor,
                               style=f"font-family: {UI_FONT}" if words else None), inner)


# ---- output -------------------------------------------------------------------------------------


def png(fig: Figure, path: Path, width: int = 1200, height: int = 630, pad: int = 60):
    """A link-preview image (LinkedIn, Slack). Needs `pip install cairosvg`."""
    import cairosvg

    s = min((width - 2 * pad) / fig.width, (height - 2 * pad) / fig.height)
    inner = fig.svg(resolve=True).replace(
        "<svg ", f'<svg x="{(width - s * fig.width) / 2}" y="{(height - s * fig.height) / 2}" width="{s * fig.width}" height="{s * fig.height}" ', 1)
    page = (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {width} {height}">'
            f'<rect width="{width}" height="{height}" fill="{ROLES["paper"][1]}"/>{inner}</svg>')
    cairosvg.svg2png(bytestring=page.encode(), write_to=str(path), output_width=width, output_height=height)
