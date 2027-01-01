"""The home page's building, as real models: three floors with two furnished rooms each, on a small square with trees. Every surface is lit
once in Blender (Cycles) and the light is kept in a picture per floor, so a phone only has to show it. Exports building.glb + light0..3.png.
Run: python3 building.py            (SPP=samples of the light, default 256 (160 is enough); LOOK=32 also renders look.png)"""
import sys,os; sys.argv=['x']; from lib import *
import bmesh
from mathutils import noise
SPP=int(os.environ.get('SPP','256')); S=reset(900,1000,64)
L=lambda h:lin(h)
# ---- materials ---------------------------------------------------------------------------------------------------------------------
def tex(n,kind,a,b,scale=1,r=.6):
    """wood boards, carpet or tiles, drawn by nodes"""
    m=mat(n,L(a),r); t=m.node_tree; P=t.nodes['Principled BSDF']; N=t.nodes.new; co=N('ShaderNodeTexCoord'); mp=N('ShaderNodeMapping'); t.links.new(co.outputs['Object'],mp.inputs[0]); mp.inputs['Scale'].default_value=(scale,)*3
    if kind in('boards','tiles'):
        k=N('ShaderNodeTexBrick'); k.inputs['Color1'].default_value=(*L(a),1); k.inputs['Color2'].default_value=(*L(b),1); k.inputs['Mortar'].default_value=(*[c*.62 for c in L(a)],1) if kind=='boards' else (*[min(1,c*.86) for c in L(a)],1)
        if kind=='boards': k.inputs['Brick Width'].default_value=.95; k.inputs['Row Height'].default_value=.125; k.inputs['Mortar Size'].default_value=.004; k.offset=.37
        else: k.inputs['Brick Width'].default_value=.25; k.inputs['Row Height'].default_value=.25; k.inputs['Mortar Size'].default_value=.006; k.offset=0
        k.inputs['Scale'].default_value=1; t.links.new(mp.outputs[0],k.inputs[0]); t.links.new(k.outputs[0],P.inputs['Base Color'])
    else:
        k=N('ShaderNodeTexNoise'); k.inputs['Scale'].default_value=60; r_=N('ShaderNodeValToRGB'); r_.color_ramp.elements[0].color=(*L(a),1); r_.color_ramp.elements[1].color=(*L(b),1); r_.color_ramp.elements[0].position=.35; r_.color_ramp.elements[1].position=.65; t.links.new(mp.outputs[0],k.inputs[0]); t.links.new(k.outputs[0],r_.inputs[0]); t.links.new(r_.outputs[0],P.inputs['Base Color'])
    return m
C=dict(wall='#F4F2EE',wallb='#DCE6F2',wallc='#F1DDD3',walld='#DDE8E0',slab='#22324E',slabt='#E9ECF1',col='#FBFBFC',wood='#B9844F',woodd='#8A5B34',oak='#D8B083',white='#F8F8F7',navy='#1E3A64',steel='#2B5A8C',sky='#8DB4DC',orange='#F0604B',coral='#F58B76',grey='#8D99A8',dark='#1B2433',leaf='#3F8F5A',leafd='#2C6E43',pot='#EFE7DC',cream='#F0E4D2',mint='#A9CDBB',gold='#C89B4C',paper='#FFFFFF',book1='#D9573F',book2='#2F6CA8',book3='#E6B24A',book4='#4E8A68',lilac='#B9A7CC',skin='#E9EEF5')
MT={k:mat(k,L(v),.5) for k,v in C.items()}
MT['floorw']=tex('floorw','boards','#C99A68','#BC8B59'); MT['floord']=tex('floord','boards','#A87448','#9A6840'); MT['tile']=tex('tile','tiles','#EAF0F6','#E4ECF4'); MT['carpet']=tex('carpet','carpet','#54708F','#4B6684'); MT['carpetg']=tex('carpetg','carpet','#B9C6BE','#AEBDB4'); MT['rug']=tex('rug','carpet','#F3A493','#EE9482'); MT['pave']=tex('pave','tiles','#C9D2DF','#C2CCDA',.8); MT['grass']=tex('grass','carpet','#6BAF78','#5FA36D'); MT['road']=mat('road',L('#39475C'),.9)
MT['lamp']=mat('lamp',(1,1,1),.5,emit=(1,.80,.55),es=5); MT['screen']=mat('screen',(.02,.03,.05),.3,emit=(.30,.55,.95),es=.9); MT['scr2']=mat('scr2',(.02,.03,.05),.3,emit=(.95,.97,1),es=1.0); MT['window']=mat('window',(.5,.7,.9),.3,emit=(.56,.76,1),es=.8)
# ---- shapes ------------------------------------------------------------------------------------------------------------------------
G=None      # the list the pieces go to
def add(me,m,loc=(0,0,0),rz=0,rx=0,ry=0):
    me.materials.clear(); me.materials.append(MT[m]); me.transform(Matrix.Translation(loc)@Matrix.Rotation(R(rz),4,'Z')@Matrix.Rotation(R(ry),4,'Y')@Matrix.Rotation(R(rx),4,'X')); G.append(me); return me
