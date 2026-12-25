"""Brownian motion on SO(3): where a random rotation has taken the three axes."""
import numpy as np
from figkit import Figure
from stochastic import front_back, rotations, view


def draw(seed=3):
    g = rotations(np.random.default_rng(seed), T=1.5, steps=5000)
    look = view()
    fig = Figure("Three Brownian paths on a sphere, one for each axis of a randomly rotating frame", 520, 520)
    ax = fig.axes(x=(-1.06, 1.06), y=(-1.06, 1.06), equal=True)

    a = np.linspace(0, 2 * np.pi, 181)
    ax.circle(r=1, role="faint")
    circles = []
    for i, j in ((0, 1), (1, 2), (0, 2)):  # the three coordinate circles
        p = np.zeros((len(a), 3))
        p[:, i], p[:, j] = np.cos(a), np.sin(a)
        circles.append(front_back(*look(p)))
    with fig.fade(0.5):
        for near, far in circles:
            ax.line(*far, "rule")
    for near, far in circles:
        ax.line(*near, "rule")

    tracks = [front_back(*look(g[:, :, j])) for j in range(3)]
    roles = ("ink", "accent", "soft")
    with fig.fade(0.22):
        for (near, far), role in zip(tracks, roles):
            ax.line(*far, role, 0.8)
    for (near, far), role in zip(tracks, roles):
        ax.line(*near, role, 1)
    for j, role in enumerate(roles):  # the frame now
        x, y, _ = look(g[-1, :, j])
        ax.line([0, x], [0, y], role, 2.4)
        ax.dots(x, y, role, r=5.5)
    return fig
