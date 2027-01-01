"""Models for the incentive section: bevelled blocks with raised numbers, the phone, the Premium card, the ProHost tick, a reeded gold
coin with the tick on both faces, speech bubbles. Same shapes as the ad. Exports models.glb and bakes soft contact shade (Cycles)."""
import sys,os; sys.argv=['x']; from lib import *
import bmesh
SPP=int(os.environ.get('SPP','96'))
def parms(): reset(512,512,SPP)
parms()
# --- leaner copies of the ad's shapes -------------------------------------------------------------------------------------------
def tick(ext,bev,eps,bres,keepuv=True):
    if not os.path.exists('tick.png'): ticktex()
    im=cv2.imread('tick.png',-1); H,W=im.shape[:2]; pad=cv2.copyMakeBorder(im[...,3],4,4,4,4,cv2.BORDER_CONSTANT,value=0); cs,_=cv2.findContours((pad>127).astype('u1'),cv2.RETR_CCOMP,cv2.CHAIN_APPROX_NONE)
    cu=bpy.data.curves.new('tick','CURVE'); cu.dimensions='2D'; cu.fill_mode='BOTH'; cu.extrude=ext; cu.bevel_depth=bev; cu.bevel_resolution=bres; cu.offset=-bev*.8
    for c in cs:
        if cv2.contourArea(c)<400: continue
        c=c[:,0].astype(np.float32); k=11; q=np.concatenate([c[-k:],c,c[:k]]); q=np.stack([np.convolve(q[:,i],np.ones(k)/k,'same') for i in(0,1)],-1)[k:-k]; ap=cv2.approxPolyDP(q[:,None].astype(np.float32),eps,True)[:,0]; sp=cu.splines.new('POLY'); sp.points.add(len(ap)-1)
        for p,(x,y) in zip(sp.points,ap): p.co=((x-4-W/2)/W,-(y-4-H/2)/W,0,1)
        sp.use_cyclic_u=True
    me=frombm(link(bpy.data.objects.new('tick',cu))); me.materials.clear(); uv=me.uv_layers[0] if me.uv_layers else me.uv_layers.new(name='UVMap')
    for l in me.loops: x,y,z=me.vertices[l.vertex_index].co; uv.data[l.index].uv=(x+.5,y*W/H+.5)
    smooth(me,40); return me
T=.085
def coinmesh(n=128):
    prof=[(1e-4,-T+.02),(.385,-T+.02),(.405,-T+.002),(.42,-T),(.470,-T),(.490,-T+.008),(.5,-T+.022),(.5,T-.022),(.490,T-.008),(.470,T),(.42,T),(.405,T-.002),(.385,T-.02),(1e-4,T-.02)]
    me=lathe(prof,n); k=len(prof)
    for i in range(0,n,2):
        for j in(6,7): v=me.vertices[i*k+j].co; v.x*=.978; v.y*=.978
    parts=[me]
    for side in(1,-1):
        s=tick(.016,.014,1.6,1); center(s); s.transform(Matrix.Scale(.56,4)); s.transform(Matrix.Translation((.0,.0,T-.016)))
        if side<0: s.transform(Matrix.Rotation(math.pi,4,'X'))
        parts.append(s)
    # a ring of beads just inside the rim, as on a struck coin
    for side in(1,-1):
        for i in range(40):
            a=2*math.pi*i/40; b=bpy.data.meshes.new('b'); r=.0125; z=side*(T-.019); cx,cy=.350*math.cos(a),.350*math.sin(a)
            V=[(cx+r*math.cos(t),cy+r*math.sin(t),z) for t in np.linspace(0,2*math.pi,7)[:-1]]+[(cx,cy,z+side*r*.9)]; F=[((i,(i+1)%6,6) if side>0 else ((i+1)%6,i,6)) for i in range(6)]
            b.from_pydata(V,[],F); parts.append(b)
    o=join(parts); bm=bmesh.new(); bm.from_mesh(o); bmesh.ops.remove_doubles(bm,verts=bm.verts,dist=1e-5); bmesh.ops.recalc_face_normals(bm,faces=bm.faces); bm.to_mesh(o); bm.free(); smooth(o,34); return o
