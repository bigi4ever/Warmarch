# The wardrobe: bodies, heads, clothes, armour and weapons that the soldiers are put together from (see units.py).
# Two builds: 'human' (also the undead) and 'orc'. Weapons point along +x out of the right fist (bone 'sword');
# shields and bows sit on the left fist (bone 'shield').
from paint import *
HUMAN={'hips':(0,.95,0),'chest':(0,1.1,0),'head':(0,1.53,0),
 'uaL':(0,1.42,-.27),'faL':(0,1.13,-.305),'uaR':(0,1.42,.27),'faR':(0,1.13,.305),
 'thL':(0,.93,-.11),'shL':(.01,.52,-.125),'ftL':(-.02,.1,-.13),'thR':(0,.93,.11),'shR':(.01,.52,.125),'ftR':(-.02,.1,.13),
 'sword':(.02,.835,.315),'shield':(.03,.98,-.365)}
ORC={'hips':(0,.9,0),'chest':(0,1.06,0),'head':(.05,1.58,0),
 'uaL':(0,1.47,-.335),'faL':(0,1.15,-.4),'uaR':(0,1.47,.335),'faR':(0,1.15,.4),
 'thL':(0,.88,-.135),'shL':(.015,.49,-.155),'ftL':(-.02,.1,-.165),'thR':(0,.88,.135),'shR':(.015,.49,.155),'ftR':(-.02,.1,.165),
 'sword':(.02,.83,.425),'shield':(.03,.97,-.49)}
def rig(j): J.clear(); J.update(j); parts.clear(); CFG.clear(); CFG.update(blade_y=.835,grip=.02,head=np.array([0,1.67,0]),sc=np.zeros(3))
def share(b1,b2,k=.3):
    def w(p): W=np.zeros((len(p),NB)); W[:,B[b1]]=k; W[:,B[b2]]=1-k; return W
    return w
def body_w(p):
    W=np.zeros((len(p),NB)); t=ss(.92,1.14,p[:,1]); W[:,1]=t; W[:,0]=1-t; return W
def bumps(P,L):
    # muscles: soft hills pushed outward. (x sign, y, |z| or z, size y, size z, height)
    P=np.array(P); c=P.mean(axis=1,keepdims=True); d=P-c; d[...,1]=0; d/=np.linalg.norm(d,axis=2,keepdims=True)+1e-6; Q=P.copy()
    for sx,y0,z0,sy,sz,h in L:
        g=np.exp(-((P[...,1]-y0)/sy)**2-((np.abs(P[...,2])-z0)/sz)**2)*ss(-.02,.05,sx*(P[...,0]-c[...,0])); Q+=d*(g*h)[...,None]
    return Q
def hand():
    x,y,z=J['sword']; CFG.update(blade_y=y,grip=x); return x,y,z
def orc_legs(toe='iron',cuff='fur',trousers='hide',boot='boot'):
    for sd,L in ((-1,'L'),(1,'R')):
        hz,kz,az=.135*sd,.155*sd,.165*sd
        add('thigh'+L,loft(resample([(-.01,.95,.125*sd,.13,.12),(.0,.82,hz,.138,.127),(.008,.66,.145*sd,.118,.108),(.014,.53,kz,.092,.088),(.008,.43,kz,.088,.084)],9),18),trousers,blend('th'+L,'sh'+L,.43,.55),radial())
        add('boot'+L,loft(resample([(.0,.44,kz,.1,.096),(-.01,.36,kz,.108,.098),(-.02,.24,az,.084,.078),(-.02,.13,az,.07,.066),(-.01,.07,az,.082,.07)],11),18),boot,blend('sh'+L,'ft'+L,.06,.14),radial(),kind='shaft')
        P=loft(resample([(0,.485,kz,.098,.094),(0,.475,kz,.118,.114),(-.005,.42,kz,.13,.122),(-.01,.37,kz,.126,.118),(-.01,.355,kz,.1,.094)],7),22)
        a=np.arange(23)%22; P[3:,:,1]-=.02*np.sin(a*2.9)**2*np.array([1,.3])[:,None][:len(P[3:])] if len(P[3:])==2 else 0
        add('cuff_'+L,P,cuff,'sh'+L,radial())
        a=np.linspace(0,2*np.pi,15); F=[]
        for x,rw,h in [(-.115,.012,.04),(-.108,.05,.085),(-.065,.066,.13),(.0,.07,.145),(.065,.075,.12),(.13,.08,.095),(.185,.066,.078),(.215,.036,.055),(.224,.006,.035)]:
            y=np.sin(a); F.append(np.stack([np.full_like(a,x),np.where(y>0,y*(h-.034)+.034,y*.034+.034),az+sd*.09*max(x,0)+np.cos(a)*rw],1))
        add('foot'+L,F,boot,'ft'+L,radial(),kind='foot')
        T=[]
        for x,rw,h in [(.125,.086,.106),(.127,.088,.108),(.185,.073,.088),(.22,.04,.062),(.231,.006,.036)]:
            aa=np.linspace(-.1,np.pi+.1,11); y=np.sin(aa); T.append(np.stack([np.full_like(aa,x),y*(h-.03)+.03,az+sd*.09*x+np.cos(aa)*rw],1))
        add('toe'+L,T,toe,'ft'+L,lambda p,P,az=az:p-np.array([.1,.0,az]))
def orc_torso(skin='orcskin',straps=True):
    T=loft(resample([(0,.84,0,.17,.2),(0,.95,0,.168,.198),(.0,1.05,0,.166,.195),(.006,1.18,0,.19,.235),(.014,1.32,0,.215,.29),(.01,1.42,0,.205,.31),(.0,1.5,0,.17,.27),(.004,1.56,0,.125,.17),(.012,1.62,0,.1,.115)],26),44,2.25)
    T=bumps(T,[(1,1.36,.115,.075,.085,.034),(1,1.285,0,.05,.02,-.006),(1,1.36,0,.09,.018,-.016),(1,1.19,.045,.03,.035,.012),(1,1.12,.045,.028,.035,.012),(1,1.05,.045,.028,.035,.01),
      (-1,1.4,.13,.1,.08,.022),(-1,1.25,0,.25,.022,-.018),(-1,1.22,.13,.1,.07,.014)])
    add('torso',T,skin,body_w,radial(),dens=1.15,kind='torso')
    def strap(z0,y0,z1,y1,front,name,w=.032):
        # a leather strap laid on the chest from shoulder to belt
        R=[]
        ring_=T.reshape(-1,3)
        for t in np.linspace(0,1,15):
            y=y0+(y1-y0)*t; z=z0+(z1-z0)*t; row=[]
            dz,dy=(z1-z0),(y1-y0); L=np.hypot(dz,dy); nz,ny=-dy/L,dz/L
            for e,o in ((-1,.004),(-.9,.016),(0,.018),(.9,.016),(1,.004)):
                zz,yy=z+nz*e*w,y+ny*e*w
                i=np.argmin(np.abs(T[:,0,1]-yy)); r=T[i]; sel=r[:,0]*front>r[:,0].mean()*front
                rr=r[sel]; k=np.argsort(rr[:,2]); x=np.interp(zz,rr[k,2],rr[k,0]); row.append((x+front*o,yy,zz))
            R.append(row)
        add(name,R,'leather',body_w,lambda p,P,f=front:np.tile([f,0,0.],(len(p),1)),kind='strap')
    if not straps: return T
    for f,n in ((1,'f'),(-1,'b')):
        strap(-.19,1.5,.13,.98,f,'strap1'+n); strap(.19,1.5,-.13,.98,f,'strap2'+n)
    add('boss',[np.array([.212+h,1.245,0])+np.stack([np.zeros(19),np.cos(np.linspace(0,2*np.pi,19))*r,np.sin(np.linspace(0,2*np.pi,19))*r],1) for h,r in ((-.02,.05),(.012,.054),(.02,.046),(.03,.026),(.034,.003))],'iron','chest',lambda p,P:np.tile([1.,0,0],(len(p),1)))
def kilt_w(p):
    W=np.zeros((len(p),NB)); low=ss(.9,.6,p[:,1])*.8; r=ss(-.1,.1,p[:,2]); W[:,0]=1-low; W[:,B['thR']]=low*r; W[:,B['thL']]=low*(1-r); return W
