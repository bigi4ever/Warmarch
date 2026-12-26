# Shared by all detailed soldiers: mesh building, packing, painting and the export. See footman.py for how it is used.
# Run a soldier: pip install bpy numpy scipy pillow; python tools/soldiers/NAME.py assets/models/NAME
# Everything is original, made from code. Game axes: x forward, y up, z right. Blender only bakes the soft shading.
import numpy as np, sys, os, json, struct
from scipy.ndimage import map_coordinates, gaussian_filter
OUT=os.environ.get('OUT','.'); TEX=2048; os.makedirs(OUT,exist_ok=True); CFG={}
B=dict(hips=0,chest=1,head=2,uaL=3,faL=4,uaR=5,faR=6,thL=7,shL=8,ftL=9,thR=10,shR=11,ftR=12,sword=13,shield=14,arrow=15,cape=16,extra=17); NB=18
J={}
parts=[]
def ss(a,b,x): t=np.clip((x-a)/(b-a),0,1); return t*t*(3-2*t)
def add(name,P,mat,w,out=None,size=None,dens=1.0,**k):
    """P: grid (nv,nu,3). w: bone name or function p->(n,NB). out: function p->outward direction"""
    P=np.asarray(P,float); nv,nu=P.shape[:2]
    du=np.linalg.norm(np.diff(P,axis=1),axis=2).sum(1).max(); dv=np.linalg.norm(np.diff(P,axis=0),axis=2).sum(0).max()
    p=P.reshape(-1,3)
    if isinstance(w,str): W=np.zeros((len(p),NB)); W[:,B[w]]=1
    else: W=w(p)
    parts.append(dict(name=name,P=P,mat=mat,W=W,w=max(du,.02),h=max(dv,.02),out=out,dens=dens,**k))
def loft(rings,nu=20,p=2.0,off=None):
    """rings: (cx,cy,cz, rx, rz[, tilt]) stacked mostly along y; superellipse power p"""
    a=np.linspace(0,2*np.pi,nu+1)+np.pi  # the seam at the back
    c,s=np.cos(a),np.sin(a); R=[]
    for r in rings:
        cx,cy,cz,rx,rz=r[:5]; t=r[5] if len(r)>5 else 0
        x=np.sign(c)*np.abs(c)**(2/p)*rx; z=np.sign(s)*np.abs(s)**(2/p)*rz
        R.append(np.stack([cx+x,cy+t*x/max(rx,1e-6)+0*x,cz+z],1))
    return np.array(R)
def resample(rings,n):
    r=np.array([list(q)+[0]*(6-len(q)) for q in rings],float); t=np.linspace(0,1,len(r)); u=np.linspace(0,1,n)
    from scipy.interpolate import PchipInterpolator
    return PchipInterpolator(t,r,axis=0)(u)
def radial(ax='y'):
    def f(p,P):
        c=P.mean(axis=1,keepdims=True); return (P-c).reshape(-1,3)
    return f
def blend(b1,b2,lo,hi,axis=1):
    # b1 above hi, b2 below lo
    def f(p):
        W=np.zeros((len(p),NB)); t=ss(lo,hi,p[:,axis]); W[:,B[b1]]=t; W[:,B[b2]]=1-t; return W
    return f
def cloth_w(p):
    # the chest above, the hips at the belt, then the thighs carry the skirt below
    W=np.zeros((len(p),NB)); t=ss(.95,1.16,p[:,1]); low=ss(.93,.62,p[:,1])*.8; r=ss(-.1,.1,p[:,2])
    W[:,B['chest']]=t; W[:,B['hips']]=(1-t)*(1-low); W[:,B['thR']]=(1-t)*low*r; W[:,B['thL']]=(1-t)*low*(1-r); return W

def folds(P,amp,freq,y0,y1,seed=0):
    # cloth folds that deepen towards the hem
    P=np.array(P); c=P.mean(axis=1,keepdims=True); d=P-c; d[...,1]=0; r=np.linalg.norm(d,axis=2,keepdims=True)+1e-6
    a=np.arctan2(d[...,2],d[...,0]); k=ss(y0,y1,P[...,1])
    f=np.sin(a*freq+seed)+.6*np.sin(a*(freq*1.7)+2+seed*2)
    P+= (d/r)*(f*k*amp)[...,None]; return P
