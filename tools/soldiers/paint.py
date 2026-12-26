# The painters: what each material looks like, point by point. hx is the colour asked for ('fur:#5d4833'), or None.
from common import *
Z3=lambda a:np.zeros(a.shape)
IRON=hexc('#6d6a68')
def paint_iron(hx,q,s,t,a,b,A,p,k,n1,n2,n3,grime,low):
    I=IRON if hx is None else hx; H=fbm(q,26,3)*.006+n3*.0005; c=np.ones(a.shape+(3,))*I*(.7+.55*n1)[...,None]; met=np.ones(a.shape)*.9; rough=.42+.3*n2; mk=np.zeros(a.shape)
    rust=ss(.5,.68,fbm(q+5,20))*ss(.3,.75,grime+.3); c=lerp(c,hexc('#6e4226'),rust*.65); met=met*(1-rust*.6); rough=rough+rust*.25
    if p.get('riv'):
        if p['riv']=='rim': L_=b*p['h']; ds=(L_/.09-np.floor(L_/.09)-.5)*.09; dt=(a-.75)*p['w']
        else: nr=max(2,round(p['w']/.06)); u=s/p['w']*nr; ds=(u-np.floor(u)-.5)*p['w']/nr; dt=(p['h']-t)-.022
        r=np.hypot(ds,dt); rv=ss(.0085,.0055,r); H+=.004*rv; c=lerp(c,I*1.5,rv*.6); c=lerp(c,I*.3,ss(.013,.0095,r)*(1-rv)*.8)
        e=p['h']-t; c=lerp(c,I*1.7,ss(.006,.002,e)*.6)
    c=lerp(c,hexc('#1f1b18'),np.clip(grime*1.1-.25,0,.75)); return c,H,rough,met,mk
def paint_orcskin(hx,q,s,t,a,b,A,p,k,n1,n2,n3,grime,low):
    met=np.zeros(a.shape); mk=np.zeros(a.shape); g0=hexc('#738a4c') if hx is None else hx; g1,g2=g0*np.array([.68,.76,.76]),np.minimum(g0*np.array([1.28,1.14,1.3]),1)
    c=lerp(np.ones(a.shape+(3,))*g0,g1,ss(.35,.7,n1)*.7); c=lerp(c,g2,ss(.6,.8,fbm(q+9,24))*.35); c=c*(.86+.28*n2)[...,None]
    pore=noise(q,260); H=n2*.0016+pore*.0006+.0035*fbm(q,30,2); rough=.55+.2*n2
    if k=='torso':
        x,y,z=q[...,0],q[...,1],np.abs(q[...,2]); f=x>0
        ln=lambda y0,w:ss(w,0,np.abs(y-y0))*(z<.1)*f
        cr=np.maximum.reduce([ln(1.155,.012),ln(1.085,.012),ln(1.015,.012)])*ss(.105,.075,z); cr=np.maximum(cr,ss(.011,0,z)*(y>.98)*(y<1.45)*f); pe=ss(.012,0,np.abs(y-(1.285+.5*(z-.02)**2*4-.0)))*(z<.2)*f; cr=np.maximum(cr,pe)
        cr=np.maximum(cr,ss(.012,0,z)*(~f)*(y>.95)); H-=cr*.006; c=c*(1-.38*cr)[...,None]
        for (x0,y0,ang,L) in ((-.12,1.2,.9,.07),(.1,1.33,-.7,.06),(.15,1.1,.3,.05)):
            u=(q[...,2]-x0)*np.cos(ang)+(y-y0)*np.sin(ang); v=-(q[...,2]-x0)*np.sin(ang)+(y-y0)*np.cos(ang); sc_=ss(.006,.0025,np.abs(v))*(np.abs(u)<L)*f; H+=sc_*.0025; c=lerp(c,hexc('#b9b883'),sc_*.7)
    if k=='arm':
        vein=ss(.02,.0,np.abs(fbm(q*np.array([1,.45,1.]),16,2)-.5))*ss(1.35,1.2,q[...,1]); H+=vein*.0022
        w1=ss(.011,.007,np.abs(q[...,1]-1.375-.012*np.sin(np.arctan2(q[...,0],np.abs(q[...,2])-.36)*7))); w2=ss(.008,.005,np.abs(q[...,1]-1.34)); w=np.maximum(w1,w2)*ss(.3,.5,n1+.15); c=lerp(c,np.ones(3)*.8,w*.9); mk=w*.9
    if k=='fist': kn=np.abs((q[...,1]-.775)/.03%1.-.5); H-=.004*ss(.14,0,kn)*(q[...,0]>.04); c=c*(1-.35*ss(.12,0,kn)*(q[...,0]>.04))[...,None]
    if k=='ear': c=lerp(c,hexc('#a6806a'),ss(.6,.95,np.abs(np.cos(a*np.pi*2)))*.25)
    if k=='face':
        P=q-CFG['head']; X,Y,Z=P[...,0],P[...,1],np.abs(P[...,2]); G=lambda y0,z0,sy,sz:np.exp(-((Y-y0)/sy)**2-((Z-z0)/sz)**2)*(X>0)
        c=lerp(c,hexc('#39492a'),np.clip(G(.012,.044,.016,.024),0,1)*.75); c=lerp(c,hexc('#5b4a38'),np.clip(G(-.062,0,.007,.042),0,1)*.85); c=lerp(c,hexc('#4d6233'),np.clip(G(-.026,.014,.006,.007),0,1)*.9)
        wr=ss(.35,.0,np.abs(((Y-.075)/.02)%1-.5))*G(.095,0,.03,.07); H-=wr*.002; c=c*(1-.18*wr)[...,None]
        st=ss(.55,.75,noise(q*np.array([1,.3,1.]),300))*ss(-.07,-.1,Y)*(X>0); c=lerp(c,hexc('#2c3320'),st*.4)
        # war paint: a band over the eyes and two lines down the chin, in the army's colour
        w=np.clip(ss(.022,.017,np.abs(Y-.022-.12*Z*0))*(Z>.018)*(Z<.105)*(X>-.01)*ss(.32,.5,n2+.2)+ss(.007,.004,np.abs(Z-.02))*(Y<-.075)*(X>0)*ss(.3,.5,n2+.2),0,1); c=lerp(c,np.ones(3)*.72,w*.85); mk=w*.85
    c=lerp(c,hexc('#4c3d2a'),low*.3); c=c*(1-.4*np.clip(grime,0,1))[...,None]; return c,H,rough,met,mk
