"""The small models beside the steps, the features, the booking notes and the map pin. One file, one material: every part's colour is kept on
its points, so all of them together are one small download. Front looks at the camera (y up in the file). Run: python3 icons.py"""
import sys,os; sys.argv=['x']; from lib import *
import bmesh
S=reset(1500,720,48); OUT=[]; P=None
COL=dict(navy='#1B3357',steel='#2B5A8C',sky='#9CC3E8',orange='#F0523C',coral='#FF9D8C',white='#FFFFFF',pale='#E4ECF6',grey='#93A1B3',green='#2FA566',mint='#A6E0BE',gold='#F2B33D',paper='#F7F9FC',dark='#16233A',wood='#C58F58')
def fin(me,c,loc=(0,0,0),rot=(0,0,0),sc=1,ang=42):
    """colour, size, turn (degrees), place; x right, y up, z to the viewer"""
    M=Matrix.Translation(loc)@Euler([R(a) for a in rot],'XYZ').to_matrix().to_4x4()@Matrix.Scale(sc,4); me.transform(M); me.materials.clear(); smooth(me,ang)
    a=me.color_attributes.get('Color') or me.color_attributes.new('Color','BYTE_COLOR','CORNER')
    if c: v=(*lin(COL[c]),1); [setattr(d,'color',v) for d in a.data]
    P.append(me); return me
def box(c,w,h,d,loc=(0,0,0),r=.06,rot=(0,0,0),bev=None,seg=3): return fin(rbox(w,h,d,min(r,w*.499,h*.499),seg,bev or min(.03,d*.3)),c,loc,rot)
def lat(c,prof,loc=(0,0,0),rot=(0,0,0),n=36,sc=1):
    me=lathe(prof,n); bm=bmesh.new(); bm.from_mesh(me); bmesh.ops.remove_doubles(bm,verts=bm.verts,dist=3e-4); bmesh.ops.recalc_face_normals(bm,faces=bm.faces); bm.to_mesh(me); bm.free(); return fin(me,c,loc,rot,sc)
def disc(c,r,d,loc=(0,0,0),rot=(0,0,0),b=.02,n=40): return lat(c,[(1e-4,-d/2),(r-b,-d/2),(r,-d/2+b),(r,d/2-b),(r-b,d/2),(1e-4,d/2)],loc,rot,n)
def ring(c,r,t,loc=(0,0,0),rot=(0,0,0),n=40,m=10): return lat(c,[(r+t*math.cos(a),t*math.sin(a)) for a in np.linspace(0,2*math.pi,m+1)],loc,rot,n)
def shape(c,loops,ext,bev,loc=(0,0,0),rot=(0,0,0),res=2):
    """a flat outline (first loop) with holes, given thickness and a rounded edge"""
    cu=bpy.data.curves.new('s','CURVE'); cu.dimensions='2D'; cu.fill_mode='BOTH'; cu.extrude=ext; cu.bevel_depth=bev; cu.bevel_resolution=res; cu.offset=-bev*.8
    for L_ in loops:
        sp=cu.splines.new('POLY'); sp.points.add(len(L_)-1); [setattr(p,'co',(x,y,0,1)) for p,(x,y) in zip(sp.points,L_)]; sp.use_cyclic_u=True
    return fin(frombm(link(bpy.data.objects.new('s',cu))),c,loc,rot)
circ=lambda x,y,r,n=20:[(x+r*math.cos(a),y+r*math.sin(a)) for a in np.linspace(0,2*math.pi,n+1)[:-1]]
def rnd(pts,r,n=5):
    """round the corners of an outline"""
    o=[]; k=len(pts)
    for i in range(k):
        a,b,c=[np.array(pts[j%k],float) for j in(i-1,i,i+1)]; u=(a-b)/np.linalg.norm(a-b); v=(c-b)/np.linalg.norm(c-b); q=min(r,.49*np.linalg.norm(a-b),.49*np.linalg.norm(c-b)); p0=b+u*q; p1=b+v*q; o+=[tuple((1-t)**2*p0+2*t*(1-t)*b+t*t*p1) for t in np.linspace(0,1,n)]
    return o
