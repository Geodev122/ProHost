"""Puts the app's own pages where shots.html?real=1 looks for them. usage: store_pictures_pages.py <android folder> <iphone en> <iphone ar> <ipad en> <ipad ar>
Pages 2-8 are the Android app's; the map (page 1) needs Google's map, so it is the same page taken on the simulator, without its status bar."""
import pathlib, sys
from PIL import Image
AND, *APPLE = map(pathlib.Path, sys.argv[1:6]); OUT = pathlib.Path(__file__).parent / "real"
PAGES = {2: "store_1_explore", 3: "store_2_place", 4: "store_3_times", 5: "store_4_rentals", 6: "store_5_places", 7: "store_6_requests", 8: "store_7_manage"}
def clean_corner(im, pt):
    """The iPad's window handle in the bottom corners (right, or left on an Arabic iPad), covered with the pixels beside it."""
    w, h = im.size; a = int(30 * pt)
    for x, src in ((w - a, w - 2 * a), (0, a)): im.paste(im.crop((src, h - a, src + a, h)), (x, h - a))
def put(im, kind, lang, n):
    d = OUT / kind / lang; d.mkdir(parents=True, exist_ok=True); im.convert("RGB").save(d / f"{n}.png")
for kind, lang, variant in (("phone", "en", "light"), ("phone", "ar", "ar"), ("tablet", "en", "tablet"), ("tablet", "ar", "tablet_ar"), ("wide", "en", "tabletwide")):
    for n, page in PAGES.items():
        f = AND / f"{page}_{variant}.png"
        if not f.is_file(): print("missing", f.name); continue
        if kind == "wide" and n == 2: f = AND / f"{page}_tablet.png"  # the wide search page holds the map, which this runner cannot draw
        im = Image.open(f)
        if kind == "wide" and n == 2: im = im.crop((0, int(32 * im.width / 834), im.width, int(32 * im.width / 834) + int(im.width * .7)))
        elif kind == "wide": im = im.crop((0, int(32 * im.width / 1194), im.width, im.height))
        put(im, kind, lang, n)
for i, (kind, lang) in enumerate((("phone", "en"), ("phone", "ar"), ("tablet", "en"), ("tablet", "ar"))):
    f = APPLE[i] / "02_explore_map.png"
    if not f.is_file(): print("missing map", kind, lang); continue
    im = Image.open(f).convert("RGB"); pt = im.width / (440 if kind == "phone" else 1032)
    # Apple's clock line goes (the frame draws its own), and so does the iPad's window handle in the corner.
    bar = int((61 if kind == "phone" else 25) * pt); im.paste(im.crop((0, bar, im.width, bar + 1)).resize((im.width, bar)), (0, 0))
    if kind == "tablet": clean_corner(im, pt)
    put(im.crop((0, int(28 * pt) if kind == "phone" else 0, im.width, im.height)), kind, lang, 1)
    if kind == "tablet" and lang == "en": put(im.crop((0, bar, im.width, bar + int(im.width * .7))), "wide", "en", 1)