def bx(w,d,h,b=.012,seg=2):
    bm=bmesh.new(); bmesh.ops.create_cube(bm,size=1); bmesh.ops.scale(bm,vec=(w,d,h),verts=bm.verts); b=min(b,w*.45,d*.45,h*.45)
    if b>0: bmesh.ops.bevel(bm,geom=bm.edges[:],offset=b,segments=seg,profile=.5,affect='EDGES')
    me=bpy.data.meshes.new('b'); bm.to_mesh(me); bm.free(); smooth(me,50); return me
def B(m,x,y,z,w,d,h,b=.012,rz=0,seg=2,**k): return add(bx(w,d,h,b,seg),m,(x,y,z+h/2),rz,**k)   # x,y centre; z bottom
def cyl(r,h,r2=None,n=24,b=.006):
    r2=r if r2 is None else r2; me=lathe([(1e-4,0),(r-b,0),(r,b),(r2,h-b),(r2-b,h),(1e-4,h)],n); bm=bmesh.new(); bm.from_mesh(me); bmesh.ops.remove_doubles(bm,verts=bm.verts,dist=2e-4); bmesh.ops.recalc_face_normals(bm,faces=bm.faces); bm.to_mesh(me); bm.free(); smooth(me,50); return me
def Y(m,x,y,z,r,h,r2=None,n=24,b=.006): return add(cyl(r,h,r2,n,b),m,(x,y,z))
def ball(m,x,y,z,r,sq=1,sub=2,rough=0,seed=0):
    bm=bmesh.new(); bmesh.ops.create_icosphere(bm,subdivisions=sub,radius=r)
    for v in bm.verts:
        if rough: v.co*=1+rough*noise.noise(v.co*(2.2/r)+Vector((seed,seed*2,0)))
        v.co.z*=sq
    me=bpy.data.meshes.new('s'); bm.to_mesh(me); bm.free(); smooth(me,80); return add(me,m,(x,y,z))
def leafplant(x,y,z,s=1,seed=1,pot='pot'):
    rng=np.random.default_rng(seed); Y(pot,x,y,z,.060*s,.13*s,.078*s,20)
    for i in range(13):
        a=i*2.4+rng.uniform(-.3,.3); up=rng.uniform(.25,.95); l=rng.uniform(.20,.30)*s; V=[];F=[]; n=5
        for k in range(n+1):
            t=k/n; r=.02*s+l*t*(1-.35*up); h=.12*s+l*(up*1.5*t-.55*t*t); w=.045*s*math.sin(math.pi*min(1,.15+.85*t))+.002; c=Vector((r*math.cos(a),r*math.sin(a),h)); p=Vector((-math.sin(a),math.cos(a),0))*w; V+=[c-p,c+Vector((0,0,-.010*s)),c+p]
        for k in range(n): q=3*k; F+=[(q,q+1,q+4,q+3),(q+1,q+2,q+5,q+4)]
        me=bpy.data.meshes.new('lf'); me.from_pydata(V,[],F); bm=bmesh.new(); bm.from_mesh(me)
        g=bmesh.ops.duplicate(bm,geom=bm.faces[:])['geom']; fs=[e for e in g if isinstance(e,bmesh.types.BMFace)]; bmesh.ops.reverse_faces(bm,faces=fs); vs=[e for e in g if isinstance(e,bmesh.types.BMVert)]; [setattr(v,'co',v.co-v.normal*.0015) for v in vs]; bm.to_mesh(me); bm.free(); smooth(me,80); add(me,'leaf' if i%3 else 'leafd',(x,y,z))
def chair(x,y,z,rz,m='steel',s=1):
    """a shell chair on a four-star foot; faces -y before the turn"""
    a=len(G); B(m,0,0,.20*s,.20*s,.19*s,.030*s,.014,seg=3); add(bx(.20*s,.030*s,.21*s,.014,3),m,(0,.095*s,.345*s),rx=-9); Y('grey',0,0,.03*s,.011*s,.17*s,n=10)
    for k in range(2): B('dark',0,0,.012*s,.19*s,.022*s,.016*s,.005,rz=45+90*k,seg=1)
    M_=Matrix.Translation((x,y,z))@Matrix.Rotation(R(rz),4,'Z'); [g.transform(M_) for g in G[a:]]