def strands(q,f,along=.16): return fbm(q*np.array([1,along,1.]),f,3)
def paint_fur(hx,q,s,t,a,b,A,p,k,n1,n2,n3,grime,low):
    h=strands(q+.02*(n2-.5)[...,None],95); h2=strands(q,40); H=(h*.6+h2)*.014; c0=hexc('#5d4833' if k!='kilt' else '#4c3a2a') if hx is None else hx
    c=np.ones(a.shape+(3,))*c0*(.35+1.35*np.clip((h-.25)*1.5,0,1))[...,None]*(.75+.5*n1)[...,None]; c=lerp(c,np.minimum(c0*2+.06,1),ss(.6,.78,h2)*.45); c=c*(1-.45*np.clip(grime,0,1))[...,None]
    return c,H,np.full(a.shape,.95),np.zeros(a.shape),np.zeros(a.shape)
def paint_hair(hx,q,s,t,a,b,A,p,k,n1,n2,n3,grime,low):
    h=noise(np.stack([a*0+a*26,b*2.2,n1*0+p['rect'][0]],-1),1); H=h*.006; c=np.ones(a.shape+(3,))*(hexc('#2a211c') if hx is None else hx)*(.45+1.1*h)[...,None]; return c,H,.55+.2*h,np.zeros(a.shape),np.zeros(a.shape)