def orc_kilt(dye='rag',hide='fur',pouch=True):
    K=loft(resample([(0,.95,0,.19,.215),(0,.85,0,.196,.236),(0,.68,0,.206,.268),(0,.58,0,.21,.28)],8),44,2.2); K=folds(K,.006,9,.95,.6)
    i=np.arange(45)%44; K[-1,:,1]-=.05*np.abs(np.sin(i*1.9+1))-.02; K[-2,:,1]-=.012*np.sin(i*2.3)
    add('hidekilt',K,hide,kilt_w,radial(),kind='kilt')
    for s0,nm in ((0,'front'),(np.pi,'back')):
        aa=np.linspace(s0-.72,s0+.72,17); R=[]
        for t in np.linspace(0,1,11):
            y=.955-t*(.5 if s0==0 else .46); rx=.206+.066*t; rz=.232+.06*t; c,s=np.cos(aa),np.sin(aa); n=2.2; q=1-.12*t
            hem=(-.03*np.cos((aa-s0)*2.1)+.014*np.sin((aa-s0)*13))*(t>.99)
            R.append(np.stack([np.sign(c)*np.abs(c)**(2/n)*rx,np.full_like(aa,y)+hem,np.sign(s)*np.abs(s)**(2/n)*rz*q],1))
        R=np.array(R); k=ss(.94,.52,R[...,1]); f=np.sin((aa-s0)*8+1)+.5*np.sin((aa-s0)*13+2.2); d=R.copy(); d[...,1]=0; d/=np.linalg.norm(d,axis=2,keepdims=True); R+=d*(k*f*.016)[...,None]
        add('panel_'+nm,R,dye,kilt_w,lambda p,P:p*np.array([1,0,1]),kind='panel')
    add('belt',ring(.955,.212,.238,.042,.018,n=2.3),'leather','hips',radial(),kind='belt')
    bk=np.linspace(0,2*np.pi,21); add('buckle',[np.array([.214+h,.955,0])+np.stack([0*bk,np.cos(bk)*r,np.sin(bk)*r*1.15],1) for h,r in ((-.01,.05),(.012,.053),(.018,.046),(.016,.02),(.026,.014),(.028,.002))],'iron','hips',lambda p,P:np.tile([1.,0,0],(len(p),1)))
    if pouch: add('pouch',box((.06,.9,.262),(.055,.06,.034)),'leather','hips',radial())
    for j_ in range(3 if pouch else 0): add('fang%d'%j_,tube((.12-.02*j_,.92,-.245-.004*j_),(.13-.022*j_,.845-.01*(j_%2),-.262-.004*j_),.011,.002,7,rows=4),'bone','hips',radial())
def fur_w(p):
    W=np.zeros((len(p),NB)); o=ss(.2,.36,np.abs(p[:,2]))*.5; r=p[:,2]>0; W[:,1]=1-o; W[:,B['uaR']]=o*r; W[:,B['uaL']]=o*(~r); return W
def orc_mantle(mat='fur'):
    M=loft(resample([(.02,1.655,0,.095,.105),(.01,1.65,0,.14,.17),(-.004,1.6,0,.2,.25),(-.006,1.54,0,.228,.325),(-.004,1.47,0,.246,.375),(0,1.4,0,.252,.395),(0,1.37,0,.246,.39)],11),52,2.1)
    i=np.arange(53)%52; ang=np.arctan2(M[-1,:,2],M[-1,:,0]); long_=.05*ss(.0,-1.,np.sin(ang))+.03*(np.cos(ang)<0)-.07*np.exp(-(ang/.55)**2)
    rg=np.random.default_rng(3); jit=rg.random(53); jit[52]=jit[0]
    for r,k in ((-1,1),(-2,.75),(-3,.4)): M[r,:,1]-=long_*k+(.055*jit*(i%2)-.015)*k
    for r in range(2,10): M[r]+=(M[r]-M[r].mean(0))*np.array([1,0,1])*(.035*(np.roll(jit[:52],r*5)[i]-.5))[:,None]
    add('mantle',M,mat,fur_w,radial(),kind='mantle',dens=.9)
def orc_head(crest=True,skin='orcskin',eye='eye',at=(.085,1.735,0)):
    nv,nu=30,46; th=np.linspace(0,2*np.pi,nu+1)+np.pi; ph=np.linspace(-1.5,1.5,nv); H=np.zeros((nv,nu+1,3)); hc=np.array(at)
    for i,f in enumerate(ph):
        y=np.sin(f); c=np.cos(f); jaw=ss(.15,-.55,y); x=np.cos(th)*c*(.135+.012*jaw)+jaw*.03; z=np.sin(th)*c*(.112+.014*jaw*(c>.4)); yy=np.full_like(th,y*.158)
        fr=np.cos(th)>0; g=lambda y0,z0,sy,sz:np.exp(-((yy-y0)/sy)**2-((np.abs(z)-z0)/sz)**2)*fr
        x=x+.03*g(-.012,0,.02,.026)+.014*g(-.018,.02,.012,.012)+.012*g(.016,0,.022,.014)  # a broad flat nose
        x=x+.026*g(.047,.034,.013,.042)-.017*g(.014,.044,.016,.02)                         # heavy brow, deep eyes
        x=x+.013*g(-.012,.066,.026,.02)+.02*g(-.075,.0,.02,.05)+.012*g(-.052,0,.008,.036)-.008*g(-.062,0,.0045,.04)+.02*g(-.118,0,.026,.04) # cheeks, lower lip, chin
        x=x-.02*g(.11,0,.04,.08); z=z*(1+.1*np.exp(-((yy+.075)/.04)**2)*(np.cos(th)>-.2))  # sloping forehead, wide jaw
        H[i]=np.stack([x,yy,z],1)+hc
    add('face',H,skin,'head',lambda p,P:p-hc,dens=1.6,kind='face')
    for sd in (-1,1):
        add('eye%d'%sd,loft([(0,-.0125,0,.001,.001),(0,-.009,0,.009,.009),(0,0,0,.0125,.0125),(0,.009,0,.009,.009),(0,.0125,0,.001,.001)],10)+hc+np.array([.108,.013,.044*sd]),eye,'head',radial(),dens=2)
        # tusks: up from the lower jaw, curving out
        for q0,q1,r0,r1,n in (((.148,-.07,.046),(.166,-.032,.056),.0135,.0105,'a'),((.166,-.036,.056),(.164,.012,.066),.0105,.0015,'b')):
            f=lambda q:hc+np.array([q[0],q[1],q[2]*sd]); add('tusk%s%d'%(n,sd),tube(f(q0),f(q1),r0,r1,8,rows=4),'bone','head',radial())
        # ears: long, swept back
        E=[]
        for t in np.linspace(0,1,8):
            w=.036*(1-t)**.7*(.7+1.2*t*(1-t))+.001; o=hc+np.array([-.012-.075*t,.018+.05*t+.02*np.sin(t*3),sd*(.112+.115*t)])
            E.append([o+np.array([w*np.cos(a),w*1.15*np.sin(a),sd*-.012*(1-t)*np.cos(2*a)]) if 0 else o+np.array([w*np.cos(a)*.95,w*1.1*np.sin(a),.009*(1-t)*np.sin(2*a)-sd*.012*np.cos(a)]) for a in np.linspace(0,2*np.pi,11)])
        add('ear%d'%sd,E,skin,'head',radial(),kind='ear')
    add('ring_e',tube(hc+np.array([-.03,-.012,.165]),hc+np.array([-.026,-.045,.17]),.007,.007,7,rows=3),'brass','head',radial())
    CFG['head']=hc
    if not crest: return hc
    # the crest: thick tufts from the brow to the nape, and a bound tail behind
    for i in range(9):
        f=.42+i*.27; o=hc+np.array([np.cos(f)*.118-.0,np.sin(f)*.146,0]); n=np.array([np.cos(f),np.sin(f),0]); tdir=np.array([-.55,.35,0]); ln=.115*np.sin(.5+i*.3)+.03
        tip=o+n*ln+tdir*ln*.7; m_=(o+tip)/2+n*.018
        P=[o-n*.02+np.array([0,0,0])]; R=[]
        for t in np.linspace(0,1,6):
            c=(1-t)**2*(o-n*.02)+2*t*(1-t)*m_+t*t*tip; w=.032*(1-t)**.8+.001; u=np.cross(n,[0,0,1.]); aa=np.linspace(0,2*np.pi,9); R.append(c+np.outer(np.cos(aa)*w*1.15,u)+np.outer(np.sin(aa)*w*.62,[0,0,1.]))
        add('tuft%d'%i,R,'hair','head',radial())
    b0=hc+np.array([-.128,.03,0])
    add('tail_a',tube(b0+[.02,.02,0],b0+[-.075,-.03,0],.03,.026,10,rows=4),'hair','head',radial()); add('tail_r',tube(b0+[-.066,-.026,0],b0+[-.09,-.045,0],.03,.03,10,rows=3),'brass','head',radial())
    add('tail_b',tube(b0+[-.085,-.04,0],b0+[-.125,-.2,0],.028,.004,10,rows=6),'hair','head',radial())
    return hc
