# The phones' quick button: ProHost's character (robot 10, new face, owner 2 Jan 2027) on a blue disc with a white ring. Near by he shows his head
# alone; every few seconds he comes up and folds his arms, waves or looks around (/quick.js plays it).
#   python3 quick-character.py <folder of see-through frames: fold00.png.. wave00.png.. look00.png..>
# writes public/img/quick-character.webp (still, = look00) and public/img/quick-{fold,wave,look}.webp (all frames of an act, 6 in a row).
# The frames are drawn in Blender from his own model by act.py, kept with the model in the project folder (prohost-incentive-ad/robot/phone-button).
import sys, os, glob
import numpy as np
from PIL import Image, ImageDraw
IN, OUT = sys.argv[1], os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../public/img/')
W, H, K = 92, 112, 2.5              # the picture in css px (the same in act.py and quick.css), and how much finer it is kept
D, UP, RING = 76, 2, 3              # the disc: how wide, how far above the picture's bottom, its white ring
w, h, S = round(W*K), round(H*K), 4
cx, cy = W/2, H - UP - D/2
def disc(r):
    m = Image.new('L', (w*S, h*S)); k = K*S; ImageDraw.Draw(m).ellipse(((cx-r)*k, (cy-r)*k, (cx+r)*k, (cy+r)*k), fill=255); return m.resize((w, h), Image.LANCZOS)
ring, inner = disc(D/2), disc(D/2 - RING)
t = np.clip((np.arange(h)/K - (cy - D/2))/D, 0, 1)[:, None]
blue = Image.fromarray(np.stack([np.broadcast_to(a + (b-a)*t, (h, w)) for a, b in ((92, 38), (150, 86), (214, 146))], -1).astype('uint8'))
ground = Image.new('RGBA', (w, h)); ground.paste((255, 255, 255, 255), (0, 0), ring); ground.paste(blue, (0, 0), inner)
keep = np.asarray(inner).astype(float)/255; keep[:round(cy*K)] = 1          # above the disc's middle he is whole, below it he stays inside the ring
def one(f):
    a = np.asarray(Image.open(f).convert('RGBA').resize((w, h), Image.LANCZOS)).copy(); a[..., 3] = (a[..., 3]*keep).astype('uint8'); return Image.alpha_composite(ground, Image.fromarray(a, 'RGBA'))
if __name__ == '__main__':
    one(IN + '/look00.png').save(OUT + 'quick-character.webp', quality=88, method=6)
    for act in ('fold', 'wave', 'look'):
        fs = sorted(glob.glob(f'{IN}/{act}[0-9][0-9].png')); s = Image.new('RGBA', (w*6, h*-(-len(fs)//6)))
        for i, f in enumerate(fs): s.paste(one(f), (i % 6*w, i//6*h))
        s.save(OUT + f'quick-{act}.webp', quality=74, alpha_quality=80, method=6); print(act, len(fs), s.size, os.path.getsize(OUT + f'quick-{act}.webp'))
