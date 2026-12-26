# Builds the detailed footman (assets/models/footman): mesh, skin weights and textures. All original, made here from code.
# Run: pip install bpy numpy scipy pillow; python tools/footman.py OUTDIR, then copy footman.bin and the three webp files.
# Game axes: x forward, y up, z right. Blender is used only to bake the soft shading (ambient occlusion).
import numpy as np, sys, os, json, struct
from scipy.ndimage import map_coordinates, gaussian_filter
OUT=sys.argv[1]; TEX=2048
B=dict(hips=0,chest=1,head=2,uaL=3,faL=4,uaR=5,faR=6,thL=7,shL=8,ftL=9,thR=10,shR=11,ftR=12,sword=13,shield=14); NB=15
J={'hips':(0,.95,0),'chest':(0,1.1,0),'head':(0,1.53,0),
 'uaL':(0,1.42,-.27),'faL':(0,1.13,-.305),'uaR':(0,1.42,.27),'faR':(0,1.13,.305),
 'thL':(0,.93,-.11),'shL':(.01,.52,-.125),'ftL':(-.02,.1,-.13),'thR':(0,.93,.11),'shR':(.01,.52,.125),'ftR':(-.02,.1,.13),
 'sword':(.02,.835,.315),'shield':(.03,.98,-.365)}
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

# ---- legs -------------------------------------------------------------------------------------------------
for sd,L in ((-1,'L'),(1,'R')):
    hz,kz,az=.105*sd,.125*sd,.13*sd
    add('thigh'+L,loft(resample([(-.01,.98,hz,.1,.095),(0,.85,hz,.105,.098),(.005,.7,.115*sd,.09,.082),(.01,.56,kz,.07,.066),(.005,.47,kz,.066,.062)],9),16),'hose',blend('th'+L,'sh'+L,.47,.57),radial())
    add('boot'+L,loft(resample([(.0,.475,kz,.084,.08),(.0,.45,kz,.086,.082),(-.012,.36,kz,.082,.074),(-.02,.24,az,.062,.057),(-.02,.13,az,.056,.052),(-.012,.07,az,.066,.055)],11),16),'boot',blend('sh'+L,'ft'+L,.06,.14),radial(),kind='shaft')
    # the foot: rings along x
    a=np.linspace(0,2*np.pi,15)
    F=[]
    for x,rw,h in [(-.1,.012,.035),(-.095,.04,.075),(-.06,.05,.115),(.0,.052,.125),(.06,.056,.1),(.12,.058,.075),(.165,.046,.058),(.19,.024,.042),(.197,.006,.03)]:
        y=np.sin(a); yy=np.where(y>0,y*(h-.03)+.03,y*.03+.03); F.append(np.stack([np.full_like(a,x),yy,az+sd*.35*max(x,0)*.25+np.cos(a)*rw],1))
    add('foot'+L,F,'boot','ft'+L,radial(),kind='foot')
    # greave: a steel shell over the shin; knee cop
    def shell(rows,a0,a1,nu=9):
        aa=np.linspace(a0,a1,nu); return [np.stack([cx+np.cos(aa)*rx,np.full_like(aa,cy),cz+np.sin(aa)*rz],1) for cx,cy,cz,rx,rz in rows]
    add('greave'+L,shell([(-.004,.445,kz,.094,.09),(-.004,.44,kz,.1,.094),(-.016,.34,kz,.092,.082),(-.022,.22,az,.074,.068),(-.02,.14,az,.07,.064),(-.018,.132,az,.064,.06)],-1.75,1.75,13),'steel','sh'+L,radial(),riv='ends')
    q=np.linspace(0,1,6); aa=np.linspace(-1.5,1.5,11); K=[]
    for t in np.linspace(-1,1,7):
        r=np.sqrt(max(0,1-t*t*.86)); K.append(np.stack([.012+np.cos(aa)*r*.1+.012*r,.525+t*.072+0*aa,kz+np.sin(aa)*r*.092],1))
    add('knee'+L,K,'steel',lambda p,L=L:(lambda W:(W.__setitem__((slice(None),B['th'+L]),.5),W.__setitem__((slice(None),B['sh'+L]),.5),W)[2])(np.zeros((len(p),NB))),radial())

