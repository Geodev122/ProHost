"""Render an animated HTML post (window.render(t)) to an Instagram-ready MP4 + a cover PNG.

usage: python render.py post1.html [seconds=15] [fps=30] [preview]
       python render.py "kit.html?v=1&lang=ar&fmt=reel" 24 30   (a query string selects a kit variant)
env:   VIEWPORT=1080x1920 (default 1080x1350), STEM=<output name>, OUT=<output dir> (default out/),
       COVER_T=<seconds> for the cover frame (default: the last frame), CRF=<x264 quality> (default 17),
       FRAME=jpeg to capture JPEG frames instead of PNG (faster)
"""
import json, os, subprocess, sys, pathlib
from playwright.sync_api import sync_playwright
import imageio_ffmpeg

HERE = pathlib.Path(__file__).parent
JPEG = os.environ.get("FRAME") == "jpeg"  # faster capture (q95 frames, same 4:2:0 as the MP4)
CHROME = os.environ.get("CHROME", "/opt/pw-browsers/chromium-1194/chrome-linux/chrome")

def main():
    name = sys.argv[1]
    secs = float(sys.argv[2]) if len(sys.argv) > 2 else 15
    fps = int(sys.argv[3]) if len(sys.argv) > 3 else 30
    preview = len(sys.argv) > 4
    name, _, query = name.partition("?")
    stem = os.environ.get("STEM") or pathlib.Path(name).stem
    out_dir = pathlib.Path(os.environ.get("OUT") or HERE / "out")
    out_dir.mkdir(parents=True, exist_ok=True)
    with sync_playwright() as p:
        b = p.chromium.launch(executable_path=CHROME, args=["--force-color-profile=srgb"])
        W, H = (int(v) for v in os.environ.get("VIEWPORT", "1080x1350").split("x"))
        pg = b.new_page(viewport={"width": W, "height": H}, device_scale_factor=1)
        pg.goto((HERE / name).as_uri() + ("?" + query if query else ""))
        pg.wait_for_function("document.fonts.ready.then(() => true)")
        pg.wait_for_function("Array.from(document.images).every(i => i.complete)")
        pg.wait_for_timeout(400)
        if preview:  # contact frames only
            for t in [float(x) for x in sys.argv[4].split(",")]:
                pg.evaluate(f"render({t})")
                pg.screenshot(path=str(out_dir / f"{stem}_t{t:05.2f}.png"))
            b.close()
            return
        ff = imageio_ffmpeg.get_ffmpeg_exe()
        mp4 = out_dir / f"{stem}.mp4"
        proc = subprocess.Popen(
            [ff, "-y", "-loglevel", "error", "-f", "image2pipe", "-framerate", str(fps), "-c:v", JPEG and "mjpeg" or "png", "-i", "-",
             *(["-vf", "scale=out_range=tv"] if JPEG else []),  # JPEG frames are full range; MP4s are standard range
             "-c:v", "libx264", "-pix_fmt", "yuv420p", "-crf", os.environ.get("CRF", "17"), "-preset", "slow", "-profile:v", "high",
             "-movflags", "+faststart", "-r", str(fps), str(mp4)],
            stdin=subprocess.PIPE)
        n = int(secs * fps)
        for f in range(n):
            pg.evaluate(f"render({f / fps})")
            proc.stdin.write(pg.screenshot(type="jpeg", quality=95) if JPEG else pg.screenshot(type="png"))
        proc.stdin.close()
        proc.wait()
        pg.evaluate(f"render({float(os.environ.get('COVER_T', secs - 0.05))})")
        pg.screenshot(path=str(out_dir / f"{stem}_cover.png"))
        # Instagram profile grid shows posts as a 3:4 centre crop (1012x1350)
        from PIL import Image
        Image.open(out_dir / f"{stem}_cover.png").crop((34, 0, 1046, 1350)).save(out_dir / f"{stem}_grid.png")
        (out_dir / f"{stem}_events.json").write_text(json.dumps(pg.evaluate("window.EVENTS || []")))
        b.close()
        print(f"{mp4} ({n} frames)")

main()