def paint_bone(hx,q,s,t,a,b,A,p,k,n1,n2,n3,grime,low):
    c0=hexc('#cfc2a0') if hx is None else hx; c=lerp(np.ones(a.shape+(3,))*c0,c0*np.array([.62,.55,.45]),(ss(.45,.0,b)*.6 if k!='body' else 0)+.45*ss(.4,.7,n1)); cr=ss(.03,0,np.abs(fbm(q+3,24,3)-.5)); c=c*(1-.35*cr)[...,None]
    H=n2*.0025-cr*.0012+n3*.0006; hb=hexc('#3a2f24'); c=lerp(c,hb,np.clip(grime*1.1-.2,0,.7))
    if k in('skull','skull2'):
        P_=(q-CFG['head'])/CFG.get('skullk',1.) if k=='skull' else (q-CFG['head2'])[...,[1,0,2]]/.95; X,Y,Z=P_[...,0],P_[...,1],np.abs(P_[...,2]); f=X>.02
        e=ss(1,.72,np.hypot((Y-.012)/.031,(Z-.042)/.031))*f; no=ss(1,.7,np.hypot((Y+.034)/.02,(Z)/(.013+.35*np.clip(-.02-Y,0,.03))))*f
        th=ss(.012,.006,np.abs(Y+.078))*(Z<.05)*f; gap=ss(.0022,.0008,np.abs((Z/.0125)%1-.5)*.0125)*th; ln=ss(.0022,.0006,np.abs(Y+.078))*(Z<.055)*f
        c=lerp(c,np.minimum(c0*1.15,1),th*.6); d=np.clip(np.maximum.reduce([e,no,gap*.8,ln]),0,1); c=lerp(c,hexc('#120d0a'),d*.95); H-=np.maximum(gap,ln)*.002
    return c,H,.6+.2*n2,Z3(a),Z3(a)
def paint_hide(hx,q,s,t,a,b,A,p,k,n1,n2,n3,grime,low):
    w=fbm(q*np.array([1,2.4,1.]),14,3); c=np.ones(a.shape+(3,))*(hexc('#54422f') if hx is None else hx)*(.65+.7*w)[...,None]; c=lerp(c,(hexc('#7d6547') if hx is None else np.minimum(hx*1.5,1)),ss(.6,.8,n2)*.35); pa=ss(.0045,.002,np.abs(((q[...,1]*1.0+q[...,0]*.3)/.12)%1-.5)*.12)*(np.sin(q[...,2]*500)>-.1); c=lerp(c,hexc('#c0a67c'),pa*.6)
    return c*(1-.45*grime)[...,None],w*.012+n3*.0008,np.full(a.shape,.88),np.zeros(a.shape),np.zeros(a.shape)
def paint_haft(hx,q,s,t,a,b,A,p,k,n1,n2,n3,grime,low):
    g=noise(q*(np.array([1,.05,1.]) if CFG.get('haft_ax',0) else np.array([.05,1,1.])),210); c=np.ones(a.shape+(3,))*(hexc('#6d4a2b') if hx is None else hx)*(.6+.7*g)[...,None]; w=(np.abs(q[...,CFG.get('haft_ax',0)]-CFG['grip'])<.1).astype(float); wr=np.abs((q[...,CFG.get('haft_ax',0)]/.018+a)%1-.5); c=lerp(c,hexc('#3d2819')*(.6+1.*ss(.05,.3,wr))[...,None],w); return c*(1-.3*grime)[...,None],g*.0012+w*.003*ss(.1,.4,wr),np.full(a.shape,.75),np.zeros(a.shape),np.zeros(a.shape)
def paint_rag(hx,q,s,t,a,b,A,p,k,n1,n2,n3,grime,low):
    weave=np.sin(s*1900)*np.sin(t*1900); wr=fbm(q*np.array([1,.35,1.]),13,3); H=weave*.0004+wr*.02; c=np.ones(a.shape+(3,))*(.74+.55*(wr-.5)+.2*(n2-.5)+.05*weave)[...,None]; mk=np.ones(a.shape)
    if hx is not None: c=c*hx*1.3; mk=mk*0
    e=np.minimum(p['h']-t,np.minimum(s,p['w']-s)); bd=ss(.034,.031,e)*ss(.016,.019,e); zig=ss(.004,.002,np.abs(np.abs((s+t)/.04%1-.5)*.04-(p['h']-t-.075)*.9))*(np.abs(p['h']-t-.085)<.016); g=np.maximum(bd,zig); c=lerp(c,hexc('#2e2119'),g*.9); mk=mk*(1-g*.9); H+=g*.001
    mud=ss(.66,.44,q[...,1])*ss(.35,.65,n1+.15); c=c*(1-.5*mud)[...,None]; c=lerp(c,hexc('#43321f'),mud*.45); mk=mk*(1-mud*.45); return c*(1-.3*grime)[...,None],H,np.full(a.shape,.92),np.zeros(a.shape),mk
