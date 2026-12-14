"""Render the ByteQuest narrated demo video.

Usage: python build.py <repo_root> <out_dir>
Narration uses the offline Windows SAPI voice (no network).
"""
import json, math, os, subprocess, sys, wave
from PIL import Image, ImageDraw, ImageFont, ImageFilter
import imageio_ffmpeg

REPO, OUT = sys.argv[1], sys.argv[2]
HERE = os.path.dirname(os.path.abspath(__file__))
WORK = os.path.join(HERE, "work")
os.makedirs(WORK, exist_ok=True)
os.makedirs(OUT, exist_ok=True)

W, H, FPS = 1920, 1080, 30
NAVY0, NAVY1 = (6, 18, 42), (10, 33, 80)
BLUE, BLUE_L, ORANGE = (11, 99, 246), (122, 172, 255), (255, 138, 31)
INK2 = (184, 196, 218)

F = "C:/Windows/Fonts/"
def font(name, size): return ImageFont.truetype(F + name, size)
F_LABEL = font("bahnschrift.ttf", 24)
F_T1 = font("segoeuib.ttf", 68)
F_T2 = font("segoeuiz.ttf", 68)
F_BODY = font("segoeui.ttf", 28)
F_CAP = font("segoeuisl.ttf", 34)
F_CHAP = font("bahnschrift.ttf", 17)

def p(*parts): return os.path.join(REPO, *parts)
CLEAN = os.path.join(HERE, "clean")  # screenshots with QA labels replaced (clean.py)
def c(name): return os.path.join(CLEAN, name)
AUD = ("docs", "qa-audit-2026-11-20")
LAB = ("docs", "qa-labs-2026-11-21")
PRD = ("docs", "qa-production-2026-11-20")
IMG = ("ByteQuest-Mobile-App", "assets", "images")