def stool(x,y,z,m): Y(m,x,y,z+.21,.078,.035,n=24,b=.012); Y('grey',x,y,z+.01,.010,.2,n=10); Y('grey',x,y,z,.065,.012,n=20,b=.004)
def table(m,x,y,z,w,d,h=.30,leg='white',rz=0,t=.026):
    a=len(G); B(m,0,0,h-t,w,d,t,.010,seg=2)
    for sx in(-1,1):
        for sy in(-1,1): B(leg,sx*(w/2-.03),sy*(d/2-.03),0,.022,.022,h-t,.004,seg=1)
    M_=Matrix.Translation((x,y,z))@Matrix.Rotation(R(rz),4,'Z'); [g.transform(M_) for g in G[a:]]
def laptop(x,y,z,rz,m='grey'):
    a=len(G); B(m,0,0,0,.125,.085,.008,.003,seg=1); add(bx(.125,.006,.085,.003,1),m,(0,.052,.047),rx=-14); add(bx(.113,.002,.073,0),'scr2',(0,.0475,.047),rx=-14); M_=Matrix.Translation((x,y,z))@Matrix.Rotation(R(rz),4,'Z'); [g.transform(M_) for g in G[a:]]
def pendant(x,y,ztop,drop,m='orange',r=.075):
    Y('dark',x,y,ztop-drop,.0035,drop,n=6,b=.001); me=lathe([(.016,.075),(.022,.07),(r*.75,.035),(r,0),(r-.006,0),(r*.70,.03),(.012,.062)],28); bm=bmesh.new(); bm.from_mesh(me); bmesh.ops.recalc_face_normals(bm,faces=bm.faces); bm.to_mesh(me); bm.free(); smooth(me,60); add(me,m,(x,y,ztop-drop-.06)); ball('lamp',x,y,ztop-drop-.045,.024)
def frame(x,y,z,w,h,art,m='woodd',side='back'):
    if side=='back': B(m,x,y-.008,z,w,.016,h,.004,seg=1); B('paper',x,y-.018,z+.014,w-.028,.004,h-.028,0); [B(c,x+dx*w,y-.021,z+dz*h,ww*w,.003,hh*h,0) for c,dx,dz,ww,hh in art]
    else: B(m,x-.008,y,z,.016,w,h,.004,seg=1); B('paper',x-.018,y,z+.014,.004,w-.028,h-.028,0); [B(c,x-.021,y+dx*w,z+dz*h,.003,ww*w,hh*h,0) for c,dx,dz,ww,hh in art]
def shelf(x,y,z,w,h,rows,seed=3,m='white',d=.16):
    """against the back wall, open to the front"""
    rng=np.random.default_rng(seed); t=.014; B(m,x,y-.006,z,w,.012,h,0); [B(m,x+s*(w/2-t/2),y-d/2,z,t,d,h,.003,seg=1) for s in(-1,1)]
    for k in range(rows+1): B(m,x,y-d/2,z+k*(h-t)/rows,w,d,t,.003,seg=1)
    for k in range(rows):
        q=x-w/2+t+.01; top=(h-t)/rows-t
        while q<x+w/2-t-.03:
            if rng.random()<.16: q+=.05; continue
            bw=rng.uniform(.014,.030); bh=top*rng.uniform(.62,.90); B(['book1','book2','book3','book4','cream','navy'][rng.integers(6)],q+bw/2,y-d*.52,z+k*(h-t)/rows+t,bw,d*.68,bh,.003,seg=1); q+=bw+.0015
def sofa(x,y,z,w,rz,m):
    a=len(G); B(m,0,0,.05,w,.30,.12,.035,seg=3); add(bx(w,.10,.26,.04,3),m,(0,.13,.24),rx=-7); [B(m,s*(w/2-.03),-.01,.05,.075,.31,.19,.034,seg=3) for s in(-1,1)]; n=2 if w>.5 else 1
    for k in range(n): cw=(w-.15)/n; B(m,-w/2+.075+cw*(k+.5),-.025,.165,cw-.006,.24,.055,.022,seg=3)
    [B('woodd',sx*(w/2-.05),sy*.11,0,.02,.02,.055,.003,seg=1) for sx in(-1,1) for sy in(-1,1)]; M_=Matrix.Translation((x,y,z))@Matrix.Rotation(R(rz),4,'Z'); [g.transform(M_) for g in G[a:]]