# ---- body -------------------------------------------------------------------------------------------------
def folds(P,amp,freq,y0,y1,seed=0):
    # cloth folds that deepen towards the hem
    P=np.array(P); c=P.mean(axis=1,keepdims=True); d=P-c; d[...,1]=0; r=np.linalg.norm(d,axis=2,keepdims=True)+1e-6
    a=np.arctan2(d[...,2],d[...,0]); k=ss(y0,y1,P[...,1])
    f=np.sin(a*freq+seed)+.6*np.sin(a*(freq*1.7)+2+seed*2)
    P+= (d/r)*(f*k*amp)[...,None]; return P
torso=[(0,.80,0,.17,.2),(0,.93,0,.155,.182),(0,1.04,0,.145,.17),(.004,1.18,0,.165,.195),(.008,1.32,0,.172,.215),(.0,1.42,0,.14,.205),(-.008,1.48,0,.1,.13),(-.01,1.53,0,.075,.08)]
add('hauberk',loft(resample(torso,14),28,2.3),'mail',cloth_w,radial())
sk=loft(resample([(0,.93,0,.162,.19),(0,.8,0,.168,.2),(0,.64,0,.178,.215),(0,.56,0,.18,.217)],8),36,2.2)
add('mailskirt',folds(sk,.004,7,.9,.56),'mail',cloth_w,radial(),hem=1)
# the surcoat: a sleeveless shell in the army's colour, belted, open at the sides below the belt
up=[(0,.955,0,.176,.203),(0,1.0,0,.162,.186),(.0,1.06,0,.16,.184),(.006,1.18,0,.186,.216),(.012,1.31,0,.2,.242),(.006,1.40,0,.174,.222),(-.004,1.455,0,.128,.156),(-.008,1.487,0,.1,.112)]
add('coat',folds(loft(resample(up,14),40,2.3),.009,8,1.38,.98),'cloth',cloth_w,radial(),kind='coat')
for s0,nm in ((0,'front'),(np.pi,'back')):
    aa=np.linspace(s0-1.08,s0+1.08,19); R=[]
    for t in np.linspace(0,1,11):
        y=.965-t*.455; rx=.176+.066*t; rz=.205+.05*t
        n=2.2; c,s=np.cos(aa),np.sin(aa)
        R.append(np.stack([np.sign(c)*np.abs(c)**(2/n)*rx,np.full_like(aa,y)-.012*np.cos((aa-s0)*2.2)*t*0,np.sign(s)*np.abs(s)**(2/n)*rz],1))
    R=np.array(R); k=ss(.95,.55,R[...,1]); f=np.sin((aa-s0)*6.5+1)+.5*np.sin((aa-s0)*11+2.2)
    d=R.copy(); d[...,1]=0; d/=np.linalg.norm(d,axis=2,keepdims=True); R+=d*(k*f*.021)[...,None]
    add('skirt_'+nm,R,'cloth',cloth_w,lambda p,P:p*np.array([1,0,1]),kind='skirt')
# belt, buckle, pouch, scabbard
def ring(y,rx,rz,h,t,nu=36,n=2.3): return loft([(0,y-h,0,rx-t,rz-t),(0,y-h,0,rx,rz),(0,y+h,0,rx,rz),(0,y+h,0,rx-t,rz-t)],nu,n)
add('belt',ring(.962,.187,.214,.024,.014),'leather','hips',radial(),kind='belt')
def box(c,s,bev=.25,rot=0,n=12,rows=6,ax=1):
    # a softly rounded box
    R=[]
    for t,k in ((-1,.02),(-1,.8),(-.86,1),(.86,1),(1,.8),(1,.02)): R.append((0,t*s[1],0,s[0]*k,s[2]*k))
    P=loft(R,n,5); cr,sr=np.cos(rot),np.sin(rot); x,y=P[...,0].copy(),P[...,1].copy(); P[...,0]=x*cr-y*sr; P[...,1]=x*sr+y*cr
    return P+np.array(c)
add('buckle',box((.192,.962,0),(.012,.034,.036)),'gold','hips',radial())
add('pouch',box((.09,.9,.215),(.05,.055,.03)),'leather','hips',radial())
def tube(a,b,r0,r1,n=10,flat=1.0,rows=6,cap=True):
    a,b=np.array(a,float),np.array(b,float); d=(b-a)/np.linalg.norm(b-a); up=np.array([0,0,1.]) if abs(d[2])<.9 else np.array([0,1.,0]); u=np.cross(d,up); u/=np.linalg.norm(u); v=np.cross(d,u)
    an=np.linspace(0,2*np.pi,n+1); R=[]
    ts=[(0,.02)]+[(t,1) for t in np.linspace(0,1,rows)]+[(1,.02)] if cap else [(t,1) for t in np.linspace(0,1,rows)]
    for t,k in ts:
        r=(r0+(r1-r0)*t)*k; R.append(a+(b-a)*t+np.outer(np.cos(an)*r,u)+np.outer(np.sin(an)*r*flat,v))
    return R
