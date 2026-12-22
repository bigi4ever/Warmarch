# Wipes the emblem off a banner in a picture, leaving plain cloth: the image maker likes to put a famous game's emblem on orc
# banners, and nothing here may look like another game. wipe(image, [(cx, cy, rx, ry), ...]) in the picture's own pixels.
import numpy as np
from PIL import Image
def wipe(im, spots, seed=1):
    a = np.asarray(im.convert('RGB')).astype(float); rng = np.random.default_rng(seed)
    for cx, cy, rx, ry in spots:
        x0, x1, y0, y1 = int(cx - rx - 6), int(cx + rx + 7), int(cy - ry - 6), int(cy + ry + 7)
        x0, y0 = max(0, x0), max(0, y0); p = a[y0:y1, x0:x1].copy(); Y, X = np.mgrid[y0:y0 + p.shape[0], x0:x0 + p.shape[1]]
        d = np.sqrt(((X - cx) / rx) ** 2 + ((Y - cy) / ry) ** 2); hole = d < 1; f = p.copy(); f[hole] = p[(d >= 1) & (d < 1.15)].mean(0)
        for _ in range(1500):  # the cloth around it flows in
            m = (np.roll(f, 1, 0) + np.roll(f, -1, 0) + np.roll(f, 1, 1) + np.roll(f, -1, 1)) / 4; f[hole] = m[hole]
        n = rng.normal(0, 3.2, p.shape[:2]); n = (n + np.roll(n, 1, 0) + np.roll(n, 1, 1)) / 1.8
        k = np.clip((1.0 - d) / .08, 0, 1)[..., None]; a[y0:y1, x0:x1] = p * (1 - k) + (f + n[..., None]) * k
    return Image.fromarray(np.clip(a, 0, 255).astype('uint8'))