# ---- the floors: x -1.5..1.5, y -1.05 (front)..1.05 (back), one every 1.40 -----------------------------------------------------------
W,D,FH,SL=3.0,2.1,1.40,.11; FL=[]
def sheet(c,u0,u1,holes,z,H,P,flip=False):
    """a wall in one piece: its face with the openings, the openings' sides, its top and its two ends. P(u, height, depth) -> place"""
    us=sorted({u0,u1,*[v for h in holes for v in h[:2]]}); vs=sorted({0,H,*[v for h in holes for v in h[2:]]}); bm=bmesh.new(); K={}
    def V(u,v,d):
        k=(round(u,4),round(v,4),d)
        if k not in K: K[k]=bm.verts.new(P(u,z+v,d))
        return K[k]
    def F(*p): bm.faces.new([V(*q) for q in(p[::-1] if flip else p)])
    for i in range(len(us)-1):
        for j in range(len(vs)-1):
            a,b,l,h=us[i],us[i+1],vs[j],vs[j+1]
            if not any(a>=o[0]-1e-6 and b<=o[1]+1e-6 and l>=o[2]-1e-6 and h<=o[3]+1e-6 for o in holes): F((a,l,0),(b,l,0),(b,h,0),(a,h,0))
        F((us[i],H,0),(us[i+1],H,0),(us[i+1],H,.06),(us[i],H,.06))
    for j in range(len(vs)-1): F((u0,vs[j],.06),(u0,vs[j],0),(u0,vs[j+1],0),(u0,vs[j+1],.06)); F((u1,vs[j],0),(u1,vs[j],.06),(u1,vs[j+1],.06),(u1,vs[j+1],0))
    for a,b,l,h in holes: F((a,l,.06),(b,l,.06),(b,l,0),(a,l,0)); F((a,l,0),(a,h,0),(a,h,.06),(a,l,.06)); F((b,l,.06),(b,h,.06),(b,h,0),(b,l,0))
    me=bpy.data.meshes.new('wall'); bm.to_mesh(me); bm.free(); add(me,c)
def shell(z,lv,cl,cr,fl,fr):
    top=lv==2; H=FH-SL if not top else .92
    sl=B('slab',0,0,z-SL,W+.10,D+.10,SL,.022,seg=3); bm=bmesh.new(); bm.from_mesh(sl); bmesh.ops.delete(bm,geom=[f for f in bm.faces if abs(f.normal.z)>.95],context='FACES'); bm.to_mesh(sl); bm.free(); B('slab',0,0,z-.014,W+.06,D+.06,.008,0)
    B(fl,-.75,0,z,1.5,D,.006,0); B(fr,.75,0,z,1.5,D,.006,0)
    def wall(c,x0,x1,holes):
        sheet(c,x0,x1,holes,z,H,lambda u,v,d:(u,D/2-.06+d,v))
        for a,b,zb,zt in holes:
            B('window',(a+b)/2,D/2-.012,z+zb,b-a,.008,zt-zb,0)
            for m_,w_ in((a+.01,.02),(b-.01,.02),((a+b)/2,.014)): B('white',m_,D/2-.03,z+zb,w_,.05,zt-zb,.003,seg=1)
            B('white',(a+b)/2,D/2-.045,z+zb-.012,b-a+.03,.075,.022,.004,seg=1); B('white',(a+b)/2,D/2-.03,z+zt-.018,b-a,.05,.018,.003,seg=1)
    return wall,H
def rail(z):
    """the white posts and floor edge; the glass and its rails are live (metal and glass reflect)"""
    for x,y in((-1.47,-1.02),(0,-1.02),(1.47,-1.02),(-1.47,0)): B('col',x,y,z,.05,.05,FH-SL,.008,seg=2)
def sidewall(c,z,H,hole=None):
    x=W/2-.03; sheet(c,-D/2,D/2,[hole] if hole else [],z,H,lambda u,v,d:(W/2-.06+d,u,v),True)
    if not hole: return
    a,b,zb,zt=hole; B('window',x+.018,(a+b)/2,z+zb,.008,b-a,zt-zb,0)
    for m_ in(a+.01,b-.01,(a+b)/2): B('white',x,m_,z+zb,.05,.018,zt-zb,.003,seg=1)
    B('white',x-.015,(a+b)/2,z+zb-.012,.075,b-a+.03,.022,.004,seg=1); B('white',x,(a+b)/2,z+zt-.018,.05,b-a,.018,.003,seg=1)
