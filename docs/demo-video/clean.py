"""clean.py <repo_root> <out_dir>
Replace QA/test labels in the demo screenshots with neutral demo labels,
re-drawn in the apps' own font (Plus Jakarta Sans) and colours.
"""
import os, sys
from PIL import Image, ImageDraw, ImageFont

REPO, OUT = sys.argv[1], sys.argv[2]
os.makedirs(OUT, exist_ok=True)
FONTS = os.path.join(REPO, "ByteQuest-Mobile-App", "assets", "fonts")
def pj(weight, size): return ImageFont.truetype(os.path.join(FONTS, f"PlusJakartaSans-{weight}.ttf"), size)

def lum(c): return 0.299 * c[0] + 0.587 * c[1] + 0.114 * c[2]

def replace(im, rect, runs, bg_at=None, left=None, top=None):
    """Erase rect, then draw runs [(text, weight, size, color|None)] starting where the old text began.
    colour None = darkest pixel of the original text."""
    x0, y0, x1, y1 = rect
    px = im.load()
    bg = px[bg_at] if bg_at else px[x0, y0]
    dark = [(x, y) for y in range(y0, y1) for x in range(x0, x1) if lum(bg) - lum(px[x, y]) > 45]
    assert dark, f"no text found in {rect}"
    left = left if left is not None else min(x for x, _ in dark)
    top = top if top is not None else min(y for _, y in dark)
    ink = min((px[p] for p in dark), key=lum)
    ImageDraw.Draw(im).rectangle(rect, fill=bg)
    # draw at 4x and downsample, so small text keeps fractional spacing like a browser
    S = 4
    lw, lh = (x1 - left + 4) * S, (y1 - y0 + 12) * S
    layer = Image.new("RGBA", (lw, lh), (0, 0, 0, 0))
    d = ImageDraw.Draw(layer)
    x = 0.0
    for text, weight, size, col in runs:
        f = pj(weight, size * S)
        cap_top = f.getbbox("H")[1]
        d.text((x, (top - y0 + 4) * S - cap_top), text, font=f, fill=(col or ink) + (255,))
        x += f.getlength(text)
    small = layer.resize((lw // S, lh // S), Image.LANCZOS)
    base = im.crop((left, y0 - 4, left + small.width, y0 - 4 + small.height)).convert("RGBA")
    base.alpha_composite(small)
    clip = Image.new("L", small.size, 0)
    ImageDraw.Draw(clip).rectangle((0, 4, x1 - left, y1 - y0 + 4), fill=255)
    im.paste(base.convert("RGB"), (left, y0 - 4), clip)
    return im

def src(*p): return Image.open(os.path.join(REPO, "docs", *p)).convert("RGB")

# --- Evaluation Center
im = src("qa-production-2026-11-20", "d01-evaluation-center-released.jpg")
replace(im, (196, 426, 447, 441), [("COC1 M2 hardware assembly", 600, 10, None)])
replace(im, (196, 492, 452, 508), [("Homework – assembly checklist", 600, 10, None)])
replace(im, (196, 544, 505, 560), [("Quiz – ESD and memory", 600, 10, None)])
for y0, y1 in ((437, 449), (498, 511), (549, 560)):
    replace(im, (455, y0, 566, y1), [("Sample Learner", 500, 10, None)], left=457)
for y0, y1 in ((450, 462), (511, 523)):
    replace(im, (455, y0, 638, y1), [("CSS NC II – Section A · Nov 20, 2026", 400, 8, (150, 160, 175))], left=457)
replace(im, (788, 13, 864, 31), [("Instructor", 500, 11, None)])
im.save(os.path.join(OUT, "d01.png"))

# --- Analytics
im = src("qa-production-2026-11-20", "d02-analytics-test-class.jpg")
replace(im, (199, 283, 336, 300), [("CSS NC II – Section A", 500, 11, None)])
replace(im, (236, 435, 872, 447), [
    ("Active learners in CSS NC II – Section A (1 learner, 1 active in the period) · ", 400, 8, (100, 116, 139)),
    ("Period:", 700, 8, (30, 41, 59)),
    (" Oct 22, 2026 – Nov 20, 2026. Pending evaluations are counted separately and", 400, 8, (100, 116, 139))])
replace(im, (788, 13, 864, 31), [("Instructor", 500, 11, None)])
im.save(os.path.join(OUT, "d02.png"))

# --- Quiz preview: keep only the modal
im = src("qa-audit-2026-11-20", "w09-ai-quiz-preview.jpg")
replace(im, (181, 109, 350, 124), [("ESD and CPU handling quiz", 700, 10, None)], bg_at=(420, 130))
replace(im, (181, 137, 402, 149), [("Answer each question before the timer ends.", 400, 7, (110, 120, 135))], bg_at=(420, 130))
im.crop((174, 104, 466, 295)).save(os.path.join(OUT, "w09.png"))

# --- Learner progress
im = src("qa-audit-2026-11-20", "a12-progress-after-release-live.jpg")
for dy in (0, 452):
    replace(im, (52, 478 + dy, 590, 514 + dy), [("COC1 M2 assembly assessment", 700, 24, None)])
    replace(im, (52, 518 + dy, 590, 550 + dy), [("CSS NC II – Section A · COC1 · Install", 400, 20, None)])
im.save(os.path.join(OUT, "a12.png"))
print("cleaned")
