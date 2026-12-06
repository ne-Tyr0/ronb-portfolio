"""Refit the TA mark as a compact SVG from the 4096px PNG.

Contours from the alpha mask -> Douglas-Peucker simplification -> Catmull-Rom curves
with hard corners kept where the outline turns sharply. Reports size and fidelity (IoU and
max deviation, in source pixels) for several tolerances, then writes the chosen one.

Usage: python -I design/tools/refit_mark.py <src.png> <out.svg> [epsilon]
"""
import sys
import math
import cv2
import numpy as np

SRC, OUT = sys.argv[1], sys.argv[2]
FORCED_EPS = float(sys.argv[3]) if len(sys.argv) > 3 else None
VIEW = 512  # viewBox long side
CORNER_DEG = 55  # turn sharper than this stays a corner

img = cv2.imread(SRC, cv2.IMREAD_UNCHANGED)
alpha = img[:, :, 3] if img.shape[2] == 4 else cv2.cvtColor(img, cv2.COLOR_BGR2GRAY)
mask = (alpha > 127).astype(np.uint8)
ys, xs = np.nonzero(mask)
x0, y0, x1, y1 = xs.min(), ys.min(), xs.max() + 1, ys.max() + 1
scale = VIEW / max(x1 - x0, y1 - y0)
W, H = (x1 - x0) * scale, (y1 - y0) * scale

contours, hier = cv2.findContours(mask, cv2.RETR_CCOMP, cv2.CHAIN_APPROX_NONE)


def turn_deg(p0, p1, p2):
    a, b = p1 - p0, p2 - p1
    na, nb = np.linalg.norm(a), np.linalg.norm(b)
    if na == 0 or nb == 0:
        return 0.0
    c = np.clip(np.dot(a, b) / (na * nb), -1, 1)
    return math.degrees(math.acos(c))


def fit(pts):
    """Closed Catmull-Rom through pts -> list of cubic segments (p0, c1, c2, p3)."""
    n = len(pts)
    corner = [turn_deg(pts[i - 1], pts[i], pts[(i + 1) % n]) > CORNER_DEG for i in range(n)]
    segs = []
    for i in range(n):
        p0, p1, p2, p3 = pts[i - 1], pts[i], pts[(i + 1) % n], pts[(i + 2) % n]
        c1 = p1 if corner[i] else p1 + (p2 - p0) / 6
        c2 = p2 if corner[(i + 1) % n] else p2 - (p3 - p1) / 6
        segs.append((p1, c1, c2, p2))
    return segs


def sample(segs, k=12):
    out = []
    for p0, c1, c2, p3 in segs:
        for t in np.linspace(0, 1, k, endpoint=False):
            u = 1 - t
            out.append(u**3 * p0 + 3 * u * u * t * c1 + 3 * u * t * t * c2 + t**3 * p3)
    return np.array(out)


def fmt(v):
    s = f"{v:.1f}"
    return s[:-2] if s.endswith(".0") else s


def to_path(all_segs):
    d = []
    for segs in all_segs:
        sx, sy = (segs[0][0] - [x0, y0]) * scale
        d.append(f"M{fmt(sx)} {fmt(sy)}")
        for p0, c1, c2, p3 in segs:
            q = [(c - [x0, y0]) * scale for c in (c1, c2, p3)]
            if np.allclose(c1, p0) and np.allclose(c2, p3):
                d.append(f"L{fmt(q[2][0])} {fmt(q[2][1])}")
            else:
                d.append("C" + " ".join(f"{fmt(x)} {fmt(y)}" for x, y in q))
        d.append("Z")
    return "".join(d)


def build(eps):
    all_segs = []
    for c in contours:
        if cv2.contourArea(c) < 200:
            continue
        approx = cv2.approxPolyDP(c, eps, True).reshape(-1, 2).astype(float)
        all_segs.append(fit(approx))
    raster = np.zeros_like(mask)
    polys = [sample(s).round().astype(np.int32) for s in all_segs]
    cv2.fillPoly(raster, polys, 1)  # even-odd style fill handles holes from RETR_CCOMP
    inter = np.logical_and(raster, mask).sum()
    union = np.logical_or(raster, mask).sum()
    diff = np.logical_xor(raster, mask).astype(np.uint8)
    dist = cv2.distanceTransform(1 - cv2.Canny(mask * 255, 50, 150) // 255, cv2.DIST_L2, 3)
    maxdev = float(dist[diff > 0].max()) if diff.any() else 0.0
    path = to_path(all_segs)
    svg = (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {fmt(W)} {fmt(H)}">'
           f'<path fill="currentColor" fill-rule="evenodd" d="{path}"/></svg>')
    return svg, inter / union, maxdev, sum(len(s) for s in all_segs)


best = None
for eps in ([FORCED_EPS] if FORCED_EPS else [1.5, 3, 4.5, 6, 8, 10]):
    svg, iou, dev, nseg = build(eps)
    print(f"eps {eps:>4}: {len(svg):>6} bytes  segments {nseg:>4}  IoU {iou:.5f}  max dev {dev:.1f}px of 4096")
    if best is None or (iou > 0.997 and dev <= 8):
        best = (eps, svg)
print(f"writing eps {best[0]}")
open(OUT, "w", encoding="utf-8").write(best[1])