CHECK=[(-.50,-.02),(-.34,.14),(-.12,-.08),(.34,.38),(.50,.22),(-.12,-.40)]
def check(c,s,loc,rot=(0,0,0),ext=.05): shape(c,[rnd([(x*s,y*s) for x,y in CHECK],.05*s)],ext,.022,loc,rot)
def person(c,s,loc,rot=(0,0,0)):
    M=lambda p:tuple(p[i]*s+loc[i] for i in range(3)); lat(c,[(.17*math.sin(a),.17*math.cos(a)) for a in np.linspace(.001,math.pi-.001,12)],M((0,.20,0)),rot,24,s)
    me=lathe([(1e-4,.30),(.10,.285),(.20,.235),(.27,.15),(.30,.03),(.30,-.02),(1e-4,-.02)],28); me.transform(Matrix.Rotation(R(-90),4,'X')); me.transform(Matrix.Diagonal((1,1,.62,1))); bm=bmesh.new(); bm.from_mesh(me); bmesh.ops.remove_doubles(bm,verts=bm.verts,dist=3e-4); bmesh.ops.recalc_face_normals(bm,faces=bm.faces); bm.to_mesh(me); bm.free(); fin(me,c,M((0,-.27,0)),rot,s)
def done(name):
    """joins the parts of one model"""
    bm=bmesh.new(); [bm.from_mesh(m) for m in P]; me=bpy.data.meshes.new(name); bm.to_mesh(me); bm.free(); me.set_sharp_from_angle(angle=R(42)); me.calc_loop_triangles(); print(name,len(me.loop_triangles)); me.materials.append(MAT); o=link(bpy.data.objects.new(name,me)); OUT.append(o)
MAT=mat('ic',(1,1,1),.32,0,.5); t_=MAT.node_tree; q=t_.nodes.new('ShaderNodeVertexColor'); q.layer_name='Color'; t_.links.new(q.outputs[0],t_.nodes['Principled BSDF'].inputs['Base Color'])
# 1 list your space: a small building and a plus
P=[]; box('white',.92,1.06,.62,(-.06,-.02,0),.05); box('steel',1.04,.12,.74,(-.06,.55,0),.05); box('steel',1.04,.09,.74,(-.06,-.58,0),.04); [box('sky',.20,.22,.05,(-.06+x,y,.31),.03,seg=2) for x in(-.25,.25) for y in(.27,-.07)]; box('navy',.24,.34,.05,(-.06,-.37,.31),.03); box('gold',.035,.035,.03,(.0,-.38,.345),.015,seg=2)
disc('orange',.34,.16,(.50,.44,.40),b=.05); box('white',.34,.085,.07,(.50,.44,.49),.03); box('white',.085,.34,.07,(.50,.44,.49),.03); done('list')
# 2 set your terms: a price tag on its string
def tag(c,cd,loc,rot,z=0):
    a=len(P); o=rnd([(-.62,0),(-.30,.38),(.62,.38),(.62,-.38),(-.30,-.38)],.10); shape(c,[o,circ(-.34,0,.085)],.06,.035); [m.transform(Matrix.Identity(4)) for m in P[a:]]
    ring('gold',.095,.028,(-.34,0,.085)); ring('gold',.095,.028,(-.34,0,-.085)); me=textmesh('$',.52,.018,.012,res=2); center(me); fin(me,cd,(.16,0,.105)); M=Matrix.Translation(loc)@Euler([R(k) for k in rot],'XYZ').to_matrix().to_4x4(); [m.transform(M) for m in P[a:]]
