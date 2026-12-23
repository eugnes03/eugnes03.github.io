"""The law of Brownian motion on U(1), drawn on the circle it lives on, relaxing to Haar measure."""
import numpy as np
from figkit import Figure
from stochastic import circle_kernel


def draw(rings=26, spike=-2.45):
    fig = Figure("Rings showing the density of Brownian motion on the circle. The outer ring has a spike at the "
                 "identity, the inner rings are later in time and close to perfect circles.", 640, 560)
    ax = fig.axes(x=(-430, 330), y=(-325, 345), equal=True)
    a = np.linspace(-np.pi, np.pi, 361)
    for i, f in enumerate(np.linspace(0, 1, rings)):
        t = 0.035 * (6 / 0.035) ** (1 - f)
        r = 46 + 250 * f + 13 * (circle_kernel(a, t) - 1)
        last = i == rings - 1
        ax.line(r * np.cos(a + spike), -r * np.sin(a + spike), "accent" if last else "muted",
                2.2 if last else 1, opacity=None if last else round(0.35 + 0.5 * f, 2), close=True)
    return fig
