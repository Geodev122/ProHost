"""December 2026 Instagram video ad kit: 4 concepts x (Reel, post, Story) x (English, Lebanese Arabic) = 24 videos, all 9:16.

Reuses the pipeline: render.py (kit.html?v=&lang=&fmt=, silent MP4 + cover + events) → mix.py in kit mode
(narration from marketing/audio/voiceovers-kit-<lang>/ + ducked music + UI sounds) → export to marketing/kit-december/.
The narration comes from CI (.github/workflows/voiceover.yml with config kit_en.json / kit_ar.json); the ids match: k<v>_<fmt>.

The timeline follows the narration: `timing` turns report.json (line starts/ends, track length) into kit_timing.js.

usage: python kit.py timing                 kit_timing.js from marketing/audio/voiceovers-kit-*/report.json
       python kit.py render [k1_reel ...]   silent renders (all 24 by default; JOBS=3 in parallel)
       python kit.py mix                    voice + music + sound cues, per language and format
       python kit.py export                 → ../kit-december/{reels,posts,stories}/*.mp4 + *_cover.jpg, checks the specs
       python kit.py all                    timing, render, mix, export
needs: Python Playwright + imageio-ffmpeg + numpy + pillow, Chromium (CHROME=…)
"""
import json, os, pathlib, shutil, subprocess, sys
from concurrent.futures import ThreadPoolExecutor

HERE = pathlib.Path(__file__).resolve().parent
ROOT = HERE.parent                      # marketing/
OUT = HERE / "out" / "kit"              # staging (git-ignored)
DEST = ROOT / "kit-december"
LANGS = {"en": "english", "ar": "arabic"}
FMTS = {"reel": "reels", "post": "posts", "story": "stories"}   # every set is 9:16 (1080x1920)
NAMES = {"1": "empty-office", "2": "whole-month", "3": "by-the-hour", "4": "two-winners"}
MUSIC = {"1": "post1_hosts", "2": "post2_app", "3": "post7_hotel", "4": "story_dm_agent"}  # existing ProHost tracks

CRF = os.environ.get("CRF", "19")
MAX_MB = 15.0
PY = sys.executable
IDS = [f"k{v}_{f}" for v in NAMES for f in FMTS]


def run(cmd, env=None):
    subprocess.run(cmd, check=True, cwd=HERE, env={**os.environ, **(env or {})})


def timing():
    """kit_timing.js: {lang: {id: {lines: [[start, end], ...], length}}} from the narration reports."""
    tm = {}
    for lang, voice in LANGS.items():
        rep = json.loads((ROOT / "audio" / f"voiceovers-kit-{voice}" / "report.json").read_text(encoding="utf-8"))
        tm[lang] = {r["post"]: {"lines": [[l["start"], l["end"]] for l in r["lines"]], "length": r["trackSeconds"]}
                    for r in rep if r["post"] in IDS and r.get("flow")}
        missing = [i for i in IDS if i not in tm[lang]]
        if missing:
            sys.exit(f"no narration timing for {lang}: {missing}")
    (HERE / "kit_timing.js").write_text("// written by kit.py timing from marketing/audio/voiceovers-kit-*/report.json\nwindow.KIT_TIMING = "
                                        + json.dumps(tm) + ";\n", encoding="utf-8")
    return tm


def load_timing():
    js = (HERE / "kit_timing.js").read_text(encoding="utf-8")
    return json.loads(js[js.index("{"): js.rindex("}") + 1])


def cover_t(i, tm):  # the hook, fully on screen (concept 3: its second line, the question)
    lines = tm["lines"]
    return round(lines[1][1] - 0.1, 2) if i[1] == "3" else round(lines[0][1] - 0.1, 2)


def render(ids):
    tm = load_timing()
    jobs = [(i, lang) for i in ids for lang in LANGS]

    def one(job):
        i, lang = job
        v, fmt = i[1], i.split("_")[1]
        t = tm[lang][i]
        run([PY, "render.py", f"kit.html?v={v}&lang={lang}&fmt={fmt}", str(t["length"]), "30"],
            {"VIEWPORT": "1080x1920", "STEM": i, "OUT": str(OUT / lang), "COVER_T": str(cover_t(i, t)), "CRF": CRF, "FRAME": "jpeg"})
        return i, lang

    with ThreadPoolExecutor(int(os.environ.get("JOBS", 3))) as ex:
        for i, lang in ex.map(one, jobs):
            print("rendered", lang, i, flush=True)
    (OUT / "events").mkdir(parents=True, exist_ok=True)
    for i in ids:  # each language has its own timeline (its own narration)
        for lang in LANGS:
            shutil.copyfile(OUT / lang / f"{i}_events.json", OUT / "events" / f"{i}_{lang}_events.json")