def partition(c,z,H): B(c,0,.42,z,.05,1.20,H,.004,seg=1)
bk=D/2-.06
# --- ground floor: meeting room, training room
G=[]; z=0; wall,H=shell(z,0,0,0,'floorw','carpet'); wall('wall',-1.5,0,[(-.44,-.14,.34,1.02)]); wall('wallb',0,1.5,[]); sidewall('wallb',z,H,(-.55,.35,.42,1.02)); partition('wall',z,H); rail(z)
Y('oak',-.76,-.08,z+.285,.01,.01,n=6); me=rbox(.98,.46,.032,.20,4,.012); add(me,'wood',(-.76,-.08,z+.30)); [B('dark',-.76+s*.24,-.08,z,.05,.24,.285,.01) for s in(-1,1)]
for i,x in enumerate((-1.06,-.76,-.46)): chair(x,.28,z,0,'steel'); chair(x,-.44,z,180,'steel')
chair(-1.37,-.08,z,90,'orange'); [laptop(x,y,z+.318,r) for x,y,r in((-1.02,-.18,180),(-.52,.02,0))]; [B('paper',x,y,z+.317,.07,.095,.002,0,rz=r) for x,y,r in((-.74,-.20,12),(-.80,.04,-8))]; Y('white',-.88,-.06,z+.316,.016,.03,n=12)
B('dark',-.98,bk-.012,z+.46,.74,.024,.44,.008); B('screen',-.98,bk-.026,z+.475,.71,.004,.41,0); [B(c,x,bk-.029,z+.50,.055,.003,h_,0) for c,x,h_ in(('coral',-1.20,.10),('orange',-1.12,.17),('book3',-1.04,.14),('coral',-.96,.24),('orange',-.88,.30))]; B('white',-.73,bk-.029,z+.72,.12,.003,.02,0); B('white',-.74,bk-.029,z+.68,.10,.003,.012,0)
[pendant(x,-.08,z+FH-SL,.50,'orange') for x in(-1.06,-.76,-.46)]; leafplant(-.16,-.62,z,1.05,4); leafplant(-1.34,.84,z,1.25,7)
for r,y in enumerate((.22,-.20,-.62)):
    for c,x in enumerate((.50,1.05)):
        table('white',x,y,z,.46,.19,.27,'grey')
        for dx in(-.11,.11): chair(x+dx,y-.17,z,180,'orange' if (r+c)%3 else 'steel',.84)
        laptop(x-.10,y,z+.27,180) if (r+c)%2 else B('paper',x+.1,y,z+.27,.09,.065,.003,0,rz=8)
