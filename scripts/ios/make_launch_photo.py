#!/usr/bin/env python3
"""Bake the iOS launch screen photo (owner, 21 Dec 2026: the same blurred room from launch to sign-in).

The launch screen cannot run code, so it shows a baked copy of the app's BrandBackdrop: the pre-blurred room
(`app/src/main/res/drawable-nodpi/auth_background.webp`) under the same surface scrim (alpha 0.55 at the top, 0.78 at
35 %, 0.92 at the bottom; shared/.../ui/theme/BrandBackdrop.kt), once over the light surface (#FFFFFF) and once over the
dark surface (#1E2638). Writes ios/ProHost/Resources/Assets.xcassets/LaunchPhoto.imageset. Re-run it whenever the photo,
the scrim or the surface colours change:  python3 scripts/ios/make_launch_photo.py
"""
import json
import os

from PIL import Image

SRC = "app/src/main/res/drawable-nodpi/auth_background.webp"
OUT = "ios/ProHost/Resources/Assets.xcassets/LaunchPhoto.imageset"
STOPS = [(0.0, 0.55), (0.35, 0.78), (1.0, 0.92)]
SURFACES = {"launch_photo.png": (0xFF, 0xFF, 0xFF), "launch_photo_dark.png": (0x1E, 0x26, 0x38)}


def alpha_at(t: float) -> float:
    for (t0, a0), (t1, a1) in zip(STOPS, STOPS[1:]):
        if t <= t1:
            return a0 + (a1 - a0) * (t - t0) / (t1 - t0)
    return STOPS[-1][1]


def bake(photo: Image.Image, surface: tuple) -> Image.Image:
    w, h = photo.size
    scrim = Image.new("RGBA", (w, h))
    px = scrim.load()
    for y in range(h):
        a = round(255 * alpha_at(y / (h - 1)))
        for x in range(w):
            px[x, y] = (*surface, a)
    return Image.alpha_composite(photo.convert("RGBA"), scrim).convert("RGB")


def main() -> None:
    photo = Image.open(SRC)
    os.makedirs(OUT, exist_ok=True)
    for name, surface in SURFACES.items():
        bake(photo, surface).save(os.path.join(OUT, name), optimize=True)
    contents = {
        "images": [
            {"filename": "launch_photo.png", "idiom": "universal"},
            {"appearances": [{"appearance": "luminosity", "value": "dark"}],
             "filename": "launch_photo_dark.png", "idiom": "universal"},
        ],
        "info": {"author": "xcode", "version": 1},
    }
    with open(os.path.join(OUT, "Contents.json"), "w") as f:
        json.dump(contents, f, indent=2)
        f.write("\n")


if __name__ == "__main__":
    main()
