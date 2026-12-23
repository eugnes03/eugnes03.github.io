"""Copy this file, rename it, and run `python figures/make.py --watch`."""
import numpy as np
from figkit import Figure


def draw():
    # One sentence on what the figure shows, then its width and height.
    fig = Figure("The parabola y = x squared with its tangent at 1", 560, 320)
    ax = fig.axes(x=(-2.2, 2.8), y=(-0.6, 4.4))
    x = np.linspace(-2.05, 2.05, 200)

    ax.hline(0)
    ax.line(x, x**2, "muted")
    # One accent per figure: the thing the reader should look at.
    ax.line([0.4, 2.4], [-0.2, 3.8], "accent", width=2.2)
    ax.dots(1, 1)
    ax.text(-1.6, 3.3, "y = x^{2}", "muted")
    ax.text(2.45, 3.3, "y = 2x - 1", "accent", anchor="start", dx=-20)
    return fig
