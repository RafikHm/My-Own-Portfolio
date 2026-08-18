"""Vectorise the handwritten RH signature into a clean SVG.

The supplied artwork is a 599x360 JPEG whose mark occupies only ~173x140 px —
far too small to scale up for a hero lockup. Tracing it to beziers makes it
resolution-independent and lets it inherit colour from CSS, so the same single
asset works on the dark UI at any size.
"""
import sys
import numpy as np
from PIL import Image, ImageFilter
import potrace

SRC = sys.argv[1] if len(sys.argv) > 1 else r'C:/Users/User/Downloads/79207c7f1be81af0a2b5ff4920cb7e97.jpg'
OUT = sys.argv[2] if len(sys.argv) > 2 else r'C:/Users/User/Desktop/My-Own-Portfolio/assets/img/logo-rh.svg'

UPSCALE = 6          # trace at 6x so beziers land on smooth edges, not jaggies
PAD = 6              # px of padding around the mark, in source pixels
THRESHOLD = 160      # ink cutoff


def main():
    im = Image.open(SRC).convert('L')
    a = np.asarray(im)

    ys, xs = np.nonzero(a < 200)
    x0, x1 = xs.min() - PAD, xs.max() + PAD
    y0, y1 = ys.min() - PAD, ys.max() + PAD
    x0, y0 = max(0, x0), max(0, y0)
    x1, y1 = min(a.shape[1] - 1, x1), min(a.shape[0] - 1, y1)

    crop = im.crop((x0, y0, x1 + 1, y1 + 1))
    w, h = crop.size

    # Upsample smoothly, then a light blur so JPEG ringing does not become
    # a bumpy contour once thresholded.
    big = crop.resize((w * UPSCALE, h * UPSCALE), Image.LANCZOS)
    big = big.filter(ImageFilter.GaussianBlur(UPSCALE * 0.34))

    # potracer inverts internally, so hand it the complement (True = paper).
    bmp = ~(np.asarray(big) < THRESHOLD)
    path = potrace.Bitmap(bmp).trace(
        turdsize=UPSCALE * UPSCALE // 2,      # drop specks scaled to upsample
        turnpolicy=potrace.POTRACE_TURNPOLICY_MINORITY,
        alphamax=1.0,
        opticurve=True,
        opttolerance=0.2,
    )

    scale = 1.0 / UPSCALE
    parts, curves = [], 0
    for curve in path:
        sp = curve.start_point; sx, sy = sp.x, sp.y
        parts.append(f'M{sx*scale:.1f},{sy*scale:.1f}')
        for seg in curve:
            ep = seg.end_point; ex, ey = ep.x, ep.y
            if seg.is_corner:
                cc = seg.c; cx, cy = cc.x, cc.y
                parts.append(f'L{cx*scale:.1f},{cy*scale:.1f}L{ex*scale:.1f},{ey*scale:.1f}')
            else:
                p1 = seg.c1; c1x, c1y = p1.x, p1.y
                p2 = seg.c2; c2x, c2y = p2.x, p2.y
                parts.append(
                    f'C{c1x*scale:.1f},{c1y*scale:.1f} '
                    f'{c2x*scale:.1f},{c2y*scale:.1f} '
                    f'{ex*scale:.1f},{ey*scale:.1f}')
            curves += 1
        parts.append('Z')

    d = ''.join(parts)
    svg = (
        f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {w} {h}" '
        f'role="img" aria-label="Rafik Hamimi monogram">'
        f'<path d="{d}" fill="currentColor" fill-rule="evenodd"/></svg>'
    )
    with open(OUT, 'w', encoding='utf-8') as f:
        f.write(svg)

    print(f'crop {w}x{h} from ({x0},{y0})  segments={curves}  '
          f'svg={len(svg)/1024:.1f} KB -> {OUT}')


if __name__ == '__main__':
    main()
