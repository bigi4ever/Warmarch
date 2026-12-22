# Puts the painted map together: the land (mapR-1.png), Dorga's fortress and the castle painted on their own, the burnt
# camp from the render, then the mist. Run in the folder of the pictures: python campaign-compose.py OUT.webp
import sys, numpy as np
from PIL import Image
W, H = 2400, 1200
load = lambda f, s: np.asarray(Image.open(f).convert('RGB').resize(s, Image.LANCZOS)).astype(float)
Y, X = np.mgrid[0:H, 0:W].astype(float)
sm = lambda a, b, v: (lambda t: t * t * (3 - 2 * t))(np.clip((v - a) / (b - a), 0, 1))
def noise(cell, seed):
    r = np.random.default_rng(seed).random((H // cell + 3, W // cell + 3)); return np.asarray(Image.fromarray((r * 255).astype('uint8')).resize(((W // cell + 3) * cell, (H // cell + 3) * cell), Image.BICUBIC)).astype(float)[:H, :W] / 255
fbm = lambda s: noise(200, s) * .5 + noise(100, s + 1) * .27 + noise(50, s + 2) * .15 + noise(25, s + 3) * .08
wisp = lambda s: noise(400, s) * .5 + np.roll(noise(200, s + 1), 37, 0) * .32 + noise(100, s + 2) * .13 + noise(50, s + 3) * .05
rough = (fbm(5) - .5) * .5
im = load('mapR-1.png', (W, H))
def patch(src, x, y, cx, cy, rx, ry, soft=.35):
    global im
    h, w = src.shape[:2]; full = im.copy(); y0, x0 = max(0, y), max(0, x); full[y0:y + h, x0:x + w] = src[y0 - y:H - y, x0 - x:W - x]
    d = np.sqrt(((X - cx) / rx) ** 2 + ((Y - cy) / ry) ** 2) + rough; m = (1 - sm(1 - soft, 1, d))[..., None]
    m[Y < y] = 0; m[X < x] = 0; im = im * (1 - m) + full * m
patch(load('fort-1.png', (620, 620)), 1780, 240, 2130, 560, 360, 320)
patch(load('mapC.jpg', (W, H)), 0, 0, 1620, 505, 135, 95)
def mist(cx, cy, rx, ry, col, k, seed):
    global im
    d = np.sqrt(((X - cx) / rx) ** 2 + ((Y - cy) / ry) ** 2); m = ((1 - sm(.35, 1, d)) * sm(.25, .8, wisp(seed) * .55 + fbm(seed + 3) * .45) * k)[..., None]; im = im * (1 - m) + np.array(col) * m
mist(1180, 760, 520, 260, (196, 203, 214), .72, 11); mist(1330, 640, 380, 130, (196, 203, 214), .4, 21); mist(2420, 330, 380, 420, (122, 112, 160), .6, 31); mist(1000, 60, 1300, 150, (190, 200, 216), .5, 41)
im = 255 * (np.clip(im, 0, 255) / 255) ** .92 * np.array([1.03, 1.0, .95])
Image.fromarray(np.clip(im, 0, 255).astype('uint8')).resize((1800, 900), Image.LANCZOS).save(sys.argv[1], quality=82)
