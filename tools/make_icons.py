"""Generates the app icon set into app/assets. Run: python3 tools/make_icons.py (needs Pillow).
Concept: a gold price tag (tag every payment) with a tally of four strokes struck through, on ledger-ruled ink."""
from PIL import Image, ImageDraw, ImageFilter
import os

S = 2048
OUT = os.path.join(os.path.dirname(__file__), '..', 'app', 'assets')
INK, PAPER = (13, 13, 11), (243, 240, 230)
GOLD_TOP, GOLD_BOT = (247, 218, 130), (190, 136, 34)

def tag_shapes(scale):
    """Returns (body_mask, cut_mask): the tag silhouette, and the tally + hole punched out of it."""
    w, h, ch = 1020 * scale, 1240 * scale, 330 * scale
    x0, y0 = (S - w) / 2, (S - h) / 2
    body = Image.new('L', (S, S), 0); d = ImageDraw.Draw(body)
    d.rounded_rectangle([x0, y0, x0 + w, y0 + h], radius=150 * scale, fill=255)
    d.polygon([(x0 + w - ch, y0 - 2), (x0 + w + 2, y0 - 2), (x0 + w + 2, y0 + ch)], fill=0)   # chamfer
    d.polygon([(x0 + w - ch, y0), (x0 + w, y0 + ch), (x0 + w - ch * .15, y0 + ch * .15)], fill=0)
    cut = Image.new('L', (S, S), 0); c = ImageDraw.Draw(cut)
    hr = 62 * scale; hx, hy = x0 + w - 150 * scale, y0 + 150 * scale
    c.ellipse([hx - hr, hy - hr, hx + hr, hy + hr], fill=255)                                  # string hole
    bw, gap, bh = 96 * scale, 72 * scale, 560 * scale
    tw = 4 * bw + 3 * gap; bx, by = x0 + (w - tw) / 2 - 20 * scale, y0 + h * 0.5 - bh * 0.42
    for i in range(4):
        x = bx + i * (bw + gap)
        c.rounded_rectangle([x, by, x + bw, by + bh], radius=bw / 2, fill=255)
    c.line([(bx - 70 * scale, by + bh * .86), (bx + tw + 70 * scale, by + bh * .16)], fill=255, width=int(88 * scale))
    for p in ((bx - 70 * scale, by + bh * .86), (bx + tw + 70 * scale, by + bh * .16)):
        r = 44 * scale; c.ellipse([p[0] - r, p[1] - r, p[0] + r, p[1] + r], fill=255)
    return body, cut

def gold():
    g = Image.new('RGBA', (S, S)); d = ImageDraw.Draw(g)
    for y in range(S):
        t = y / S
        d.line([(0, y), (S, y)], fill=tuple(int(a + (b - a) * t) for a, b in zip(GOLD_TOP, GOLD_BOT)) + (255,))
    return g

def tag(scale=1.0, mono=False, tilt=-12):
    body, cut = tag_shapes(scale)
    layer = Image.new('RGBA', (S, S), (0, 0, 0, 0))
    fill = Image.new('RGBA', (S, S), (255, 255, 255, 255)) if mono else gold()
    layer.paste(fill, (0, 0), body)
    alpha = layer.getchannel('A')
    alpha.paste(0, (0, 0), cut) if mono else None
    if mono: layer.putalpha(alpha)
    else:
        ink = Image.new('RGBA', (S, S), INK + (255,)); layer.paste(ink, (0, 0), cut)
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
rs(tag(0.82)).save(f'{OUT}/android-icon-foreground.png')            # inside the adaptive safe zone
rs(tag(0.82, mono=True)).save(f'{OUT}/android-icon-monochrome.png')
full = background(); full.alpha_composite(shadowed(tag(1.0))); rs(full).convert('RGB').save(f'{OUT}/icon.png')
rs(tag(1.0)).save(f'{OUT}/splash-icon.png')
print('icons written to', os.path.abspath(OUT))