def ring(y,rx,rz,h,t,nu=36,n=2.3): return loft([(0,y-h,0,rx-t,rz-t),(0,y-h,0,rx,rz),(0,y+h,0,rx,rz),(0,y+h,0,rx-t,rz-t)],nu,n)
def box(c,s,bev=.25,rot=0,n=12,rows=6,ax=1):
    # a softly rounded box
    R=[]
    for t,k in ((-1,.02),(-1,.8),(-.86,1),(.86,1),(1,.8),(1,.02)): R.append((0,t*s[1],0,s[0]*k,s[2]*k))
    P=loft(R,n,5); cr,sr=np.cos(rot),np.sin(rot); x,y=P[...,0].copy(),P[...,1].copy(); P[...,0]=x*cr-y*sr; P[...,1]=x*sr+y*cr
    return P+np.array(c)
def shell(rows,a0,a1,nu=9):
    aa=np.linspace(a0,a1,nu); return [np.stack([cx+np.cos(aa)*rx,np.full_like(aa,cy),cz+np.sin(aa)*rz],1) for cx,cy,cz,rx,rz in rows]
def tube(a,b,r0,r1,n=10,flat=1.0,rows=6,cap=True):
    a,b=np.array(a,float),np.array(b,float); d=(b-a)/np.linalg.norm(b-a); up=np.array([0,0,1.]) if abs(d[2])<.9 else np.array([0,1.,0]); u=np.cross(d,up); u/=np.linalg.norm(u); v=np.cross(d,u)
    an=np.linspace(0,2*np.pi,n+1); R=[]
    ts=[(0,.02)]+[(t,1) for t in np.linspace(0,1,rows)]+[(1,.02)] if cap else [(t,1) for t in np.linspace(0,1,rows)]
    for t,k in ts:
        r=(r0+(r1-r0)*t)*k; R.append(a+(b-a)*t+np.outer(np.cos(an)*r,u)+np.outer(np.sin(an)*r*flat,v))
    return R
rng=np.random.default_rng(5); PERM=rng.random((64,64,64))
def noise(p,f):
    q=p*f; i=np.floor(q).astype(int); t=q-i; t=t*t*(3-2*t); i&=63; j=(i+1)&63; r=0
    for a in (0,1):
        for b in (0,1):
            for c in (0,1):
                r=r+PERM[(j if a else i)[...,0],(j if b else i)[...,1],(j if c else i)[...,2]]*(t[...,0] if a else 1-t[...,0])*(t[...,1] if b else 1-t[...,1])*(t[...,2] if c else 1-t[...,2])
    return r
def fbm(p,f,o=4): 
    s=0;a=.5
    for k in range(o): s=s+a*noise(p+k*7.3,f*2**k); a/=2
    return s/(1-.5**o)
hexc=lambda h:np.array([int(h[i:i+2],16)/255 for i in (1,3,5)])
def lerp(a,b,t): return a+(b-a)*t[...,None]
def tower(s,t,k):  # a small castle tower badge, about 1 unit high, centred
    s,t=s/k,t/k; d=((np.abs(s)<.26)&(np.abs(t)<.42))|((np.abs(s)<.36)&(t>.18)&(t<.42))|((np.abs(s)<.36)&(t<-.32)&(t>-.46))
    cr=(t>.3)&(((np.abs(s)>.09)&(np.abs(s)<.2))); gate=(np.abs(s)<.09)&(t<-.12); win=(np.abs(s)<.045)&(t>0)&(t<.12)
    return (d&~cr&~gate&~win).astype(float)

