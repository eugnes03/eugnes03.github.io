"""The central limit theorem behind Stirling's formula: standardised Gamma(n, 1) densities.

g_n(0) = sqrt(n) n^(n-1) e^(-n) / (n-1)! has to tend to 1/sqrt(2 pi), and that is the formula."""
from math import lgamma

import numpy as np
from figkit import Figure


def g(n, z):
    x = n + z * np.sqrt(n)
    with np.errstate(divide="ignore", invalid="ignore"):
        return np.where(x > 0, np.sqrt(n) * np.exp((n - 1) * np.log(x) - x - lgamma(n)), 0)


def draw():
    fig = Figure("Densities of standardised sums of 2, 5 and 20 exponentials approaching the Gaussian, "
                 "with their heights at zero marked", 560, 320)
    ax = fig.axes(x=(-3.6, 3.6), y=(-0.035, 0.6))
    z = np.linspace(-3.6, 3.6, 721)
    ax.hline(0)
    ax.vline(0, dash="3 4")
    for n, role in ((2, "faint"), (5, "faint"), (20, "soft")):
        ax.line(z, g(n, z), role, 1.4)
        ax.dots(0, g(n, 0.0), role, r=3)
    ax.line(z, np.exp(-(z**2) / 2) / np.sqrt(2 * np.pi), "accent", 2.4)
    ax.dots(0, 1 / np.sqrt(2 * np.pi), r=4.5)
    ax.text(-1.25, 0.545, "n = 2", "muted", 22, anchor="end")
    ax.text(1.35, 0.3, "N(0, 1)", "accent", 23, anchor="start")
    return fig