def orc_arms(skin='orcskin',bracer='leather'):
    for sd,L in ((-1,'L'),(1,'R')):
        sz,ez,wz=.335*sd,.4*sd,.425*sd
        def arm_w(p,L=L):
            W=np.zeros((len(p),NB)); c=ss(1.45,1.56,p[:,1])*.6; e=ss(1.09,1.21,p[:,1]); W[:,1]=c; W[:,B['ua'+L]]=(1-c)*e; W[:,B['fa'+L]]=(1-c)*(1-e); return W
        P=loft(resample([(0,1.57,.27*sd,.07,.07),(0,1.52,.31*sd,.105,.095),(0,1.43,.355*sd,.118,.106),(.0,1.34,.375*sd,.102,.092),(.006,1.25,.388*sd,.098,.088),(.002,1.15,ez,.078,.074),(.008,1.07,.408*sd,.088,.08),(.01,.97,.418*sd,.068,.062),(.01,.89,wz,.05,.047)],20),22)
        add('arm'+L,P,skin,arm_w,radial(),kind='arm')
        add('bracer'+L,loft(resample([(.008,1.075,.407*sd,.09,.083),(.008,1.07,.408*sd,.1,.092),(.01,.99,.416*sd,.086,.079),(.01,.91,wz,.068,.064),(.01,.905,wz,.055,.052)],8),20),bracer,'fa'+L,radial(),kind='bracer')
        for i,yc in enumerate((1.04,.94)): 
            r=.098-.02*i; add('band%s%d'%(L,i),loft([(.009,yc-.016,(.412+.006*i)*sd,r-.012,r-.02),(.009,yc-.016,(.412+.006*i)*sd,r,r-.007),(.009,yc+.016,(.412+.006*i)*sd,r+.003,r-.004),(.009,yc+.016,(.412+.006*i)*sd,r-.012,r-.02)],20),'iron','fa'+L,radial())
        add('fist'+L,loft(resample([(.012,.9,wz,.046,.042),(.02,.87,wz,.058,.046),(.028,.83,wz,.064,.05),(.028,.795,wz,.058,.046),(.022,.775,wz,.024,.022)],8),16,2.8),skin,'fa'+L,radial(),kind='fist')
        add('thumb'+L,tube((.055,.868,wz-sd*.025),(.078,.815,wz-sd*.036),.018,.015,8,rows=3),skin,'fa'+L,radial(),kind='fist')
def orc_plate(sd=1,spikes=True,mat='iron'):
    L='R' if sd>0 else 'L'
    sz=.35*sd
    for i,(yc,r) in enumerate(((1.45,.158),(1.395,.158))):
        Q=[]
        for f in np.linspace(.1 if i==0 else 0,1,8):
            g=f*1.4 if i==0 else .7+f*.72; y=yc+np.cos(g)*r*.9; rad=np.sin(g)*r; aa=np.linspace(-2,2,19); Q.append(np.stack([np.sin(aa)*rad*1.02,np.full_like(aa,y),sz+sd*(.012*i+np.cos(aa)*rad)],1))
        add('plate%s%d'%(L,i),Q,mat,lambda p:(lambda W:(W.__setitem__((slice(None),1),.3),W.__setitem__((slice(None),B['ua'+L]),.7),W)[2])(np.zeros((len(p),NB))),lambda p,P,yc=yc:p-np.array([0,yc-.03,sz]),riv='edge')
    for ax,ay,az_ in (((0,.8,.75),(.55,.75,.45),(-.55,.75,.45)) if spikes else ()):
        n=np.array([ax,ay,az_*sd]); n/=np.linalg.norm(n); o=np.array([0,1.45,sz]); add('spike%s%.1f'%(L,ax),tube(o+n*.142,o+n*.235,.024,.002,9,rows=4),mat,lambda p:(lambda W:(W.__setitem__((slice(None),1),.3),W.__setitem__((slice(None),B['ua'+L]),.7),W)[2])(np.zeros((len(p),NB))),radial())
def axe(name='',wood='haft',head='steel',L=0.):
    """L: how much longer the haft is"""
    gx,gy,gz=hand()
    add('haft',tube((gx-.16-L*.3,gy,gz),(gx+.56+L,gy,gz),.0175,.0165,10,rows=10),wood,'sword',radial(),kind='haft')
    add('buttcap',tube((gx-.185-L*.3,gy,gz),(gx-.15-L*.3,gy,gz),.022,.022,10,rows=3),'iron','sword',radial())
    hx=gx+.47+L; A_=[]
    for t in np.linspace(0,1,9):   # from the haft down to the edge
        y=gy+.03-t*.215; half=.034+.1*t**1.5; cx=hx-.02*t; th_=.017*(1-t)**.8+.0012
        A_.append([np.array([cx+half*a+(.018*(1-a*a) if 0 else 0),y-(.028*(1-a*a))*t**2,gz+th_*b]) for a,b in ((-1,0),(-.8,.8),(0,1),(.8,.8),(1,0),(.8,-.8),(0,-1),(-.8,-.8),(-1,0))])
    add('axehead',A_,head,'sword',radial(),dens=1.3,kind='axe')
    add('socket',box((hx,gy+.004,gz),(.042,.034,.03)),'iron','sword',radial())
    add('beak',tube((hx,gy+.02,gz),(hx-.02,gy+.125,gz),.021,.003,8,rows=5),'iron','sword',radial())
    for i in range(3): add('bind%d'%i,tube((hx-.1-.03*i,gy,gz),(hx-.078-.03*i,gy,gz),.022,.022,9,rows=3),'leather','sword',radial())
def round_shield(front='orcshield',rim='iron',r_=.3):
    sc=np.array(J['shield'])+np.array([.02,0,-.03]); CFG.update(sc=sc,strap=sc[1]); RS=r_; aa=np.linspace(0,2*np.pi,33)
    def dish(r,off): return np.stack([sc[0]+np.cos(aa)*r,sc[1]+np.sin(aa)*r,np.full_like(aa,sc[2]-off-.05*(1-(r/RS)**2))],1)
    gridn=17
    def disc(off):
        G=[]
        for v in np.linspace(-1,1,gridn):
            row=[]
            for u in np.linspace(-1,1,gridn):
                x,y=u*np.sqrt(1-v*v/2),v*np.sqrt(1-u*u/2); row.append((sc[0]+x*RS,sc[1]+y*RS,sc[2]-off-.05*(1-x*x-y*y)))
            G.append(row)
        return G
    add('shF',disc(.014),front,'shield',lambda p,P:np.tile([0,0,-1.],(len(p),1)),dens=1.2); add('shB',disc(0),'wood','shield',lambda p,P:np.tile([0,0,1.],(len(p),1)),dens=.6)
    qa=np.linspace(0,2*np.pi,8); add('rim',[[sc+np.array([np.cos(a)*(RS+.014*np.cos(q)),np.sin(a)*(RS+.014*np.cos(q)),-.007+.02*np.sin(q)]) for q in qa] for a in np.linspace(0,2*np.pi,37)],rim,'shield',radial(),riv='rim')
    add('shboss',[np.stack([sc[0]+np.cos(aa)*r,sc[1]+np.sin(aa)*r,np.full_like(aa,sc[2]-.058-h)],1) for h,r in ((-.01,.085),(.0,.088),(.012,.074),(.036,.052),(.05,.026),(.092,.002))],rim,'shield',lambda p,P:np.tile([0,0,-1.],(len(p),1)))
def legs(hose='hose',boot='boot',greaves=False,steel='steel'):
    for sd,L in ((-1,'L'),(1,'R')):
        hz,kz,az=.105*sd,.125*sd,.13*sd
        add('thigh'+L,loft(resample([(-.01,.98,hz,.1,.095),(0,.85,hz,.105,.098),(.005,.7,.115*sd,.09,.082),(.01,.56,kz,.07,.066),(.005,.47,kz,.066,.062)],9),16),hose,blend('th'+L,'sh'+L,.47,.57),radial())
        add('boot'+L,loft(resample([(.0,.475,kz,.084,.08),(.0,.45,kz,.086,.082),(-.012,.36,kz,.082,.074),(-.02,.24,az,.062,.057),(-.02,.13,az,.056,.052),(-.012,.07,az,.066,.055)],11),16),boot,blend('sh'+L,'ft'+L,.06,.14),radial(),kind='shaft')
        # the foot: rings along x
        a=np.linspace(0,2*np.pi,15)
        F=[]
        for x,rw,h in [(-.1,.012,.035),(-.095,.04,.075),(-.06,.05,.115),(.0,.052,.125),(.06,.056,.1),(.12,.058,.075),(.165,.046,.058),(.19,.024,.042),(.197,.006,.03)]:
            y=np.sin(a); yy=np.where(y>0,y*(h-.03)+.03,y*.03+.03); F.append(np.stack([np.full_like(a,x),yy,az+sd*.35*max(x,0)*.25+np.cos(a)*rw],1))
        add('foot'+L,F,boot,'ft'+L,radial(),kind='foot')
        if not greaves: continue
        # greave: a steel shell over the shin; knee cop
        add('greave'+L,shell([(-.004,.445,kz,.094,.09),(-.004,.44,kz,.1,.094),(-.016,.34,kz,.092,.082),(-.022,.22,az,.074,.068),(-.02,.14,az,.07,.064),(-.018,.132,az,.064,.06)],-1.75,1.75,13),steel,'sh'+L,radial(),riv='ends')
        q=np.linspace(0,1,6); aa=np.linspace(-1.5,1.5,11); K=[]
        for t in np.linspace(-1,1,7):
            r=np.sqrt(max(0,1-t*t*.86)); K.append(np.stack([.012+np.cos(aa)*r*.1+.012*r,.525+t*.072+0*aa,kz+np.sin(aa)*r*.092],1))
        add('knee'+L,K,steel,lambda p,L=L:(lambda W:(W.__setitem__((slice(None),B['th'+L]),.5),W.__setitem__((slice(None),B['sh'+L]),.5),W)[2])(np.zeros((len(p),NB))),radial())
