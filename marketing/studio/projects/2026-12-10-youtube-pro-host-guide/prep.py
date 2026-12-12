#!/usr/bin/env python3
"""Prepares the Pro Host guide videos' inputs (10 Dec 2026).

    python3 prep.py ocr            OCR every screen in out/screens/ (Tesseract: eng, and ara+eng for the Arabic set)
    python3 prep.py find NAME TEXT  print the box and centre of TEXT on screen NAME (e.g. find auth_welcome_light "Create")
    python3 prep.py build          mask every price, place name and phone number (OCR hits + MANUAL below), bake the masks
                                   into out/masked/, and write data.js (voice line times, captions, image list) for guide.html

The screens come from the Design Screenshots workflow in tutorial mode:
    python3 scripts/migration/fetch_ref.py tutorial-v2 <this folder>/out/screens
House rules (marketing/studio/voice/prohost.md): no prices, no place names in videos. The sample data has neither in
the text we control, but the app shows the listing's governorate and country ("Beirut, Lebanon"), the drawer's market
("Lebanon market"), the phone prefix and sample rents; all of them are blurred here.
"""
import csv
import glob
import json
import os
import re
import subprocess
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.abspath(os.path.join(HERE, "../../../.."))
SCR, OCR, MASKED = (os.path.join(HERE, "out", d) for d in ("screens", "ocr", "masked"))

MONEY = re.compile(r"\$|USD|دولار|^\d[\d,]{2,}[5S8]$")   # Arabic OCR reads a trailing $ as 5, S or 8
PLACE = re.compile(r"Beirut|Lebanon|بيروت|لبنان|United|States|الولايات|المتحدة|961")
NEAR = re.compile(r"^[\d$.,+/()]+$|USD|دولار|مناوبة|يوم|/shift|/day|/mo|shift|day|•|·")

# Boxes OCR misses (x, y, w, h in render px), checked by eye on the contact sheets. Name = screen_variant.
PHONE = [190, 705, 450, 80]          # the sample WhatsApp number with its flag (+961)
TILES = [[60, 265, 480, 140], [620, 265, 480, 140]]   # the plan tiles' price and period rows (the store fills them)
CP_YIELD, CP_ZERO, CP_CAL = [547, 672, 179, 72], [646, 726, 67, 58], [360, 1731, 109, 58]   # Manage page amounts (EN)
CP_YIELD_AR, CP_ZERO_AR = [444, 685, 179, 73], [425, 740, 95, 62]
MANUAL = {
    "registration_2_light": [PHONE], "registration_2_ar": [PHONE],
    "requirements_host_light": [[250, 1070, 400, 75], [165, 2060, 350, 75]],
    "requirements_host_ar": [[250, 1070, 400, 75], [660, 2030, 350, 75]],
    "premium_tiles_light": TILES, "premium_tiles_ar": TILES,
    "drawer_host_light": [[260, 195, 340, 75], [452, 2190, 170, 65]],
    "drawer_host_ar": [[740, 200, 170, 75], [575, 2192, 100, 60]],
    "manage_listing_ar": [[425, 740, 95, 62]],                 # "0$" in the yield tile's comparison line
    "owner_analytics_yield_ar": [[600, 1632, 510, 72], [688, 478, 100, 55], [688, 665, 100, 55]],   # a city line; "0$" values
    "owner_analytics_yield_light": [[1019, 2146, 66, 58], [1019, 2311, 66, 58], [301, 2311, 66, 58]],  # "$0" read as "SO"
    # Change price: the dimmed Manage page behind the sheet (OCR misses dimmed text) and the typed new price
    "change_price_light": [CP_YIELD, CP_ZERO, CP_CAL], "change_price_slots_light": [CP_YIELD, CP_ZERO, CP_CAL],
    "change_price_new_light": [CP_YIELD, CP_ZERO, [80, 1998, 115, 72]], "change_price_impact_light": [CP_YIELD, CP_ZERO],
    "change_price_ar": [CP_YIELD_AR, CP_ZERO_AR], "change_price_slots_ar": [CP_YIELD_AR, CP_ZERO_AR],
    "change_price_new_ar": [CP_YIELD_AR, CP_ZERO_AR, [975, 1992, 115, 72]], "change_price_impact_ar": [CP_YIELD_AR, CP_ZERO_AR],
}
# OCR false alarms (the English model reading Arabic words as "$0555" and the like, or a "$" icon): a mask whose
# centre falls in one of these boxes is dropped. Each was checked by eye on the masked screen.
IGNORE = {
    "registration_2_ar": [[760, 2210, 80, 60]],
    "listing_wizard_3_empty_ar": [[920, 370, 140, 70], [935, 1305, 140, 70]],
    "listing_division_sheet_ar": [[955, 920, 140, 70], [910, 1885, 140, 70]],
    "listing_wizard_3_ar": [[920, 370, 140, 70]],
    "owner_hub_ar": [[165, 2455, 130, 60]],
    "notifications_ar": [[90, 1060, 120, 60], [90, 1360, 120, 60]],
    "manage_listing_ar": [[560, 310, 210, 60], [470, 2355, 230, 60]],
    "renting_progress_ar": [[140, 1785, 110, 60]],
    "owner_analytics_light": [[440, 775, 70, 60]],
    "owner_analytics_ar": [[665, 790, 70, 60]],
    "owner_analytics_yield_ar": [[700, 1955, 140, 60]],
    "change_price_impact_ar": [[497, 1546, 87, 57], [577, 1595, 156, 72], [436, 1722, 96, 56]],
}
# Solid patches (x, y, w, h, colour or None = the colour just below): Robolectric's map placeholder prints a
# Google Play services notice that a real phone never shows.
MAPNOTE = [[40, 905, 1090, 130, None]]
PATCH = {n: MAPNOTE for n in ("listing_wizard_1_light", "listing_wizard_1_ar", "listing_wizard_2_light", "listing_wizard_2_ar")}