add('scabbard',tube((.1,.96,-.225),(-.32,.52,-.3),.03,.017,flat=.5),'leather',lambda p:cloth_w(np.c_[p[:,0],np.full(len(p),.93),p[:,2]]),radial(),kind='scab')

# ---- head ------------------------------------------------------------------------------------------------
nv,nu=26,40; th=np.linspace(0,2*np.pi,nu+1)+np.pi; ph=np.linspace(-1.5,1.5,nv)
H=np.zeros((nv,nu+1,3)); hc=np.array([.012,1.665,0])
for i,f in enumerate(ph):
    y=np.sin(f); c=np.cos(f)
    jaw=ss(.1,-.9,y)
    rx=.118*(1-.05*jaw); rz=.093*(1-.34*jaw)
    x=np.cos(th)*c*rx+jaw*.012; z=np.sin(th)*c*rz; yy=np.full_like(th,y*.142)
    fr=np.clip(np.cos(th),0,1)
    g=lambda y0,z0,sy,sz:np.exp(-((yy-y0)/sy)**2-((np.abs(z)-z0)/sz)**2)*(np.cos(th)>0)
    x=x+.034*g(-.022,0,.017,.016)+.02*g(.008,0,.028,.011)      # nose
    x=x+.011*g(.037,.03,.011,.03)-.015*g(.012,.036,.014,.017)   # brow, sockets
    x=x+.008*g(-.018,.045,.02,.018)                             # cheekbones
    x=x+.007*g(-.063,0,.007,.022)+.008*g(-.077,0,.008,.018)-.004*g(-.07,0,.0035,.022) # lips
    x=x+.013*g(-.112,0,.018,.022)                               # chin
    H[i]=np.stack([x,yy,z],1)+hc
add('face',H,'skin','head',lambda p,P:p-hc,dens=1.7)
for sd in (-1,1):
    add('eye%d'%sd,loft([(0,-.0125,0,.001,.001),(0,-.009,0,.009,.009),(0,0,0,.0125,.0125),(0,.009,0,.009,.009),(0,.0125,0,.001,.001)],10)+np.array([.103,1.676,.035*sd]),'eye','head',radial(),dens=2)
# mail aventail: open at the face, over the shoulders
R=[]; 
for y,rx,rz,cx,op in [(1.735,.122,.107,-.004,.62),(1.68,.124,.11,-.006,.66),(1.62,.122,.108,-.006,.66),(1.565,.116,.102,-.002,.5),(1.545,.116,.105,.002,.16),(1.52,.125,.122,.002,.0),(1.475,.155,.175,0,.0),(1.435,.186,.224,0,.0),(1.395,.202,.248,0,.0)]:
    aa=np.linspace(op,2*np.pi-op,33); R.append(np.stack([cx+np.cos(aa)*rx,np.full_like(aa,y)+0*aa,np.sin(aa)*rz],1))
def av_w(p):
    W=np.zeros((len(p),NB)); t=ss(1.45,1.57,p[:,1]); W[:,2]=t; W[:,1]=1-t; return W
add('aventail',R,'mail',av_w,radial(),hem=1)
# a short mantle in the army's colour over the shoulders: it is what the player sees from above
M_=loft(resample([(.0,1.548,0,.112,.112),(0,1.53,0,.126,.128),(0,1.49,0,.165,.18),(0,1.455,0,.2,.232),(0,1.41,0,.225,.268),(0,1.365,0,.236,.28)],9),40,2.1)
def mantle_w(p):
    W=np.zeros((len(p),NB)); o=ss(.17,.27,np.abs(p[:,2]))*.45; r=p[:,2]>0; W[:,1]=1-o; W[:,B['uaR']]=o*r; W[:,B['uaL']]=o*(~r); return W
add('mantle',folds(M_,.009,9,1.5,1.37),'cloth',mantle_w,radial(),kind='mantle')
# helmet: a riveted dome with a brow band, a ridge and a nose guard
D=[]
for t in np.linspace(0,1,10):
    f=t*np.pi/2; D.append((.0,1.715+np.sin(f)*.165,0,.14*np.cos(f)**.85+.001,.122*np.cos(f)**.85+.001))