def head(skin='skin',eye='eye:#3a5a78'):
    nv,nu=26,40; th=np.linspace(0,2*np.pi,nu+1)+np.pi; ph=np.linspace(-1.5,1.5,nv)
    H=np.zeros((nv,nu+1,3)); hc=np.array([.012,1.665,0]); CFG['head']=hc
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
    add('face',H,skin,'head',lambda p,P:p-hc,dens=1.7,kind='face')
    for sd in (-1,1):
        add('eye%d'%sd,loft([(0,-.0125,0,.001,.001),(0,-.009,0,.009,.009),(0,0,0,.0125,.0125),(0,.009,0,.009,.009),(0,.0125,0,.001,.001)],10)+np.array([.103,1.676,.035*sd]),eye,'head',radial(),dens=2)
    return hc
def helmet(mat='steel',trim='brass',nose=True):
    D=[]
    for t in np.linspace(0,1,10):
        f=t*np.pi/2; D.append((.0,1.715+np.sin(f)*.165,0,.14*np.cos(f)**.85+.001,.122*np.cos(f)**.85+.001))
    D=[(0,1.702,0,.134,.117)]+D
    add('dome',loft(D,32,2.1),mat,'head',radial(),kind='dome',dens=1.2)
    add('brow',loft([(0,1.70,0,.136,.119),(0,1.702,0,.148,.13),(0,1.742,0,.147,.129),(0,1.745,0,.136,.118)],32,2.1),trim,'head',radial(),kind='brow',dens=1.2)
    rg=[]
    for f in np.linspace(-.05,np.pi-.02,17):
        x,y=np.cos(f),np.sin(f); rr=np.array([abs(x)**.85*np.sign(x)*.14,1.715+max(y,0)*.165,0]); n=np.array([x,y,0]); 
        rg.append([rr+n*h+np.array([0,0,z]) for z,h in ((-.013,-.004),(-.011,.008),(0,.013),(.011,.008),(.013,-.004))])
    add('ridge',rg,trim,'head',lambda p,P:p-np.array([0,1.72,0]))
    ng=[]
    for y,w,x in ((1.735,.02,.15),(1.70,.014,.153),(1.665,.013,.156),(1.635,.02,.158),(1.622,.012,.158)):
        ng.append([np.array([x-.006 if abs(z)==1 else x,y,z*w]) for z in (-1,-.6,0,.6,1)])
    if nose: add('nasal',ng,mat,'head',lambda p,P:np.tile([1.,0,0],(len(p),1)),dens=1.4)
def aventail(mat='mail'):
    R=[]; 
    for y,rx,rz,cx,op in [(1.735,.122,.107,-.004,.62),(1.68,.124,.11,-.006,.66),(1.62,.122,.108,-.006,.66),(1.565,.116,.102,-.002,.5),(1.545,.116,.105,.002,.16),(1.52,.125,.122,.002,.0),(1.475,.155,.175,0,.0),(1.435,.186,.224,0,.0),(1.395,.202,.248,0,.0)]:
        aa=np.linspace(op,2*np.pi-op,33); R.append(np.stack([cx+np.cos(aa)*rx,np.full_like(aa,y)+0*aa,np.sin(aa)*rz],1))
    def av_w(p):
        W=np.zeros((len(p),NB)); t=ss(1.45,1.57,p[:,1]); W[:,2]=t; W[:,1]=1-t; return W
    add('aventail',R,mat,av_w,radial(),hem=1)
def mantle(mat='cloth',kind='mantle',k=1.,drop=0.):
    M_=loft(resample([(.0,1.548,0,.112,.112),(0,1.53,0,.126,.128),(0,1.49,0,.165,.18),(0,1.455,0,.2,.232),(0,1.41,0,.225,.268),(0,1.365,0,.236,.28)],9),40,2.1)
    def mantle_w(p):
        W=np.zeros((len(p),NB)); o=ss(.17,.27,np.abs(p[:,2]))*.45; r=p[:,2]>0; W[:,1]=1-o; W[:,B['uaR']]=o*r; W[:,B['uaL']]=o*(~r); return W
    M_=M_*np.array([k,1,k])-np.array([0,drop,0]); add('mantle',folds(M_,.009,9,1.5,1.37),mat,mantle_w,radial(),kind=kind)
def arms(sleeve='mail',vamb='steel',pauldrons='steel',glove='leather',cuff=True):
    for sd,L in ((-1,'L'),(1,'R')):
        sz,ez,wz=.27*sd,.305*sd,.315*sd
        def arm_w(p,L=L):
            W=np.zeros((len(p),NB)); c=ss(1.40,1.50,p[:,1])*.6; e=ss(1.08,1.18,p[:,1]); W[:,1]=c; W[:,B['ua'+L]]=(1-c)*e; W[:,B['fa'+L]]=(1-c)*(1-e); return W
        add('sleeve'+L,loft(resample([(0,1.49,.2*sd,.05,.05),(0,1.45,.252*sd,.082,.07),(0,1.36,.28*sd,.082,.074),(0,1.24,.295*sd,.072,.067),(0,1.13,ez,.06,.057),(.004,1.05,ez,.062,.058)],12),18),sleeve,arm_w,radial(),hem=1,kind='arm')
        add('fore'+L,loft(resample([(0,1.12,ez,.05,.048),(.0,1.03,ez,.052,.05),(.004,.95,.311*sd,.042,.04),(.008,.9,wz,.036,.034)],7),14),sleeve,'fa'+L,radial())
        if vamb: add('vamb'+L,loft(resample([(0,1.095,ez,.052,.05),(0,1.09,ez,.062,.06),(.002,1.03,ez,.061,.058),(.005,.95,.311*sd,.05,.047),(.007,.915,wz,.049,.046),(.007,.91,wz,.042,.04)],9),18),vamb,'fa'+L,radial(),riv='ends')
        # shoulder plates: three overlapping lames
        for i,(yc,r,k) in enumerate(((1.41,.122,1.0),(1.375,.124,.62),(1.335,.121,.45)) if pauldrons else ()):
            Q=[]
            for f in np.linspace(.12 if i==0 else .0,1.0,7):
                g=f*1.45 if i==0 else (.62+f*.75)
                y=yc+np.cos(g)*r*.86; rad=np.sin(g)*r; aa=np.linspace(-1.95,1.95,15)
                Q.append(np.stack([np.sin(aa)*rad*1.02,np.full_like(aa,y)-.012*np.abs(aa)/1.95*0,(.262+.012*i)*sd+sd*np.cos(aa)*rad],1))
            pw=lambda p,L=L:(lambda W:(W.__setitem__((slice(None),1),.3),W.__setitem__((slice(None),B['ua'+L]),.7),W)[2])(np.zeros((len(p),NB)))
            add('paul%s%d'%(L,i),Q,pauldrons,pw,lambda p,P,sd=sd,yc=yc:p-np.array([0,yc-.02,.262*sd]),riv='edge')
        # glove: a fist round the grip
        if cuff: add('cuff'+L,loft([(.008,.905,wz,.043,.041),(.008,.93,wz,.056,.052),(.008,.9,wz,.05,.047),(.012,.875,wz,.04,.036)],14),glove,'fa'+L,radial())
        add('fist'+L,loft(resample([(.012,.895,wz,.036,.032),(.018,.87,wz,.044,.036),(.024,.835,wz,.05,.038),(.024,.805,wz,.046,.036),(.02,.79,wz,.02,.018)],7),14,2.8),glove,'fa'+L,radial(),kind='fist')
        add('thumb'+L,tube((.045,.868,wz-sd*.02),(.062,.822,wz-sd*.028),.014,.012,8,rows=3),glove,'fa'+L,radial())