def paint_eye(hx,q,s,t,a,b,A,p,k,n1,n2,n3,grime,low):
    d=q-q.mean((0,1)); r=np.hypot(d[...,1],d[...,2]); f=d[...,0]>0; c=np.ones(a.shape+(3,))*hexc('#d9cba6'); c[(r<.0078)&f]=(hexc('#e08a1e') if hx is None else hx); c[(r<.0036)&f]=.02; return c,np.zeros(a.shape),np.full(a.shape,.2),np.zeros(a.shape),np.zeros(a.shape)
def paint_orcshield(hx,q,s,t,a,b,A,p,k,n1,n2,n3,grime,low):
    X,Y=q[...,0]-CFG['sc'][0],q[...,1]-CFG['sc'][1]; g=noise(q*np.array([1,.07,1.]),130); pl=np.abs((X/.085+.5)%1-.5); idx=np.floor(X/.085+.5); c=np.ones(a.shape+(3,))*hexc('#7a5836')*(.55+.65*g+.12*np.sin(idx*2.4))[...,None]; H=g*.0014-.005*ss(.07,.0,.5-pl); c=c*(1-.6*ss(.07,.01,.5-pl))[...,None]
    met=np.zeros(a.shape); mk=np.zeros(a.shape); r=np.hypot(X,Y)
    # a dyed ring and three torn claw marks
    w=ss(.27,.262,r)*ss(.205,.213,r); u=X*np.cos(.35)+Y*np.sin(.35); v=-X*np.sin(.35)+Y*np.cos(.35)
    for j in (-1,0,1): w=np.maximum(w,ss(1,.82,np.abs(u-j*.075-.02*np.sin(v*9))/(.024*np.sqrt(np.clip(1-(v/.2)**2,0,1))+1e-4))*(np.abs(v)<.2))
    w=w*ss(.28,.46,fbm(q+1,26)+.12); c=lerp(c,np.ones(a.shape+(3,))*(.72+.3*(g-.5))[...,None],w); mk=w
    ct=ss(.01,.0,np.abs(X*.9+Y*.45-.1))*(np.abs(X*.45-Y*.9)<.1); H-=ct*.004; c=c*(1-.6*ct)[...,None]; mk=mk*(1-ct)
    return c*(1-.45*grime)[...,None],H,np.full(a.shape,.75),met,mk
def paint_kite(hx,q,s,t,a,b,A,p,k,n1,n2,n3,grime,low):
    H=np.zeros(a.shape); rough=np.full(a.shape,.8); met=np.zeros(a.shape); mk=np.zeros(a.shape)
    X=q[...,0]-CFG['sc'][0]; Y=q[...,1]-CFG['sc'][1]; gr=noise(q*np.array([1,.08,1.]),120); wear=ss(.62,.72,fbm(q+2,24))*.7
    c=np.ones(a.shape+(3,))*(.78+.16*(gr-.5)+.2*(n1-.5))[...,None]; mk[:]=1; H+=gr*.0009+.0012*(1-wear)
    hw=.235*np.sqrt(np.clip(1-((np.clip((.27-Y)/.68,.32,1)-.32)/.68)**2.1,0,1)); e=np.minimum(hw-np.abs(X),.27-Y)
    gd=np.maximum(ss(.030,.027,np.abs(e-.045)*1.0+.017),gaussian_filter(tower(X,Y-.02,.27),1.2)); gd=gd*(1-wear*.7)
    c=lerp(c,hexc('#d6aa4c')*(.75+.5*n2)[...,None],gd); mk=mk*(1-gd); met=gd*.6; rough=.55+0*n1-.15*gd
    c=lerp(c,hexc('#6b4c30')*(.7+.6*gr)[...,None],wear*.75); mk=mk*(1-wear*.75); 
    ct=ss(.012,.0,np.abs(X*.8+Y*.6-.06+.01*(n2-.5)))*(np.abs(X*.6-Y*.8)<.09); ct=np.maximum(ct,ss(.01,.0,np.abs(X*.95-Y*.3+.09))*(np.abs(Y+.08)<.07)); H-=ct*.003; c=lerp(c,hexc('#4a3423'),ct*.8); mk=mk*(1-ct*.8)
    c=c*(1-.4*grime)[...,None]
    return c,H,rough,met,mk