# ---------------------------------------------------------------- script
# Each line: (spoken text, caption text). Devices: kind phone/browser/card/logo/mascot,
# rings: (x, y) relative to the screenshot, shown from the given sentence index.
SCENES = [
    dict(chapter="Intro", label="CSS NC II  ·  CAPSTONE PROJECT",
         t1="Practice the bench.", t2="Prove the skill.",
         body="A gamified, simulation-first trainer for\nComputer Systems Servicing NC II.",
         devices=[dict(kind="mascot", src=p(*IMG, "Onboarding Get Started.png"))],
         lines=[("Meet Byte Quest: a gamified training app for Computer Systems Servicing, N.C. two.",
                 "Meet ByteQuest: a gamified training app for Computer Systems Servicing NC II."),
                ("Learners practice real technical tasks in a two-D workspace. Instructors review the evidence and release the results.",
                 "Learners practice real technical tasks in a 2D workspace. Instructors review the evidence and release the results.")]),
    dict(chapter="Hands-on missions", label="CHAPTER 01  ·  COC 1",
         t1="Twenty missions.", t2="Real equipment.",
         body="Inspect, install, connect, test and verify\nacross four competency tracks.",
         devices=[dict(kind="phone", src=p(*AUD, "a05-cooler-fan-cable-ram-a2-b2.jpg"),
                       rings=[(0.39, 0.47, 1), (0.64, 0.345, 1)]),
                  dict(kind="phone", src=p(*AUD, "a07-cables-routed.jpg"), rings=[(0.5, 0.45, 1)])],
         lines=[("Byte Quest has twenty missions across four competency tracks.", None),
                ("Here, a learner installs internal components. They seat the processor, mount the cooler, and fit memory in the slots the board manual specifies.", None)]),
    dict(chapter="Network cables", label="CHAPTER 02  ·  COC 2",
         t1="Every wire,", t2="in the right pin.",
         body="Drag each conductor into its channel,\nthen crimp and check against T568B.",
         devices=[dict(kind="phone", src=p(*LAB, "device-rj45-drag-pin4.jpg"), rings=[(0.44, 0.346, 0)]),
                  dict(kind="phone", src=p(*LAB, "device-rj45-t568b-crimped.jpg"), rings=[(0.5, 0.632, 1)])],
         lines=[("In see-oh-see two, learners terminate a network cable. They drag each conductor into its pin channel.",
                 "In COC 2, learners terminate a network cable. They drag each conductor into its pin channel."),
                ("After crimping, Byte Quest checks the wire order against the T five sixty-eight B standard.",
                 "After crimping, ByteQuest checks the wire order against the T568B standard.")]),
    dict(chapter="Test & troubleshoot", label="CHAPTER 03  ·  TROUBLESHOOTING",
         t1="Test it.", t2="Read it. Fix it.",
         body="Measured output shows exactly what failed,\nso every repair is a decision.",
         devices=[dict(kind="card", src=p(*PRD, "m09-mouse-post-two-faults.jpg"), title="Measured simulation output",
                       rings=[(0.5, 0.38, 1)]),
                  dict(kind="phone", src=p(*LAB, "device-pcie-p5-test-readings.jpg"), rings=[(0.5, 0.632, 1)])],
         lines=[("Missions don't stop at assembly. Learners run a test and read the measured output.", None),
                ("If the drive has no power or no data cable, the readout says so. The learner interprets the fault, repairs it, and runs the test again.", None)]),
    dict(chapter="Instructor review", label="CHAPTER 04  ·  WEB DASHBOARD",
         t1="Evaluate. Finalize.", t2="Then release.",
         body="Technical assessments, quiz essays and homework\nmove through every stage. None is skipped.",
         devices=[dict(kind="browser", src=c("d01.png"), url="ByteQuest · Evaluation Center",
                       rings=[(0.876, 0.582, 1)])],
         lines=[("On the web dashboard, instructors evaluate, finalize, and release every result.", None),
                ("Nothing reaches a learner before an instructor releases it.", None)]),
    dict(chapter="Instructor review", label="CHAPTER 04  ·  QUIZZES",
         t1="Build quizzes.", t2="Preview them first.",
         body="Review each question, then try the quiz\nexactly as a learner will see it.",
         devices=[dict(kind="card", src=c("w09.png"), title="Instructor quiz preview", max_w=700,
                       rings=[(0.055, 0.503, 0)])],
         lines=[("Instructors also build quizzes, review each question, and preview the quiz the way a learner will see it.", None)]),
    dict(chapter="Analytics", label="CHAPTER 05  ·  INSIGHTS",
         t1="Track every class,", t2="live.",
         body="Progress, competency, scores and assessment\nresults, filtered and exportable.",
         devices=[dict(kind="browser", src=c("d02.png"), url="ByteQuest · Analytics",
                       rings=[(0.66, 0.243, 0), (0.77, 0.89, 0)])],
         lines=[("Analytics show learner progress, assessment results, and quiz scores for each class, with live updates and C.S.V. export.",
                 "Analytics show learner progress, assessment results, and quiz scores for each class, with live updates and CSV export.")]),
    dict(chapter="Progress & rewards", label="CHAPTER 06  ·  LEARNER",
         t1="Released results.", t2="Earned rewards.",
         body="Criterion feedback from the instructor,\nplus points, levels and achievements.",
         devices=[dict(kind="phone", src=c("a12.png"), rings=[(0.215, 0.433, 0)]),
                  dict(kind="phone", src=p(*AUD, "a10-rewards.jpg"), rings=[(0.28, 0.255, 1)])],
         lines=[("When a result is released, it appears on the learner's progress screen, with feedback for each criterion.", None),
                ("Verified work earns points, levels, and achievements.", None)]),
    dict(chapter="Wrap-up", label="BYTEQUEST",
         t1="Inspect. Diagnose.", t2="Verify.",
         body="One mission at a time.",
         devices=[dict(kind="logo", src=p(*IMG, "ByteQuest Logo.png"))],
         lines=[("Byte Quest. Inspect, diagnose, and verify, one mission at a time.",
                 "ByteQuest. Inspect, diagnose, and verify, one mission at a time.")]),
]
CHAPTERS = []
for i, s in enumerate(SCENES):
    if not CHAPTERS or CHAPTERS[-1]["name"] != s["chapter"]:
        CHAPTERS.append(dict(name=s["chapter"], scenes=[i]))
    else:
        CHAPTERS[-1]["scenes"].append(i)