def sword(blade='blade',trim='brass'):
    gx,gy,gz=hand()
    add('grip',tube((gx-.075,gy,gz),(gx+.085,gy,gz),.0135,.0145,10,rows=5),'leather','sword',radial(),kind='grip')
    add('pommel',loft([(0,-.024,0,.002,.002),(0,-.019,0,.017,.013),(0,0,0,.025,.017),(0,.019,0,.017,.013),(0,.024,0,.002,.002)],12)+np.array([gx-.095,gy,gz]),trim,'sword',radial())
    add('guard',tube((gx+.092,gy+.095,gz),(gx+.092,gy-.095,gz),.0125,.0125,8,rows=7),trim,'sword',radial())
    bl=[]
    for t in np.linspace(0,1,12):
        x=gx+.1+t*.72; w=.032*(1-.32*t)*(1 if t<.88 else max(.02,(1-t)/.12)**.8); th_=.0075*(1-.5*t)*(1 if t<.95 else .4)
        bl.append([np.array([x,gy+w*a,gz+th_*b]) for a,b in ((-1,0),(-.55,.75),(-.2,.55),(.2,.55),(.55,.75),(1,0),(.55,-.75),(.2,-.55),(-.2,-.55),(-.55,-.75),(-1,0))])
    add('blade',bl,blade,'sword',radial(),dens=1.0)
def kite_shield(front='kite',rim_='steel'):
    sc=np.array([.05,1.0,-.4]); CFG.update(sc=sc,strap=1.02); nw,nh=13,17
    def shp(a,b,off):  # a: -1..1 across, b: 0 top .. 1 tip
        hw=.235*(np.sqrt(np.clip(1-((np.clip(b,.32,1)-.32)/.68)**2.1,0,1))*.985+.015*(1-b))*1.0
        y=.27-b*.68+.018*(1-abs(a)**2)*(b<.02)
        return sc+np.array([a*hw,y,.055*(a*hw/.235)**2-off+.02*(b-.4)**2])
    for nm,off,m in (('shF',.016,front),('shB',-.0,'wood')):
        add(nm,[[shp(a,b,off) for a in np.linspace(-1,1,nw)] for b in np.linspace(0,1,nh)],m,'shield',(lambda p,P:np.tile([0,0,-1.],(len(p),1))) if nm=='shF' else (lambda p,P:np.tile([0,0,1.],(len(p),1))),dens=1.15 if nm=='shF' else .6)
    rim=[]
    edge=[(a,0.0) for a in np.linspace(-1,1,9)[:-1]]+[(1,b) for b in np.linspace(0,1,17)]+[(-1,b) for b in np.linspace(1,0,17)[1:]]
    E=np.array([shp(a,b,.008) for a,b in edge]); ctr=E.mean(0)
    for i in range(len(E)):
        o=E[i]-np.array([sc[0],sc[1]-.02,E[i][2]]); o/=np.linalg.norm(o); z=np.array([0,0,1.]); rim.append([E[i]+o*.011*np.cos(q)+z*.017*np.sin(q) for q in np.linspace(0,2*np.pi,7)])
    add('rim',rim,rim_,'shield',radial(),riv='rim')

# ---- shared pieces, for every build -------------------------------------------------------------------------------
def orc(): return J['uaR'][2]>.3
def widen(k):
    """make the body built so far leaner or bulkier (before the head and the weapons)"""
    for p in parts: p['P']=p['P']*np.array([k,1,k])
    for b in J:
        x,y,z=J[b]; J[b]=(x*k,y,z*k) if b!='head' else (x,y,z)
def torso(mat='skin'):
    T=loft(resample([(0,.84,0,.145,.17),(0,.95,0,.145,.168),(.0,1.05,0,.142,.165),(.004,1.18,0,.162,.2),(.01,1.32,0,.18,.245),(.004,1.42,0,.165,.25),(-.004,1.48,0,.13,.19),(-.004,1.535,0,.085,.095),(.0,1.6,0,.068,.07)],22),36,2.2)
    if mat.startswith('skin'): T=bumps(T,[(1,1.33,.09,.065,.07,.022),(1,1.33,0,.09,.016,-.01),(1,1.16,.036,.026,.028,.009),(1,1.1,.036,.026,.028,.009),(1,1.04,.036,.024,.028,.008),(-1,1.36,.1,.09,.07,.016),(-1,1.22,0,.25,.02,-.014)])
    add('torso',T,mat,cloth_w,radial(),kind='torso'); return T
def tunic(mat='cloth',hem=.5,wide=1.0,kind='hem',sl=.012,trim='#cfa24a'):
    """a belted tunic; hem: how low the skirt goes"""
    o=orc(); a,b=(.045,.07) if o else (0,0)
    U=[(0,.955,0,.176+a*.6,.203+a*.6),(0,1.02,0,.166+a*.6,.19+a*.6),(.004,1.18,0,.188+a*.8,.222+b*.7),(.012,1.31,0,.2+a,.252+b),(.006,1.40,0,.18+a,.24+b),(-.004,1.455,0,.14+a,.18+b*.8),(-.004,1.5,0,.1+a*.7,.115+b*.4)]
    add('tunic',folds(loft(resample(U,14),40,2.3),sl*.7,8,1.38,.98),mat,cloth_w,radial(),kind='plain')
    K=loft(resample([(0,.965,0,.174+a*.6,.202+a*.6),(0,.86,0,.196*wide+a*.6,.225*wide+a*.6),(0,hem+.1,0,.235*wide+a*.5,.262*wide+a*.5),(0,hem,0,.25*wide+a*.5,.28*wide+a*.5)],10),44,2.1)
    add('tskirt',folds(K,sl*2,7,.95,hem+.05),mat,cloth_w,radial(),kind=kind,trim=trim)
def robe_w(p):
    W=np.zeros((len(p),NB)); t=ss(.95,1.16,p[:,1]); low=ss(.9,.35,p[:,1])*.62; r=ss(-.16,.16,p[:,2]); sh=ss(.45,.15,p[:,1])*.45
    W[:,B['chest']]=t; W[:,B['hips']]=(1-t)*(1-low)
    for q,k in (('R',r),('L',1-r)): W[:,B['th'+q]]=(1-t)*low*k*(1-sh); W[:,B['sh'+q]]=(1-t)*low*k*sh
    return W
def robe(mat='cloth',kind='hem',trim='#cfa24a',ragged=0,y1=.035,wide=1.):
    o=orc(); a,b=(.03,.06) if o else (0,0)
    U=[(0,y1,0,.36*wide,.36*wide),(0,.2,0,.325*wide,.33*wide),(0,.45,0,.262*wide,.285*wide),(0,.72,0,.212,.24),(0,.93,0,.172+a,.2+a),(0,1.04,0,.165+a,.19+a),(.004,1.18,0,.186+a,.22+b),(.01,1.31,0,.196+a,.25+b),(.004,1.40,0,.176+a,.238+b),(-.004,1.455,0,.14+a,.18+b),(-.004,1.51,0,.095+a,.105+a)]
    P=folds(loft(resample(U,34),52,2.1),.026,6,.95,.15)[::-1]; P=folds(P,.008,13,1.3,.4,2)
    if ragged:
        i=np.arange(53)%52; P[-1,:,1]+=ragged*(.4+.6*np.abs(np.sin(i*1.7+.4)))*(i%3!=0); P[-2,:,1]+=ragged*.35*np.abs(np.sin(i*1.7+.4))
    add('robe',P,mat,robe_w,radial(),kind=kind,trim=trim)
def toes(mat='boot'):
    for sd,L in ((-1,'L'),(1,'R')): add('toe'+L,loft([(.09,.0,.12*sd,.002,.002),(.09,.004,.12*sd,.14,.055),(.09,.05,.12*sd,.12,.05),(.06,.1,.12*sd,.05,.04),(.05,.11,.12*sd,.004,.004)],14),mat,'ft'+L,radial(),kind='foot')
def panel(mat='cloth',x=.255,w=.085,y0=1.42,y1=.2,kind='skirt',name='stole',z=0,follow=None):
    """a strip of cloth down the front, lying on the robe or tunic (follow: the part it lies on)"""
    src=[p for p in parts if p['name'] in (follow or ('robe',))]; R=[]
    for y in np.linspace(y0,y1,22):
        row=[]
        for u in np.linspace(-1,1,9):
            zz=z+u*w*(1+.35*(y0-y)); x_=0
            for p in src:
                G=p['P']; Y=G[:,0,1]
                if not min(Y)-.02<=y<=max(Y)+.02: continue
                r=G[np.argmin(np.abs(Y-y))]; f=r[r[:,0]>0]; o_=np.argsort(f[:,2]); x_=max(x_,np.interp(zz,f[o_,2],f[o_,0]))
            row.append((x_+.012,y,zz))
        R.append(row)
    R=np.array(R); R[1:-1,:,0]=np.maximum(R[1:-1,:,0],(R[:-2,:,0]+R[2:,:,0])/2); add(name,R,mat,robe_w if y1<.45 else cloth_w,facing(1,0,0),kind=kind)
