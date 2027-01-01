"""Flat pictures used on the 3D props: the phone's screen (English, Arabic) and the subscription card."""
from PIL import Image,ImageDraw,ImageFont,ImageFilter
from fontTools.ttLib import TTFont
import os
I='/usr/share/fonts/opentype/inter/'; C=os.path.dirname(os.path.abspath(__file__))+'/../node_modules/@fontsource/cairo/files/cairo-arabic-800-normal.woff2'
t=TTFont(C); t.flavor=None; t.save('cairo800.ttf')
LOGO=Image.open(os.environ.get('LOGO_DIR','')+'ic_prohost_logo_brand.png').convert('RGBA'); LOGO=LOGO.crop(LOGO.getchannel('A').point(lambda v:255 if v>20 else 0).getbbox())
f=lambda n,s:ImageFont.truetype(I+n+'.otf',s)
ar=lambda s:ImageFont.truetype('cairo800.ttf',s,layout_engine=ImageFont.Layout.RAQM)
NV,CO,OR,ST=(0,25,74),(242,95,76),(254,90,29),(43,90,140)
def logo(im,x,y,w): l=LOGO.resize((w,round(w*LOGO.height/LOGO.width)),Image.LANCZOS); im.alpha_composite(l,(x-w//2,y-l.height//2))
def share(d,x,y,s,c=(255,255,255)):
    p=[(x-s,y),(x+s*.8,y-s*.95),(x+s*.8,y+s*.95)]; w=int(s*.32)
    d.line([p[0],p[1]],c,w); d.line([p[0],p[2]],c,w); [d.ellipse([a-s*.46,b-s*.46,a+s*.46,b+s*.46],c) for a,b in p]
def screen(lang):
    W,H=1024,2112; im=Image.new('RGBA',(W,H),(255,255,255,255)); d=ImageDraw.Draw(im); a=lang=='ar'
    for y in range(H):
        k=y/H; d.line([(0,y),(W,y)],(int(255-10*k),int(255-7*k),int(255-3*k),255))
    d.rounded_rectangle([352,46,672,128],41,(10,13,22)); logo(im,512,400,380)
    def tx(s,x,y,F,c): d.text((x,y),s,c,font=F,anchor='mm',**({'direction':'rtl','language':'ar'} if a and not s.isascii() else {}))
    tx('كودك' if a else 'Your code',512,700,ar(104) if a else f('Inter-Bold',92),(75,85,104))
    d.rounded_rectangle([64,800,960,1112],70,(229,237,246),ST,0)
    d.rounded_rectangle([64,800,960,1112],70,None,ST,12); tx('YOURNAME',512,958,f('Inter-ExtraBold',126),NV)
    d.rounded_rectangle([64,1190,960,1450],130,OR)
    if a: tx('شارك',440,1312,ar(138),(255,255,255)); share(d,728,1322,46)
    else: tx('Share',566,1322,f('Inter-ExtraBold',124),(255,255,255)); share(d,300,1322,46)
    for k,c in enumerate([ST,CO]):   # two people who joined with the code
        y=1630+k*200; sx=(lambda v:W-v) if a else (lambda v:v)
        def rr(x0,x1,h,col): x0,x1=sorted((sx(x0),sx(x1))); d.rounded_rectangle([x0,y-h,x1,y+h],h,col)
        cx=sx(150); d.ellipse([cx-66,y-66,cx+66,y+66],c); d.ellipse([cx-22,y-38,cx+22,y+6],(255,255,255)); d.pieslice([cx-42,y+8,cx+42,y+92],180,360,(255,255,255))
        rr(250,640-60*k,20,(205,213,225)); cx=sx(880); d.ellipse([cx-48,y-48,cx+48,y+48],(47,143,87)); d.line([(cx-22,y+2),(cx-5,y+19),(cx+24,y-15)],(255,255,255),13,joint='curve')
    d.rounded_rectangle([342,2030,682,2046],8,(10,13,22)); im=im.convert('RGB'); im.resize((496,1024),Image.LANCZOS).save(f'screen-{lang}.png')
def card():
    W,H=1408,880; im=Image.new('RGBA',(W,H)); px=ImageDraw.Draw(im)
    for x in range(W):
        k=x/W; px.line([(x,0),(x,H)],(int(18-14*k),int(54-28*k),int(128-50*k),255))
    o=Image.new('RGBA',(W*2,H*2),(0,0,0,0)); d=ImageDraw.Draw(o); d.ellipse([1560,-800,3160,800],(242,95,76,255)); d.ellipse([1960,-900,3360,500],(254,120,70,255)); im.alpha_composite(o.resize((W,H),Image.LANCZOS)); d=ImageDraw.Draw(im)
    for g in range(4): [d.ellipse([112+g*210+k*40,586,134+g*210+k*40,608],(255,255,255)) for k in range(4)]
    d.text((110,748),'PREMIUM',(255,255,255),font=f('Inter-ExtraBold',88),anchor='lm'); d.text((110,150),'ProHost',(255,255,255),font=f('Inter-ExtraBold',100),anchor='lm')
    im.convert('RGB').resize((704,440),Image.LANCZOS).save('card.png')
screen('en'); screen('ar'); card()