D=[(0,1.702,0,.134,.117)]+D
add('dome',loft(D,32,2.1),'steel','head',radial(),kind='dome',dens=1.2)
add('brow',loft([(0,1.70,0,.136,.119),(0,1.702,0,.148,.13),(0,1.742,0,.147,.129),(0,1.745,0,.136,.118)],32,2.1),'brass','head',radial(),kind='brow',dens=1.2)
rg=[]
for f in np.linspace(-.05,np.pi-.02,17):
    x,y=np.cos(f),np.sin(f); rr=np.array([abs(x)**.85*np.sign(x)*.14,1.715+max(y,0)*.165,0]); n=np.array([x,y,0]); 
    rg.append([rr+n*h+np.array([0,0,z]) for z,h in ((-.013,-.004),(-.011,.008),(0,.013),(.011,.008),(.013,-.004))])
add('ridge',rg,'brass','head',lambda p,P:p-np.array([0,1.72,0]))
ng=[]
for y,w,x in ((1.735,.02,.15),(1.70,.014,.153),(1.665,.013,.156),(1.635,.02,.158),(1.622,.012,.158)):
    ng.append([np.array([x-.006 if abs(z)==1 else x,y,z*w]) for z in (-1,-.6,0,.6,1)])
add('nasal',ng,'steel','head',lambda p,P:np.tile([1.,0,0],(len(p),1)),dens=1.4)

# ---- arms ------------------------------------------------------------------------------------------------
for sd,L in ((-1,'L'),(1,'R')):
    sz,ez,wz=.27*sd,.305*sd,.315*sd
    def arm_w(p,L=L):
        W=np.zeros((len(p),NB)); c=ss(1.40,1.50,p[:,1])*.6; e=ss(1.08,1.18,p[:,1]); W[:,1]=c; W[:,B['ua'+L]]=(1-c)*e; W[:,B['fa'+L]]=(1-c)*(1-e); return W
    add('sleeve'+L,loft(resample([(0,1.49,.2*sd,.05,.05),(0,1.45,.252*sd,.082,.07),(0,1.36,.28*sd,.082,.074),(0,1.24,.295*sd,.072,.067),(0,1.13,ez,.06,.057),(.004,1.05,ez,.062,.058)],12),18),'mail',arm_w,radial(),hem=1)
    add('fore'+L,loft(resample([(0,1.12,ez,.05,.048),(.0,1.03,ez,.052,.05),(.004,.95,.311*sd,.042,.04),(.008,.9,wz,.036,.034)],7),14),'hose','fa'+L,radial())
    add('vamb'+L,loft(resample([(0,1.095,ez,.052,.05),(0,1.09,ez,.062,.06),(.002,1.03,ez,.061,.058),(.005,.95,.311*sd,.05,.047),(.007,.915,wz,.049,.046),(.007,.91,wz,.042,.04)],9),18),'steel','fa'+L,radial(),riv='ends')
    # shoulder plates: three overlapping lames
    for i,(yc,r,k) in enumerate(((1.41,.122,1.0),(1.375,.124,.62),(1.335,.121,.45))):
        Q=[]
        for f in np.linspace(.12 if i==0 else .0,1.0,7):
            g=f*1.45 if i==0 else (.62+f*.75)
            y=yc+np.cos(g)*r*.86; rad=np.sin(g)*r; aa=np.linspace(-1.95,1.95,15)
            Q.append(np.stack([np.sin(aa)*rad*1.02,np.full_like(aa,y)-.012*np.abs(aa)/1.95*0,(.262+.012*i)*sd+sd*np.cos(aa)*rad],1))
        pw=lambda p,L=L:(lambda W:(W.__setitem__((slice(None),1),.3),W.__setitem__((slice(None),B['ua'+L]),.7),W)[2])(np.zeros((len(p),NB)))
        add('paul%s%d'%(L,i),Q,'steel',pw,lambda p,P,sd=sd,yc=yc:p-np.array([0,yc-.02,.262*sd]),riv='edge')
    # glove: a fist round the grip
    add('cuff'+L,loft([(.008,.905,wz,.043,.041),(.008,.93,wz,.056,.052),(.008,.9,wz,.05,.047),(.012,.875,wz,.04,.036)],14),'leather','fa'+L,radial())
    add('fist'+L,loft(resample([(.012,.895,wz,.036,.032),(.018,.87,wz,.044,.036),(.024,.835,wz,.05,.038),(.024,.805,wz,.046,.036),(.02,.79,wz,.02,.018)],7),14,2.8),'leather','fa'+L,radial(),kind='fist')
    add('thumb'+L,tube((.045,.868,wz-sd*.02),(.062,.822,wz-sd*.028),.014,.012,8,rows=3),'leather','fa'+L,radial())