def belt(mat='leather',buckle='gold',y=.962,k=1.): 
    a=.03 if orc() else 0; add('belt',ring(y,(.187+a)*k,(.214+a)*k,.026,.014),mat,'hips',radial(),kind='belt')
    if buckle: add('buckle',box(((.193+a)*k,y,0),(.014,.036,.038)),buckle,'hips',radial())
def pouch(z=.215,mat='leather'): a=.035 if orc() else 0; add('pouch%.1f'%z,box((.09,.9,z+np.sign(z)*a),(.05,.055,.03)),mat,'hips',radial())
def wide_sleeves(mat='cloth',kind='hem',trim='#cfa24a',flare=.11,skin=None):
    """sleeves that open towards the wrist"""
    o=orc(); s0,s1,s2=(.335,.4,.42) if o else (.27,.305,.315); f=1.18 if o else 1
    for sd,L in ((-1,'L'),(1,'R')):
        def w(p,L=L):
            W=np.zeros((len(p),NB)); c=ss(1.38,1.52,p[:,1])*.6; e=ss(1.05,1.2,p[:,1]); W[:,1]=c; W[:,B['ua'+L]]=(1-c)*e; W[:,B['fa'+L]]=(1-c)*(1-e); return W
        P=loft(resample([(0,1.51,(s0-.07)*sd,.055*f,.055*f),(0,1.46,(s0-.015)*sd,.09*f,.08*f),(0,1.34,(s0+.012)*sd,.092*f,.084*f),(0,1.18,(s1-.004)*sd,.085*f,.08*f),(-.005,1.03,s1*sd,flare*.88*f,.078*f),(-.018,.925,s2*sd,flare*1.15*f,.086*f)],16),22)
        P=folds(P,.008,5,1.3,.95,1); P[-1,:,1]-=.05*(P[-1,:,0]<-.03); add('wsleeve'+L,P,mat,w,radial(),kind=kind,trim=trim)
        add('winner'+L,loft([(-.018,.95,s2*sd,flare*.86*f,.062*f),(0,1.05,s1*sd,.05,.05)],18),'cloth:#1d1712','fa'+L,lambda p,P:-(P-P.mean(axis=1,keepdims=True)).reshape(-1,3),dens=.5,kind='plain')
        if skin:
            hz=J['sword'][2]*sd; add('wrist'+L,loft([(.004,1.06,s1*sd,.042,.04),(.008,.89,hz,.036,.034)],12),skin,'fa'+L,radial(),kind='arm'); fist(L,skin)
def fist(L,mat='leather',k=1.):
    sd=1 if L=='R' else -1; wz=J['sword'][2]*sd; k=k*(1.15 if orc() else 1)
    add('fist'+L,loft(resample([(.012,.895,wz,.036*k,.032*k),(.018,.87,wz,.044*k,.036*k),(.024,.835,wz,.05*k,.038*k),(.024,.805,wz,.046*k,.036*k),(.02,.79,wz,.02*k,.018*k)],7),14,2.8),mat,'fa'+L,radial(),kind='fist')
    add('thumb'+L,tube((.045*k,.868,wz-sd*.02),(.062*k,.822,wz-sd*.028),.014,.012,8,rows=3),mat,'fa'+L,radial())
def bare_arms(skin='skin',bracer='leather',k=1.):
    for sd,L in ((-1,'L'),(1,'R')):
        def w(p,L=L):
            W=np.zeros((len(p),NB)); c=ss(1.40,1.51,p[:,1])*.6; e=ss(1.07,1.19,p[:,1]); W[:,1]=c; W[:,B['ua'+L]]=(1-c)*e; W[:,B['fa'+L]]=(1-c)*(1-e); return W
        add('arm'+L,loft(resample([(0,1.51,.215*sd,.05*k,.05*k),(0,1.47,.25*sd,.084*k,.075*k),(0,1.39,.283*sd,.092*k,.084*k),(.002,1.31,.292*sd,.078*k,.072*k),(.006,1.23,.298*sd,.078*k,.07*k),(.002,1.13,.305*sd,.058*k,.055*k),(.006,1.06,.307*sd,.064*k,.06*k),(.008,.97,.311*sd,.05*k,.046*k),(.008,.88,.315*sd,.036*k,.034*k)],18),18),skin,w,radial(),kind='arm')
        if bracer: add('brace'+L,loft(resample([(.004,1.06,.306*sd,.066*k,.062*k),(.004,1.055,.306*sd,.073*k,.068*k),(.006,.98,.31*sd,.062*k,.058*k),(.008,.91,.314*sd,.05*k,.047*k),(.008,.905,.314*sd,.04*k,.038*k)],8),16),bracer,'fa'+L,radial(),kind='bracer')
        fist(L,skin,k)
def hood(mat='cloth',kind='hem',trim='#cfa24a',at=None,k=1.,point=1.,face=.62):
    """round over the head, open at the face, a point falling back, a short collar over the shoulders"""
    hc=np.array(CFG['head'] if at is None else at); R=[]
    for dy,rx,rz,cx,op in [(.215,.02,.02,-.045,.0),(.205,.075,.07,-.035,.12),(.165,.122,.108,-.022,.45),(.1,.15,.13,-.012,.6*face/.62),(.03,.158,.137,-.012,.68*face/.62),(-.05,.154,.134,-.012,.68*face/.62),(-.11,.142,.126,-.008,.55),(-.15,.138,.13,-.004,.25),(-.175,.15,.15,-.0,.02),(-.215,.19,.215,0,0),(-.255,.214,.262,0,0),(-.29,.226,.284,0,0)]:
        a=np.linspace(op,2*np.pi-op,37); R.append(np.stack([cx+np.cos(a)*rx,np.full_like(a,dy),np.sin(a)*rz],1))
    R=np.array(R); q=R[...,0]<-.05; b=np.exp(-((R[...,1]-.11)/.07)**2)*ss(-.05,-.15,R[...,0])*point; R[...,0]-=.1*b; R[...,1]-=.02*b
    R=R*np.array([k,1,k])*np.array([1,k,1])+hc; R=folds(R,.008,6,hc[1]-.12,hc[1]-.28,1)
    def w(p):
        W=np.zeros((len(p),NB)); t=ss(hc[1]-.23,hc[1]-.1,p[:,1]); o=ss(.17,.29,np.abs(p[:,2]))*.4*(1-t); r=p[:,2]>0; W[:,2]=t; W[:,1]=(1-t)-o; W[:,B['uaR']]=o*r; W[:,B['uaL']]=o*(~r); return W
    add('hood',R,mat,w,radial(),kind=kind,trim=trim,dens=1.2)
    add('hoodin',R[1:8]*1.0+(hc-R[1:8])*.07,'cloth:#17120f',w,lambda p,P:hc-p,dens=.4,kind='plain')
def cape(mat='cloth',y0=1.46,y1=.32,w0=.2,w1=.34,kind='skirt',ragged=0,x0=-.15,trim='#cfa24a'):
    J['cape']=(x0,y0,0); a=np.linspace(-1,1,19); R=[]; b=.05 if orc() else 0
    for t in np.linspace(0,1,14):
        w=(w0+b)+(w1-w0)*t**.8; R.append(np.stack([x0-b-.03-.17*t+.055*np.abs(a)**2*(1-t)+(.012+.03*t)*np.sin(a*9+1),y0-(y0-y1)*t+ragged*(t>.99)*np.abs(np.sin(np.arange(19)*1.9)),a*w],1))
    def W_(p): W=np.zeros((len(p),NB)); k=ss(y0-.02,y0-.25,p[:,1]); W[:,1]=1-k; W[:,B['cape']]=k; return W
    add('cape',R,mat,W_,facing(-1,0,0),kind=kind,trim=trim)
def hair(mat='hair:#6b4326',k=1.,back=.0):
    hc=np.array(CFG['head']); R=[]
    for f in np.linspace(.02,1,9):
        y=np.cos(f*1.75); r=np.sin(f*1.75); a=np.linspace(.95*f,2*np.pi-.95*f,25); R.append(np.stack([-.012+np.cos(a)*r*.13*k,.02+y*.15+0*a-back*(f>.9)*(np.cos(a)<0),np.sin(a)*r*.106*k],1))
    add('hair',np.array(R)+hc,mat,'head',radial())
