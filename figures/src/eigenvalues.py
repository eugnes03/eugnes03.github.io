"""Brownian motion on U(12), seen through its eigenvalues."""
import numpy as np
from figkit import Figure
from stochastic import unitary_angles, wrap


def draw(n=12, highlight=6, seed=4):
    t, angles = unitary_angles(np.random.default_rng(seed), n, T=5, steps=1500)
    fig = Figure(f"Angles of the {n} eigenvalues of a Brownian motion on U({n}). They start together at the "
                 "identity and spread around the circle without crossing.", 1120, 300)
    ax = fig.axes(x=(0, t[-1]), y=(-np.pi, np.pi), box=(0, 2, 1120, 298))
    ax.hline(np.pi)
    ax.hline(-np.pi)
    with fig.fade(0.75):
        for j in range(n):
            if j != highlight:
                ax.line(t, wrap(angles[:, j]), "muted", 0.9)
    ax.line(t, wrap(angles[:, highlight]), "accent", 2)
    return fig