def words(name):
    out = []
    for f in (f"{OCR}/{name}.tsv", f"{OCR}/{name}.eng.tsv", f"{OCR}/{name}.sparse.tsv"):
        if not os.path.exists(f):
            continue
        for r in csv.DictReader(open(f, encoding="utf-8"), delimiter="\t", quoting=csv.QUOTE_NONE):
            if r["level"] == "5" and (r["text"] or "").strip():
                out.append((r["text"].strip(), int(r["left"]), int(r["top"]), int(r["width"]), int(r["height"]),
                            (f, r["block_num"], r["par_num"], r["line_num"])))
    return out


def ocr():
    os.makedirs(OCR, exist_ok=True)
    jobs = []
    for p in sorted(glob.glob(f"{SCR}/*.png")):
        n = os.path.basename(p)[:-4]
        jobs.append(["tesseract", p, f"{OCR}/{n}", "-l", "ara+eng" if n.endswith("_ar") else "eng", "--psm", "3", "tsv"])
        if n.endswith("_ar"):  # digits and $ read better with the English model
            jobs.append(["tesseract", p, f"{OCR}/{n}.eng", "-l", "eng", "--psm", "3", "tsv"])
        # sparse text (psm 11) finds small numbers that page layout analysis skips
        jobs.append(["tesseract", p, f"{OCR}/{n}.sparse", "-l", "eng", "--psm", "11", "tsv"])
    env = dict(os.environ, OMP_THREAD_LIMIT="1")
    procs = []
    for j in jobs:
        procs.append(subprocess.Popen(j, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL, env=env))
        if len(procs) >= 4:
            procs.pop(0).wait()
    for p in procs:
        p.wait()
    print(len(jobs), "OCR runs")


def find(name, text):
    ws = words(name)
    for t, x, y, w, h, _ in ws:
        if text.lower() in t.lower():
            print(f"{t!r} box=({x},{y},{w},{h}) centre=({x + w // 2},{y + h // 2})")