def beard(mat='hair:#8a4a22',l=.2,w=.075):
    hc=np.array(CFG['head']); R=[]
    for t in np.linspace(0,1,8):
        a=np.linspace(-1.5,1.5,13); r=(1-t**2.2)*w+.004; R.append(np.stack([.075+.03*np.sin(t*2.2)+np.cos(a)*r*.62,np.full_like(a,-.075-l*t)+.012*np.cos(a*5)*t,np.sin(a)*r],1))
    add('beard',np.array(R)+hc,mat,lambda p:(lambda W:(W.__setitem__((slice(None),2),.75),W.__setitem__((slice(None),1),.25),W)[2])(np.zeros((len(p),NB))),facing(1,0,0)); add('mous',rope([hc+[.108,-.06,-.075],hc+[.138,-.048,-.03],hc+[.142,-.046,0],hc+[.138,-.048,.03],hc+[.108,-.06,.075]],[.004,.014,.016,.014,.004],7),mat,'head',radial())
def horns(mat='bone',k=1.,at=None,up=1.):
    hc=np.array(CFG['head'] if at is None else at)
    for sd in (-1,1): add('horn%d'%sd,rope([hc+np.array([0,.07,.1*sd]),hc+np.array([.01,.1,.19*sd*k]),hc+np.array([.035,.16*up+.02,.25*sd*k]),hc+np.array([.06,.27*up,.245*sd*k])],[.034*k,.03*k,.02*k,.003],9,9),mat,'head',radial())
def dome(mat='iron',trim='iron',k=1.,at=None,nose=False):
    hc=np.array(CFG['head'] if at is None else at); D=[(0,.036,0,.134*k,.117*k)]
    for t in np.linspace(0,1,10): f=t*np.pi/2; D.append((0,.045+np.sin(f)*.165*k,0,.142*k*np.cos(f)**.85+.001,.124*k*np.cos(f)**.85+.001))
    add('dome',loft(D,30,2.1)+hc,mat,'head',radial(),kind='dome'); add('brow',loft([(0,.028,0,.136*k,.119*k),(0,.03,0,.15*k,.132*k),(0,.07,0,.149*k,.131*k),(0,.073,0,.136*k,.118*k)],30,2.1)+hc,trim,'head',radial(),kind='brow',riv='edge')
    if nose: add('nasal',[[hc+np.array([x*k-(.006 if abs(z)==1 else 0),y,z*w]) for z in (-1,-.5,.5,1)] for y,w,x in ((.05,.02,.152),(.0,.013,.155),(-.05,.02,.158),(-.062,.01,.158))],mat,'head',facing(1,0,0))
# ---- bones ----
def bone(a,b,r0,r1,mat='bone',knob=1.5,n=9,mid=.62):
    a,b=np.array(a,float),np.array(b,float); d=b-a; return rope([a,a+d*.07,a+d*.2,a+d*.5,a+d*.8,a+d*.93,b],[r0*.7,r0*knob,r0*.95,min(r0,r1)*mid*1.35,r1*.95,r1*knob,r1*.7],n,13)
def skel_body(mat='bone',cx=0.):
    R=[]
    for i,y in enumerate(np.linspace(.9,1.6,29)):
        r=.034 if i%2 else .024; R.append((-.045+.03*np.sin((y-.9)*4),y,0,r*(1.3 if i%2 else 1),r))
    add('spine',loft(R,10),mat,cloth_w,radial(),kind='body')
    for i in range(6):
        y=1.44-.063*i; w=.15+.055*np.sin((i+1)/6*2.6)-.012*max(i-3,0); d=.135+.02*np.sin(i/5*3)
        for sd in (-1,1): add('rib%d%d'%(i,sd),rope([(-.05,y,.015*sd),(-.09,y+.012,w*.6*sd),(-.02,y-.02,w*1.02*sd),(d*.75,y-.055,w*.72*sd),(d,y-.05,.025*sd)] if i<5 else [(-.05,y,.015*sd),(-.09,y+.012,w*.6*sd),(-.02,y-.02,w*sd),(d*.5,y-.05,w*.85*sd)],[.016,.0165,.0165,.015,.013] if i<5 else [.016,.016,.014,.005],7,10,flat=.6),mat,'chest',radial(),dens=.8,kind='body')
    add('sternum',rope([(.12,1.45,0),(.145,1.33,0),(.15,1.2,0),(.13,1.12,0)],[.02,.024,.022,.006],8,flat=1.4),mat,'chest',radial(),kind='body')
    for sd in (-1,1):
        add('clav%d'%sd,rope([(.09,1.46,.02*sd),(.06,1.485,.13*sd),(-.01,1.46,.26*sd)],[.017,.014,.022],8),mat,'chest',radial(),kind='body')
        add('scap%d'%sd,loft([(-.09,1.45,.17*sd,.002,.002),(-.09,1.44,.17*sd,.018,.08),(-.105,1.35,.16*sd,.014,.055),(-.1,1.25,.15*sd,.004,.01)],10),mat,'chest',radial(),kind='body')
        add('pelv%d'%sd,rope([(-.06,.95,.03*sd),(-.05,.985,.12*sd),(.03,.97,.165*sd),(.05,.9,.13*sd),(.05,.855,.06*sd),(.045,.85,0)],[.03,.045,.035,.034,.028,.022],9,flat=.6),mat,'hips',radial(),kind='body')
def skel_legs(mat='bone',feet=True):
    for sd,L in ((-1,'L'),(1,'R')):
        add('fem'+L,bone((0,.93,.11*sd),(.012,.545,.125*sd),.026,.028,mat),mat,'th'+L,radial(),kind='body'); add('pat'+L,box((.042,.53,.125*sd),(.014,.026,.024)),mat,'sh'+L,radial(),kind='body')
        add('tib'+L,bone((.008,.51,.125*sd),(-.02,.1,.13*sd),.026,.02,mat),mat,'sh'+L,radial(),kind='body'); add('fib'+L,bone((-.012,.49,.155*sd),(-.03,.11,.15*sd),.012,.012,mat),mat,'sh'+L,radial(),kind='body',dens=.7)
        if feet:
            add('heel'+L,box((-.05,.045,.13*sd),(.04,.034,.026)),mat,'ft'+L,radial(),kind='body')
            for i in range(4): z=(.1+.02*i)*sd; add('toe%s%d'%(L,i),rope([(-.02,.065,.13*sd),(.06,.045,z),(.12,.022,z+.008*(i-1.5)*sd),(.165-.01*i,.012,z+.012*(i-1.5)*sd)],[.016,.013,.013,.004],6),mat,'ft'+L,radial(),kind='body',dens=.7)
def skel_arms(mat='bone',hand=True):
    for sd,L in ((-1,'L'),(1,'R')):
        wz=.315*sd; add('hum'+L,bone((0,1.44,.27*sd),(0,1.145,.305*sd),.024,.024,mat),mat,'ua'+L,radial(),kind='body'); add('uln'+L,bone((-.012,1.13,.3*sd),(.006,.89,.305*sd),.018,.015,mat),mat,'fa'+L,radial(),kind='body'); add('rad'+L,bone((.012,1.12,.318*sd),(.012,.89,.328*sd),.014,.017,mat),mat,'fa'+L,radial(),kind='body')
        if hand:
            add('palm'+L,box((.014,.865,wz),(.032,.03,.022)),mat,'fa'+L,radial(),kind='body')
            for i in range(4): y=.875-.024*i; add('fin%s%d'%(L,i),rope([(.0,y-.01,wz+.02*sd),(.045,y-.014,wz+.03*sd),(.068,y-.018,wz+.004*sd),(.05,y-.02,wz-.022*sd)],[.01,.0115,.0105,.007],6),mat,'fa'+L,radial(),kind='body',dens=.7)