# ---- sword: through the right fist, pointing forward -----------------------------------------------------
gx,gy,gz=.02,.835,.315
add('grip',tube((gx-.075,gy,gz),(gx+.085,gy,gz),.0135,.0145,10,rows=5),'leather','sword',radial(),kind='grip')
add('pommel',loft([(0,-.024,0,.002,.002),(0,-.019,0,.017,.013),(0,0,0,.025,.017),(0,.019,0,.017,.013),(0,.024,0,.002,.002)],12)+np.array([gx-.095,gy,gz]),'brass','sword',radial())
add('guard',tube((gx+.092,gy+.095,gz),(gx+.092,gy-.095,gz),.0125,.0125,8,rows=7),'brass','sword',radial())
bl=[]
for t in np.linspace(0,1,12):
    x=gx+.1+t*.72; w=.032*(1-.32*t)*(1 if t<.88 else max(.02,(1-t)/.12)**.8); th_=.0075*(1-.5*t)*(1 if t<.95 else .4)
    bl.append([np.array([x,gy+w*a,gz+th_*b]) for a,b in ((-1,0),(-.55,.75),(-.2,.55),(.2,.55),(.55,.75),(1,0),(.55,-.75),(.2,-.55),(-.2,-.55),(-.55,-.75),(-1,0))])
add('blade',bl,'blade','sword',radial(),dens=1.0)

# ---- shield: a curved heater on the left forearm ---------------------------------------------------------
sc=np.array([.05,1.0,-.4]); nw,nh=13,17
def shp(a,b,off):  # a: -1..1 across, b: 0 top .. 1 tip
    hw=.235*(np.sqrt(np.clip(1-((np.clip(b,.32,1)-.32)/.68)**2.1,0,1))*.985+.015*(1-b))*1.0
    y=.27-b*.68+.018*(1-abs(a)**2)*(b<.02)
    return sc+np.array([a*hw,y,.055*(a*hw/.235)**2-off+.02*(b-.4)**2])
for nm,off,m in (('shF',.016,'shield'),('shB',-.0,'wood')):
    add(nm,[[shp(a,b,off) for a in np.linspace(-1,1,nw)] for b in np.linspace(0,1,nh)],m,'shield',(lambda p,P:np.tile([0,0,-1.],(len(p),1))) if nm=='shF' else (lambda p,P:np.tile([0,0,1.],(len(p),1))),dens=1.15 if nm=='shF' else .6)
rim=[]
edge=[(a,0.0) for a in np.linspace(-1,1,9)[:-1]]+[(1,b) for b in np.linspace(0,1,17)]+[(-1,b) for b in np.linspace(1,0,17)[1:]]
E=np.array([shp(a,b,.008) for a,b in edge]); ctr=E.mean(0)
for i in range(len(E)):
    o=E[i]-np.array([sc[0],sc[1]-.02,E[i][2]]); o/=np.linalg.norm(o); z=np.array([0,0,1.]); rim.append([E[i]+o*.011*np.cos(q)+z*.017*np.sin(q) for q in np.linspace(0,2*np.pi,7)])
add('rim',rim,'steel','shield',radial(),riv='rim')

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
V=[];N=[];UV=[];W=[];F=[];base=0
for p in parts:
    P=p['P']; nv,nu=P.shape[:2]; x,y,w,h=p['rect']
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
    if (n*o).sum()<0: n=-n; t=t[:,[0,2,1]]
    p['n']=n.reshape(nv,nu,3)
    V.append(v);N.append(n);UV.append(uv.reshape(-1,2)/TEX);W.append(p['W']);F.append(t+base);base+=len(v)
V=np.concatenate(V);N=np.concatenate(N);UV=np.concatenate(UV);W=np.concatenate(W);F=np.concatenate(F)
W/=W.sum(1,keepdims=True); print('verts',len(V),'tris',len(F))
np.savez(OUT+'/mesh.npz',V=V,N=N,UV=UV,W=W,F=F)