P=[]; tag('orange','white',(.02,.0,0),(0,0,-32)); pts=[(-.29+.02,.18,.0)]; V=[(.0+.30*math.cos(a)-.50,.44+.24*math.sin(a),.06*math.sin(a*2)) for a in np.linspace(-.9,3.9,26)]
cu=bpy.data.curves.new('st','CURVE'); cu.dimensions='3D'; cu.bevel_depth=.022; cu.bevel_resolution=2; sp=cu.splines.new('POLY'); sp.points.add(len(V)-1); [setattr(p,'co',(*v,1)) for p,v in zip(sp.points,V)]; fin(frombm(link(bpy.data.objects.new('st',cu))),'navy'); done('terms')
# 3 accept: a request card with its tick
P=[]; box('white',1.02,1.16,.14,(-.06,0,0),.14,bev=.045); box('steel',.50,.16,.10,(-.06,.58,.06),.06); [box('pale',w,.085,.05,(x,y,.075),.04,seg=2) for w,x,y in((.62,-.15,.27),(.44,-.24,.08))]; box('coral',.30,.085,.05,(-.31,-.33,.075),.04,seg=2); disc('green',.40,.17,(.36,-.24,.22),b=.055); check('white',.46,(.36,-.24,.325)); done('accept')
# 4 five ways to rent: a clock
P=[]; disc('steel',.66,.24,b=.07,n=56); disc('white',.54,.05,(0,0,.115),b=.015,n=56); [box('navy',.035,.10,.02,(.43*math.sin(a),.43*math.cos(a),.145),.012,(0,0,-math.degrees(a)),seg=2) for a in np.linspace(0,2*math.pi,13)[:-1:3]]; [disc('grey',.018,.02,(.43*math.sin(a),.43*math.cos(a),.145),b=.005,n=10) for i,a in enumerate(np.linspace(0,2*math.pi,13)[:-1]) if i%3]
box('navy',.065,.34,.035,(-.075,.115,.165),.03,(0,0,33)); box('orange',.05,.44,.035,(.13,.13,.19),.024,(0,0,-45)); disc('orange',.065,.08,(0,0,.18),b=.02,n=24); [lat('steel',[(1e-4,0),(.06,.01),(.07,.05),(.05,.10),(1e-4,.11)],(s*.38,.58,0),(-90,0,0)) for s in()]; done('ways')
# 5 live availability: a calendar
P=[]; box('white',1.16,1.06,.20,(0,-.04,0),.12,bev=.05); box('orange',1.18,.30,.215,(0,.37,0),.10,bev=.05); [(box('navy',.07,.24,.07,(x,.53,.06),.034)) for x in(-.30,.30)]
for r in range(3):
    for c in range(4): box({(0,1):'steel',(1,2):'steel',(1,0):'coral',(2,3):'steel'}.get((r,c),'pale'),.17,.15,.045,(-.345+c*.23,.085-r*.205,.105),.035,seg=2)
done('calendar')
# 6 one inbox: a tray with a letter
P=[]; box('steel',1.20,.09,.84,(0,-.50,0),.05); [box('steel',.09,.42,.84,(s*.56,-.32,0),.04) for s in(-1,1)]; box('steel',1.20,.42,.09,(0,-.32,-.38),.04); shape('steel',[rnd([(-.60,.20),(-.26,.20),(-.17,.02),(.17,.02),(.26,.20),(.60,.20),(.60,-.22),(-.60,-.22)],.05)],.03,.02,(0,-.32,.40))
a=len(P); box('white',.92,.64,.07,(0,0,0),.06); shape('coral',[rnd([(-.43,.28),(.43,.28),(0,-.06)],.05)],.014,.012,(0,.0,.045)); disc('orange',.14,.07,(.44,.32,.06),b=.025,n=26); M=Matrix.Translation((.0,.17,.02))@Matrix.Rotation(R(-14),4,'X')@Matrix.Rotation(R(4),4,'Z'); [m.transform(M) for m in P[a:]]; done('inbox')
# 7 change prices: a tag and two turning arrows
P=[]; tag('steel','white',(.0,.0,.06),(0,0,-20))
for k in(0,1):
    c=('orange','gold')[k]; an=np.linspace(R(28),R(128),16); o=[(.70*math.cos(t),.70*math.sin(t)) for t in an]; q=R(128); hx,hy=.655*math.cos(q),.655*math.sin(q); dx,dy=-math.sin(q),math.cos(q); nx,ny=math.cos(q),math.sin(q)
    o+=[(hx+nx*.15,hy+ny*.15),(hx+dx*.21,hy+dy*.21),(hx-nx*.15,hy-ny*.15)]; o+=[(.61*math.cos(t),.61*math.sin(t)) for t in an[::-1]]; shape(c,[o],.035,.02,(0,0,-.10),(0,0,180*k))