def finish(name,hooks,cfg):
    if cfg is not CFG: CFG.update(cfg)
    if '--mesh' in sys.argv: return
    CFG.update(cfg)
    # ================= pack: every part is a rectangle of the texture =================
    def pack(ppm):
        pad=6; order=sorted(range(len(parts)),key=lambda i:-min(parts[i]['w'],parts[i]['h'])*parts[i]['dens']); x=y=pad; row=0
        for i in order:
            p=parts[i]; w,h=int(p['w']*p['dens']*ppm)+2,int(p['h']*p['dens']*ppm)+2; w,h=max(w,8),max(h,8); p['rot']=h>w
            if p['rot']: w,h=h,w
            if x+w+pad>TEX: x=pad; y+=row+2*pad; row=0
            if w+2*pad>TEX: return False
            p['rect']=(x,y,w,h); x+=w+2*pad; row=max(row,h)
            if y+h+pad>TEX: return False
        return True
    lo,hi=100,2000
    for _ in range(16):
        m=(lo+hi)/2
        if pack(m): lo=m
        else: hi=m
    pack(lo); PPM=lo
    print('px per metre',round(PPM),'parts',len(parts))
    V=[];N=[];UV=[];W=[];F=[];FL=[];base=0
    for p in parts:
        P=p['P']; nv,nu=P.shape[:2]; x,y,w,h=p['rect']; flip=False
        a,b=np.meshgrid(np.linspace(0,1,nu),np.linspace(0,1,nv))
        if p['rot']: uv=np.stack([x+.5+b*(w-1),y+.5+a*(h-1)],2)
        else: uv=np.stack([x+.5+a*(w-1),y+.5+b*(h-1)],2)
        idx=np.arange(nv*nu).reshape(nv,nu); q=np.stack([idx[:-1,:-1],idx[:-1,1:],idx[1:,1:],idx[1:,:-1]],-1).reshape(-1,4)
        t=np.concatenate([q[:,[0,1,2]],q[:,[0,2,3]]]); v=P.reshape(-1,3)
        fn=np.cross(v[t[:,1]]-v[t[:,0]],v[t[:,2]]-v[t[:,0]]); ok=np.linalg.norm(fn,axis=1)>1e-9; t=t[ok]; fn=fn[ok]
        # weld by position for smooth normals
        key=np.round(v,5); _,inv=np.unique(key,axis=0,return_inverse=True); inv=inv.ravel(); n=np.zeros((inv.max()+1,3)); 
        for k in range(3): np.add.at(n,inv[t[:,k]],fn)
        n=n[inv]; n/=np.linalg.norm(n,axis=1,keepdims=True)+1e-12
        o=p['out'](v,P)
        if (n*o).sum()<0: n=-n; t=t[:,[0,2,1]]; flip=True
        def few(m):
            k=list(range(0,m,2)) if m>5 else list(range(m)); return k if k[-1]==m-1 else k[:-1]+[m-1] if m>5 else k
        li=idx[np.ix_(few(nv),few(nu))]; lq=np.stack([li[:-1,:-1],li[:-1,1:],li[1:,1:],li[1:,:-1]],-1).reshape(-1,4); lt=np.concatenate([lq[:,[0,1,2]],lq[:,[0,2,3]]]); lt=lt[np.linalg.norm(np.cross(v[lt[:,1]]-v[lt[:,0]],v[lt[:,2]]-v[lt[:,0]]),axis=1)>1e-9]
        FL.append((lt[:,[0,2,1]] if flip else lt)+base)
        p['n']=n.reshape(nv,nu,3)
        V.append(v);N.append(n);UV.append(uv.reshape(-1,2)/TEX);W.append(p['W']);F.append(t+base);base+=len(v)
    V=np.concatenate(V);N=np.concatenate(N);UV=np.concatenate(UV);W=np.concatenate(W);F=np.concatenate(F);FL=np.concatenate(FL)
    W/=W.sum(1,keepdims=True); print('verts',len(V),'tris',len(F),'light',len(FL))
    np.savez(OUT+'/mesh.npz',V=V,N=N,UV=UV,W=W,F=F)

    # ================= ambient occlusion, by Blender =================
    if '--noao' not in sys.argv:
        import bpy
        bpy.ops.wm.read_factory_settings(use_empty=True); sc_=bpy.context.scene; sc_.render.engine='CYCLES'; sc_.cycles.samples=32; sc_.cycles.device='CPU'
        me=bpy.data.meshes.new('m'); bv=np.stack([V[:,0],-V[:,2],V[:,1]],1); me.from_pydata(bv.tolist(),[],F.tolist()); ul=me.uv_layers.new(name='u')
        li=np.empty(len(me.loops),int); me.loops.foreach_get('vertex_index',li); u=UV[li].copy(); ul.data.foreach_set('uv',u.ravel().astype(np.float32)); me.shade_smooth()
        ob=bpy.data.objects.new('m',me); sc_.collection.objects.link(ob); bpy.context.view_layer.objects.active=ob; ob.select_set(True)
        im=bpy.data.images.new('ao',1024,1024,float_buffer=True); mt=bpy.data.materials.new('x'); mt.use_nodes=True; nd=mt.node_tree.nodes.new('ShaderNodeTexImage'); nd.image=im; mt.node_tree.nodes.active=nd; me.materials.append(mt)
        w_=bpy.data.worlds.new('w'); sc_.world=w_; w_.light_settings.distance=.35
        sc_.render.bake.margin=6; bpy.ops.object.bake(type='AO')
        px=np.empty(1024*1024*4,np.float32); im.pixels.foreach_get(px); ao=px.reshape(1024,1024,4)[...,0]; np.save(OUT+'/ao.npy',ao)
    ao=np.load(OUT+'/ao.npy'); ao=gaussian_filter(np.kron(ao,np.ones((TEX//1024,)*2)),1.2)

    # ================= paint =================
    C=np.zeros((TEX,TEX,3)); C[:]=.3; HT=np.zeros((TEX,TEX)); RG=np.full((TEX,TEX),.8); MT=np.zeros((TEX,TEX)); MK=np.zeros((TEX,TEX)); GL=np.zeros((TEX,TEX)); TS=np.ones((TEX,TEX,2))
    for p in parts:
        x,y,w,h=p['rect']; g=5; yy,xx=np.mgrid[y-g:y+h+g,x-g:x+w+g]
        a=np.clip((xx-x)/(w-1),0,1); b=np.clip((yy-y)/(h-1),0,1)
        if p['rot']: a,b=b,a
        nv,nu=p['P'].shape[:2]; co=[b*(nv-1),a*(nu-1)]
        q=np.stack([map_coordinates(p['P'][...,k],co,order=1) for k in range(3)],-1)
        s=a*p['w']; t=b*p['h']; A=ao[y-g:y+h+g,x-g:x+w+g]; m,_,hx=p['mat'].partition(':'); hx=hexc(hx) if hx else None; glow=np.zeros(p['rect'][3:]and a.shape); k=p.get('kind'); sl=(slice(y-g,y+h+g),slice(x-g,x+w+g))
        n1=fbm(q,9); n2=fbm(q,40,3); n3=fbm(q,140,2); H=np.zeros(a.shape); rough=np.full(a.shape,.8); met=np.zeros(a.shape); mk=np.zeros(a.shape); low=ss(.45,.05,q[...,1])
        grime=np.clip((1-A)*1.3+(n1-.5)*.6,0,1)
        X=dict(hx=hx,q=q,s=s,t=t,a=a,b=b,A=A,p=p,k=k,n1=n1,n2=n2,n3=n3,grime=grime,low=low)
        if m=='glow': c=np.ones(a.shape+(3,))*hx*(.8+.4*n1)[...,None]; glow[:]=1; rough=np.full(a.shape,.4)
        elif m in hooks: c,H,rough,met,mk=hooks[m](**X)
        elif m in('steel','blade','brass','gold'):
            met[:]=1; dent=fbm(q,16,2)
            c0={'steel':hexc('#aab0b6'),'blade':hexc('#cfd5da'),'brass':hexc('#c29a4e'),'gold':hexc('#d8ae55')}[m] if hx is None else hx
            c=np.ones(a.shape+(3,))*c0*(.82+.36*n1)[...,None]
            scr=ss(.63,.7,noise(q*np.array([1,7,1.])+3,60))*ss(.45,.6,n1)
            c=lerp(c,c0*1.25,scr*.5); H+=dent*.0035*(m=='steel')+n3*.0003-scr*.0004
            rough=.34+.25*n2+.12*(1-n1); 
            edge=np.zeros(a.shape)
            if m=='steel':
                eb=np.minimum(b,1-b)*p['h']; ea=np.minimum(a,1-a)*p['w'] if not k and nu<20 and p['name'][:4] in('grea','knee','paul') else np.full(a.shape,9.)
                e=np.minimum(eb,ea); H+=.0022*ss(.013,.009,e); edge=ss(.006,.002,e); H-=.0014*ss(.0025,.0,np.abs(e-.0145))
                rust=ss(.55,.72,fbm(q+5,22))*ss(.35,.8,grime+.25); c=lerp(c,hexc('#6b4a33'),rust*.55); met=met*(1-rust*.6); rough=rough+rust*.3
            if m=='blade':
                v=np.abs(q[...,1]-CFG['blade_y'])/.032; H-=.002*ss(.34,.2,v); c=lerp(c,c0*1.15,ss(.75,.95,v)); c=lerp(c,c0*.72,ss(.34,.2,v)*.6); rough=.22+.2*n2
            if p.get('riv') or k in('dome','brow'):
                sp=.052 if p.get('riv')!='rim' else .075
                if p.get('riv')=='rim': L_=b*p['h']; ds=(L_/sp-np.floor(L_/sp)-.5)*sp; dt=(a-.75)*p['w']
                elif k=='brow': ds=(s/.04-np.floor(s/.04)-.5)*.04; dt=t-p['h']*.5
                elif k=='dome': ds=(s/.055-np.floor(s/.055)-.5)*.055; dt=t-.05
                else:
                    nr=max(2,round(p['w']/sp)); ss_=s/p['w']*nr; ds=(ss_-np.floor(ss_)-.5)*p['w']/nr; dt=np.minimum(t,p['h']-t)-.022
                    if p.get('riv')=='edge': dt=(p['h']-t)-.02
                r=np.hypot(ds,dt); riv=ss(.0062,.004,r); H+=.003*riv; c=lerp(c,c0*1.25,riv*.6); c=lerp(c,c0*.35,ss(.0095,.007,r)*(1-riv)*.8)
            c=lerp(c,hexc('#2c2824'),np.clip(grime*1.1-.25,0,.75)); c=lerp(c,np.minimum(c0*1.3,1),edge*.6)
        elif m=='mail':
            r=.0125; row=np.floor(t/(r*.8)); u=s/r+.5*(row%2); fu=u-np.floor(u)-.5; fv=t/(r*.8)-row-.5
            d=np.hypot(fu*1.0,fv*.95); rg=np.exp(-((d-.36)/.13)**2); H+=rg*.0032; 
            c=np.ones(a.shape+(3,))*(hexc('#7d8288') if hx is None else hx)*(.75+.5*n1)[...,None]; c=c*(.28+.85*rg)[...,None]; met[:]=.85*rg+.1; rough=.42+.2*(1-rg)
            c=lerp(c,hexc('#4a3a2c'),np.clip(grime-.35,0,.5))
            if p.get('hem'): e=p['h']-t; hm=ss(.018,.013,e); c=lerp(c,hexc('#b08a45')*(.4+.8*rg)[...,None],hm)
        elif m=='cloth':
            weave=np.sin(s*2600)*np.sin(t*2600); wr=fbm(q*np.array([1,.35,1.]),13,3); H+=weave*.00025+wr*.02
            c=np.ones(a.shape+(3,))*(.78+.55*(wr-.5)+.12*(n2-.5)+.03*weave)[...,None]; mk[:]=1
            if hx is not None: c=c*hx*1.25; mk[:]=0
            rough=.88+0*n1
            trim=np.zeros(a.shape); z=q[...,2]; yq=q[...,1]
            if k=='skirt': e=np.minimum(p['h']-t,np.minimum(s,p['w']-s)); trim=ss(.034,.031,e)*ss(.012,.015,e); H+=trim*.0018
            if k=='plain': mud_=0
            if k=='hem': trim=ss(.034,.031,p['h']-t)*ss(.012,.015,p['h']-t); H+=trim*.0018
            if k=='mantle': trim=ss(.03,.027,p['h']-t)*ss(.008,.011,p['h']-t); H+=trim*.0018
            if k=='coat':
                trim=ss(1.448,1.452,yq)*ss(1.482,1.478,yq); bd=tower(z*1.0,yq-1.245,.2)*(q[...,0]>0); bd=gaussian_filter(bd,1.0); trim=np.maximum(trim,bd); H+=trim*.0022
            gold=hexc(p.get('trim','#cfa24a'))*(.75+.5*n2)[...,None]; c=lerp(c,gold,trim); mk=mk*(1-trim); rough=rough-.35*trim; met=met+.55*trim
            mud=(ss(.72,.5,yq)*ss(.35,.65,n1+.12)) if p['name'] not in('robe','wrobe','stole') else ss(.34,.02,yq+.25*(n1-.5))*1.1; c=c*(1-.5*mud)[...,None]; c=lerp(c,hexc('#4a3826'),mud*.3); mk=mk*(1-mud*.3)
            c=c*(1-.25*np.clip(grime,0,1))[...,None]
        elif m in('leather','boot','hose'):
            c0={'leather':hexc('#6a4527'),'boot':hexc('#4a3322'),'hose':hexc('#5a4c3c')}[m] if hx is None else hx
            c=np.ones(a.shape+(3,))*c0*(.7+.6*n1)[...,None]; c=lerp(c,c0*1.6,ss(.6,.8,n2)*.35); H+=n2*.0022+n3*.0008; rough=.62+.2*n2
            if m=='hose': H+=.006*fbm(q*np.array([1,2.5,1.]),14,2); rough[:]=.9
            if k=='shaft':
                for f0 in (.12,.6): st=ss(.014,.011,np.abs(t-p['h']*f0)); H+=st*.003; c=lerp(c,hexc('#2f1f14'),st*.8)
                H+=.008*fbm(q*np.array([1,3.,1.]),11,2)
            if k=='foot': so=ss(.022,.016,q[...,1]); c=lerp(c,hexc('#241a12'),so); H+=so*.003
            if k=='belt':
                e=np.minimum(np.abs(t-p['h']*.5+.02),np.abs(t-p['h']*.5-.02)); c=lerp(c,hexc('#c9a878'),ss(.0022,.001,e)*(np.sin(s*420)>-.2)*.8); ds=(s/.05-np.floor(s/.05)-.5)*.05; r=np.hypot(ds,t-p['h']*.5); sd_=ss(.0075,.0055,r); H+=.003*sd_; c=lerp(c,hexc('#d8ae55'),sd_); met=sd_*.9; rough=rough-.3*sd_
            if k=='fist': fg=np.abs((s/p['w']*2*np.pi)%1.0-.5); H-=.003*ss(.12,.0,np.minimum(np.abs((q[...,1]-.79)/.026%1.),1))*(q[...,0]>.03)
            if k=='grip': wr_=np.abs((b*9+a)%1-.5); H+=.003*ss(.1,.4,wr_); c=c*(.6+.8*ss(.05,.3,wr_))[...,None]
            if k=='scab': e=ss(.05,.047,p['h']-t); c=lerp(c,hexc('#c29a4e'),e); met=e*.9
            mud=low*ss(.3,.7,n1+.15); c=lerp(c,hexc('#6b5337'),mud*.65); c=c*(1-.45*grime)[...,None]
        elif m!='wood': raise SystemExit('Error: no material '+m)
        else:
            pl=np.abs((q[...,0]/.075+.33)%1-.5); gr=noise(q*np.array([1,.06,1.]),170); c=np.ones(a.shape+(3,))*(hexc('#7a5735') if hx is None else hx)*(.65+.6*gr)[...,None]; H+=gr*.001-.004*ss(.04,.0,.5-pl); c=c*(1-.6*ss(.05,.01,.5-pl))[...,None]
            st=ss(.02,.017,np.abs(q[...,1]-CFG.get('strap',9))); c=lerp(c,hexc('#4a3020'),st)
        shade=(.3+.7*np.clip(A*1.12,0,1)**1.2); shade=shade*(1-glow)+glow; C[sl]=c*shade[...,None]; GL[sl]=glow; HT[sl]=H; RG[sl]=rough; MT[sl]=met; MK[sl]=mk
        # height -> normal, within the part (metres per pixel along each axis)
        mu=(p['h'] if p['rot'] else p['w'])/w; mv=(p['w'] if p['rot'] else p['h'])/h; gy_,gx_=np.gradient(H); TS[sl]=np.stack([gx_/mu,gy_/mv],-1)
    nrm=np.stack([-TS[...,0],-TS[...,1],np.ones((TEX,TEX))],-1); nrm/=np.linalg.norm(nrm,axis=2,keepdims=True)
    from PIL import Image
    def save(a,f,sz,q): 
        im=Image.fromarray((np.clip(a,0,1)*255).astype(np.uint8)); im=im.resize((sz,sz),Image.LANCZOS); im.save(f,quality=q,exact=True) if f.endswith('webp') else im.save(f)
    save(np.dstack([C,1-.6*GL]) if GL.any() else C,OUT+'/color.webp',1024,80); save(nrm*.5+.5,OUT+'/normal.webp',1024 if CFG.get('fine') else 768,78)
    save(np.stack([MK,RG,MT],-1),OUT+'/mix.webp',512,82)   # r: army colour mask, g: roughness, b: metalness
    # ---- the mesh file: u32 count of verts, indices, bones; joints f32; pos i16/8192; normal i8; uv u16; bone idx u8x4; weight u8x4; index u16
    ix=np.argsort(-W,axis=1)[:,:4]; ww=np.take_along_axis(W,ix,1); ww/=ww.sum(1,keepdims=True); wi=np.round(ww*255).astype(int); wi[:,0]+=255-wi.sum(1)
    joints=np.zeros((NB,3),np.float32)
    for k_,v_ in J.items(): joints[B[k_]]=v_
    nb_=np.c_[np.round(N*127),np.zeros(len(N))].astype(np.int8); pb=np.c_[np.round(V*8192),np.zeros(len(V))].astype(np.int16)
    with open(OUT+'/'+name+'.bin','wb') as f:
        f.write(struct.pack('<4I',len(V),F.size,NB,FL.size)); f.write(joints.tobytes()); f.write(pb.tobytes()); f.write(nb_.tobytes()); f.write(np.round(UV*65535).astype(np.uint16).tobytes()); f.write(ix.astype(np.uint8).tobytes()); f.write(wi.astype(np.uint8).tobytes()); f.write(F.astype(np.uint16).ravel().tobytes()); f.write(FL.astype(np.uint16).ravel().tobytes())
    for f in (name+'.bin','color.webp','normal.webp','mix.webp'): print(f,os.path.getsize(OUT+'/'+f)//1024,'KB')

def rope(pts,rad,n=8,m=None,flat=1.0):
    """a tube along a smooth curve through pts; rad: one radius per point"""
    from scipy.interpolate import PchipInterpolator
    pts=np.array(pts,float); L=np.r_[0,np.cumsum(np.linalg.norm(np.diff(pts,axis=0),axis=1))]; m=m or 2*len(pts)+1; u=np.linspace(0,L[-1],m)
    C=PchipInterpolator(L,pts,axis=0)(u); R=PchipInterpolator(L,np.array(rad,float)*np.ones(len(pts)))(u); T=np.gradient(C,axis=0); T/=np.linalg.norm(T,axis=1,keepdims=True)
    up=np.array([0,0,1.]) if abs(T[0,2])<.9 else np.array([0,1.,0]); U=np.cross(T[0],up); U/=np.linalg.norm(U); G=[]; a=np.linspace(0,2*np.pi,n+1)
    for i in range(m):
        U=U-T[i]*(U@T[i]); U/=np.linalg.norm(U); V=np.cross(T[i],U); ring_=C[i]+R[i]*(np.outer(np.cos(a),U)+flat*np.outer(np.sin(a),V))
        if i==0: G.append(C[i]+(ring_-C[i])*.02)
        G.append(ring_)
    G.append(C[-1]+(G[-1]-C[-1])*.02); return np.array(G)
def both(b1,k1,b2):  # a fixed share of two bones
    def f(p): W=np.zeros((len(p),NB)); W[:,B[b1]]=k1; W[:,B[b2]]=1-k1; return W
    return f
def facing(x,y,z): return lambda p,P:np.tile(np.array([x,y,z],float),(len(p),1))
def away(c): return lambda p,P:p-np.array(c)
