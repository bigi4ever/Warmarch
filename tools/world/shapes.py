# Shapes for buildings and scenery. A model is a list of grids; every grid is covered with one of the 16 surfaces of tiles.py.
# Axes: x right, y up, z to the front (the door side). v runs downwards on walls and roofs.
import numpy as np, sys, os, struct
STONE,RUBBLE,PLASTER,BOARDS,SHINGLE,THATCH,HIDE,BARK,BONE,METAL,CLOTH,ROCK,GRASS,EARTH,LEAF,LITTER=range(16)
TAU=2*np.pi; parts=[]; rng=np.random.default_rng(1)
def hexc(h): h=h.lstrip('#'); return np.array([(int(h[i:i+2],16)/255)**2.2 for i in(0,2,4)])
def ss(a,b,x): t=np.clip((x-a)/(b-a),0,1); return t*t*(3-2*t)
FIXED,SPIN,BOB=0,1,2; ORBIT=4
def G(P,layer,tint='#ffffff',uv=None,k=1.,dye=0,glow=0,move=FIXED,out=None,flat=False,rot=False,ao=True,sway=0,center=None):
    """one grid (rows, columns, 3). k: tiles per metre; dye: 1 = the army's colour; out: a point inside, or a direction"""
    P=np.asarray(P,float); nv,nu=P.shape[:2]
    if uv is None:
        du=np.r_[0,np.cumsum(np.linalg.norm(np.diff(P,axis=1),axis=2).max(0))]; dv=np.r_[0,np.cumsum(np.linalg.norm(np.diff(P,axis=0),axis=2).max(1))]; u,v=np.meshgrid(du,dv); uv=np.stack([v,u] if rot else [u,v],-1)*k+rng.random(2)
    parts.append(dict(P=P,layer=layer,tint=hexc(tint),uv=np.asarray(uv,float),dye=dye,glow=glow,move=move,out=out,flat=flat,ao=ao,sway=sway,center=center))
def quad(a,b,c,d,layer,tint='#ffffff',seg=.3,**k):
    """a top left, b top right, c bottom right, d bottom left"""
    a,b,c,d=[np.array(q,float) for q in (a,b,c,d)]; nu=max(1,int(np.ceil(max(np.linalg.norm(b-a),np.linalg.norm(c-d))/seg))); nv=max(1,int(np.ceil(np.linalg.norm(d-a)/seg)))
    u=np.linspace(0,1,nu+1)[None,:,None]; v=np.linspace(0,1,nv+1)[:,None,None]; P=(a*(1-u)+b*u)*(1-v)+(d*(1-u)+c*u)*v; n=np.cross(d-a,b-a); G(P,layer,tint,out=n/np.linalg.norm(n),**k)
def turn(P,c,ry=0,rz=0,rx=0):
    P=np.asarray(P,float)-c; 
    for a,(i,j) in ((rx,(1,2)),(rz,(0,1)),(ry,(2,0))):
        if a: co,si=np.cos(a),np.sin(a); p,q=P[...,i].copy(),P[...,j].copy(); P[...,i]=p*co-q*si; P[...,j]=p*si+q*co
    return P+c
def box(c,s,layer,tint='#ffffff',ry=0,rz=0,rx=0,bev=.02,seg=.35,caps='tb',grain=None,k=1.,**kw):
    """a block with softened edges; grain 'x','y','z': which way the boards run"""
    c=np.array(c,float); x,y,z=np.array(s,float)/2; b=min(bev,x*.6,y*.6,z*.6)
    def side(o,U,V,hu,hv,hn,rot):
        nu=max(1,int(np.ceil(2*hu/seg))); nv=max(1,int(np.ceil(2*hv/seg))); us=np.r_[-hu,np.linspace(-hu+b,hu-b,nu+1),hu]; vs=np.r_[-hv,np.linspace(-hv+b,hv-b,nv+1),hv]
        P=np.array([[o*(hn-(b*.6 if (abs(u)>=hu-1e-9 or abs(v)>=hv-1e-9) else 0))+U*u+V*v for u in us] for v in vs]); G(turn(P+c,c,ry,rz,rx),layer,tint,out=turn(o+c,c,ry,rz,rx)-c,rot=rot,k=k,**kw)
    X,Y,Z=np.eye(3); 
    side(Z,X,-Y,x,y,z,grain=='x'); side(-Z,-X,-Y,x,y,z,grain=='x'); side(X,-Z,-Y,z,y,x,grain=='z'); side(-X,Z,-Y,z,y,x,grain=='z')
    if 't' in caps: side(Y,X,Z,x,z,y,grain=='x')
    if 'b' in caps: side(-Y,X,-Z,x,z,y,grain=='x')
