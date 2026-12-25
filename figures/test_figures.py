"""python -m pytest figures      The simulations against what the theory says, and the drawing code."""
import re
import shutil
import sys
from pathlib import Path

import numpy as np
import pytest

sys.path.insert(0, str(Path(__file__).parent))
from figkit import Figure, _label, _path, simplify
from stochastic import brownian, circle_kernel, rotations, unitary_angles
from tikz import tikz_svg


def test_brownian_variance():
    _, W = brownian(np.random.default_rng(0), T=2.0, steps=50, paths=20000)
    assert W[:, -1].var() == pytest.approx(2.0, rel=0.05)


def test_rotations_stay_in_so3_and_forget_their_start():
    g = rotations(np.random.default_rng(0), T=1.0, steps=500)[-1]
    assert np.allclose(g.T @ g, np.eye(3)) and np.linalg.det(g) == pytest.approx(1)
    # E[g_t] = exp(-t) I: half the Casimir of the vector representation is 1.
    rng = np.random.default_rng(1)
    mean = np.mean([rotations(rng, T=1.0, steps=60)[-1] for _ in range(4000)], axis=0)
    assert np.allclose(mean, np.exp(-1) * np.eye(3), atol=0.04)


def test_unitary_trace_and_order():
    # E[tr U_t]/n = exp(-t/2) with this normalisation.
    rng = np.random.default_rng(2)
    tr = np.mean([np.exp(1j * unitary_angles(rng, n=4, T=1.0, steps=60)[1][-1]).mean() for _ in range(1500)])
    assert abs(tr - np.exp(-0.5)) < 0.03
    _, a = unitary_angles(np.random.default_rng(3), n=12, T=5.0, steps=1500)
    assert (np.diff(a[1:], axis=1) > 0).all()  # never cross
    assert (a[1:, -1] - a[1:, 0] < 2 * np.pi).all()  # not around the back either
    assert np.abs(np.diff(a, axis=0)).max() < 0.6  # and no path jumps


def test_circle_kernel_is_a_density_that_tends_to_haar():
    theta = np.linspace(-np.pi, np.pi, 2000, endpoint=False)
    for t in (0.05, 0.5, 5):
        p = circle_kernel(theta, t)
        assert p.mean() == pytest.approx(1) and p.min() > -1e-9
    assert np.abs(circle_kernel(theta, 20) - 1).max() < 1e-3


def test_path_and_simplify():
    assert _path(np.array([[1, 2], [1.5, 2], [1.5, -3]])) == "M1 2l.5 0 0-5"
    x = np.linspace(0, 100, 500)
    pts = np.column_stack([x, 40 * np.sin(x / 9)])
    small = simplify(pts, 0.2)
    assert len(small) < 120
    # 0.2 is measured across the curve, so along y it can be larger by the steepest slope, 40/9.
    assert np.abs(np.interp(x, *small.T) - pts[:, 1]).max() < 0.2 * np.hypot(1, 40 / 9)


def test_diagrams_keep_their_arrows():
    if not shutil.which("latex"):
        pytest.skip("needs LaTeX")
    svg = tikz_svg(Path(__file__).parent / "src" / "product.tex")
    x, y, w, h = map(float, re.search(r'viewBox="([^"]+)"', svg)[1].split())
    assert w / h == pytest.approx(1.93, abs=0.03)
    assert svg.count("stroke-dasharray") >= 1 and "var(--accent" in svg


def test_svg_is_themed_and_labelled():
    fig = Figure('A "line" & more')
    ax = fig.axes((0, 1), (0, 1))
    ax.line([0, 0.5, np.nan, 0.7, 1], [0, 1, np.nan, 1, 0], "accent")
    assert "var(--accent, #2d4f9e)" in fig.svg() and "var(" not in fig.svg(resolve=True)
    assert fig.svg().count("M") >= 2 and "&quot;line&quot; &amp;" in fig.svg()
    with pytest.raises(ValueError):
        ax.line([0], [0], "red")
    with pytest.raises(ValueError):
        _label(r"\frac{a}{b}", 17)