def paint_skin(hx,q,s,t,a,b,A,p,k,n1,n2,n3,grime,low):
    H=np.zeros(a.shape); rough=np.full(a.shape,.8); met=np.zeros(a.shape); mk=np.zeros(a.shape)
    if k!='face':
        c0=hexc('#c98f6b') if hx is None else hx; c=np.ones(a.shape+(3,))*c0*(.86+.28*n1)[...,None]; c=lerp(c,c0*np.array([.84,.62,.58]),ss(.5,.8,n2)*.3); H=n2*.0012+fbm(q,30,2)*.003
        if k=='torso':
            x,y,z=q[...,0],q[...,1],np.abs(q[...,2]); f=x>0; ln=lambda y0:ss(.011,0,np.abs(y-y0))*(z<.09)*f
            cr=np.maximum.reduce([ln(1.14),ln(1.08),ln(1.02),ss(.01,0,z)*(y>.97)*(y<1.4)*f,ss(.012,0,np.abs(y-(1.255+2*(z-.02)**2)))*(z<.17)*f,ss(.012,0,z)*(~f)*(y>.95)]); H-=cr*.006; c=c*(1-.35*cr)[...,None]
        if k=='skull':
            P_=q-CFG['head']; X,Y,Z=P_[...,0],P_[...,1],np.abs(P_[...,2]); e=ss(1.2,.7,np.hypot((Y-.012)/.031,(Z-.042)/.031))*(X>.02); no=ss(1,.7,np.hypot((Y+.034)/.018,Z/.017))*(X>.02); mo=ss(.03,.022,np.abs(Y+.095))*(Z<.055)*(X>0); c=lerp(c,hexc('#2a1512'),np.clip(np.maximum.reduce([e*.9,no*.8,mo]),0,1))
        if k in('flesh','arm','skull') and CFG.get('sores'): so=ss(.64,.7,fbm(q+7,17)); c=lerp(c,hexc('#5e2f28'),so*.7); H-=so*.002
        if k=='fist': kn=np.abs((q[...,1]-.775)/.028%1.-.5); H-=.003*ss(.14,0,kn)*(q[...,0]>.035); c=c*(1-.3*ss(.12,0,kn)*(q[...,0]>.035))[...,None]
        c=c*(1-.4*np.clip(grime,0,1))[...,None]; return c,H,np.full(a.shape,.6),met,mk
    P_=q-CFG['head']; X,Y,Z=P_[...,0],P_[...,1],np.abs(P_[...,2]); c=np.ones(a.shape+(3,))*(hexc('#c98f6b') if hx is None else hx)*(.9+.2*n1)[...,None]
    G=lambda y0,z0,sy,sz:np.exp(-((Y-y0)/sy)**2-((Z-z0)/sz)**2)*(X>0)
    c=lerp(c,hexc('#b5654a'),np.clip(.6*G(-.03,.045,.022,.022)+.55*G(-.022,0,.014,.016),0,1)); c=lerp(c,hexc('#8c4b3c'),np.clip(G(-.07,0,.009,.024),0,1)*.75)
    br=ss(.45,.7,G(.036,.034,.007,.02)); beard=ss(-.035,-.05,Y)*(X>-.02)*(1-ss(.35,.6,G(-.07,0,.006,.02))); mus=ss(.3,.6,G(-.05,.012,.007,.026)); hr=np.clip(np.maximum(np.maximum(br,beard*.92),mus),0,1)
    hb=noise(q*np.array([1,.25,1.]),420); c=lerp(c,hexc(CFG.get('beard') or '#5a3a22')*(.55+.9*hb)[...,None],hr); H+=hr*(hb*.002+.0015); c=lerp(c,hexc('#5e3526'),np.clip(G(.012,.036,.011,.02),0,1)*.45); rough=.55+.3*hr; c=c*(1-.3*grime)[...,None]
    return c,H,rough,met,mk