def lathe(c,prof,layer,tint='#ffffff',n=20,k=1.,tilt=(0,0),arc=(0,TAU),top=None,**kw):
    """prof: (height, radius) from the top down"""
    c=np.array(c,float); a=np.linspace(arc[0],arc[1],n+1); y0=prof[0][0]; P=[]
    for y,r in prof: P.append(np.stack([c[0]+np.cos(a)*r+tilt[0]*y,np.full(n+1,c[1]+y),c[2]+np.sin(a)*r+tilt[1]*y],1))
    P=np.array(P); R=max(r for _,r in prof); per=max(1,round(TAU*R*k)) if arc[1]-arc[0]>6 else (arc[1]-arc[0])*R*k; d=np.r_[0,np.cumsum(np.hypot(np.diff([p[0] for p in prof]),np.diff([p[1] for p in prof])))]; uv=np.stack(np.meshgrid(np.linspace(0,per,n+1),d*k),-1)+rng.random(2)
    G(P,layer,tint,uv=uv,out='axis',**kw); parts[-1]['axis']=(c,tilt)
def dense(prof,st=.3):
    o=[prof[0]]
    for a,b in zip(prof,prof[1:]):
        n=max(1,int(np.ceil(np.hypot(a[0]-b[0],a[1]-b[1])/st))); o+=[(a[0]+(b[0]-a[0])*i/n,a[1]+(b[1]-a[1])*i/n) for i in range(1,n+1)]
    return o
def rope(pts,rad,layer,tint='#ffffff',n=8,m=None,flat=1.,k=1.,**kw):
    from scipy.interpolate import PchipInterpolator
    pts=np.array(pts,float); L=np.r_[0,np.cumsum(np.linalg.norm(np.diff(pts,axis=0),axis=1))]; m=m or 2*len(pts)+1; u=np.linspace(0,L[-1],m); C=PchipInterpolator(L,pts,axis=0)(u); R=PchipInterpolator(L,np.array(rad,float)*np.ones(len(pts)))(u); T=np.gradient(C,axis=0); T/=np.linalg.norm(T,axis=1,keepdims=True)
    up=np.array([0,0,1.]) if abs(T[0,2])<.9 else np.array([0,1.,0]); U=np.cross(T[0],up); U/=np.linalg.norm(U); P=[]; a=np.linspace(0,TAU,n+1)
    for i in range(m): U=U-T[i]*(U@T[i]); U/=np.linalg.norm(U); V=np.cross(T[i],U); q=C[i]+R[i]*(np.outer(np.cos(a),U)+flat*np.outer(np.sin(a),V)); P+= [C[i]+(q-C[i])*.02,q] if i==0 else [q]
    P.append(C[-1]+(P[-1]-C[-1])*.02); d=np.r_[0,np.cumsum(np.linalg.norm(np.diff(np.array(P).mean(1),axis=0),axis=1))]; per=max(1,round(TAU*max(R)*k*2))/2; G(np.array(P),layer,tint,uv=np.stack(np.meshgrid(np.linspace(0,per,n+1),d*k),-1)+rng.random(2),out='rows',**kw)
