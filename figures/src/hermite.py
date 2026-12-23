"""Hermite polynomials as the Fourier modes of Gaussian space."""
from math import factorial

import numpy as np
from figkit import Figure
from numpy.polynomial.hermite_e import hermeval, hermeroots


def draw(highlight=3, degrees=5):
    fig = Figure(
        f"Hermite polynomials of degree 1 to {degrees} under a Gaussian weight. "
        f"Degree {highlight} is highlighted and crosses zero {highlight} times.", 900, 300)
    ax = fig.axes(x=(-6.6, 6.6), y=(-0.7, 0.7))
    x = np.linspace(-6.6, 6.6, 500)

    def h(n):  # unit energy: sqrt(n!) H_n(x) times the square root of the Gaussian density
        return hermeval(x, [0] * n + [1]) / np.sqrt(factorial(n)) * np.exp(-(x**2) / 4) / (2 * np.pi) ** 0.25

    ax.hline(0)
    for n in range(1, degrees + 1):
        if n != highlight:
            ax.line(x, h(n), "faint", 1.1)
    ax.line(x, h(highlight), "accent", 2.6)
    zeros = hermeroots([0] * highlight + [1]).real
    ax.dots(zeros, 0 * zeros, r=5, hollow=True)
    return fig
