"""Why R with the maps id and x^2 is not a product: it only reaches pairs on a parabola."""
import numpy as np
from figkit import Figure


def draw():
    fig = Figure("The plane of all pairs (a, b). The maps id and x squared only reach the parabola b = a squared. "
                 "The pair (3, 9) lies on it, the pair (3, 5) does not.", 420, 380)
    ax = fig.axes(x=(-4.6, 5.2), y=(-2.2, 17.2))
    x = np.linspace(-4.05, 4.05, 200)
    ax.arrow((-4.5, 0), (5, 0), "faint", 1.2)
    ax.arrow((0, -1.6), (0, 17), "faint", 1.2)
    ax.text(5, -1.1, "a", "muted", 18, anchor="end")
    ax.text(0, 16.4, "b", "muted", 18, dx=16)
    ax.line(x, x**2, "ink", 1.8)
    ax.line([3, 3], [0, 9], "faint", 1.2, dash="3 4")
    ax.dots(3, 9, "ink", r=5)
    ax.dots(3, 5, "accent", r=6, hollow=True)
    ax.text(3, 9, "(3, 9)", "ink", 18, anchor="start", dx=14, dy=4)
    ax.text(3, 5, "(3, 5)", "accent", 18, anchor="start", dx=14)
    return fig