def post(a,b,w,layer=BOARDS,tint='#7a5230',**kw): rope([a,(np.array(a)+np.array(b))/2,b],[w,w*.97,w*.92],layer,tint,n=6,m=3,k=2.,**kw)
def beam(a,b,w,h=None,layer=BOARDS,tint='#7a5230',**kw):
    a,b=np.array(a,float),np.array(b,float); d=b-a; l=np.linalg.norm(d); h=h or w; ry=np.arctan2(-d[2],d[0]); rz=np.arcsin(d[1]/l); P0=len(parts); box((0,0,0),(l,h,w),layer,tint,grain='x',bev=.008,seg=.6,k=1.5,**kw)
    for p in parts[P0:]: p['P']=turn(turn(p['P'],np.zeros(3),0,rz),np.zeros(3),-0,0) if 0 else _aim(p['P'],d/l)+(a+b)/2; p['out']=_aim(np.array(p['out'],float),d/l)
def _aim(P,d):
    up=np.array([0,1.,0]) if abs(d[1])<.95 else np.array([0,0,1.]); z=np.cross(d,up); z/=np.linalg.norm(z); y=np.cross(z,d); return P[...,0:1]*d+P[...,1:2]*y+P[...,2:3]*z
def ball(c,r,layer,tint='#ffffff',n=12,s=(1,1,1),rough=0,seed=1,k=1.,**kw):
    f=np.linspace(np.pi/2,-np.pi/2,n//2+2); a=np.linspace(0,TAU,n+1); D=np.array([np.stack([np.cos(a)*np.cos(q),np.full(n+1,np.sin(q)),np.sin(a)*np.cos(q)],1) for q in f]); R=np.ones(D.shape[:2])
    if rough: q=np.random.default_rng(seed).normal(size=(5,3))*1.7; R=1+rough*sum(np.sin(D@v*1.3+i) for i,v in enumerate(q))/3; R[:,-1]=R[:,0]
    G(D*R[...,None]*r*np.array(s)+np.array(c),layer,tint,uv=np.stack(np.meshgrid(np.linspace(0,max(1,round(TAU*r*k)),n+1),np.linspace(0,np.pi*r*k,len(f))),-1),out=np.array(c),center=1,**kw)
def cloth(a,b,drop,tint='#ffffff',dye=1,wave=.03,tail=0,n=8,m=8,sway=.06,**kw):
    """a banner hanging from the rod a-b"""
    a,b=np.array(a,float),np.array(b,float); d=(b-a)/np.linalg.norm(b-a); o=np.cross(d,[0,1,0]); P=[]
    for v in np.linspace(0,1,m+1): P.append([a+(b-a)*u-np.array([0,1,0])*(drop*v-(tail*(1-abs(2*u-1)) if v>.99 and tail else 0))+o*wave*np.sin(u*9+v*2)*v for u in np.linspace(0,1,n+1)])
    G(P,CLOTH,tint,dye=dye,out=o,sway=sway,**kw)
def skull(c,r=.13,tint='#e6dcc0',eye=None,ry=0,horn=0):
    c=np.array(c,float); n=16; f=np.linspace(np.pi/2,-np.pi/2,12); a=np.linspace(0,TAU,n+1)-np.pi/2; P=[]
    for q in f:
        y=np.sin(q); lo=ss(.05,-.7,y); co=np.cos(q); X=np.cos(a)*co*(.8-.25*lo); Z=np.sin(a)*co*(1-.2*lo*(np.sin(a)<0)); fr=np.sin(a)>0
        g=lambda y0,x0,sy,sx:np.exp(-((y-y0)/sy)**2-((abs(X)-x0)/sx)**2)*fr; Z=Z-.42*g(.05,.36,.2,.2)-.2*g(-.3,0,.13,.1)+.1*g(-.62,0,.24,.4); P.append(np.stack([X,np.full(n+1,y*1.05),Z],1))
    P=np.array(P)*r+c; G(turn(P,c,ry),BONE,tint,out=c,center=1,k=2.); 
    for s in (-1,1):
        e=turn(c+np.array([s*.34,.05,.62])*r,c,ry); ball(e,r*(.2 if eye else .25),BONE,eye or '#1a1512',n=8,glow=1 if eye else 0)
        if horn: rope([turn(c+np.array(q)*r,c,ry) for q in ((s*.6,.5,0),(s*1.3,.8,.1),(s*1.6,1.5,.3))],[r*.26,r*.2,.004],BONE,'#cbbd98',n=7)
def spike(a,b,r,layer=BONE,tint='#e2d8be',bend=(0,0,0),**kw): a,b=np.array(a,float),np.array(b,float); rope([a,(a+b)/2+np.array(bend),b],[r,r*.72,.004],layer,tint,n=7,m=6,**kw)
def leafcard(c,size,n,tint,sway=1.,rot=0,ref=None):
    """one spray of leaves facing along n; lit as part of the crown around ref"""
    c=np.array(c,float); n=np.array(n,float); n/=np.linalg.norm(n); up=np.array([0,1.,0]) if abs(n[1])<.9 else np.array([1.,0,0]); u=np.cross(up,n); u/=np.linalg.norm(u); v=np.cross(n,u); u,v=u*np.cos(rot)+v*np.sin(rot),v*np.cos(rot)-u*np.sin(rot); q=[[c+(u*a-v*b)*size/2-n*.12*size*(a*a+b*b)/2 for a in (-1,1)] for b in (-1,1)]
    G(q,LEAF,tint,uv=[[(0,0),(1,0)],[(0,1),(1,1)]],out=np.array(ref if ref is not None else c-n),center=2,sway=sway,dye=1)
# ---- export: one file with many models -----------------------------------------------------------------------------
def build():
    V=[];N=[];UV=[];C=[];M=[];F=[];b=0
    for p in parts:
        P=p['P']; nv,nu=P.shape[:2]; v=P.reshape(-1,3); I=np.arange(nv*nu).reshape(nv,nu); q=np.stack([I[:-1,:-1],I[:-1,1:],I[1:,1:],I[1:,:-1]],-1).reshape(-1,4); t=np.concatenate([q[:,[0,1,2]],q[:,[0,2,3]]]); fn=np.cross(v[t[:,1]]-v[t[:,0]],v[t[:,2]]-v[t[:,0]]); ok=np.linalg.norm(fn,axis=1)>1e-9; t,fn=t[ok],fn[ok]
        if p['center']==2: n=v-p['out']; n/=np.linalg.norm(n,axis=1,keepdims=True)+1e-9
        else:
            _,inv=np.unique(np.round(v,4),axis=0,return_inverse=True); inv=inv.ravel(); n=np.zeros((inv.max()+1,3)); [np.add.at(n,inv[t[:,j]],fn) for j in range(3)]; n=n[inv]; n/=np.linalg.norm(n,axis=1,keepdims=True)+1e-12; o=p['out']
            if isinstance(o,str) and o=='axis': c,ti=p['axis']; h=v[:,1]-c[1]; d=v-np.stack([c[0]+ti[0]*h,v[:,1],c[2]+ti[1]*h],1); g=(n*d).sum()+1e-3*n[:,1].sum()*0
            elif isinstance(o,str): d=(P-P.mean(1,keepdims=True)).reshape(-1,3); g=(n*d).sum()
            elif p['center']: g=(n*(v-o)).sum()
            else: g=(n*np.asarray(o)).sum()
            if g<0: n=-n; t=t[:,[0,2,1]]
        V.append(v);N.append(n);UV.append(p['uv'].reshape(-1,2));C.append(np.tile(p['tint'],(len(v),1))); y=v[:,1]; M.append(np.tile([p['layer'],p['move'],p['dye'],p['glow']],(len(v),1))); 
        sw=np.zeros(len(v)); 
        if p['sway']: sw=p['sway']*(np.repeat(np.linspace(0,1,nv),nu) if p['layer']==CLOTH else np.ones(len(v)))
        M[-1]=np.c_[M[-1],sw]; F.append(t+b); b+=len(v)
    return [np.concatenate(q) for q in (V,N,UV,C,M,F)]
def bake(V,N,F,M,dist=.8,floor=True):
    """soft shading in the corners, one value a point (Blender)"""
    import bpy
    bpy.ops.wm.read_factory_settings(use_empty=True); sc=bpy.context.scene; sc.render.engine='CYCLES'; sc.cycles.samples=40; sc.cycles.device='CPU'
    me=bpy.data.meshes.new('m'); keep=F[M[F[:,0],0]!=LEAF]; bv=lambda v:np.stack([v[:,0],-v[:,2],v[:,1]],1); me.from_pydata(bv(V+N*.004).tolist(),[],keep.tolist()); me.shade_smooth(); at=me.color_attributes.new('ao','FLOAT_COLOR','POINT'); me.color_attributes.active_color=at
    ob=bpy.data.objects.new('m',me); sc.collection.objects.link(ob)
    if floor: g=bpy.data.meshes.new('g'); g.from_pydata([(-9,-9,0),(9,-9,0),(9,9,0),(-9,9,0)],[],[(0,1,2,3)]); sc.collection.objects.link(bpy.data.objects.new('g',g))
    mt=bpy.data.materials.new('x'); me.materials.append(mt); bpy.context.view_layer.objects.active=ob; ob.select_set(True); w=bpy.data.worlds.new('w'); sc.world=w; w.light_settings.distance=dist
    bpy.ops.object.bake(type='AO',target='VERTEX_COLORS'); o=np.empty(len(V)*4,np.float32); me.color_attributes['ao'].data.foreach_get('color',o); return np.clip(o.reshape(-1,4)[:,0],0,1)
def pack(name,out,pivot=(0,0,0),dist=.8,floor=True,ao=True):
    V,N,UV,C,M,F=build(); A=bake(V,N,F,M,dist,floor) if ao and '--noao' not in sys.argv and (M[:,0]!=LEAF).any() else np.ones(len(V)); A=np.where(M[:,0]==LEAF,1,A); print(name,'verts',len(V),'tris',len(F),flush=True); parts.clear(); UV=UV-np.floor(UV.min(0)); assert len(V)<65536 and UV.max()<60,UV.max()
    d=struct.pack('<2I3f',len(V),F.size,*pivot)+np.c_[np.round(V*2048),np.zeros(len(V))].astype(np.int16).tobytes()+np.c_[np.round(N*127),np.zeros(len(V))].astype(np.int8).tobytes()+np.round(UV*1024).astype(np.uint16).tobytes()+np.c_[np.round(np.clip(C,0,1)**.5*255),np.round(A*255)].astype(np.uint8).tobytes()
    d+=np.stack([M[:,0]+16*M[:,1],M[:,2]*255,M[:,3]*255,np.clip(M[:,4],0,1)*255],1).astype(np.uint8).tobytes()+F.astype(np.uint16).ravel().tobytes(); d+=b'\0'*(-len(d)%4); out.append((name,d))
def merge(path,out):
    import json
    b=open(path,'rb').read(); n=struct.unpack('<I',b[:4])[0]; idx=json.loads(b[4:4+n]); new=dict(out); return [(k,new.pop(k) if k in new else b[4+n+o:4+n+o+l]) for k,(o,l) in idx.items()]+list(new.items())
def save(path,out):
    import json
    off=0; idx={}
    for n,d in out: idx[n]=[off,len(d)]; off+=len(d)
    j=json.dumps(idx).encode(); j+=b' '*(-len(j)%4)
    with open(path,'wb') as f: f.write(struct.pack('<I',len(j))); f.write(j); [f.write(d) for _,d in out]
    print(path,os.path.getsize(path)//1024,'KB')