def masks_for(name):
    ws = words(name)
    lines = {}
    for wd in ws:
        lines.setdefault(wd[5], []).append(wd)
    boxes = []
    for ln in lines.values():
        ln.sort(key=lambda w: w[1])
        hit = [i for i, w in enumerate(ln) if MONEY.search(w[0]) or PLACE.search(w[0])]
        for i in hit:
            lo = hi = i
            while lo > 0 and NEAR.search(ln[lo - 1][0]) and ln[lo][1] - (ln[lo - 1][1] + ln[lo - 1][3]) < 40:
                lo -= 1
            while hi < len(ln) - 1 and NEAR.search(ln[hi + 1][0]) and ln[hi + 1][1] - (ln[hi][1] + ln[hi][3]) < 40:
                hi += 1
            x0 = min(w[1] for w in ln[lo:hi + 1]); y0 = min(w[2] for w in ln[lo:hi + 1])
            x1 = max(w[1] + w[3] for w in ln[lo:hi + 1]); y1 = max(w[2] + w[4] for w in ln[lo:hi + 1])
            if y1 - y0 > 90:   # OCR boxes that swallowed a tall icon: keep a text-sized band
                y0 = (y0 + y1) // 2 - 35; y1 = y0 + 70
            boxes.append([x0 - 14, y0 - 12, x1 - x0 + 28, y1 - y0 + 24])
    inside = lambda b, r: r[0] <= b[0] + b[2] / 2 <= r[0] + r[2] and r[1] <= b[1] + b[3] / 2 <= r[1] + r[3]
    boxes = [b for b in boxes if not any(inside(b, r) for r in IGNORE.get(name, []))]
    boxes = [b for i, b in enumerate(boxes) if b not in boxes[:i]]
    boxes += [list(b) for b in MANUAL.get(name, [])]
    return boxes


def build():
    from PIL import Image, ImageDraw, ImageFilter
    os.makedirs(MASKED, exist_ok=True)
    report = {}
    for p in sorted(glob.glob(f"{SCR}/*.png")):
        n = os.path.basename(p)[:-4]
        im = Image.open(p).convert("RGB")
        for x, y, w, h, c in PATCH.get(n, []):
            ImageDraw.Draw(im).rectangle([x, y, x + w, y + h], fill=c or im.getpixel((x + w // 2, y + h + 30)))
        bx = masks_for(n)
        for x, y, w, h in bx:
            x, y = max(0, x), max(0, y)
            reg = im.crop((x, y, x + w, y + h))
            reg = reg.filter(ImageFilter.GaussianBlur(14)).filter(ImageFilter.GaussianBlur(10))
            im.paste(reg, (x, y))
        im.save(f"{MASKED}/{n}.png", optimize=False)
        report[n] = bx
    json.dump(report, open(f"{HERE}/out/masks.json", "w"), indent=0)
    print(sum(len(v) for v in report.values()), "masks on", len(report), "screens -> out/masked/")
    write_data()


def write_data():
    # voice line times (report.json of each voice folder) and captions (the voice lines, brand written ProHost)
    data = {"lines": {}, "caps": {}}
    for lang, folder, cfgf in (("en", "voiceovers-ytg-english", "ytg_en.json"), ("ar", "voiceovers-ytg-arabic", "ytg_ar.json")):
        rep = json.load(open(f"{ROOT}/marketing/audio/{folder}/report.json", encoding="utf-8"))
        data["lines"][lang] = {r["post"][-1]: [[l["start"], l["end"]] for l in r["lines"]] for r in rep}
        caps = {}
        for r in rep:
            v = r["post"][-1]
            out = []
            for i, l in enumerate(r["lines"], 1):
                t = l["text"]
                if lang == "en":
                    t = t.replace("Pro-Host", "ProHost").replace("'", "’").replace("...", "…")
                else:
                    if (v, i) in (("1", 1), ("2", 16)):
                        t = t.replace("Pro Host", "ProHost")
                    t = t.replace("...", "…")
                out.append(t)
            caps[v] = out
        data["caps"][lang] = caps
    with open(f"{HERE}/data.js", "w", encoding="utf-8") as f:
        f.write("// Generated by prep.py from the voice reports and scripts: voice line [start, end] (s) and captions.\n")
        f.write("window.YTG = " + json.dumps(data, ensure_ascii=False, indent=1) + ";\n")
    print("data.js written")


if __name__ == "__main__":
    cmd = sys.argv[1] if len(sys.argv) > 1 else "build"
    if cmd == "ocr":
        ocr()
    elif cmd == "find":
        find(sys.argv[2], sys.argv[3])
    else:
        build()
