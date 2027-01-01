"""Blender helpers (shared with the incentive program's ad): rounded slabs, raised text, the ProHost tick as a model."""
import bpy,math,os,random,numpy as np,cv2
from mathutils import Matrix,Vector,Euler
INT='/usr/share/fonts/opentype/inter/'
A=os.environ.get('LOGO_DIR','')  # the folder that holds the full-size logo, ic_prohost_logo_brand.png
R=math.radians
def lin(h):
    h=h.lstrip('#'); c=[int(h[i:i+2],16)/255 for i in(0,2,4)]; return tuple(x/12.92 if x<=.04045 else((x+.055)/1.055)**2.4 for x in c)
def reset(w,h,spp=64,exposure=0):
    bpy.ops.wm.read_factory_settings(use_empty=True); s=bpy.context.scene; s.render.engine='CYCLES'; c=s.cycles; c.device='CPU'; c.samples=spp; c.use_denoising=True; c.denoiser='OPENIMAGEDENOISE'; c.max_bounces=6; c.diffuse_bounces=2; c.glossy_bounces=4; c.transmission_bounces=2; c.sample_clamp_indirect=6; c.use_adaptive_sampling=True; c.adaptive_threshold=.03
    s.render.resolution_x=w; s.render.resolution_y=h; s.view_settings.view_transform='Standard'; s.view_settings.look='None'; s.view_settings.exposure=exposure; s.render.image_settings.file_format='PNG'; s.render.image_settings.color_depth='16'; s.world=bpy.data.worlds.new('w'); s.world.use_nodes=True; return s
def world(col,e):
    t=bpy.context.scene.world.node_tree; b=t.nodes.get('Background') or t.nodes.new('ShaderNodeBackground'); o=next((n for n in t.nodes if n.type=='OUTPUT_WORLD'),None) or t.nodes.new('ShaderNodeOutputWorld'); t.links.new(b.outputs[0],o.inputs[0]); b.inputs[0].default_value=(*col,1); b.inputs[1].default_value=e
def link(o): bpy.context.scene.collection.objects.link(o); return o
def mat(n,c,r=.4,metal=0,coat=0,emit=None,es=0,sss=0):
    m=bpy.data.materials.new(n); m.use_nodes=True; b=m.node_tree.nodes['Principled BSDF']; b.inputs['Base Color'].default_value=(*c,1); b.inputs['Roughness'].default_value=r; b.inputs['Metallic'].default_value=metal; b.inputs['Coat Weight'].default_value=coat; b.inputs['Coat Roughness'].default_value=.05
    if sss: b.inputs['Subsurface Weight'].default_value=sss; b.inputs['Subsurface Radius'].default_value=(.1,.1,.1)
    if emit: b.inputs['Emission Color'].default_value=(*emit,1); b.inputs['Emission Strength'].default_value=es
    return m
def imgmat(n,path,r=.3,coat=0,metal=0,es=0):
    m=mat(n,(1,1,1),r,metal,coat); t=m.node_tree; b=t.nodes['Principled BSDF']; i=t.nodes.new('ShaderNodeTexImage'); i.image=bpy.data.images.load(os.path.abspath(path)); i.extension='EXTEND'; t.links.new(i.outputs[0],b.inputs['Base Color'])
    if es: t.links.new(i.outputs[0],b.inputs['Emission Color']); b.inputs['Emission Strength'].default_value=es
    return m
def area(p,to,e,sz,c=(1,1,1),szy=None):
    l=bpy.data.lights.new('a','AREA'); l.energy=e; l.color=c; l.size=sz
    if szy: l.shape='RECTANGLE'; l.size_y=szy
    o=link(bpy.data.objects.new('a',l)); o.location=p; o.rotation_euler=(Vector(to)-Vector(p)).to_track_quat('-Z','Y').to_euler(); o.visible_camera=False; return o
def cam(loc,to,wfov,shift=(0,0),f=None,focus=None):
    """wfov: horizontal field of view in degrees"""
    c=bpy.data.cameras.new('c'); o=link(bpy.data.objects.new('c',c)); o.location=loc; o.rotation_euler=(Vector(to)-Vector(loc)).to_track_quat('-Z','Y').to_euler(); c.sensor_fit='HORIZONTAL'; c.angle=R(wfov); s=bpy.context.scene; s.camera=o; asp=max(1,s.render.resolution_y/s.render.resolution_x); c.shift_x,c.shift_y=shift
    if f: c.dof.use_dof=True; c.dof.aperture_fstop=f; c.dof.focus_distance=(Vector(focus or to)-Vector(loc)).length
    return o
def smooth(me,ang=35):
    for p in me.polygons: p.use_smooth=True
    me.set_sharp_from_angle(angle=R(ang))
def frombm(o):
    bpy.context.view_layer.update(); me=bpy.data.meshes.new_from_object(o.evaluated_get(bpy.context.evaluated_depsgraph_get())); bpy.data.objects.remove(o); return me
