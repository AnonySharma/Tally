"""Copy app/assets icons into the committed Android res folders (prebuild is checked in, so assets alone do not reach the APK)."""
import os
from PIL import Image, ImageDraw

ROOT = os.path.join(os.path.dirname(__file__), '..', 'app')
RES = os.path.join(ROOT, 'android', 'app', 'src', 'main', 'res')
A = lambda n: Image.open(os.path.join(ROOT, 'assets', n + '.png')).convert('RGBA')
DENS = {'mdpi': 1, 'hdpi': 1.5, 'xhdpi': 2, 'xxhdpi': 3, 'xxxhdpi': 4}

def save(img, d, name):
    img.save(os.path.join(RES, 'mipmap-' + d, name + '.webp'), 'WEBP', quality=95)

icon, fg, bg, mono = A('icon'), A('android-icon-foreground'), A('android-icon-background'), A('android-icon-monochrome')
for d, k in DENS.items():
    leg, ad = int(48 * k), int(108 * k)
    save(icon.resize((leg, leg), Image.LANCZOS), d, 'ic_launcher')
    m = Image.new('L', (leg * 4, leg * 4), 0); ImageDraw.Draw(m).ellipse((0, 0, leg * 4 - 1, leg * 4 - 1), fill=255)
    r = icon.resize((leg, leg), Image.LANCZOS); r.putalpha(m.resize((leg, leg), Image.LANCZOS)); save(r, d, 'ic_launcher_round')
    save(fg.resize((ad, ad), Image.LANCZOS), d, 'ic_launcher_foreground')
    save(bg.resize((ad, ad), Image.LANCZOS), d, 'ic_launcher_background')
    save(mono.resize((ad, ad), Image.LANCZOS), d, 'ic_launcher_monochrome')
    sp = os.path.join(RES, 'drawable-' + d, 'splashscreen_logo.png')
    if os.path.exists(sp):
        w = Image.open(sp).size[0]
        A('splash-icon').resize((w, w), Image.LANCZOS).save(sp)
print('synced')