done('prices')
# 8 earnings: bars and a rising arrow
P=[]; box('navy',1.24,.09,.52,(0,-.54,0),.04); [box(c,.25,h,.30,(x,-.50+h/2,0),.045,bev=.04) for c,h,x in(('sky',.34,-.40),('steel',.56,-.02),('green',.82,.36))]
o=[(-.56,.02),(-.20,.30),(-.02,.16),(.36,.50),(.28,.58),(.60,.62),(.55,.31),(.46,.40),(-.01,.0),(-.20,.145),(-.49,-.075)]; shape('orange',[rnd(o,.02,3)],.03,.02,(-.02,.10,.25)); done('earnings')
# 9 who asks: a profile card
P=[]; box('white',1.24,.90,.13,(0,0,0),.12,bev=.045); box('steel',1.25,.20,.135,(0,.36,0),.09,bev=.04); disc('sky',.245,.05,(-.32,-.09,.07),b=.015,n=36); person('navy',.56,(-.32,-.10,.13)); [box(c,w,.085,.045,(.05+w/2,y,.07),.04,seg=2) for c,w,y in(('navy',.40,.08),('pale',.44,-.08),('coral',.28,-.24))]; done('profile')
# 10 WhatsApp: a green speech bubble with a handset
P=[]; lat('green',[(1e-4,-.13),(.44,-.13),(.52,-.10),(.56,-.04),(.56,.04),(.52,.10),(.44,.13),(1e-4,.13)],(0,.05,0),n=52); shape('green',[rnd([(-.53,-.56),(-.47,-.08),(-.10,-.44)],.05)],.06,.035,(.0,.0,0))
V=[(-.225,.225),(-.215,.10),(-.15,-.03),(-.04,-.145),(.09,-.215),(.215,-.225)]; cu=bpy.data.curves.new('h','CURVE'); cu.dimensions='3D'; cu.bevel_depth=.052; cu.bevel_resolution=3; cu.use_fill_caps=True; sp=cu.splines.new('BEZIER'); sp.bezier_points.add(len(V)-1)
for p,v in zip(sp.bezier_points,V): p.co=(*v,0); p.handle_left_type=p.handle_right_type='AUTO'
cu.resolution_u=4; fin(frombm(link(bpy.data.objects.new('h',cu))),'white',(0,.06,.145)); [box('white',.21,.15,.13,(x,y+.06,.15),.06,(0,0,a),bev=.045) for x,y,a in((-.19,.19,-62),(.19,-.19,-28))]; done('chat')
# 11 on the map: a folded map and a pin
P=[]
for i,(c,x) in enumerate((('mint',-.42),('paper',0),('mint',.42))): box(c,.44,.80,.045,(x,-.16,-.02),.03,(0,26 if i%2 else -26,0),seg=2); box('sky' if i!=1 else 'gold',.30,.09,.05,(x,-.30+.20*i,-.012),.03,(0,26 if i%2 else -26,8 if i%2 else -8),seg=2)
def pin(s,loc):
    a=len(P); prof=[(1e-4,-.80)]+[(.44*math.cos(t)*(1),.44*math.sin(t)) for t in np.linspace(-.62,math.pi/2-.02,16)]+[(1e-4,.44)]; lat('orange',prof,(0,0,0),(-90,0,0),44); return a