def textmesh(tx,size=1,ext=.05,bev=.012,font=INT+'Inter-ExtraBold.otf',sp=1,res=4):
    cu=bpy.data.curves.new('t','FONT'); cu.body=tx; cu.font=bpy.data.fonts.load(font); cu.size=size; cu.extrude=ext; cu.bevel_depth=bev; cu.bevel_resolution=res; cu.offset=-bev*.3; cu.space_character=sp; cu.align_x='CENTER'; cu.resolution_u=10; me=frombm(link(bpy.data.objects.new('t',cu))); smooth(me,40); return me
def center(me,z0=False):
    v=np.array([q.co for q in me.vertices]); c=(v.min(0)+v.max(0))/2; me.transform(Matrix.Translation(-Vector(c))); return v.max(0)-v.min(0)
def put(me,loc=(0,0,0),rot=(0,0,0),sc=1,m=None):
    o=link(bpy.data.objects.new('o',me)); o.location=loc; o.rotation_euler=rot; o.scale=(sc,)*3 if np.isscalar(sc) else sc
    if m:
        if not me.materials: me.materials.append(m)
        o.material_slots[0].link='OBJECT'; o.material_slots[0].material=m
    return o
def rbox(x,y,z,r,seg=6,round_z=None):
    """rounded slab: corners radius r in xy, small bevel in z"""
    import bmesh; bz=round_z or min(z*.3,r)
    pts=[]; n=14
    for cx,cy,a0 in((x/2-r,y/2-r,0),(-x/2+r,y/2-r,90),(-x/2+r,-y/2+r,180),(x/2-r,-y/2+r,270)):
        for k in range(n+1): a=R(a0+90*k/n); pts.append((cx,cy,r,a))
    rings=[]; 
    for side in(-1,1):
        rg=[(z/2-bz+bz*math.sin(t),bz*(1-math.cos(t))) for t in np.linspace(0,math.pi/2,seg)]
        if side==-1: rg=[(-a,b) for a,b in rg][::-1]
        rings+=rg
    V=[];F=[];M=len(pts)
    for zz,ins in rings: V+=[(cx+(r-ins)*math.cos(a),cy+(r-ins)*math.sin(a),zz) for cx,cy,r_,a in pts]
    for i in range(len(rings)-1):
        for j in range(M): F.append((i*M+j,i*M+(j+1)%M,(i+1)*M+(j+1)%M,(i+1)*M+j))
    F.append(tuple(range(M))[::-1]); F.append(tuple((len(rings)-1)*M+j for j in range(M)))
    me=bpy.data.meshes.new('rb'); me.from_pydata(V,[],F); me.update(); smooth(me,50); return me
def planeuv(x,y,path,r=.25,coat=0,es=0,rad=.0):
    """flat rounded picture, UV 0..1"""
    n=12; pts=[]; rad=max(rad,1e-4)
    for cx,cy,a0 in((x/2-rad,y/2-rad,0),(-x/2+rad,y/2-rad,90),(-x/2+rad,-y/2+rad,180),(x/2-rad,-y/2+rad,270)):
        for k in range(n+1): a=R(a0+90*k/n); pts.append((cx+rad*math.cos(a),cy+rad*math.sin(a),0))
    me=bpy.data.meshes.new('pl'); me.from_pydata(pts,[],[tuple(range(len(pts)))]); uv=me.uv_layers.new(name='UVMap')
    for l in me.loops: p=me.vertices[l.vertex_index].co; uv.data[l.index].uv=(p.x/x+.5,p.y/y+.5)
    me.materials.append(imgmat('pic',path,r,coat,0,es)); return me
def lathe(prof,n=96):
    V=[];F=[];k=len(prof)
    for i in range(n):
        a=2*math.pi*i/n; V+=[(r*math.cos(a),r*math.sin(a),z) for r,z in prof]
    for i in range(n):
        for j in range(k-1): F.append((i*k+j,((i+1)%n)*k+j,((i+1)%n)*k+j+1,i*k+j+1))
    me=bpy.data.meshes.new('l'); me.from_pydata(V,[],F); me.update(); return me
def join(mes):
    import bmesh; bm=bmesh.new(); mats=[]
    for me in mes: bm.from_mesh(me)
    o=bpy.data.meshes.new('j'); bm.to_mesh(o); bm.free(); return o
TH=.085
def coin(sym='$'):
    """radius .5, thickness 2*TH; raised rim, symbol on both faces, reeded edge"""
    t=TH; n=180; prof=[(1e-4,-t+.018),(.40,-t+.018),(.415,-t+.002),(.43,-t),(.475,-t),(.492,-t+.008),(.5,-t+.022),(.5,t-.022),(.492,t-.008),(.475,t),(.43,t),(.415,t-.002),(.40,t-.018),(1e-4,t-.018)]
    me=lathe(prof,n); k=len(prof)
    for i in range(n):
        if i%2: 
            for j in(6,7): v=me.vertices[i*k+j].co; v.x*=.982; v.y*=.982
    parts=[me]
    for side in(1,-1):
        if sym=='tick': s=tickmesh(rgb=False,ext=.03,bev=.02); center(s); s.transform(Matrix.Scale(.60,4)); s.transform(Matrix.Diagonal((1,1,.9,1)))
        else: s=textmesh(sym,.66,.022,.014); center(s)
        s.materials.clear(); s.transform(Matrix.Translation((0,0,t-.018))); 
        if side<0: s.transform(Matrix.Rotation(math.pi,4,'X'))
        parts.append(s)
    o=join(parts); smooth(o,32); return o
