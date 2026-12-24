"""Generates the app icon set into app/assets. Run: python3 tools/make_icons.py (needs Pillow).
Concept: a cream receipt slip with a torn zigzag edge, tilted on the dark desk. The tally mark (four ink strokes, struck
through in gold) is the same Mark as in the app header; a barcode strip and a gold stamp ring finish the bill.
Colours match src/theme.tsx (light paper, ink, desk, accent). Then run: python3 tools/sync_android_icons.py"""
from PIL import Image, ImageDraw, ImageFilter
import os

S = 2048
OUT = os.path.join(os.path.dirname(__file__), '..', 'app', 'assets')
DESK, PAPER, INK = (13, 13, 11), (253, 251, 243), (28, 26, 22)    # theme: bg, light paper, light ink
GOLD = (222, 168, 44)                                                # theme accent, deepened to read on cream
BARS = [5, 2, 3, 2, 6, 3, 2, 4, 2, 2, 5, 3, 2, 6, 2, 3, 4, 2, 5, 2, 3, 2, 4, 6, 2, 3, 2, 5]   # barcode bar widths (units)

def slip_geometry(scale):
    w, h, teeth, depth = 940 * scale, 1300 * scale, 78 * scale, 42 * scale
    return (S - w) / 2, (S - h) / 2 - 20 * scale, w, h, teeth, depth

def slip_shapes(scale):
    """Returns (body, cut, ring, ring_clear): paper silhouette, ink marks punched through it, the stamp ring, and a disc around it."""
    x0, y0, w, h, teeth, depth = slip_geometry(scale)
    body = Image.new('L', (S, S), 0); d = ImageDraw.Draw(body)
    d.rounded_rectangle([x0, y0, x0 + w, y0 + h * 0.5], radius=56 * scale, fill=255)
    zig = [(x0, y0 + h * 0.4), (x0 + w, y0 + h * 0.4), (x0 + w, y0 + h - depth)]
    n = int(round(w / teeth)); step = w / n
    for i in range(n):                                   # right to left along the torn bottom edge
        xr = x0 + w - i * step
        zig += [(xr - step / 2, y0 + h), (xr - step, y0 + h - depth)]
    d.polygon(zig, fill=255)
    cut = Image.new('L', (S, S), 0); c = ImageDraw.Draw(cut)
    bw, gap, bh = 100 * scale, 70 * scale, 520 * scale
    tw = 4 * bw + 3 * gap; bx, by = x0 + (w - tw) / 2, y0 + 190 * scale
    for i in range(4):
        x = bx + i * (bw + gap)
        c.rounded_rectangle([x, by, x + bw, by + bh], radius=bw / 2, fill=255)
    strike = [(bx - 60 * scale, by + bh * .90), (bx + tw + 60 * scale, by + bh * .12)]
    c.line(strike, fill=255, width=int(86 * scale))
    for p in strike:
        r = 43 * scale; c.ellipse([p[0] - r, p[1] - r, p[0] + r, p[1] + r], fill=255)
    barcode = Image.new('L', (S, S), 0); b = ImageDraw.Draw(barcode)
    unit = 520 * scale / sum(BARS); x = x0 + 90 * scale        # barcode sits left of the stamp
    for i, u in enumerate(BARS):
        if i % 2 == 0: b.rectangle([x, y0 + 880 * scale, x + u * unit, y0 + 1040 * scale], fill=255)
        x += u * unit
    ring = Image.new('L', (S, S), 0); r = ImageDraw.Draw(ring)
    cx, cy, R = x0 + w - 90 * scale, y0 + h - 330 * scale, 190 * scale
    r.ellipse([cx - R, cy - R, cx + R, cy + R], fill=255); r.ellipse([cx - R + 36 * scale, cy - R + 36 * scale, cx + R - 36 * scale, cy + R - 36 * scale], fill=0)
    tick = [(cx - 78 * scale, cy + 6 * scale), (cx - 22 * scale, cy + 62 * scale), (cx + 82 * scale, cy - 56 * scale)]       # a tick: tagged
    r.line(tick, fill=255, width=int(34 * scale), joint='curve')
    for p in (tick[0], tick[2]): r.ellipse([p[0] - 17 * scale, p[1] - 17 * scale, p[0] + 17 * scale, p[1] + 17 * scale], fill=255)
    clear = Image.new('L', (S, S), 0); ImageDraw.Draw(clear).ellipse([cx - R - 30 * scale, cy - R - 30 * scale, cx + R + 30 * scale, cy + R + 30 * scale], fill=255)
    return body, cut, barcode, strike, ring, clear