a=pin(1,(0,0,0)); disc('white',.25,.09,(0,0,.405),b=.025,n=36); disc('steel',.12,.05,(0,0,.455),b=.015,n=24); M=Matrix.Translation((.05,.34,.22))@Matrix.Scale(.66,4); [m.transform(M) for m in P[a:]]; done('map')
# 12 a letter, 13 a phone, 14 a bell
P=[]; box('white',1.20,.84,.13,(0,0,0),.09,bev=.04); shape('orange',[rnd([(-.57,.39),(.57,.39),(0,-.10)],.07)],.02,.018,(0,0,.075)); [box('pale',.52,.05,.02,(s*.33,-.20,.068),.02,(0,0,s*-38),seg=2) for s in(-1,1)]; done('mail')
P=[]; box('dark',.74,1.36,.13,(0,0,0),.15,bev=.045); box('steel',.65,1.26,.02,(0,0,.065),.11,bev=.006); box('white',.48,.30,.03,(0,.24,.08),.06,seg=2); box('orange',.48,.15,.03,(0,-.38,.08),.05,seg=2); [box('sky',w,.06,.025,(-.24+w/2,y,.08),.025,seg=2) for w,y in((.48,-.02),(.32,-.13))]; check('orange',.24,(0,.24,.105),ext=.015); box('dark',.18,.04,.02,(0,.57,.077),.02,seg=2); done('phone')
P=[]; lat('gold',[(1e-4,.60),(.10,.59),(.20,.54),(.29,.43),(.34,.27),(.37,.05),(.41,-.10),(.52,-.24),(.55,-.30),(.52,-.35),(1e-4,-.35)],(0,0,0),(-90,0,0),44); lat('navy',[(.145*math.sin(a),.145*math.cos(a)) for a in np.linspace(.001,math.pi-.001,12)],(0,-.40,0),n=24); ring('gold',.085,.032,(0,.66,0),n=24); disc('orange',.20,.12,(.34,.40,.26),b=.045,n=28); done('bell')
# 15 the pin over the building, with the ProHost tick in its own colours
P=[]; pin(1,(0,0,0)); disc('white',.335,.16,(0,0,.40),b=.035,n=48)
im=cv2.imread('tick.png',-1); H,W=im.shape[:2]; pad=cv2.copyMakeBorder(im[...,3],4,4,4,4,cv2.BORDER_CONSTANT,value=0); cs,_=cv2.findContours((pad>127).astype('u1'),cv2.RETR_CCOMP,cv2.CHAIN_APPROX_NONE); cu=bpy.data.curves.new('tick','CURVE'); cu.dimensions='2D'; cu.fill_mode='BOTH'; cu.extrude=.02; cu.bevel_depth=.008; cu.bevel_resolution=1
for c in cs:
    if cv2.contourArea(c)<400: continue
    ap=cv2.approxPolyDP(c,1.2,True)[:,0]; sp=cu.splines.new('POLY'); sp.points.add(len(ap)-1); [setattr(p,'co',((x-4-W/2)/W,-(y-4-H/2)/W,0,1)) for p,(x,y) in zip(sp.points,ap)]; sp.use_cyclic_u=True
me=frombm(link(bpy.data.objects.new('tick',cu))); bm=bmesh.new(); bm.from_mesh(me); bmesh.ops.triangulate(bm,faces=bm.faces); bmesh.ops.subdivide_edges(bm,edges=[e for e in bm.edges if e.calc_length()>.09],cuts=3); bm.to_mesh(me); bm.free()
rgb=cv2.imread('tick_rgb.png')[...,2::-1]; at=me.color_attributes.new('Color','BYTE_COLOR','CORNER')
for l in me.loops: x,y,z=me.vertices[l.vertex_index].co; u=int(np.clip((x+.5)*W,0,W-1)); v=int(np.clip(H/2-y*W,0,H-1)); k=rgb[v,u]/255; at.data[l.index].color=(*[c/12.92 if c<=.04045 else((c+.055)/1.055)**2.4 for c in k],1)
fin(me,None,(0,0,.495),(0,0,0),.50); done('pin')
bpy.ops.object.select_all(action='DESELECT'); [o.select_set(True) for o in OUT]
# in the file: y up, front to +z. Blender's exporter turns z up into y up, so turn back first.
up=Matrix.Rotation(R(90),4,'X'); [o.data.transform(up) for o in OUT]
bpy.ops.export_scene.gltf(filepath=os.path.abspath('icons.glb'),export_format='GLB',use_selection=True,export_yup=True,export_apply=True,export_texcoords=False,export_normals=True,export_vertex_color='NAME',export_vertex_color_name='Color',export_materials='EXPORT')
if os.environ.get('LOOK'):
    for i,o in enumerate(OUT): o.location=((i%8)*1.75-6.1,0,-(i//8)*1.9+.95); o.rotation_euler=(0,0,R(-24))
    world((1,1,1),.55); area((-6,-9,9),(0,0,0),1500,6,(1,.95,.88)); area((8,-7,3),(0,0,0),500,4); cam((0,-22,3.2),(0,0,0),37); S.render.film_transparent=False; render('icons.png')
