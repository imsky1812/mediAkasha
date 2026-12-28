"""Cut the two museum bronzes out of their grey backdrops and keep only the bronze, with everything around it clear. Run once: python tools/cutout.py"""
import cv2, numpy as np, sys
SRC = [('jina', 'assets/museum/2001.88_print.jpg'), ('nataraja', 'assets/museum/1930.331_print.jpg')]
H = 2200
HOLES = {'jina': 9000, 'nataraja': 120}   # holes smaller than this are bright spots on the bronze, not gaps
GAPS = {'jina': [(296, 336, 530, 700), (550, 592, 530, 700), (350, 378, 270, 350), (512, 540, 270, 350)]}   # wall seen past the arms and ears
def cut(name, path):
    im = cv2.imread(path); im = cv2.resize(im, (round(im.shape[1] * H / im.shape[0]), H), interpolation=cv2.INTER_AREA)
    k = 2; sm = cv2.resize(im, None, fx=1 / k, fy=1 / k, interpolation=cv2.INTER_AREA); h, w = sm.shape[:2]
    lab = cv2.cvtColor(sm, cv2.COLOR_BGR2LAB).astype(np.float32); L = lab[..., 0]
    # backdrop: smooth and neutral. Texture (local contrast) or colour marks the bronze.
    tex = cv2.GaussianBlur(np.abs(L - cv2.GaussianBlur(L, (0, 0), 2)), (0, 0), 2)
    y, x = np.mgrid[0:h, 0:w]; X = (x / w - .5) * 2; Y = (y / h - .5) * 2
    A = np.stack([X**i * Y**j for i in range(5) for j in range(5 - i)], -1).reshape(-1, 15)
    ok = np.zeros((h, w), bool); m = int(w * .05); ok[:, :m] = ok[:, -m:] = True; ok[:int(h * .05)] = True
    for _ in range(6):
        c, *_r = np.linalg.lstsq(A[ok.ravel()], L[ok], rcond=None); bg = (A @ c).reshape(h, w)
        ok = (np.abs(L - bg) < 14) & (tex < 1.6)
    chroma = np.hypot(lab[..., 1] - np.median(lab[..., 1][ok]), lab[..., 2] - np.median(lab[..., 2][ok])); d = bg - L   # bronze is darker or browner than the wall
    g = np.full((h, w), cv2.GC_PR_FGD, np.uint8); like = (np.abs(d) < 16) & (chroma < 7)
    g[like] = cv2.GC_PR_BGD; g[like & (tex < 1.1)] = cv2.GC_BGD
    core = cv2.erode(((d > 45) | (chroma > 14)).astype(np.uint8), np.ones((3, 3))); g[core > 0] = cv2.GC_FGD
    g[(d < -4) & (chroma < 7) & (tex > 1.1)] = cv2.GC_PR_BGD
    cv2.grabCut(sm, g, None, np.zeros((1, 65)), np.zeros((1, 65)), 6, cv2.GC_INIT_WITH_MASK)
    a = ((g == 1) | (g == 3)).astype(np.uint8)
    n, lb, st, _c = cv2.connectedComponentsWithStats(a); a = np.isin(lb, [i for i in range(1, n) if st[i, 4] > 4000]).astype(np.uint8)
    n, lb, st, _c = cv2.connectedComponentsWithStats(1 - a); a |= np.isin(lb, [i for i in range(1, n) if st[i, 4] < HOLES[name]]).astype(np.uint8)
    for x0, x1, y0, y1 in GAPS.get(name, []):
        q = np.s_[y0:y1, x0:x1]; a[q] = a[q] & ((chroma[q] > 9) | (d[q] > 30)).astype(np.uint8)
        a[q] = cv2.morphologyEx(a[q], cv2.MORPH_OPEN, np.ones((5, 5)))
    if name == 'jina': a[int(h * .945):] = 0             # the display plinth
    a = cv2.resize(a.astype(np.float32), (im.shape[1], H), interpolation=cv2.INTER_CUBIC)
    # guided filter snaps the soft mask to the real edges
    I = cv2.cvtColor(im, cv2.COLOR_BGR2GRAY).astype(np.float32) / 255; r = (17, 17); b = lambda v: cv2.blur(v, r)
    mi, ma = b(I), b(a); q = (b(I * a) - mi * ma) / (b(I * I) - mi * mi + 4e-4); p = ma - q * mi; a = np.clip(b(q) * I + b(p), 0, 1)
    a = cv2.erode(np.clip((a - .45) / .5, 0, 1), np.ones((3, 3)))
    return im, a
for name, path in SRC:
    im, a = cut(name, path); f = im.astype(np.float32) / 255 * a[..., None]
    lum = f.mean(-1, keepdims=True); f = np.clip(f * (.30 + 1.05 * lum**.45), 0, 1); f = f * np.array([.86, .97, 1.07], np.float32)   # deepen the shadows, warm the light
    sheet = lambda c, al: np.dstack([np.clip(c * 255, 0, 255), al * 255]).astype(np.uint8)
    cv2.imwrite(f'www/img/{name}.webp', sheet(f, a), [cv2.IMWRITE_WEBP_QUALITY, 86])
    # his outline, brighter, for the light that comes from behind
    deep = cv2.distanceTransform((a > .5).astype(np.uint8), cv2.DIST_L2, 5); rim = np.exp(-deep / (38 if name == 'jina' else 16)) * a; o = sheet(f * 1.5, rim)
    cv2.imwrite(f'www/img/{name}-rim.webp', cv2.resize(o, None, fx=.5, fy=.5, interpolation=cv2.INTER_AREA), [cv2.IMWRITE_WEBP_QUALITY, 80])
    print(name, im.shape, 'coverage', round(float(a.mean()), 3))