def slip(scale=1.0, mono=False, tilt=-8):
    body, cut, barcode, _, ring, clear = slip_shapes(scale)
    layer = Image.new('RGBA', (S, S), (0, 0, 0, 0))
    if mono:
        keep = body.copy(); keep.paste(0, (0, 0), cut); keep.paste(0, (0, 0), barcode); keep.paste(0, (0, 0), clear)
        layer.paste(Image.new('RGBA', (S, S), (255, 255, 255, 255)), (0, 0), keep)
        layer.paste(Image.new('RGBA', (S, S), (255, 255, 255, 255)), (0, 0), ring)
    else:
        layer.paste(Image.new('RGBA', (S, S), PAPER + (255,)), (0, 0), body)
        ink = Image.new('L', (S, S), 0); ink.paste(255, (0, 0), barcode)
        strokes = cut.copy()
        layer.paste(Image.new('RGBA', (S, S), INK + (255,)), (0, 0), strokes)
        layer.paste(Image.new('RGBA', (S, S), INK + (255,)), (0, 0), ink)
        # the gold strike is drawn over the ink strokes, like the Mark in the app header
        gold = Image.new('L', (S, S), 0); g = ImageDraw.Draw(gold)
        _, _, _, strike, _, _ = slip_shapes(scale)
        g.line(strike, fill=255, width=int(86 * scale))
        for p in strike:
            rr = 43 * scale; g.ellipse([p[0] - rr, p[1] - rr, p[0] + rr, p[1] + rr], fill=255)
        layer.paste(Image.new('RGBA', (S, S), GOLD + (255,)), (0, 0), gold)
        layer.paste(Image.new('RGBA', (S, S), GOLD + (255,)), (0, 0), ring)
    return layer.rotate(tilt, resample=Image.BICUBIC, center=(S / 2, S / 2))

def background():
    bg = Image.new('RGBA', (S, S), INK + (255,)); d = ImageDraw.Draw(bg)
    for y in range(160, S, 170):
        d.line([(0, y), (S, y)], fill=PAPER + (9,), width=4)
    glow = Image.new('L', (S, S), 0); ImageDraw.Draw(glow).ellipse([S * .15, S * .15, S * .85, S * .85], fill=90)
    glow = glow.filter(ImageFilter.GaussianBlur(280))
    bg.paste(Image.new('RGBA', (S, S), (229, 185, 78, 255)), (0, 0), glow.point(lambda v: v // 3))
    return bg

def shadowed(t):
    sh = Image.new('RGBA', (S, S), (0, 0, 0, 0)); sh.paste((0, 0, 0, 150), (0, 0), t.getchannel('A'))
    sh = sh.filter(ImageFilter.GaussianBlur(40)); out = Image.new('RGBA', (S, S), (0, 0, 0, 0))
    out.alpha_composite(sh, (0, 30)); out.alpha_composite(t); return out

N = 1024
rs = lambda im: im.resize((N, N), Image.LANCZOS)
rs(background()).save(f'{OUT}/android-icon-background.png')
rs(slip(0.9)).save(f'{OUT}/android-icon-foreground.png')            # inside the adaptive safe zone (centre 66%)
rs(slip(0.9, mono=True)).save(f'{OUT}/android-icon-monochrome.png')
full = background(); full.alpha_composite(shadowed(slip(1.12))); rs(full).convert('RGB').save(f'{OUT}/icon.png')
rs(slip(1.12)).save(f'{OUT}/splash-icon.png')
print('icons written to', os.path.abspath(OUT))