# ================= ambient occlusion, by Blender =================
if '--noao' not in sys.argv:
    import bpy
    bpy.ops.wm.read_factory_settings(use_empty=True); sc_=bpy.context.scene; sc_.render.engine='CYCLES'; sc_.cycles.samples=48; sc_.cycles.device='CPU'
    me=bpy.data.meshes.new('m'); bv=np.stack([V[:,0],-V[:,2],V[:,1]],1); me.from_pydata(bv.tolist(),[],F.tolist()); ul=me.uv_layers.new(name='u')
    li=np.empty(len(me.loops),int); me.loops.foreach_get('vertex_index',li); u=UV[li].copy(); ul.data.foreach_set('uv',u.ravel().astype(np.float32)); me.shade_smooth()
    ob=bpy.data.objects.new('m',me); sc_.collection.objects.link(ob); bpy.context.view_layer.objects.active=ob; ob.select_set(True)
    im=bpy.data.images.new('ao',1024,1024,float_buffer=True); mt=bpy.data.materials.new('x'); mt.use_nodes=True; nd=mt.node_tree.nodes.new('ShaderNodeTexImage'); nd.image=im; mt.node_tree.nodes.active=nd; me.materials.append(mt)
    w_=bpy.data.worlds.new('w'); sc_.world=w_; w_.light_settings.distance=.35
    sc_.render.bake.margin=6; bpy.ops.object.bake(type='AO')
    px=np.empty(1024*1024*4,np.float32); im.pixels.foreach_get(px); ao=px.reshape(1024,1024,4)[...,0]; np.save(OUT+'/ao.npy',ao)