B('white',.68,bk-.010,z+.42,.82,.020,.52,.008); B('scr2',.68,bk-.022,z+.445,.77,.003,.47,0); [B(c,.68+dx,bk-.025,z+.50+dz,w_,.003,h_,0) for c,dx,dz,w_,h_ in(('steel',-.18,.30,.34,.035),('grey',-.18,.24,.34,.014),('grey',-.21,.20,.28,.014),('coral',.20,.02,.06,.16),('steel',.28,.02,.06,.26),('coral',.12,.02,.06,.10))]
B('wood',1.24,.66,z,.20,.15,.34,.012); add(bx(.22,.17,.018,.005),'woodd',(1.24,.66,z+.355),rx=8); leafplant(.15,.82,z,1.1,9); [B('lamp',x,y,z+FH-SL-.014,.34,.05,.012,.003,seg=1) for x in(.50,1.05) for y in(.25,-.45)]
FL.append(G)
# --- first floor: private office, coworking
G=[]; z=FH; wall,H=shell(z,1,0,0,'floord','floorw'); wall('wallb',-1.5,0,[(-1.36,-.74,.36,1.04)]); wall('walld',0,1.5,[(.72,1.36,.36,1.04)]); sidewall('walld',z,H,(-.60,.30,.36,1.04)); partition('wall',z,H); rail(z)
add(rbox(1.02,.86,.012,.08,3,.004),'rug',(-.80,-.05,z+.012)); table('wood',-.82,.16,z,.76,.36,.31,'dark'); B('woodd',-.54,.16,z+.02,.17,.30,.25,.006); chair(-.82,.42,z,0,'navy',1.25); chair(-1.0,-.28,z,180,'orange',1.1); chair(-.62,-.28,z,180,'orange',1.1)
B('dark',-.82,.18,z+.31,.10,.07,.006,.002,seg=1); B('dark',-.82,.19,z+.31,.02,.012,.07,0); B('dark',-.82,.185,z+.37,.27,.014,.165,.005); B('scr2',-.82,.194,z+.377,.255,.003,.15,0); B('white',-.82,.27,z+.311,.16,.05,.006,.002,seg=1); [B(c,-1.09,.10,z+.31+k*.014,.10,.075,.013,.002,rz=k*7,seg=1) for k,c in enumerate(('book2','cream','book1'))]; Y('orange',-.56,.08,z+.31,.018,.04,n=14)
shelf(-.33,bk,z,.50,1.02,5,5,'oak'); leafplant(-1.33,.80,z,1.3,12); leafplant(-.15,-.78,z,1.0,13); frame(-.56,bk,z+1.0,.001,.001,[]) if False else None; pendant(-.82,.14,z+FH-SL,.34,'navy',.10)
B('wood',.78,-.10,z+.34,1.08,.36,.030,.010); [B('dark',.78+s*.46,-.10,z,.04,.28,.34,.006) for s in(-1,1)]; [stool(.40+k*.25,.20,z,['orange','steel','mint','orange'][k]) for k in range(4)]; [stool(.40+k*.25,-.40,z,['steel','mint','orange','steel'][k]) for k in range(4)]
[laptop(x,y,z+.37,r,m_) for x,y,r,m_ in((.40,-.01,0,'grey'),(.90,-.01,0,'dark'),(.66,-.19,180,'grey'),(1.16,-.19,180,'grey'))]; [Y(m_,x,y,z+.37,.015,.032,n=12) for m_,x,y in(('white',.55,-.05),('orange',1.02,-.14),('white',.50,-.21))]; leafplant(.78,-.10,z+.37,.45,20,'white')
[pendant(x,-.10,z+FH-SL,.48,m_,.085) for x,m_ in((.46,'white'),(.78,'orange'),(1.10,'white'))]; shelf(.33,bk,z,.50,.62,3,8,'white'); leafplant(.22,.88,z+.62,.55,22); leafplant(.44,.88,z+.62,.45,23,'orange'); sofa(1.28,.62,z,.50,-90,'mint'); leafplant(1.34,-.88,z,1.2,25)
FL.append(G)
# --- second floor: clinic, therapy room (open to the sky)
G=[]; z=2*FH; wall,H=shell(z,2,0,0,'tile','floorw'); wall('wall',-1.5,0,[(-1.30,-.78,.36,.80)]); wall('wallc',0,1.5,[(.20,.66,.34,.80)]); sidewall('wallc',z,H,(-.45,.25,.36,.80)); partition('wall',z,H)
[B('wallb',x,bk-.004,z,w_,.010,.26,0) for x,w_ in((-.75,1.45),)]
# exam bed with its raised head, paper sheet and step
B('white',-1.08,.10,z+.10,.36,.86,.10,.02); [B('grey',-1.08+sx*.14,.10+sy*.36,z,.025,.025,.11,.004,seg=1) for sx in(-1,1) for sy in(-1,1)]; B('sky',-1.08,-.06,z+.20,.37,.56,.055,.024,seg=3); add(bx(.37,.34,.055,.024,3),'sky',(-1.08,.36,z+.285),rx=28); B('paper',-1.08,-.06,z+.254,.25,.57,.006,.002,seg=1); add(bx(.25,.11,.05,.022,3),'paper',(-1.08,.45,z+.375),rx=28); B('steel',-.78,-.20,z,.20,.16,.08,.012)
table('white',-.42,-.42,z,.50,.28,.30,'grey'); chair(-.42,-.16,z,0,'steel',1.1); chair(-.42,-.72,z,180,'mint'); laptop(-.46,-.42,z+.30,0); B('paper',-.27,-.44,z+.30,.07,.095,.004,0,rz=-10)
B('white',-.36,bk-.10,z,.56,.20,.34,.008); [B('grey',-.36+dx,bk-.203,z+.22,.07,.008,.010,.002,seg=1) for dx in(-.19,0,.19)]; [B('dark',-.36+dx,bk-.2005,z+.02,.004,.002,.30,0) for dx in(-.093,.093)]; B('oak',-.36,bk-.10,z+.34,.58,.215,.018,.005,seg=1); [Y(m_,x,bk-.10,z+.358,r_,h_,n=14) for m_,x,r_,h_ in(('sky',-.56,.02,.07),('white',-.50,.018,.055),('mint',-.44,.02,.05))]; leafplant(-.20,bk-.11,z+.358,.45,31,'white')
B('white',-.36,bk-.04,z+.60,.50,.10,.20,.006); [B('grey',-.36+dx,bk-.094,z+.63,.008,.006,.05,0) for dx in(-.02,.02)]
Y('grey',-1.38,.66,z,.06,.012,n=20,b=.004); Y('grey',-1.38,.66,z,.008,.62,n=10,b=.002); ball('lamp',-1.33,.60,z+.60,.045,.6); leafplant(-1.34,-.84,z,1.05,33)
# therapy: sofa, armchair, rug, low table, lamp, pictures
me=lathe([(1e-4,0),(.50,0),(.515,.006),(.50,.014),(1e-4,.014)],48); bm=bmesh.new(); bm.from_mesh(me); bmesh.ops.remove_doubles(bm,verts=bm.verts,dist=2e-4); bmesh.ops.recalc_face_normals(bm,faces=bm.faces); bm.to_mesh(me); bm.free(); add(me,'rug',(.74,-.05,z+.006)); sofa(.82,.52,z,.80,0,'steel'); sofa(1.18,-.20,z,.42,-112,'coral'); sofa(.34,-.26,z,.42,128,'cream')
[add(bx(.14,.05,.14,.022,3),m_,(x,.545,z+.285),rz=r_,rx=-16) for m_,x,r_ in(('coral',.56,12),('cream',1.08,-10))]; Y('wood',.76,-.02,z+.13,.15,.022,n=36); [B('woodd',.76+.09*math.cos(a),-.02+.09*math.sin(a),z,.016,.016,.14,.003,seg=1) for a in(.5,2.6,4.7)]; Y('white',.72,.02,z+.152,.022,.05,n=14); B('paper',.82,-.06,z+.152,.07,.05,.012,.003,rz=20,seg=1)
Y('gold',1.34,.76,z,.055,.012,n=20,b=.004); Y('gold',1.34,.76,z,.007,.62,n=10,b=.002); me=lathe([(.06,.12),(.095,0),(.089,0),(.054,.12)],28); bm=bmesh.new(); bm.from_mesh(me); bmesh.ops.recalc_face_normals(bm,faces=bm.faces); bm.to_mesh(me); bm.free(); smooth(me,60); add(me,'cream',(1.34,.76,z+.60)); ball('lamp',1.34,.76,z+.65,.035)
frame(.98,bk,z+.52,.20,.25,[('coral',0,.16,.5,.34),('steel',.12,.45,.34,.3)]); frame(1.19,bk,z+.57,.13,.17,[('mint',0,.2,.5,.55)]); leafplant(.16,.84,z,1.25,41); leafplant(1.34,-.86,z,1.0,42)
FL.append(G)
# --- the square it stands on
G=[]
me=rbox(4.66,3.62,.16,.50,5,.03); add(me,'slab',(0,-.27,-SL-.085-.08)); me=rbox(4.58,3.54,.03,.47,4,.01); add(me,'pave',(0,-.27,-SL-.012-.065+.06)); g0=-SL-.0
for x,y,w_,d_ in((-1.90,.72,.60,1.34),(1.92,-.02,.50,2.70)): add(rbox(w_,d_,.05,.14,4,.018),'grass',(x,y,g0+.006))
def tree(x,y,s,seed): Y('woodd',x,y,g0,.028*s,.34*s,.02*s,n=10); [ball('leaf' if k%2 else 'leafd',x+dx*s,y+dy*s,g0+(.50+dz)*s,r_*s,1,3,.35,seed+k) for k,(dx,dy,dz,r_) in enumerate(((0,0,.06,.22),(.11,.05,-.04,.16),(-.11,-.03,-.02,.17),(.01,-.05,.22,.15)))]
tree(-1.92,1.02,1.1,1); tree(-1.88,.36,.82,2); tree(1.93,.98,1.0,3); tree(1.94,-.22,.86,4); tree(1.92,-1.02,1.0,5); [ball('leaf',x,y,g0+.07,r_,.8,2,.3,k) for k,(x,y,r_) in enumerate(((-2.05,.70,.10),(1.98,.42,.12),(1.86,.24,.08),(2.0,-.62,.10)))]
# a bench, a lamp, and a small car by the door
B('wood',-1.90,-.42,g0+.12,.20,.62,.025,.006); [B('dark',-1.90,-.42+s*.22,g0,.16,.03,.12,.004,seg=1) for s in(-1,1)]; Y('dark',-1.96,-1.12,g0,.016,.95,.010,n=10,b=.002); ball('lamp',-1.96,-1.12,g0+.98,.05)
def car(x,y,rz):
    a=len(G); add(rbox(.86,.38,.13,.10,4,.045),'orange',(0,0,.135)); add(rbox(.50,.33,.15,.09,4,.055),'dark',(-.03,0,.245)); add(rbox(.42,.335,.03,.08,3,.012),'orange',(-.03,0,.318))
    for sx in(-1,1):
        for sy in(-1,1): w_=cyl(.068,.05,n=22,b=.01); w_.transform(Matrix.Rotation(R(90),4,'X')); add(w_,'dark',(sx*.26,sy*.19+.025,.068)); w_=cyl(.034,.054,n=16,b=.006); w_.transform(Matrix.Rotation(R(90),4,'X')); add(w_,'grey',(sx*.26,sy*.19+.027,.068))
    [B('lamp',.425,s*.11,.125,.012,.06,.03,.004,seg=1) for s in(-1,1)]; M_=Matrix.Translation((x,y,g0+.004))@Matrix.Rotation(R(rz),4,'Z'); [g.transform(M_) for g in G[a:]]