def paint_beam(hx,q,s,t,a,b,A,p,k,n1,n2,n3,grime,low):
    # timber: the grain runs along the piece
    u,v=(s,t) if p['h']>=p['w']*.8 else (t,s); g=noise(np.stack([u,v*.07,u*0+p['rect'][0]],-1),130); g2=noise(np.stack([u,v*.05,u*0+7],-1),38); c0=hexc('#7a5533') if hx is None else hx
    c=np.ones(a.shape+(3,))*c0*(.55+.5*g+.35*g2)[...,None]; cr=ss(.035,0,np.abs(g2-.5))*ss(.45,.65,n1); c=c*(1-.6*cr)[...,None]; return c*(1-.45*np.clip(grime,0,1))[...,None],g*.0016-cr*.003+n1*.003,np.full(a.shape,.85),Z3(a),Z3(a)
def paint_coat(hx,q,s,t,a,b,A,p,k,n1,n2,n3,grime,low):
    # a short-haired hide: a soft sheen, darker towards the feet
    c0=hexc('#7a4a2a') if hx is None else hx; h=fbm(q*np.array([.35,1,1.]),120,2); c=np.ones(a.shape+(3,))*c0*(.78+.3*n1+.22*(h-.5))[...,None]; dk=CFG.get('points',.75)*ss(.62,.3,q[...,1])
    c=lerp(c,c0*.22,dk); c=c*(1-.4*np.clip(grime,0,1))[...,None]; return c,h*.0015+fbm(q,12,2)*.004,.5+.2*h,Z3(a),Z3(a)
def paint_feather(hx,q,s,t,a,b,A,p,k,n1,n2,n3,grime,low):
    # one feather: a quill down the middle, barbs slanting off it, the tip darker. Along the rows (b)
    c0=hexc('#8a6238') if hx is None else hx; m=np.abs(a-.5); barb=np.sin((b*p['h']-m*p['w']*1.4)*900)*.5+.5; q_=ss(.045,.015,m); tip=hexc(CFG['tip']) if CFG.get('tip') else c0*.35
    c=np.ones(a.shape+(3,))*c0*(.75+.3*n1+.16*barb)[...,None]; c=lerp(c,tip,ss(.55,.95,b+.12*(n2-.5))*.85); band=ss(.4,.5,np.sin(b*22)*.5+.5)*.18; c=c*(1-band)[...,None]; c=lerp(c,hexc('#d8c8a4'),q_*.7)
    return c*(1-.35*np.clip(grime,0,1))[...,None],barb*.0008+q_*.002-m*.004,np.full(a.shape,.72),Z3(a),Z3(a)
def paint_plumage(hx,q,s,t,a,b,A,p,k,n1,n2,n3,grime,low):
    # a body covered in small overlapping feathers, tips towards the end of the piece
    c0=hexc('#8a6238') if hx is None else hx; nr=max(6,round(p['h']/.05)); nc=max(6,round(p['w']/.05)); r=b*nr; ro=np.floor(r); u=a*nc+.5*(ro%2); fu=u-np.floor(u)-.5; fv=r-ro
    ed=fv-(1-2.2*fu*fu)*.98; over=ed>0; id_=np.floor(u)*7.3+(ro+over)*13.7; v=np.modf(np.abs(np.sin(id_)*431.7))[0]; f2=np.where(over,fv-1+.98*(1-2.2*fu*fu)*0+.0,fv); lum=.72+.4*v; sh=np.where(over,ss(0,.35,ed)*.6+.4,1-.25*ss(.6,1,fv)); tip=hexc(CFG['tip']) if CFG.get('tip') else c0*.45
    c=np.ones(a.shape+(3,))*c0*(lum*sh)[...,None]; c=lerp(c,tip,(~over)*ss(.55,.95,fv+2*fu*fu*.6)*.35); return c*(.85+.3*n1)[...,None]*(1-.4*np.clip(grime,0,1))[...,None],np.where(over,.0,fv*.006),np.full(a.shape,.8),Z3(a),Z3(a)
def paint_boulder(hx,q,s,t,a,b,A,p,k,n1,n2,n3,grime,low):
    c0=hexc('#7b776e') if hx is None else hx; c=np.ones(a.shape+(3,))*c0*(.55+.6*n1+.35*n2)[...,None]; cr=ss(.02,0,np.abs(fbm(q,14,3)-.5)); return c*(1-.5*cr)[...,None]*(1-.4*np.clip(grime,0,1))[...,None],n2*.012+n1*.01-cr*.006,np.full(a.shape,.9),Z3(a),Z3(a)
PAINT={n[6:]:f for n,f in list(globals().items()) if n.startswith('paint_')}
