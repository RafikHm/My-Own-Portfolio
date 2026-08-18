"""Optimize portfolio assets into responsive WebP.

Generates a desktop and a mobile variant for every source image so the page can
serve the small one on phones. Sources stay untouched in assets/_src.
"""
import os
from PIL import Image

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC = os.path.join(ROOT, "assets", "_src")
OUT = os.path.join(ROOT, "assets", "img")

# name -> (desktop_width, mobile_width, quality, keep_alpha)
JOBS = {
    "01-surface":      (2400, 1200, 80, False),
    "02-descent":      (1000,  620, 80, False),
    "03-reservoir":    (2200, 1100, 80, False),
    "04-perforations": (2000, 1000, 80, False),
    "05-production":   (2200, 1100, 80, False),
    "rafik":           ( 900,  560, 82, True),
    "Z":               (1400,  760, 78, False),
    "Portfolio":       (1400,  760, 78, False),
    "Elevate":         (1400,  760, 78, False),
    "Python":          (1400,  760, 78, False),
}


def find_source(name):
    for ext in (".png", ".PNG", ".jpg", ".jpeg", ".JPG"):
        p = os.path.join(SRC, name + ext)
        if os.path.exists(p):
            return p
    return None


def resize_to_width(im, width):
    if im.width <= width:
        return im.copy()
    height = round(im.height * width / im.width)
    return im.resize((width, height), Image.LANCZOS)


def main():
    os.makedirs(OUT, exist_ok=True)
    total_in = total_out = 0

    for name, (dw, mw, q, keep_alpha) in JOBS.items():
        src = find_source(name)
        if not src:
            print(f"  !! missing source: {name}")
            continue

        total_in += os.path.getsize(src)
        im = Image.open(src)
        im = im.convert("RGBA" if keep_alpha else "RGB")

        for suffix, width in (("", dw), ("@m", mw)):
            out_path = os.path.join(OUT, f"{name}{suffix}.webp")
            resize_to_width(im, width).save(
                out_path, "WEBP", quality=q, method=6
            )
            size = os.path.getsize(out_path)
            total_out += size
            print(f"  {name}{suffix}.webp  {width}px  {size/1024:8.1f} KB")

    print(f"\n  sources : {total_in/1024/1024:.2f} MB")
    print(f"  output  : {total_out/1024/1024:.2f} MB")


if __name__ == "__main__":
    main()