car(.70,-1.58,0); B('white',.1,-1.33,g0+.0,2.4,.02,.004,0); [B('white',x,-1.57,g0,.02,.46,.004,0) for x in(.15,1.25)]
FL.append(G)
# ---- join, drop what can never be seen (the building turns only between -76 and -8 degrees), and lay out the light pictures ------------
dirs=[]
for az in range(-96,13,9):
    for el in(18,32,48): a=R(az); dirs.append(Vector((math.sin(a)*math.cos(R(el)),-math.cos(a)*math.cos(R(el)),math.sin(R(el)))))
OB=[]
for i,ms in enumerate(FL):
    bm=bmesh.new(); mats=[]
    for me in ms:
        k=me.materials[0]
        if k not in mats: mats.append(k)
        for p in me.polygons: p.material_index=mats.index(k)
        bm.from_mesh(me)
    dead=[f for f in bm.faces if max(f.normal.dot(d) for d in dirs)<.02]; bmesh.ops.delete(bm,geom=dead,context='FACES')
    me=bpy.data.meshes.new(f'f{i}'); bm.to_mesh(me); bm.free(); [me.materials.append(k) for k in mats]; smooth(me,46)
    o=link(bpy.data.objects.new(f'f{i}' if i<3 else 'ground',me)); OB.append(o); me.calc_loop_triangles(); print(o.name,'triangles',len(me.loop_triangles))
