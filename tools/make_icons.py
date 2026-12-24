#!/usr/bin/env python3
"""Generate Tally icons with only the stdlib: a tally mark (four strokes + slash) via signed-distance fields.

Usage: python3 tools/make_icons.py <assets-dir>
"""
import math, struct, sys, zlib
from pathlib import Path

BG = (11, 11, 15)
GREEN, TEAL, WHITE = (52, 211, 153), (45, 212, 191), (255, 255, 255)
N = 1024
BARS = [(-0.21 + 0.14 * i) for i in range(4)]
HALF_H, R = 0.24, 0.05
SLASH = ((-0.31, 0.15), (0.31, -0.15))


def seg(px, py, ax, ay, bx, by):
    dx, dy = bx - ax, by - ay
    t = max(0.0, min(1.0, ((px - ax) * dx + (py - ay) * dy) / (dx * dx + dy * dy)))
    return math.hypot(px - ax - t * dx, py - ay - t * dy)


def cov(d):  # 1px anti-alias
    return max(0.0, min(1.0, 0.5 - d * N))


def mix(a, b, t):
    return tuple(a[i] + (b[i] - a[i]) * t for i in range(3))


def render(path, scale, mode):
    """mode: 'full' (opaque bg), 'fg' (transparent bg), 'mono' (white, transparent bg), 'bg' (flat)."""
    rows = []
    for j in range(N):
        y = ((j + 0.5) / N - 0.5) / scale
        row = bytearray()
        for i in range(N):
            x = ((i + 0.5) / N - 0.5) / scale
            if mode == 'bg':
                row += bytes((*BG, 255)); continue
            bars = max(cov((seg(x, y, bx, -HALF_H, bx, HALF_H) - R) * scale) for bx in BARS)
            slash = cov((seg(x, y, *SLASH[0], *SLASH[1]) - R) * scale)
            a = max(bars, slash)
            if mode == 'mono':
                row += bytes((255, 255, 255, int(a * 255))); continue
            col = mix(GREEN, TEAL, (y + HALF_H) / (2 * HALF_H))
            if slash > 0 and slash >= bars: col = WHITE
            if mode == 'full':
                halo = max(0.0, 1 - math.hypot(x, y) / 0.8) ** 2 * 0.18
                base = mix(BG, GREEN, halo)
                c = mix(base, col, a)
                row += bytes((int(c[0]), int(c[1]), int(c[2]), 255))
            else:
                row += bytes((*[int(v) for v in col], int(a * 255)))
        rows.append(bytes([0]) + bytes(row))
    raw = b''.join(rows)
    def chunk(t, d): return struct.pack('>I', len(d)) + t + d + struct.pack('>I', zlib.crc32(t + d) & 0xffffffff)
    png = b'\x89PNG\r\n\x1a\n' + chunk(b'IHDR', struct.pack('>IIBBBBB', N, N, 8, 6, 0, 0, 0)) + chunk(b'IDAT', zlib.compress(raw, 9)) + chunk(b'IEND', b'')
    Path(path).write_bytes(png)


if __name__ == '__main__':
    out = Path(sys.argv[1]); out.mkdir(parents=True, exist_ok=True)
    render(out / 'icon.png', 1.0, 'full')
    render(out / 'android-icon-foreground.png', 0.66, 'fg')   # inside the adaptive-icon safe zone
    render(out / 'android-icon-background.png', 1.0, 'bg')
    render(out / 'android-icon-monochrome.png', 0.66, 'mono')
    render(out / 'splash-icon.png', 0.5, 'fg')
    print('icons written to', out)