def ticktex():
    im=cv2.imread(A+'ic_prohost_logo_brand.png',cv2.IMREAD_UNCHANGED); a=im[...,3]; ys,xs=np.where(a>20); im=im[ys.min():ys.max()+1,xs.min():xs.max()+1]; cv2.imwrite('tick.png',im); m=(im[...,3]<235).astype('u1'); rgb=im[...,:3].copy()
    solid=(1-m); lab=cv2.distanceTransformWithLabels(m,cv2.DIST_L2,5,labelType=cv2.DIST_LABEL_PIXEL); d,l=lab; yy,xx=np.where(m==0); lut=np.zeros((l.max()+1,2),int); lut[l[yy,xx]]=np.stack([yy,xx],-1); q=lut[l]; cv2.imwrite('tick_rgb.png',rgb[q[...,0],q[...,1]])
def tickmesh(rgb=True,ext=.035,bev=.014):
    if not os.path.exists('tick.png'): ticktex()
    im=cv2.imread('tick.png',cv2.IMREAD_UNCHANGED); H,W=im.shape[:2]; pad=cv2.copyMakeBorder(im[...,3],4,4,4,4,cv2.BORDER_CONSTANT,value=0); cs,_=cv2.findContours((pad>127).astype('u1'),cv2.RETR_CCOMP,cv2.CHAIN_APPROX_NONE); cu=bpy.data.curves.new('tick','CURVE'); cu.dimensions='2D'; cu.fill_mode='BOTH'; cu.extrude=ext; cu.bevel_depth=bev; cu.bevel_resolution=4; cu.offset=-bev*.8
    for c in cs:
        if cv2.contourArea(c)<400: continue
        c=c[:,0].astype(np.float32); k=11; q=np.concatenate([c[-k:],c,c[:k]]); q=np.stack([np.convolve(q[:,i],np.ones(k)/k,'same') for i in(0,1)],-1)[k:-k]; ap=cv2.approxPolyDP(q[:,None].astype(np.float32),.45,True)[:,0]; sp=cu.splines.new('POLY'); sp.points.add(len(ap)-1)
        for p,(x,y) in zip(sp.points,ap): p.co=((x-4-W/2)/W,-(y-4-H/2)/W,0,1)
        sp.use_cyclic_u=True
    me=frombm(link(bpy.data.objects.new('tick',cu)))
    if not rgb: smooth(me,40); return me
    uv=me.uv_layers[0] if me.uv_layers else me.uv_layers.new(name='UVMap')
    for l in me.loops: x,y,z=me.vertices[l.vertex_index].co; uv.data[l.index].uv=(x+.5,y*W/H+.5)
    me.materials.clear(); me.materials.append(imgmat('enamel','tick_rgb.png',.2,1,.25,.08)); me.materials.append(mat('rim',(1,.6,.2),.15,1))
    for p in me.polygons: p.material_index=int(abs(p.normal.z)<.8); p.use_smooth=True
    return me
def gold(n='gold',r=.2): return mat(n,(1.0,.58,.16),r,1)
def note(path,w=1.0,h=.44,bend=.25,seed=0,n=40):
    """a curved banknote"""
    rng=np.random.default_rng(seed); a,b,c=rng.uniform(-1,1,3); V=[];F=[];U=[]
    for i in range(n+1):
        for j in range(9):
            u,v=i/n,j/8; x=(u-.5)*w; y=(v-.5)*h; z=bend*(.55*math.sin(u*math.pi*1.25+a)+.30*math.sin(u*math.pi*2.3+b*2+v*.9)+.12*c*(v-.5)*math.sin(u*6)); V.append((x*.95,y,z*w*.6)); U.append((u,v))
    for i in range(n):
        for j in range(8): q=i*9+j; F.append((q,q+9,q+10,q+1))
    me=bpy.data.meshes.new('note'); me.from_pydata(V,[],F); uv=me.uv_layers.new(name='UVMap')
    for l in me.loops: uv.data[l.index].uv=U[l.vertex_index]
    for p in me.polygons: p.use_smooth=True
    return me
def backdrop(col,rough=.8,y=6,rad=3,wall=14,floor=-14):
    prof=[(floor,0)]+[(y-rad+rad*math.sin(t),rad-rad*math.cos(t)) for t in np.linspace(0,math.pi/2,24)]+[(y,wall)]; V=[];F=[]
    for x in(-30,30): V+=[(x,a,b) for a,b in prof]
    k=len(prof); F=[(i,i+1,k+i+1,k+i) for i in range(k-1)]; F=[f[::-1] for f in F]; me=bpy.data.meshes.new('bd'); me.from_pydata(V,[],F); [setattr(p,'use_smooth',True) for p in me.polygons]; me.materials.append(mat('bd',col,rough)); return link(bpy.data.objects.new('bd',me))
def render(p): bpy.context.scene.render.filepath=os.path.abspath(p); bpy.ops.render.render(write_still=True)