def person():
    me=lathe([(1e-4,.17),(.065,.157),(.12,.12),(.157,.065),(.17,0),(.157,-.065),(.12,-.12),(.065,-.157),(1e-4,-.17)],28); me.transform(Matrix.Translation((0,.20,0)))
    V=[];F=[];n=28;m=7
    for j in range(m+1):
        p=math.pi/2*j/m
        for i in range(n+1): a=math.pi*i/n; V.append((.31*math.cos(a)*math.cos(p),-.29+.30*math.sin(a)*math.cos(p),.17*math.sin(p)))
    for j in range(m):
        for i in range(n): q=j*(n+1)+i; F.append((q,q+1,q+n+2,q+n+1))
    b=bpy.data.meshes.new('b'); b.from_pydata(V,[],F); o=join([me,b]); bm=bmesh.new(); bm.from_mesh(o); bmesh.ops.remove_doubles(bm,verts=bm.verts,dist=1e-5); bmesh.ops.recalc_face_normals(bm,faces=bm.faces); bm.to_mesh(o); bm.free(); smooth(o,50); return o
def heart(n=46):
    g=np.linspace(-1.25,1.25,n*4); X,Y=np.meshgrid(g,g); Yh=Y+.12; f=(X**2+Yh**2-.72)**3-X**2*Yh**3; ins=(f<0).astype('u1'); cs,_=cv2.findContours(ins,cv2.RETR_EXTERNAL,cv2.CHAIN_APPROX_NONE); c=cs[0][:,0]; c=c[::max(1,len(c)//72)]
    P=np.stack([g[c[:,0]],g[c[:,1]]],-1); cen=np.array([0,-.02]); V=[];F=[]; R_=9
    for k in range(R_):
        t=k/R_*math.pi/2; s=math.cos(t)**.8; z=.34*math.sin(t); V+=[(*( (cen+(p-cen)*s)*.5),z*.5) for p in P]
    V.append((*(cen*.5),.172)); m=len(P)
    for k in range(R_-1):
        for i in range(m): F.append((k*m+i,k*m+(i+1)%m,(k+1)*m+(i+1)%m,(k+1)*m+i))
    F+=[((R_-1)*m+i,(R_-1)*m+(i+1)%m,len(V)-1) for i in range(m)]
    me=bpy.data.meshes.new('h'); me.from_pydata(V,[],F); bm=bmesh.new(); bm.from_mesh(me); bmesh.ops.recalc_face_normals(bm,faces=bm.faces); bm.to_mesh(me); bm.free(); smooth(me,80); return me
def bubble():
    me=rbox(1.25,1.0,.26,.34,5,.12); t=bpy.data.meshes.new('t'); t.from_pydata([(-.18,-.45,.08),(.14,-.45,.08),(-.27,-.74,0),(-.18,-.45,-.08),(.14,-.45,-.08)],[],[(0,2,1),(3,4,2),(0,1,4,3),(0,3,2),(1,2,4)]); o=join([me,t]); smooth(o,40); return o
def uvbox(me,x,y):
    uv=me.uv_layers[0] if me.uv_layers else me.uv_layers.new(name='UVMap')
    for l in me.loops: p=me.vertices[l.vertex_index].co; uv.data[l.index].uv=(p.x/x+.5,p.y/y+.5)
M=lambda n,c=(.8,.8,.8):bpy.data.materials.get(n) or mat(n,c)
def obj(name,me,m,col=(.8,.8,.8)): me.materials.clear(); me.materials.append(M(m,col)); o=link(bpy.data.objects.new(name,me)); me.name=name; return o
H=(.40,.70,1.0); W,D=1.56,1.30
OUT=[]
# standing things are turned upright here, so that in the file y is up and the front looks at the camera
up=Matrix.Rotation(R(90),4,'X')
for i,h in enumerate(H):
    b=rbox(W,h,D,.10,5,.09); b.transform(up); b.transform(Matrix.Translation((0,0,h/2))); OUT.append(obj(f'block{i+1}',b,'block'))
    t=textmesh(str(i+1),.34,.02,.009,res=2); center(t); t.transform(up); t.transform(Matrix.Translation((0,-D/2-.012,h-.22))); OUT.append(obj(f'num{i+1}',t,'number'))
ph=rbox(1.06,2.16,.13,.17,6,.045)
btn=[rbox(.03,.26,.05,.012,3,.01),rbox(.03,.16,.05,.012,3,.01),rbox(.03,.16,.05,.012,3,.01)]
for b,(x,y) in zip(btn,((.533,.42),(-.533,.52),(-.533,.30))): b.transform(Matrix.Translation((x,y,0)))
OUT.append(obj('phone',join([ph]+btn),'frame')); smooth(OUT[-1].data,45)
s=rbox(1.0,2.07,.012,.14,2,.005); uvbox(s,1.0,2.07); s.transform(Matrix.Translation((0,0,.0655))); OUT.append(obj('screen',s,'screen'))
c=rbox(1.4,.875,.045,.085,4,.016); uvbox(c,1.4,.875); OUT.append(obj('card',c,'card'))
chip=rbox(.20,.155,.012,.03,3,.004); chip.transform(Matrix.Translation((-.47,.07,.024))); OUT.append(obj('chip',chip,'gold'))
OUT.append(obj('tick',tick(.045,.018,.7,2),'tick'))
OUT.append(obj('coin',coinmesh(),'gold')); OUT.append(obj('bubble',bubble(),'bubble')); OUT.append(obj('person',person(),'icon')); OUT.append(obj('heart',heart(),'heart'))
for o in OUT: o.data.calc_loop_triangles(); print(o.name,len(o.data.loop_triangles))
# --- soft contact shade: the ground under the blocks, and each block with what stands on it ---------------------------------------
def bake(o,size,name,samples=SPP):
    im=bpy.data.images.new(name,size[0],size[1],float_buffer=False); im.colorspace_settings.name='Non-Color'
    for sl in o.material_slots: nt=sl.material.node_tree; n=nt.nodes.new('ShaderNodeTexImage'); n.image=im; nt.nodes.active=n
    bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); bpy.context.view_layer.objects.active=o; sc=bpy.context.scene; sc.cycles.samples=samples; sc.world.light_settings.distance=1.6; sc.render.bake.margin=6
    bpy.ops.object.bake(type='AO'); im.filepath_raw=os.path.abspath(name+'.png'); im.file_format='PNG'; im.save()
for o in OUT: o.hide_render=True
X=(-1.66,0,1.66); tmp=[]
for i,x in enumerate(X):
    o=put(OUT[i*2].data.copy(),(x,0,0)); tmp.append(o)
bpy.ops.mesh.primitive_plane_add(size=1); g=bpy.context.object; g.scale=(9,5,1); bpy.ops.object.transform_apply(scale=True); g.data.materials.append(mat('gr',(.8,.8,.8),.9)); uvbox(g.data,9,5); bake(g,(576,320),'ground',SPP*3)
bpy.data.objects.remove(g); [bpy.data.objects.remove(o) for o in tmp]
# the top of each block (1.56 x 1.30): contact shade of the coins and the standing phone
import json
sc=.50
LAY={'coins':[]}
def st(x,y,n,seed):
    rng=np.random.default_rng(seed); return [(x+rng.normal(0,.010),y+rng.normal(0,.010),(2*i+1)*T*sc,0,0,rng.uniform(0,6.28),sc) for i in range(n)]
third=st(-.40,.10,5,1)+st(.08,.26,8,2)+st(.47,-.02,3,3)+[(-.06,-.36,.245,R(80),0,R(-8),.50),(-.52,-.44,T*.36,0,0,1,.36),(.52,-.46,T*.36,0,0,2.2,.36)]
second=[(-.56,-.46,T*.36,0,0,.3,.36),(.55,-.44,T*.36,0,0,2,.36),(.30,-.20,T*.36,0,0,4,.36)]
first=[(-.52,-.46,T*.36,0,0,.8,.36),(.56,-.42,T*.36,0,0,2.9,.36)]
LAY['coins']=[first,second,third]; json.dump(LAY,open('layout.json','w'))
for k,L in enumerate(LAY['coins']):
    tmp=[put(OUT[[o.name for o in OUT].index('coin')].data,l[:3],l[3:6],l[6]) for l in L]
    if k==0: q=put(rbox(1.06,2.16,.13,.17,4,.045),(-.02,.06,.90),(R(81),0,0),.82); tmp.append(q)
    bpy.ops.mesh.primitive_plane_add(size=1); g=bpy.context.object; g.scale=(1.56,1.30,1); bpy.ops.object.transform_apply(scale=True); g.data.materials.append(mat('gr',(.8,.8,.8),.9)); uvbox(g.data,1.56,1.30); bake(g,(192,160),f'top{k+1}',SPP*2)
    bpy.data.objects.remove(g); [bpy.data.objects.remove(o) for o in tmp]
for o in OUT: o.hide_render=False
bpy.ops.object.select_all(action='DESELECT'); [o.select_set(True) for o in OUT]
bpy.ops.export_scene.gltf(filepath=os.path.abspath('raw.glb'),export_format='GLB',use_selection=True,export_yup=True,export_apply=True,export_texcoords=True,export_normals=True,export_materials='PLACEHOLDER')
bpy.ops.wm.save_as_mainfile(filepath=os.path.abspath('models.blend'))

for n,k in(('ground',9),('top1',5),('top2',5),('top3',5)): cv2.imwrite(n+'.png',cv2.GaussianBlur(cv2.imread(n+'.png',0),(k,k),0))