# ---------------------------------------------------------------- narration (offline SAPI)
lines = []
for si, s in enumerate(SCENES):
    for li, (say, cap) in enumerate(s["lines"]):
        lines.append(dict(id=f"s{si}_l{li}", say=say, path=os.path.join(WORK, f"s{si}_l{li}.wav")))
VOICE = os.environ.get("BQ_VOICE", os.path.join(HERE, "voices", "en_US-lessac-high.onnx"))
if os.path.exists(VOICE):
    # Piper neural voice, fully offline
    from piper import PiperVoice, SynthesisConfig
    pv = PiperVoice.load(VOICE)
    cfg = SynthesisConfig(length_scale=1.06)
    for l in lines:
        with wave.open(l["path"], "wb") as wf:
            pv.synthesize_wav(l["say"], wf, syn_config=cfg)
else:
    # fallback: Windows SAPI voice, also offline
    with open(os.path.join(WORK, "lines.json"), "w", encoding="utf-8") as f:
        json.dump(lines, f)
    subprocess.run(["powershell", "-NoProfile", "-ExecutionPolicy", "Bypass", "-File",
                    os.path.join(HERE, "tts.ps1"), os.path.join(WORK, "lines.json")], check=True)
for s in SCENES:  # captions default to the spoken text, spelled as written
    s["lines"] = [(say, cap or say.replace("Byte Quest", "ByteQuest")) for say, cap in s["lines"]]

def wav_len(path):
    with wave.open(path) as w: return w.getnframes() / w.getframerate()

LEAD, GAP, TAIL = 0.7, 0.45, 0.9
timeline, t = [], 0.0  # per scene: start, end, [(line_start, line_end, caption)]
for si, s in enumerate(SCENES):
    st, cur, segs = t, t + LEAD, []
    for li, (say, cap) in enumerate(s["lines"]):
        d = wav_len(os.path.join(WORK, f"s{si}_l{li}.wav"))
        segs.append((cur, cur + d, cap or say, os.path.join(WORK, f"s{si}_l{li}.wav")))
        cur += d + GAP
    end = cur - GAP + TAIL
    timeline.append(dict(start=st, end=end, segs=segs))
    t = end
TOTAL = t
print(f"total {TOTAL:.1f}s")

# audio track
with wave.open(timeline[0]["segs"][0][3]) as w0:
    params = w0.getparams()
rate, width, ch = params.framerate, params.sampwidth, params.nchannels
buf = bytearray(int(TOTAL * rate + 1) * width * ch)
for sc in timeline:
    for a, b, cap, path in sc["segs"]:
        with wave.open(path) as w:
            assert w.getframerate() == rate and w.getsampwidth() == width
            data = w.readframes(w.getnframes())
        off = int(a * rate) * width * ch
        buf[off:off + len(data)] = data
audio_path = os.path.join(WORK, "narration.wav")
with wave.open(audio_path, "wb") as w:
    w.setparams(params); w.writeframes(bytes(buf))

# ---------------------------------------------------------------- drawing helpers
def ease(x): x = max(0.0, min(1.0, x)); return 1 - (1 - x) ** 3

def rounded_mask(size, r):
    m = Image.new("L", size, 0)
    ImageDraw.Draw(m).rounded_rectangle([0, 0, size[0] - 1, size[1] - 1], r, fill=255)
    return m

def with_shadow(img, blur=28, off=18, alpha=150):
    pad = blur * 3
    out = Image.new("RGBA", (img.width + pad * 2, img.height + pad * 2), (0, 0, 0, 0))
    sh = Image.new("RGBA", out.size, (0, 0, 0, 0))
    sh.paste((0, 4, 16, alpha), (pad, pad + off, pad + img.width, pad + off + img.height), img.split()[3])
    out = Image.alpha_composite(out, sh.filter(ImageFilter.GaussianBlur(blur)))
    out.alpha_composite(img, (pad, pad))
    return out, pad

