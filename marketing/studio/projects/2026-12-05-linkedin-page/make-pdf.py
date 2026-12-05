"""Joins the exported slide JPEGs of a LinkedIn document into one PDF (one 1080x1350 page per slide)."""
import sys, glob
from PIL import Image
stem, dest = sys.argv[1], sys.argv[2]
files = sorted(glob.glob(f"out/{stem}-[0-9][0-9].jpg"))
imgs = [Image.open(f).convert("RGB") for f in files]
imgs[0].save(dest, save_all=True, append_images=imgs[1:], resolution=72, quality=95)
print(dest, len(imgs), "pages")
