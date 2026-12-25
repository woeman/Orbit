# Draws every app icon and launch screen from the game's own icon. Run in launch/app: python3 art.py
# Needs Pillow and numpy. The drawing itself is prototypes/auto-chess/tools/gen_app_icons.py.
import os, re
from PIL import Image
GAME = os.path.abspath('../../prototypes/auto-chess'); HERE = os.getcwd()
os.chdir(GAME)
src = open('tools/gen_app_icons.py').read()
ns = {}
exec(compile(src[:re.search(r'^(if __name__|os\.makedirs|for |draw\()', src, re.M).start()], 'icons', 'exec'), ns)
os.chdir(HERE)
BG = ns['BG']
def flat(size, moon):
    im = ns['draw'](size, moon, 0).convert('RGBA'); b = Image.new('RGBA', im.size, BG + (255,)); b.alpha_composite(im); return b.convert('RGB')
def save(im, p): os.makedirs(os.path.dirname(p), exist_ok=True); im.save(p)
big = flat(1024, 0.29)
save(big, '../store/icons/app-store-1024.png')
big.resize((512, 512), Image.LANCZOS).convert('RGBA').save('../store/icons/google-play-512.png')  # Google asks for 32-bit
save(big, 'ios/App/App/Assets.xcassets/AppIcon.appiconset/AppIcon-512@2x.png')
res = 'android/app/src/main/res/'
adaptive = flat(864, 0.2)  # Android crops adaptive icons to the middle two thirds
for d, s in dict(mdpi=1, hdpi=1.5, xhdpi=2, xxhdpi=3, xxxhdpi=4).items():
    save(big.resize((int(48 * s),) * 2, Image.LANCZOS), f'{res}mipmap-{d}/ic_launcher.png')
    save(big.resize((int(48 * s),) * 2, Image.LANCZOS), f'{res}mipmap-{d}/ic_launcher_round.png')
    save(adaptive.resize((int(108 * s),) * 2, Image.LANCZOS), f'{res}mipmap-{d}/ic_launcher_foreground.png')
def splash(w, h):
    im = Image.new('RGB', (w, h), BG); n = int(min(w, h) * 0.34); im.paste(big.resize((n, n), Image.LANCZOS), ((w - n) // 2, (h - n) // 2)); return im
for root, _, fs in os.walk(res):
    for f in fs:
        if f == 'splash.png': p = os.path.join(root, f); splash(*Image.open(p).size).save(p)
for f in os.listdir('ios/App/App/Assets.xcassets/Splash.imageset'):
    if f.endswith('.png'): splash(2732, 2732).resize((1366, 1366), Image.LANCZOS).save('ios/App/App/Assets.xcassets/Splash.imageset/' + f)
print('icons and launch screens drawn')
