"""Simulations to draw. Every function takes a numpy Generator, so a seed fixes the picture:

    rng = np.random.default_rng(7)
"""
from __future__ import annotations

import numpy as np


def brownian(rng, T=1.0, steps=1000, paths=1):
    """Brownian motion on the line. Returns t of shape (steps+1,) and W of shape (paths, steps+1)."""
    dW = rng.normal(scale=np.sqrt(T / steps), size=(paths, steps))
    return np.linspace(0, T, steps + 1), np.hstack([np.zeros((paths, 1)), dW.cumsum(axis=1)])


def rotations(rng, T=1.5, steps=4000):
    """Brownian motion on SO(3), as (steps+1, 3, 3). Column j is where the j-th axis has gone.
    Each step multiplies by exp of a Gaussian element of so(3) (Rodrigues' formula)."""
    g, out = np.eye(3), np.empty((steps + 1, 3, 3))
    out[0] = g
    for i, w in enumerate(rng.normal(scale=np.sqrt(T / steps), size=(steps, 3)), 1):
        a = np.linalg.norm(w)
        x, y, z = w / a
        K = np.array([[0, -z, y], [z, 0, -x], [-y, x, 0]])
        g = (np.eye(3) + np.sin(a) * K + (1 - np.cos(a)) * K @ K) @ g
        out[i] = g
    return out


def unitary_angles(rng, n=12, T=5.0, steps=1500):
    """Eigenvalue angles of Brownian motion on U(n), from the identity. Returns t and (steps+1, n).
    Multiplies matrices exp(i sqrt(dt) H) with H Hermitian Gaussian, E|H_jk|^2 = 1/n, rather than
    discretising the eigenvalue equation, so nothing blows up when two eigenvalues are close.
    Angles are lifted to the line, so a path can pass pi without a jump."""
    U, angles, s = np.eye(n, dtype=complex), np.zeros((steps + 1, n)), np.sqrt(T / steps)
    for i in range(1, steps + 1):
        A = rng.normal(size=(n, n)) + 1j * rng.normal(size=(n, n))
        lam, V = np.linalg.eigh((A + A.conj().T) / (2 * np.sqrt(n)))
        U = U @ (V * np.exp(1j * s * lam)) @ V.conj().T
        new = np.sort(np.angle(np.linalg.eigvals(U)))
        # The order around the circle is kept, so only the starting point of the list can shift.
        turns = [np.concatenate([new[k:], new[:k] + 2 * np.pi]) for k in range(n)]
        lifts = [t + 2 * np.pi * np.round((angles[i - 1] - t).mean() / (2 * np.pi)) for t in turns]
        angles[i] = min(lifts, key=lambda t: np.abs(t - angles[i - 1]).sum())
    return np.linspace(0, T, steps + 1), angles


def wrap(a):
    """Angles into [-pi, pi), with a NaN where a path crosses the edge so the line breaks there."""
    w = (np.asarray(a) + np.pi) % (2 * np.pi) - np.pi
    return np.where(np.abs(np.diff(w, prepend=w[0])) > np.pi, np.nan, w)


def circle_kernel(theta, t, terms=60):
    """Density of Brownian motion on U(1) at time t, relative to Haar measure (so it tends to 1)."""
    k = np.arange(1, terms + 1)[:, None]
    return 1 + 2 * (np.exp(-(k**2) * t / 2) * np.cos(k * np.asarray(theta))).sum(axis=0)


def view(direction=(1, 0.75, 0.65)):
    """Looking at the sphere from `direction`: returns a function (..., 3) -> x, y, depth."""
    w = np.array(direction) / np.linalg.norm(direction)
    u = np.cross([0, 0, 1], w)
    u /= np.linalg.norm(u)
    return lambda p: (p @ u, p @ np.cross(w, u), p @ w)


def front_back(x, y, depth):
    """Splits a curve on the sphere into its near and far parts, with NaN gaps, to draw apart."""
    near = depth >= 0
    grow = near | np.roll(near, 1) | np.roll(near, -1)
    return (np.where(grow, x, np.nan), np.where(grow, y, np.nan)), (np.where(near, np.nan, x), np.where(near, np.nan, y))