def make_device(d, max_h, max_w):
    """Return (rgba, screen_box_in_rgba) where screen_box maps ring coords."""
    raw = Image.open(d["src"]).convert("RGBA")
    src = Image.alpha_composite(Image.new("RGBA", raw.size, (255, 255, 255, 255)), raw).convert("RGB")
    k = d["kind"]
    if k == "phone":
        bez = 16
        sh_ = max_h - 2 * bez
        sw = round(src.width * sh_ / src.height)
        if sw + 2 * bez > max_w:
            sw = max_w - 2 * bez; sh_ = round(src.height * sw / src.width)
        scr = src.resize((sw, sh_), Image.LANCZOS)
        dev = Image.new("RGBA", (sw + 2 * bez, sh_ + 2 * bez), (0, 0, 0, 0))
        ImageDraw.Draw(dev).rounded_rectangle([0, 0, dev.width - 1, dev.height - 1], 54, fill=(14, 18, 28, 255),
                                              outline=(60, 72, 96, 255), width=2)
        dev.paste(scr, (bez, bez), rounded_mask(scr.size, 40))
        box = (bez, bez, sw, sh_)
    elif k == "browser":
        bar = 46
        sw = max_w; shh = round(src.height * sw / src.width)
        if shh + bar > max_h:
            shh = max_h - bar; sw = round(src.width * shh / src.height)
        scr = src.resize((sw, shh), Image.LANCZOS)
        dev = Image.new("RGBA", (sw, shh + bar), (0, 0, 0, 0))
        body = Image.new("RGBA", dev.size, (236, 240, 246, 255))
        dr = ImageDraw.Draw(body)
        for i, c in enumerate([(255, 95, 87), (254, 188, 46), (40, 200, 64)]):
            dr.ellipse([20 + i * 24, 16, 34 + i * 24, 30], fill=c)
        dr.rounded_rectangle([sw // 2 - 230, 9, sw // 2 + 230, 37], 14, fill=(255, 255, 255))
        dr.text((sw // 2, 23), d.get("url", ""), font=font("segoeui.ttf", 16), fill=(90, 102, 124), anchor="mm")
        body.paste(scr, (0, bar))
        dev.paste(body, (0, 0), rounded_mask(dev.size, 16))
        box = (0, bar, sw, shh)
    elif k == "card":
        head, padx = 64, 26
        sw = max_w - 2 * padx; shh = round(src.height * sw / src.width)
        if shh + head + padx > max_h:
            shh = max_h - head - padx; sw = round(src.width * shh / src.height)
        scr = src.resize((sw, shh), Image.LANCZOS)
        dev = Image.new("RGBA", (sw + 2 * padx, shh + head + padx), (0, 0, 0, 0))
        dr = ImageDraw.Draw(dev)
        dr.rounded_rectangle([0, 0, dev.width - 1, dev.height - 1], 26, fill=(255, 255, 255, 255))
        dr.text((padx, head // 2 + 4), d.get("title", ""), font=font("segoeuib.ttf", 24), fill=(15, 23, 42), anchor="lm")
        dev.paste(scr, (padx, head))
        box = (padx, head, sw, shh)
    elif k in ("logo", "mascot"):
        side = min(max_h, max_w)
        scr = src.convert("RGB").resize((side, side), Image.LANCZOS)
        dev = Image.new("RGBA", (side, side), (0, 0, 0, 0))
        dev.paste(scr, (0, 0), rounded_mask((side, side), 48))
        box = (0, 0, side, side)
    shadowed, pad = with_shadow(dev)
    return shadowed, (box[0] + pad, box[1] + pad, box[2], box[3])

def fade(img, a):
    if a >= 0.999: return img
    out = img.copy()
    out.putalpha(img.split()[3].point(lambda v: int(v * a)))
    return out

# background
bg = Image.new("RGB", (W, H))
dr = ImageDraw.Draw(bg)
for y in range(H):
    f = y / H
    dr.line([(0, y), (W, y)], fill=tuple(int(NAVY0[i] + (NAVY1[i] - NAVY0[i]) * f) for i in range(3)))
glow = Image.new("L", (W, H), 0)
ImageDraw.Draw(glow).ellipse([1000, 120, 1900, 1020], fill=70)
glow = glow.filter(ImageFilter.GaussianBlur(160))
bg = Image.composite(Image.new("RGB", (W, H), BLUE), bg, glow)
dr = ImageDraw.Draw(bg)
for x in range(0, W, 48):
    for y in range(0, H, 48):
        dr.point((x, y), fill=(40, 64, 112))
bg = bg.convert("RGBA")

# chapter strip geometry
STRIP_X0, STRIP_X1, STRIP_Y = 140, 1780, 56
ch_dur = [sum(timeline[i]["end"] - timeline[i]["start"] for i in c["scenes"]) for c in CHAPTERS]
ch_start = [timeline[c["scenes"][0]]["start"] for c in CHAPTERS]
gapx = 10
seg_w = (STRIP_X1 - STRIP_X0 - gapx * (len(CHAPTERS) - 1)) / len(CHAPTERS)

def draw_strip(fr, t):
    d = ImageDraw.Draw(fr)
    for i, c in enumerate(CHAPTERS):
        x0 = STRIP_X0 + i * (seg_w + gapx); x1 = x0 + seg_w
        prog = max(0.0, min(1.0, (t - ch_start[i]) / ch_dur[i]))
        active = ch_start[i] <= t < ch_start[i] + ch_dur[i]
        d.rounded_rectangle([x0, STRIP_Y, x1, STRIP_Y + 5], 3, fill=(38, 58, 100))
        if prog > 0:
            d.rounded_rectangle([x0, STRIP_Y, x0 + max(6, (x1 - x0) * prog), STRIP_Y + 5], 3,
                                fill=BLUE_L if active else (88, 128, 200))
        d.text((x0, STRIP_Y - 12), c["name"].upper(), font=F_CHAP,
               fill=(235, 241, 255) if active else (110, 130, 170), anchor="ls")

def wrap(text, fnt, maxw):
    words, out, cur = text.split(), [], ""
    for w_ in words:
        trial = (cur + " " + w_).strip()
        if fnt.getlength(trial) <= maxw: cur = trial
        else: out.append(cur); cur = w_
    out.append(cur)
    return out

def caption_layer(text):
    ls = wrap(text, F_CAP, 1400)
    lh = 46
    tw = max(F_CAP.getlength(l) for l in ls)
    img = Image.new("RGBA", (int(tw) + 64, lh * len(ls) + 30), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    d.rounded_rectangle([0, 0, img.width - 1, img.height - 1], 18, fill=(4, 10, 26, 205))
    for i, l in enumerate(ls):
        d.text((img.width // 2, 15 + lh * i + lh // 2), l, font=F_CAP, fill=(245, 248, 255), anchor="mm")
    return img

def text_layers(s):
    layers = []
    lab = Image.new("RGBA", (760, 40), (0, 0, 0, 0)); d = ImageDraw.Draw(lab)
    d.rounded_rectangle([0, 10, 26, 16], 3, fill=ORANGE)
    x = 40
    for ch_ in s["label"]:
        d.text((x, 26), ch_, font=F_LABEL, fill=BLUE_L, anchor="ls"); x += F_LABEL.getlength(ch_) + 2.5
    layers.append(lab)
    for txt, fnt, col in ((s["t1"], F_T1, (255, 255, 255)), (s["t2"], F_T2, BLUE_L)):
        im = Image.new("RGBA", (int(fnt.getlength(txt)) + 20, 92), (0, 0, 0, 0))
        ImageDraw.Draw(im).text((0, 72), txt, font=fnt, fill=col, anchor="ls")
        layers.append(im)
    bl = s["body"].split("\n")
    im = Image.new("RGBA", (760, 44 * len(bl) + 10), (0, 0, 0, 0))
    for i, l in enumerate(bl):
        ImageDraw.Draw(im).text((0, 34 + 44 * i), l, font=F_BODY, fill=INK2, anchor="ls")
    layers.append(im)
    return layers

# pre-build per-scene assets
RIGHT_X0, RIGHT_X1, TOP, BOT = 880, 1820, 105, 885
for si, s in enumerate(SCENES):
    devs = s["devices"]
    n = len(devs)
    x0_ = 800 if devs[0]["kind"] == "browser" else RIGHT_X0
    area_w = RIGHT_X1 - x0_; area_h = BOT - TOP
    built = []
    for d in devs:
        if d["kind"] == "phone":
            mw, mh = (area_w // n) - 30, area_h
        elif d["kind"] == "card":
            mw, mh = d.get("max_w", 470), area_h
        elif d["kind"] in ("logo", "mascot"):
            mw, mh = 720, 720
        else:
            mw, mh = area_w, area_h
        built.append(make_device(d, mh, mw))
    # layout: widths of visible device (excluding shadow pad) laid side by side with gap
    gap = 46
    vis = [(im.width - 2 * 84, im.height - 2 * 84) for im, _ in built]  # pad = blur*3 = 84
    tot = sum(v[0] for v in vis) + gap * (n - 1)
    x = x0_ + (area_w - tot) / 2
    pos = []
    for (im, box), v in zip(built, vis):
        y = TOP + (area_h - v[1]) / 2
        pos.append((x - 84, y - 84)); x += v[0] + gap
    s["_built"], s["_pos"] = built, pos
    s["_text"] = text_layers(s)
    s["_caps"] = [caption_layer(seg[2]) for seg in timeline[si]["segs"]]

# ---------------------------------------------------------------- render
def render_frame(t):
    fr = bg.copy()
    si = next(i for i, sc in enumerate(timeline) if t < sc["end"] or i == len(timeline) - 1)
    sc, s = timeline[si], SCENES[si]
    lt, dur = t - sc["start"], sc["end"] - sc["start"]
    out_a = 1.0 - ease((lt - (dur - 0.45)) / 0.45) if si < len(SCENES) - 1 else 1.0 - ease((lt - (dur - 0.9)) / 0.9)
    # text
    y = 330 if s["devices"][0]["kind"] not in ("logo", "mascot") else 360
    offsets = [0, 56, 140, 250]
    for i, layer in enumerate(s["_text"]):
        a = ease((lt - 0.08 * i) / 0.6) * out_a
        if a <= 0.01: continue
        dy = (1 - ease((lt - 0.08 * i) / 0.6)) * 30
        fr.alpha_composite(fade(layer, a), (140, int(y + offsets[i] + dy)))
    # devices
    for j, ((im, box), (px, py)) in enumerate(zip(s["_built"], s["_pos"])):
        k = ease((lt - 0.15 - 0.15 * j) / 0.8)
        a = k * out_a
        if a <= 0.01: continue
        fy = math.sin((t + j * 1.3) * 0.9) * 5
        ox, oy = int(px + (1 - k) * 80), int(py + fy)
        fr.alpha_composite(fade(im, a), (ox, oy))
        # rings
        dv = s["devices"][j]
        for rx, ry, from_line in dv.get("rings", []):
            segs = sc["segs"]
            t0 = segs[min(from_line, len(segs) - 1)][0] - sc["start"] + 0.2
            if lt < t0: continue
            rk = ease((lt - t0) / 0.5) * out_a
            cx = ox + box[0] + rx * box[2]; cy = oy + box[1] + ry * box[3]
            pulse = (lt - t0) % 1.6 / 1.6
            d = ImageDraw.Draw(fr)
            r0 = 24 + 4 * math.sin((lt - t0) * 3)
            d.ellipse([cx - r0, cy - r0, cx + r0, cy + r0], outline=ORANGE + (int(255 * rk),), width=5)
            r1 = r0 + 22 * pulse
            d.ellipse([cx - r1, cy - r1, cx + r1, cy + r1], outline=ORANGE + (int(160 * rk * (1 - pulse)),), width=3)
    # captions
    for (a_, b_, cap, _), cimg in zip(sc["segs"], s["_caps"]):
        if a_ - 0.15 <= t <= b_ + 0.25:
            a = min(ease((t - a_ + 0.15) / 0.2), ease((b_ + 0.25 - t) / 0.2))
            fr.alpha_composite(fade(cimg, a), ((W - cimg.width) // 2, 1040 - cimg.height))
    draw_strip(fr, t)
    # global fade in/out
    if t < 0.6 or t > TOTAL - 0.6:
        k = min(ease(t / 0.6), ease((TOTAL - t) / 0.6))
        fr = Image.blend(Image.new("RGBA", (W, H), (0, 0, 0, 255)), fr, k)
    return fr.convert("RGB")

ffmpeg = imageio_ffmpeg.get_ffmpeg_exe()
mp4 = os.path.join(OUT, "bytequest-demo.mp4")
proc = subprocess.Popen([ffmpeg, "-y", "-loglevel", "error",
                         "-f", "rawvideo", "-pix_fmt", "rgb24", "-s", f"{W}x{H}", "-r", str(FPS), "-i", "-",
                         "-i", audio_path,
                         "-c:v", "libx264", "-preset", "medium", "-crf", "20", "-pix_fmt", "yuv420p",
                         "-c:a", "aac", "-b:a", "160k", "-shortest", "-movflags", "+faststart", mp4],
                        stdin=subprocess.PIPE)
nframes = int(TOTAL * FPS)
poster_t = timeline[1]["start"] + 3.0
for fi in range(nframes):
    t = fi / FPS
    frame = render_frame(t)
    proc.stdin.write(frame.tobytes())
    if fi % 300 == 0: print(f"frame {fi}/{nframes}", flush=True)
proc.stdin.close(); proc.wait()
assert proc.returncode == 0
render_frame(timeline[0]["start"] + 4.0).save(os.path.join(OUT, "poster.jpg"), quality=90)

# ---------------------------------------------------------------- captions, chapters, transcript
def ts(x):
    h, r = divmod(x, 3600); m, s_ = divmod(r, 60)
    return f"{int(h):02d}:{int(m):02d}:{s_:06.3f}"
with open(os.path.join(OUT, "bytequest-demo.en.vtt"), "w", encoding="utf-8") as f:
    f.write("WEBVTT\n\n")
    for sc in timeline:
        for a, b, cap, _ in sc["segs"]:
            f.write(f"{ts(a)} --> {ts(b + 0.25)}\n{cap}\n\n")
with open(os.path.join(OUT, "bytequest-demo.chapters.vtt"), "w", encoding="utf-8") as f:
    f.write("WEBVTT\n\n")
    for c, st, d in zip(CHAPTERS, ch_start, ch_dur):
        f.write(f"{ts(st)} --> {ts(st + d)}\n{c['name']}\n\n")
chap_json = []
for c, st, d in zip(CHAPTERS, ch_start, ch_dur):
    chap_json.append(dict(title=c["name"], start=round(st, 2), end=round(st + d, 2),
                          narration=" ".join(seg[2] for i in c["scenes"] for seg in timeline[i]["segs"])))
with open(os.path.join(OUT, "chapters.json"), "w", encoding="utf-8") as f:
    json.dump(chap_json, f, indent=2)
with open(os.path.join(OUT, "transcript.md"), "w", encoding="utf-8") as f:
    f.write("# ByteQuest demonstration: narration\n\n")
    for c in chap_json:
        m, s_ = divmod(int(c["start"]), 60)
        f.write(f"## {m}:{s_:02d} {c['title']}\n\n{c['narration']}\n\n")
print("done", mp4, f"{TOTAL:.1f}s")