def mix():
    tm = load_timing()
    music = OUT / "music.json"
    music.write_text(json.dumps({i: MUSIC[i[1]] for i in IDS}))
    for lang, voice in LANGS.items():
        ev = OUT / f"events_{lang}"
        ev.mkdir(parents=True, exist_ok=True)
        for i in IDS:
            shutil.copyfile(OUT / "events" / f"{i}_{lang}_events.json", ev / f"{i}_events.json")
            run([PY, "mix.py", i], {"VIDEOS": str(OUT / lang), "OUT_DIR": str(OUT / f"mix_{lang}"), "LENGTH": str(tm[lang][i]["length"]),
                                    "VOICE": f"audio/voiceovers-kit-{voice}", "MUSIC_MAP": str(music),
                                    "EVENTS_DIR": str(ev), "SCORE_DIR": str(OUT / "score")})


def probe(path):
    js = json.loads(subprocess.run(["ffprobe", "-v", "error", "-show_entries",
                                    "stream=codec_name,pix_fmt,width,height,r_frame_rate:format=duration,size",
                                    "-of", "json", str(path)], capture_output=True, text=True, check=True).stdout)
    v = next(s for s in js["streams"] if s.get("width"))
    a = next((s for s in js["streams"] if not s.get("width")), {})
    return {"v": v["codec_name"], "pix": v["pix_fmt"], "size": f'{v["width"]}x{v["height"]}', "fps": v["r_frame_rate"],
            "a": a.get("codec_name"), "sec": round(float(js["format"]["duration"]), 2), "mb": round(int(js["format"]["size"]) / 1e6, 2)}


def export():
    from PIL import Image
    rows = []
    for i in IDS:
        v, fmt = i[1], i.split("_")[1]
        folder = DEST / FMTS[fmt]
        folder.mkdir(parents=True, exist_ok=True)
        for lang in LANGS:
            name = f"{fmt}-v{v}-{NAMES[v]}-{lang}"
            src, dst = OUT / f"mix_{lang}" / f"{i}.mp4", folder / f"{name}.mp4"
            shutil.copyfile(src, dst)
            if probe(dst)["mb"] > MAX_MB:  # re-encode the picture a little smaller, keep the audio
                tmp = dst.with_suffix(".tmp.mp4")
                subprocess.run(["ffmpeg", "-nostdin", "-y", "-loglevel", "error", "-i", str(src), "-c:v", "libx264", "-crf", "23",
                                "-preset", "slow", "-pix_fmt", "yuv420p", "-r", "30", "-c:a", "copy", "-movflags", "+faststart", str(tmp)], check=True)
                tmp.replace(dst)
            Image.open(OUT / lang / f"{i}_cover.png").convert("RGB").save(folder / f"{name}_cover.jpg", quality=90, optimize=True)
            p = probe(dst)
            ok = (p["v"] == "h264" and p["a"] == "aac" and p["pix"] == "yuv420p" and p["fps"] == "30/1" and p["mb"] <= MAX_MB
                  and p["size"] == "1080x1920")
            rows.append((f"{FMTS[fmt]}/{name}.mp4", p, ok))
            print(f"{'ok ' if ok else 'BAD'} {FMTS[fmt]}/{name}.mp4  {p['size']} {p['sec']} s  {p['mb']} MB  {p['v']}/{p['a']} {p['pix']} {p['fps']}")
    if not all(r[2] for r in rows):
        sys.exit("some videos are out of spec")


if __name__ == "__main__":
    step = sys.argv[1] if len(sys.argv) > 1 else "all"
    ids = sys.argv[2:] or IDS
    if step in ("timing", "all"):
        print("timing:", {k: len(v) for k, v in timing().items()})
    if step in ("render", "all"):
        render(ids)
    if step in ("mix", "all"):
        mix()
    if step in ("export", "all"):
        export()