bpy.ops.wm.save_as_mainfile(filepath=os.path.abspath('building.blend'))
# ---- light -------------------------------------------------------------------------------------------------------------------------
world((.62,.76,1),.62); sun=bpy.data.lights.new('sun','SUN'); sun.energy=2.15; sun.angle=R(7); sun.color=(1,.90,.76); o=link(bpy.data.objects.new('sun',sun)); o.rotation_euler=Vector((.62,.95,-1.05)).to_track_quat('-Z','Y').to_euler()
for f in range(2):
    for x in(-.75,.75): area((x,.05,f*FH+FH-SL-.03),(x,.05,f*FH),15,1.1,(1,.86,.68),1.3)
if os.environ.get('LOOK'):
    a=R(-38); d=11.5; e=R(30); t=Vector((0,0,1.75)); p=t+d*Vector((math.sin(a)*math.cos(e),-math.cos(a)*math.cos(e),math.sin(e))); cam(p,t,25); S.view_settings.exposure=0; S.render.film_transparent=True; S.cycles.samples=int(os.environ['LOOK']); render('look.png')
def picture(a,to):
    "the light as a picture: a little smoother, and whites bend instead of burning out"
    a=cv2.bilateralFilter(np.ascontiguousarray(np.clip(a,0,1.6)[...,::-1].astype(np.float32)),7,.10,2.2); a=np.where(a>.72,.72+.28*(1-np.exp(-(a-.72)/.28)),a)
    cv2.imwrite(to,(np.clip(np.where(a<=.0031308,a*12.92,1.055*np.power(np.maximum(a,1e-6),1/2.4)-.055),0,1)*65535).astype('u2'))
if os.environ.get('BAKE','1')=='1':
    for i,o in enumerate(OB):
        n=int(os.environ.get('SIZE','1536')) if i<3 else 1024; bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); bpy.context.view_layer.objects.active=o; bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.uv.smart_project(angle_limit=R(66),island_margin=.0018,area_weight=.3,scale_to_bounds=False); bpy.ops.object.mode_set(mode='OBJECT')
        im=bpy.data.images.new(f'light{i}',n,n,float_buffer=True)
        for m in o.data.materials: nt=m.node_tree; q=nt.nodes.get('BAKE') or nt.nodes.new('ShaderNodeTexImage'); q.name='BAKE'; q.image=im; nt.nodes.active=q
        S.cycles.samples=SPP; S.render.bake.margin=5; S.render.bake.use_pass_glossy=False; bpy.ops.object.bake(type='COMBINED',pass_filter={'DIRECT','INDIRECT','DIFFUSE','EMIT'}); a=np.empty(n*n*4,np.float32); im.pixels.foreach_get(a); picture(a.reshape(n,n,4)[::-1,:,:3],f'light{i}.png'); print('light',i,flush=True)
    [setattr(o.data,'name',o.name) for o in OB]
    for o in OB: o.data.materials.clear(); o.data.materials.append(bpy.data.materials.get('x') or mat('x',(1,1,1)))
    bpy.ops.object.select_all(action='DESELECT'); [o.select_set(True) for o in OB]
    bpy.ops.export_scene.gltf(filepath=os.path.abspath('building.glb'),export_format='GLB',use_selection=True,export_yup=True,export_apply=True,export_texcoords=True,export_normals=True,export_materials='PLACEHOLDER')
