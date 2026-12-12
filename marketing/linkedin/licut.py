"""LinkedIn cuts of the December kit's English feed videos: no "Link in bio" (pill patched out, narration ends before it).

Usage: python3 marketing/linkedin/licut.py marketing/linkedin/videos   (needs ffmpeg, numpy, Pillow)
Made 5 Dec 2026 for the LinkedIn plan (plan.py). The cut and patch times were measured on these exact source files;
re-measure them (silencedetect on the line wavs, frame profile of the end card) if the kit videos are re-rendered.
"""
import subprocess, sys, json, numpy as np, os, tempfile
from PIL import Image
SRC = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "kit-december", "posts")
OUT = sys.argv[1]
S = tempfile.mkdtemp(prefix="licut-")  # patch PNGs stay out of the repo
# cut = time (s) where the narrator's pause before "Link in bio" starts (line start + silencedetect in the line's wav)
CUTS = {"v1-empty-office": 10.34 + 3.150, "v2-whole-month": 12.56 + 1.519, "v3-by-the-hour": 10.49 + 2.749, "v4-two-winners": 11.38 + 5.127}
def frame(f, t):
    p = subprocess.run(["ffmpeg", "-v", "error", "-ss", f"{t:.3f}", "-i", f, "-frames:v", "1", "-f", "rawvideo", "-pix_fmt", "rgb24", "-"], capture_output=True).stdout
    return np.frombuffer(p, np.uint8).reshape(1920, 1080, 3).astype(int)
PATCH_FROM = {"v1-empty-office": 13.30, "v3-by-the-hour": 13.20, "v4-two-winners": 16.10}  # v2: the pill comes after the cut
rep = {}
for v, cut in CUTS.items():
    src = f"{SRC}/post-{v}-en.mp4"
    after = frame(src, cut + 0.30)
    # The pill fades in with the "Link in bio" line; PATCH_FROM = a pill-free moment of the static end card (measured with prof.py).
    if v not in PATCH_FROM:
        x0 = y0 = None
    t_before = PATCH_FROM.get(v)
    before = frame(src, t_before) if t_before else None
    end = cut + 0.30
    dst = f"{OUT}/linkedin-{v}-en.mp4"
    if before is not None:
        d = np.abs(before - after).sum(axis=2)
        ys, xs = np.where(d[1290:1480, 260:820] > 40)
        M, F = 34, 26  # margin around the pill, feathered edge (the end card's background drifts a little over time)
        y0, y1, x0, x1 = 1290 + ys.min() - M, 1290 + ys.max() + M, 260 + xs.min() - M, 260 + xs.max() + M
        rgb = before[y0:y1, x0:x1].astype(np.uint8); h, w = rgb.shape[:2]
        ry = np.clip(np.minimum(np.arange(h), np.arange(h)[::-1]) / F, 0, 1); rx = np.clip(np.minimum(np.arange(w), np.arange(w)[::-1]) / F, 0, 1)
        a = (np.outer(ry, rx) * 255).astype(np.uint8)
        pp = f"{S}/patch-{v}.png"; Image.fromarray(np.dstack([rgb, a]), "RGBA").save(pp)
        vf = f"[1:v]format=rgba[p];[0:v][p]overlay={x0}:{y0}:enable='gte(t,{t_before - 0.2:.2f})'[o];"
        ins = ["-i", src, "-loop", "1", "-i", pp]
    else:
        vf = "[0:v]null[o];"; ins = ["-i", src]; x1 = y1 = None
    vf += (f"[o]trim=0:{end:.3f},setpts=PTS-STARTPTS,tpad=stop_mode=clone:stop_duration=1.4[v];"
          f"[0:a]atrim=0:{end:.3f},asetpts=PTS-STARTPTS,afade=t=out:st={cut:.3f}:d=0.30,apad=pad_dur=1.4[a]")
    subprocess.run(["ffmpeg", "-v", "error", "-y", *ins, "-filter_complex", vf, "-map", "[v]", "-map", "[a]",
                    "-c:v", "libx264", "-preset", "medium", "-crf", "19", "-pix_fmt", "yuv420p", "-r", "30", "-c:a", "aac", "-b:a", "160k",
                    "-movflags", "+faststart", "-shortest", dst], check=True)
    rep[v] = {"cut": round(cut, 2), "patch_from": t_before, "box": [int(x0), int(y0), int(x1), int(y1)] if x0 is not None else None, "out": dst}
print(json.dumps(rep, indent=1))