ao=np.load(OUT+'/ao.npy'); ao=gaussian_filter(np.kron(ao,np.ones((TEX//1024,)*2)),1.2)

# ================= paint =================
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
C=np.zeros((TEX,TEX,3)); C[:]=.3; HT=np.zeros((TEX,TEX)); RG=np.full((TEX,TEX),.8); MT=np.zeros((TEX,TEX)); MK=np.zeros((TEX,TEX)); TS=np.ones((TEX,TEX,2))
hexc=lambda h:np.array([int(h[i:i+2],16)/255 for i in (1,3,5)])
def lerp(a,b,t): return a+(b-a)*t[...,None]
def tower(s,t,k):  # a small castle tower badge, about 1 unit high, centred
    s,t=s/k,t/k; d=((np.abs(s)<.26)&(np.abs(t)<.42))|((np.abs(s)<.36)&(t>.18)&(t<.42))|((np.abs(s)<.36)&(t<-.32)&(t>-.46))
    cr=(t>.3)&(((np.abs(s)>.09)&(np.abs(s)<.2))); gate=(np.abs(s)<.09)&(t<-.12); win=(np.abs(s)<.045)&(t>0)&(t<.12)
    return (d&~cr&~gate&~win).astype(float)
for p in parts:
    x,y,w,h=p['rect']; g=5; yy,xx=np.mgrid[y-g:y+h+g,x-g:x+w+g]
    a=np.clip((xx-x)/(w-1),0,1); b=np.clip((yy-y)/(h-1),0,1)
    if p['rot']: a,b=b,a
    nv,nu=p['P'].shape[:2]; co=[b*(nv-1),a*(nu-1)]
    q=np.stack([map_coordinates(p['P'][...,k],co,order=1) for k in range(3)],-1)
    s=a*p['w']; t=b*p['h']; A=ao[y-g:y+h+g,x-g:x+w+g]; m=p['mat']; k=p.get('kind'); sl=(slice(y-g,y+h+g),slice(x-g,x+w+g))
    n1=fbm(q,9); n2=fbm(q,40,3); n3=fbm(q,140,2); H=np.zeros(a.shape); rough=np.full(a.shape,.8); met=np.zeros(a.shape); mk=np.zeros(a.shape); low=ss(.45,.05,q[...,1])
    grime=np.clip((1-A)*1.3+(n1-.5)*.6,0,1)
    if m in('steel','blade','brass','gold'):
        met[:]=1; dent=fbm(q,16,2)
        c0={'steel':hexc('#aab0b6'),'blade':hexc('#cfd5da'),'brass':hexc('#c29a4e'),'gold':hexc('#d8ae55')}[m]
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
            v=np.abs(q[...,1]-gy)/.032; H-=.002*ss(.34,.2,v); c=lerp(c,c0*1.15,ss(.75,.95,v)); c=lerp(c,c0*.72,ss(.34,.2,v)*.6); rough=.22+.2*n2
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
        c=np.ones(a.shape+(3,))*hexc('#7d8288')*(.75+.5*n1)[...,None]; c=c*(.28+.85*rg)[...,None]; met[:]=.85*rg+.1; rough=.42+.2*(1-rg)
        c=lerp(c,hexc('#4a3a2c'),np.clip(grime-.35,0,.5))
        if p.get('hem'): e=p['h']-t; hm=ss(.018,.013,e); c=lerp(c,hexc('#b08a45')*(.4+.8*rg)[...,None],hm)
    elif m=='cloth':
        weave=np.sin(s*2600)*np.sin(t*2600); wr=fbm(q*np.array([1,.35,1.]),13,3); H+=weave*.00025+wr*.02
        c=np.ones(a.shape+(3,))*(.78+.55*(wr-.5)+.12*(n2-.5)+.03*weave)[...,None]; mk[:]=1; rough=.88+0*n1
        trim=np.zeros(a.shape); z=q[...,2]; yq=q[...,1]
        if k=='skirt': e=np.minimum(p['h']-t,np.minimum(s,p['w']-s)); trim=ss(.034,.031,e)*ss(.012,.015,e); H+=trim*.0018
        if k=='mantle': trim=ss(.03,.027,p['h']-t)*ss(.008,.011,p['h']-t); H+=trim*.0018
        if k=='coat':
            trim=ss(1.448,1.452,yq)*ss(1.482,1.478,yq); bd=tower(z*1.0,yq-1.245,.2)*(q[...,0]>0); bd=gaussian_filter(bd,1.0); trim=np.maximum(trim,bd); H+=trim*.0022
        gold=hexc('#cfa24a')*(.75+.5*n2)[...,None]; c=lerp(c,gold,trim); mk=mk*(1-trim); rough=rough-.35*trim; met=met+.55*trim
        mud=ss(.72,.5,yq)*ss(.35,.65,n1+.12); c=c*(1-.5*mud)[...,None]; c=lerp(c,hexc('#4a3826'),mud*.3); mk=mk*(1-mud*.3)
        c=c*(1-.25*np.clip(grime,0,1))[...,None]
    elif m in('leather','boot','hose'):
        c0={'leather':hexc('#6a4527'),'boot':hexc('#4a3322'),'hose':hexc('#5a4c3c')}[m]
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
    elif m=='wood':
        pl=np.abs((q[...,0]-sc[0])/.075%1-.5); gr=noise(q*np.array([1,.06,1.]),170); c=np.ones(a.shape+(3,))*hexc('#7a5735')*(.65+.6*gr)[...,None]; H+=gr*.001-.004*ss(.04,.0,.5-pl); c=c*(1-.6*ss(.05,.01,.5-pl))[...,None]
        st=ss(.02,.017,np.abs(q[...,1]-1.02)); c=lerp(c,hexc('#4a3020'),st)
    elif m=='shield':
        X=q[...,0]-sc[0]; Y=q[...,1]-sc[1]; gr=noise(q*np.array([1,.08,1.]),120); wear=ss(.62,.72,fbm(q+2,24))*.7
        c=np.ones(a.shape+(3,))*(.78+.16*(gr-.5)+.2*(n1-.5))[...,None]; mk[:]=1; H+=gr*.0009+.0012*(1-wear)
        hw=.235*np.sqrt(np.clip(1-((np.clip((.27-Y)/.68,.32,1)-.32)/.68)**2.1,0,1)); e=np.minimum(hw-np.abs(X),.27-Y)
        gd=np.maximum(ss(.030,.027,np.abs(e-.045)*1.0+.017),gaussian_filter(tower(X,Y-.02,.27),1.2)); gd=gd*(1-wear*.7)
        c=lerp(c,hexc('#d6aa4c')*(.75+.5*n2)[...,None],gd); mk=mk*(1-gd); met=gd*.6; rough=.55+0*n1-.15*gd
        c=lerp(c,hexc('#6b4c30')*(.7+.6*gr)[...,None],wear*.75); mk=mk*(1-wear*.75); 
        ct=ss(.012,.0,np.abs(X*.8+Y*.6-.06+.01*(n2-.5)))*(np.abs(X*.6-Y*.8)<.09); ct=np.maximum(ct,ss(.01,.0,np.abs(X*.95-Y*.3+.09))*(np.abs(Y+.08)<.07)); H-=ct*.003; c=lerp(c,hexc('#4a3423'),ct*.8); mk=mk*(1-ct*.8)
        c=c*(1-.4*grime)[...,None]
    elif m=='skin':
        P_=q-hc; X,Y,Z=P_[...,0],P_[...,1],np.abs(P_[...,2]); c=np.ones(a.shape+(3,))*hexc('#c98f6b')*(.9+.2*n1)[...,None]
        G=lambda y0,z0,sy,sz:np.exp(-((Y-y0)/sy)**2-((Z-z0)/sz)**2)*(X>0)
        c=lerp(c,hexc('#b5654a'),np.clip(.6*G(-.03,.045,.022,.022)+.55*G(-.022,0,.014,.016),0,1)); c=lerp(c,hexc('#8c4b3c'),np.clip(G(-.07,0,.009,.024),0,1)*.75)
        br=ss(.45,.7,G(.036,.034,.007,.02)); beard=ss(-.035,-.05,Y)*(X>-.02)*(1-ss(.35,.6,G(-.07,0,.006,.02))); mus=ss(.3,.6,G(-.05,.012,.007,.026)); hr=np.clip(np.maximum(np.maximum(br,beard*.92),mus),0,1)
        hb=noise(q*np.array([1,.25,1.]),420); c=lerp(c,hexc('#5a3a22')*(.55+.9*hb)[...,None],hr); H+=hr*(hb*.002+.0015); c=lerp(c,hexc('#5e3526'),np.clip(G(.012,.036,.011,.02),0,1)*.45); rough=.55+.3*hr; c=c*(1-.3*grime)[...,None]
    elif m=='eye':
        d=q-q.mean((0,1)); r=np.hypot(d[...,1],d[...,2]); c=np.ones(a.shape+(3,))*hexc('#e8e0d6'); ir=(r<.0062)&(d[...,0]>0); c[ir]=hexc('#3a5a78'); c[(r<.003)&(d[...,0]>0)]=.03; rough[:]=.2
    C[sl]=c*(.3+.7*np.clip(A*1.12,0,1)**1.2)[...,None]; HT[sl]=H; RG[sl]=rough; MT[sl]=met; MK[sl]=mk
    # height -> normal, within the part (metres per pixel along each axis)
    mu=(p['h'] if p['rot'] else p['w'])/w; mv=(p['w'] if p['rot'] else p['h'])/h; gy_,gx_=np.gradient(H); TS[sl]=np.stack([gx_/mu,gy_/mv],-1)
nrm=np.stack([-TS[...,0],-TS[...,1],np.ones((TEX,TEX))],-1); nrm/=np.linalg.norm(nrm,axis=2,keepdims=True)
from PIL import Image
def save(a,f,sz,q): 
    im=Image.fromarray((np.clip(a,0,1)*255).astype(np.uint8)); im=im.resize((sz,sz),Image.LANCZOS); im.save(f,quality=q,exact=True) if f.endswith('webp') else im.save(f)
SZ=1024
save(C,OUT+'/color.webp',SZ,88); save(nrm*.5+.5,OUT+'/normal.webp',SZ,88)
save(np.stack([MK,RG,MT],-1),OUT+'/mix.webp',SZ,86)   # r: army colour mask, g: roughness, b: metalness
# ---- the mesh file: u32 count of verts, indices, bones; joints f32; pos i16/8192; normal i8; uv u16; bone idx u8x4; weight u8x4; index u16
ix=np.argsort(-W,axis=1)[:,:4]; ww=np.take_along_axis(W,ix,1); ww/=ww.sum(1,keepdims=True); wi=np.round(ww*255).astype(int); wi[:,0]+=255-wi.sum(1)
joints=np.zeros((NB,3),np.float32)
for k_,v_ in J.items(): joints[B[k_]]=v_
nb_=np.c_[np.round(N*127),np.zeros(len(N))].astype(np.int8); pb=np.c_[np.round(V*8192),np.zeros(len(V))].astype(np.int16)
with open(OUT+'/footman.bin','wb') as f:
    f.write(struct.pack('<4I',len(V),F.size,NB,0)); f.write(joints.tobytes()); f.write(pb.tobytes()); f.write(nb_.tobytes()); f.write(np.round(UV*65535).astype(np.uint16).tobytes()); f.write(ix.astype(np.uint8).tobytes()); f.write(wi.astype(np.uint8).tobytes()); f.write(F.astype(np.uint16).ravel().tobytes())
for f in ('footman.bin','color.webp','normal.webp','mix.webp'): print(f,os.path.getsize(OUT+'/'+f)//1024,'KB')