def skull(mat='bone',eye='#8dff6a',at=(.02,1.675,0),jaw=True):
    hc=np.array(at); CFG['head']=hc; nv,nu=30,40; th=np.linspace(0,2*np.pi,nu+1)+np.pi; H=np.zeros((nv,nu+1,3))
    for i,f in enumerate(np.linspace(-1.5,1.5,nv)):
        y=np.sin(f); c=np.cos(f); lo=ss(.05,-.7,y); x=np.cos(th)*c*(.122-.03*lo*(np.cos(th)<0)); z=np.sin(th)*c*(.1-.034*lo); yy=np.full_like(th,y*.135); fr=np.cos(th)>0
        g=lambda y0,z0,sy,sz:np.exp(-((yy-y0)/sy)**2-((np.abs(z)-z0)/sz)**2)*fr
        x=x-.05*g(.012,.042,.022,.021)+.012*g(.05,.04,.014,.04)-.022*g(-.034,0,.014,.01)+.012*g(-.022,.066,.014,.02)+.016*g(-.075,0,.03,.045)-.012*g(-.03,.03,.01,.012); H[i]=np.stack([x,yy,z],1)+hc
    add('skull',H,mat,'head',lambda p,P:p-hc,dens=1.7,kind='skull')
    if jaw: add('jaw',rope([hc+[-.02,-.05,-.078],hc+[.0,-.105,-.07],hc+[.07,-.128,-.045],hc+[.105,-.128,0],hc+[.07,-.128,.045],hc+[.0,-.105,.07],hc+[-.02,-.05,.078]],[.012,.018,.02,.024,.02,.018,.012],8),mat,'head',radial(),kind='body')
    if eye:
        for sd in (-1,1): add('glow%d'%sd,loft([(0,-.016,0,.001,.001),(0,-.01,0,.012,.012),(0,0,0,.016,.016),(0,.01,0,.012,.012),(0,.016,0,.001,.001)],9)+hc+[.078,.012,.042*sd],'glow:'+eye,'head',radial())
# ---- weapons: out of the right fist along +x ----
def haft(x0,x1,r=.017,mat='haft'):
    gx,gy,gz=hand(); add('haft',tube((gx+x0,gy,gz),(gx+x1,gy,gz),r,r*.95,10,rows=max(4,int((x1-x0)*14))),mat,'sword',radial(),kind='haft')
def spear(L=1.9,back=.75,tip='blade',wood='haft',leaf=.05,tl=.3):
    gx,gy,gz=hand(); haft(-back,L-back,.0165,wood); x0=gx+L-back; R=[]
    for t in np.linspace(0,1,10):
        w=leaf*np.interp(t,[0,.12,.32,.7,1],[.45,.6,1,.62,.02]); h=.014*(1-t)+.002; R.append([np.array([x0+tl*t,gy+w*a,gz+h*b]) for a,b in ((-1,0),(-.4,.7),(0,1),(.4,.7),(1,0),(.4,-.7),(0,-1),(-.4,-.7),(-1,0))])
    add('tip',R,tip,'sword',radial(),dens=1.2); add('sock',tube((x0-.09,gy,gz),(x0+.02,gy,gz),.021,.025,10,rows=4),'iron','sword',radial()); add('butt',tube((gx-back-.05,gy,gz),(gx-back+.03,gy,gz),.008,.021,8,rows=3),'iron','sword',radial())
    return x0,gy,gz
def axe_blade(hx,gy,gz,mat='steel',sg=-1,l=.2,w=.12,name='bl'):
    R=[]
    for t in np.linspace(0,1,9):
        y=gy+sg*(-.02+t*l); half=.03+w*t**1.6; R.append([np.array([hx+half*a,y+sg*(.035*(1-a*a))*t*t,gz+(.017*(1-t)**.8+.0012)*b]) for a,b in ((-1,0),(-.8,.8),(0,1),(.8,.8),(1,0),(.8,-.8),(0,-1),(-.8,-.8),(-1,0))])
    add(name,R,mat,'sword',radial(),dens=1.3)
def great_axe(L=1.15,back=.3,mat='steel',double=True,wood='haft',k=1.):
    gx,gy,gz=hand(); haft(-back,L-back,.02,wood); hx=gx+L-back-.12; axe_blade(hx,gy,gz,mat,-1,.25*k,.15*k,'bl1')
    if double: axe_blade(hx,gy,gz,mat,1,.2*k,.12*k,'bl2')
    else: add('beak',tube((hx,gy+.02,gz),(hx-.03,gy+.16,gz),.024,.003,8,rows=5),'iron','sword',radial())
    add('sock',box((hx,gy,gz),(.05,.036,.032)),'iron','sword',radial()); add('spk',tube((hx+.1,gy,gz),(hx+.21,gy,gz),.02,.002,8,rows=4),'iron','sword',radial()); add('butt',tube((gx-back-.04,gy,gz),(gx-back+.02,gy,gz),.022,.024,9,rows=3),'iron','sword',radial())
def staff(L=1.75,back=.85,wood='haft',r=.018):
    gx,gy,gz=hand(); haft(-back,L-back,r,wood); add('butt',tube((gx-back-.03,gy,gz),(gx-back+.05,gy,gz),.015,.022,8,rows=3),'iron','sword',radial()); return gx+L-back,gy,gz
def gem(c,r,glow,name='gem',b='sword'): add(name,loft([(0,-1.25*r,0,.001,.001),(0,-.55*r,0,.75*r,.75*r),(0,0,0,r,r),(0,.55*r,0,.75*r,.75*r),(0,1.25*r,0,.001,.001)],8)+np.array(c),'glow:'+glow,b,radial())
def bow(wood='haft',tip='bone',arrowtip='blade',fletch='cloth:#d8d0bc',gz=None):
    """bow in the left fist, upright, shooting towards +x; the string and the arrow follow the bone 'arrow'"""
    x,y=.02,.835; z=-J['sword'][2]; J['shield']=(x,y,z); J['arrow']=(x-.13,y,z); CFG['strap']=9
    U=lambda s:[(x+.012,y,z),(x+.025,y+.14*s,z),(x-.005,y+.34*s,z),(x-.09,y+.52*s,z),(x-.125,y+.62*s,z),(x-.1,y+.69*s,z)]
    for s in (1,-1): add('limb%d'%s,rope(U(s),[.019,.02,.018,.014,.01,.006],8,flat=.75),wood,'shield',radial()); add('nock%d'%s,rope(U(s)[-2:],[.013,.007],7),tip,'shield',radial())
    add('bgrip',tube((x+.013,y-.07,z),(x+.013,y+.07,z),.0235,.0235,9,rows=4),'leather','shield',radial(),kind='grip')
    def sw(p): W=np.zeros((len(p),NB)); k=np.clip(1-np.abs(p[:,1]-y)/.62,0,1); W[:,B['arrow']]=k; W[:,B['shield']]=1-k; return W
    add('string',tube((x-.13,y-.62,z),(x-.13,y+.62,z),.0045,.0045,5,rows=9),'cloth:#e9e0c8',sw,radial(),kind='plain',dens=.4)
    add('shaft',tube((x-.13,y,z),(x+.55,y,z),.0075,.0075,6,rows=3),'haft:#a98a5c','arrow',radial()); add('atip',tube((x+.54,y,z),(x+.63,y,z),.021,.001,6,rows=3),arrowtip,'arrow',radial())
    for i in range(3): a=i*2.09+.5; d=np.array([0,np.cos(a),np.sin(a)]); add('flt%d'%i,[[np.array([x-.115+u,y,z])+d*(.006+v*.032*(1-abs(u-.05)*8)) for u in (0,.03,.07,.12)] for v in (0,1)],fletch,'arrow',lambda p,P:p*0+1,kind='plain')
def quiver(mat='leather',fletch='cloth:#d8d0bc',s=1):
    b=.04 if orc() else 0; a,c=np.array([-.17-b,.98,.09*s]),np.array([-.235-b,1.5,-.12*s]); add('quiv',rope([a,a+(c-a)*.5,c],[.045,.06,.066],12),mat,'chest',radial()); d=(c-a)/np.linalg.norm(c-a)
    for i in range(6): o=c+np.array([.03*np.cos(i*1.05),0,.03*np.sin(i*1.05)]); add('qa%d'%i,rope([o,o+d*(.09+.02*(i%3))],[.006,.006],5),'haft:#a98a5c','chest',radial(),dens=.5); add('qf%d'%i,loft([(0,0,0,.004,.004),(0,.015,0,.026,.007),(0,.06,0,.022,.006),(0,.075,0,.004,.003)],8)+o+d*(.06+.02*(i%3)),fletch,'chest',radial(),dens=.6,kind='plain')
def strap(mat='leather',z0=-.2,z1=.17,k=1.):
    """a shoulder belt across the chest and the back"""
    b=.05 if orc() else 0; P=[]
    for t in np.linspace(0,2*np.pi,25): zz=np.cos(t); y=1.24+.24*np.cos(t)*(-1 if z0<z1 else 1); P.append(((.2+b)*k*np.sin(t),y,(.21+b)*k*zz))
    P=np.array(P); T=np.gradient(P,axis=0); T/=np.linalg.norm(T,axis=1,keepdims=True); O=P*np.array([1,0,1]); O/=np.linalg.norm(O,axis=1,keepdims=True)+1e-6; S_=np.cross(T,O); add('sbelt',[[P[i]+S_[i]*u*.026+O[i]*h for u,h in ((-1,0),(-.8,.01),(.8,.01),(1,0))] for i in range(25)],mat,cloth_w,radial() if 0 else (lambda p,Q:p*np.array([1,0,1])),kind='strap')
