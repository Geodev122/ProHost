# The approved character (robot 10, new face, owner 2 Jan 2027) as the phones' quick button: a blue disc with a white ring, his head coming out
# over the top of it.   python3 quick-character.py <his close picture on the plain blue ground.jpg>   writes public/img/quick-character.webp
import sys, os
import numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage as nd
S=sys.argv[1]; OUT=os.path.join(os.path.dirname(os.path.abspath(__file__)),'../../public/img/quick-character.webp')
a=np.asarray(Image.open(S).convert('RGB')).astype(float); H,W,_=a.shape; y,x=np.mgrid[0:H,0:W]; u,v=x/W-.5,y/H-.5
known=(y<150)|((x<150)&(y<900))|((x>950)&(y<900))
B=np.stack([np.ones_like(u),u,v,u*u,v*v,u*v,v**3,u*u*v],-1); bg=np.stack([(B@np.linalg.lstsq(B[known],a[...,c][known],rcond=None)[0]) for c in range(3)],-1)
d=np.sqrt(((a-bg)**2).sum(-1)); print('background error',d[known].max().round(1))
al=np.clip((nd.gaussian_filter(d,.8)-14)/26,0,1); lab,n=nd.label(al>.5); k=np.argmax(nd.sum(al>.5,lab,range(1,n+1)))+1; body=nd.binary_fill_holes(lab==k); al=np.where(nd.binary_erosion(body,iterations=3),1,al*nd.binary_dilation(body,iterations=3))
f=np.where(al[...,None]>.05,np.clip((a-bg*(1-al[...,None]))/np.maximum(al[...,None],.25),0,255),a)
man=Image.fromarray(np.dstack([f,al*255]).clip(0,255).astype('uint8'),'RGBA')
# canvas in source pixels: disc centre, radius, ring
cx,cy,R,ring=546,742,520,44; top=130; box=(cx-R,top,cx+R,cy+R); w,h=box[2]-box[0],box[3]-box[1]; ss=2
def disc(r,dy=0):
    m=Image.new('L',(w*ss,h*ss)); dr=ImageDraw.Draw(m); X,Y=(cx-box[0])*ss,(cy-box[1]+dy)*ss; dr.ellipse((X-r*ss,Y-r*ss,X+r*ss,Y+r*ss),fill=255); return m.resize((w,h),Image.LANCZOS)
out=Image.new('RGBA',(w,h)); out.paste((255,255,255,255),(0,0),disc(R))
yy=np.linspace(0,1,h)[:,None]; g=np.stack([np.broadcast_to(c0+(c1-c0)*yy,(h,w)) for c0,c1 in ((92,38),(150,86),(214,146))],-1); out.paste(Image.fromarray(g.astype('uint8')),(0,0),disc(R-ring))
# him: whole above the disc's middle, inside the ring below it
m=man.crop(box); keep=np.asarray(disc(R-ring)).astype(float)/255; keep[:cy-box[1]]=1
mm=np.asarray(m).copy(); mm[...,3]=(mm[...,3]*keep).astype('uint8'); out=Image.alpha_composite(out,Image.fromarray(mm,'RGBA'))
o=out.resize((240,round(240*h/w)),Image.LANCZOS); print(o.size); o.save(OUT,quality=90,method=6,alpha_quality=100)
