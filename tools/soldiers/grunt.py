# The orcs' grunt: a broad bare chest under crossed straps, fur over the shoulders, an iron shoulder plate with spikes,
# a kilt in the army's colour, a one-handed axe and a round shield.
from paint import *
J.update({'hips':(0,.9,0),'chest':(0,1.06,0),'head':(.05,1.58,0),
 'uaL':(0,1.47,-.335),'faL':(0,1.15,-.4),'uaR':(0,1.47,.335),'faR':(0,1.15,.4),
 'thL':(0,.88,-.135),'shL':(.015,.49,-.155),'ftL':(-.02,.1,-.165),'thR':(0,.88,.135),'shR':(.015,.49,.155),'ftR':(-.02,.1,.165),
 'sword':(.02,.83,.425),'shield':(.03,.97,-.49)})
def bumps(P,L):
    # muscles: soft hills pushed outward. (x sign, y, |z| or z, size y, size z, height)
    P=np.array(P); c=P.mean(axis=1,keepdims=True); d=P-c; d[...,1]=0; d/=np.linalg.norm(d,axis=2,keepdims=True)+1e-6; Q=P.copy()
    for sx,y0,z0,sy,sz,h in L:
        g=np.exp(-((P[...,1]-y0)/sy)**2-((np.abs(P[...,2])-z0)/sz)**2)*ss(-.02,.05,sx*(P[...,0]-c[...,0])); Q+=d*(g*h)[...,None]
    return Q
def body_w(p):
    W=np.zeros((len(p),NB)); t=ss(.92,1.14,p[:,1]); W[:,1]=t; W[:,0]=1-t; return W
def kilt_w(p):
    W=np.zeros((len(p),NB)); low=ss(.9,.6,p[:,1])*.8; r=ss(-.1,.1,p[:,2]); W[:,0]=1-low; W[:,B['thR']]=low*r; W[:,B['thL']]=low*(1-r); return W

# ---- legs: hide trousers, fur-bound boots with iron toes ---------------------------------------------------
for sd,L in ((-1,'L'),(1,'R')):
    hz,kz,az=.135*sd,.155*sd,.165*sd
    add('thigh'+L,loft(resample([(-.01,.95,.125*sd,.13,.12),(.0,.82,hz,.138,.127),(.008,.66,.145*sd,.118,.108),(.014,.53,kz,.092,.088),(.008,.43,kz,.088,.084)],9),18),'hide',blend('th'+L,'sh'+L,.43,.55),radial())
    add('boot'+L,loft(resample([(.0,.44,kz,.1,.096),(-.01,.36,kz,.108,.098),(-.02,.24,az,.084,.078),(-.02,.13,az,.07,.066),(-.01,.07,az,.082,.07)],11),18),'boot',blend('sh'+L,'ft'+L,.06,.14),radial(),kind='shaft')
    P=loft(resample([(0,.485,kz,.098,.094),(0,.475,kz,.118,.114),(-.005,.42,kz,.13,.122),(-.01,.37,kz,.126,.118),(-.01,.355,kz,.1,.094)],7),22)
    a=np.arange(23)%22; P[3:,:,1]-=.02*np.sin(a*2.9)**2*np.array([1,.3])[:,None][:len(P[3:])] if len(P[3:])==2 else 0
    add('cuff_'+L,P,'fur','sh'+L,radial())
    a=np.linspace(0,2*np.pi,15); F=[]
    for x,rw,h in [(-.115,.012,.04),(-.108,.05,.085),(-.065,.066,.13),(.0,.07,.145),(.065,.075,.12),(.13,.08,.095),(.185,.066,.078),(.215,.036,.055),(.224,.006,.035)]:
        y=np.sin(a); F.append(np.stack([np.full_like(a,x),np.where(y>0,y*(h-.034)+.034,y*.034+.034),az+sd*.09*max(x,0)+np.cos(a)*rw],1))
    add('foot'+L,F,'boot','ft'+L,radial(),kind='foot')
    T=[]
    for x,rw,h in [(.125,.086,.106),(.127,.088,.108),(.185,.073,.088),(.22,.04,.062),(.231,.006,.036)]:
        aa=np.linspace(-.1,np.pi+.1,11); y=np.sin(aa); T.append(np.stack([np.full_like(aa,x),y*(h-.03)+.03,az+sd*.09*x+np.cos(aa)*rw],1))
    add('toe'+L,T,'iron','ft'+L,lambda p,P,az=az:p-np.array([.1,.0,az]))

# ---- body ------------------------------------------------------------------------------------------------
T=loft(resample([(0,.84,0,.17,.2),(0,.95,0,.168,.198),(.0,1.05,0,.166,.195),(.006,1.18,0,.19,.235),(.014,1.32,0,.215,.29),(.01,1.42,0,.205,.31),(.0,1.5,0,.17,.27),(.004,1.56,0,.125,.17),(.012,1.62,0,.1,.115)],26),44,2.25)
T=bumps(T,[(1,1.36,.115,.075,.085,.034),(1,1.285,0,.05,.02,-.006),(1,1.36,0,.09,.018,-.016),(1,1.19,.045,.03,.035,.012),(1,1.12,.045,.028,.035,.012),(1,1.05,.045,.028,.035,.01),
  (-1,1.4,.13,.1,.08,.022),(-1,1.25,0,.25,.022,-.018),(-1,1.22,.13,.1,.07,.014)])
add('torso',T,'orcskin',body_w,radial(),dens=1.15,kind='torso')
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
for f,n in ((1,'f'),(-1,'b')):
    strap(-.19,1.5,.13,.98,f,'strap1'+n); strap(.19,1.5,-.13,.98,f,'strap2'+n)
add('boss',loft([(0,-.02,0,.052,.052),(0,-.004,0,.058,.058),(0,.006,0,.05,.05),(0,.016,0,.03,.03),(0,.02,0,.004,.004)],18)@np.array([[0,0,1],[1,0,0],[0,1,0.]]).T.T@np.eye(3)+np.array([.232,1.255,0]) if 0 else
    [np.array([.212+h,1.245,0])+np.stack([np.zeros(19),np.cos(np.linspace(0,2*np.pi,19))*r,np.sin(np.linspace(0,2*np.pi,19))*r],1) for h,r in ((-.02,.05),(.012,.054),(.02,.046),(.03,.026),(.034,.003))],'iron','chest',lambda p,P:np.tile([1.,0,0],(len(p),1)))
# the kilt: ragged hide all round, and two dyed panels
K=loft(resample([(0,.95,0,.19,.215),(0,.85,0,.196,.236),(0,.68,0,.206,.268),(0,.58,0,.21,.28)],8),44,2.2); K=folds(K,.006,9,.95,.6)
i=np.arange(45)%44; K[-1,:,1]-=.05*np.abs(np.sin(i*1.9+1))-.02; K[-2,:,1]-=.012*np.sin(i*2.3)
add('hidekilt',K,'fur',kilt_w,radial(),kind='kilt')
for s0,nm in ((0,'front'),(np.pi,'back')):
    aa=np.linspace(s0-.72,s0+.72,17); R=[]
    for t in np.linspace(0,1,11):
        y=.955-t*(.5 if s0==0 else .46); rx=.206+.066*t; rz=.232+.06*t; c,s=np.cos(aa),np.sin(aa); n=2.2; q=1-.12*t
        hem=(-.03*np.cos((aa-s0)*2.1)+.014*np.sin((aa-s0)*13))*(t>.99)
        R.append(np.stack([np.sign(c)*np.abs(c)**(2/n)*rx,np.full_like(aa,y)+hem,np.sign(s)*np.abs(s)**(2/n)*rz*q],1))
    R=np.array(R); k=ss(.94,.52,R[...,1]); f=np.sin((aa-s0)*8+1)+.5*np.sin((aa-s0)*13+2.2); d=R.copy(); d[...,1]=0; d/=np.linalg.norm(d,axis=2,keepdims=True); R+=d*(k*f*.016)[...,None]
    add('panel_'+nm,R,'rag',kilt_w,lambda p,P:p*np.array([1,0,1]),kind='panel')
add('belt',ring(.955,.212,.238,.042,.018,n=2.3),'leather','hips',radial(),kind='belt')
bk=np.linspace(0,2*np.pi,21); add('buckle',[np.array([.214+h,.955,0])+np.stack([0*bk,np.cos(bk)*r,np.sin(bk)*r*1.15],1) for h,r in ((-.01,.05),(.012,.053),(.018,.046),(.016,.02),(.026,.014),(.028,.002))],'iron','hips',lambda p,P:np.tile([1.,0,0],(len(p),1)))
add('pouch',box((.06,.9,.262),(.055,.06,.034)),'leather','hips',radial())
for j_ in range(3): add('fang%d'%j_,tube((.12-.02*j_,.92,-.245-.004*j_),(.13-.022*j_,.845-.01*(j_%2),-.262-.004*j_),.011,.002,7,rows=4),'bone','hips',radial())
# fur over the shoulders, longer on the left
def fur_w(p):
    W=np.zeros((len(p),NB)); o=ss(.2,.36,np.abs(p[:,2]))*.5; r=p[:,2]>0; W[:,1]=1-o; W[:,B['uaR']]=o*r; W[:,B['uaL']]=o*(~r); return W
M=loft(resample([(.02,1.655,0,.095,.105),(.01,1.65,0,.14,.17),(-.004,1.6,0,.2,.25),(-.006,1.54,0,.228,.325),(-.004,1.47,0,.246,.375),(0,1.4,0,.252,.395),(0,1.37,0,.246,.39)],11),52,2.1)
i=np.arange(53)%52; ang=np.arctan2(M[-1,:,2],M[-1,:,0]); long_=.05*ss(.0,-1.,np.sin(ang))+.03*(np.cos(ang)<0)-.07*np.exp(-(ang/.55)**2)
rg=np.random.default_rng(3); jit=rg.random(53); jit[52]=jit[0]
for r,k in ((-1,1),(-2,.75),(-3,.4)): M[r,:,1]-=long_*k+(.055*jit*(i%2)-.015)*k
for r in range(2,10): M[r]+=(M[r]-M[r].mean(0))*np.array([1,0,1])*(.035*(np.roll(jit[:52],r*5)[i]-.5))[:,None]
add('mantle',M,'fur',fur_w,radial(),kind='mantle',dens=.9)

# ---- head ------------------------------------------------------------------------------------------------
nv,nu=30,46; th=np.linspace(0,2*np.pi,nu+1)+np.pi; ph=np.linspace(-1.5,1.5,nv); H=np.zeros((nv,nu+1,3)); hc=np.array([.085,1.735,0])
for i,f in enumerate(ph):
    y=np.sin(f); c=np.cos(f); jaw=ss(.15,-.55,y); x=np.cos(th)*c*(.135+.012*jaw)+jaw*.03; z=np.sin(th)*c*(.112+.014*jaw*(c>.4)); yy=np.full_like(th,y*.158)
    fr=np.cos(th)>0; g=lambda y0,z0,sy,sz:np.exp(-((yy-y0)/sy)**2-((np.abs(z)-z0)/sz)**2)*fr
    x=x+.03*g(-.012,0,.02,.026)+.014*g(-.018,.02,.012,.012)+.012*g(.016,0,.022,.014)  # a broad flat nose
    x=x+.026*g(.047,.034,.013,.042)-.017*g(.014,.044,.016,.02)                         # heavy brow, deep eyes
    x=x+.013*g(-.012,.066,.026,.02)+.02*g(-.075,.0,.02,.05)+.012*g(-.052,0,.008,.036)-.008*g(-.062,0,.0045,.04)+.02*g(-.118,0,.026,.04) # cheeks, lower lip, chin
    x=x-.02*g(.11,0,.04,.08); z=z*(1+.1*np.exp(-((yy+.075)/.04)**2)*(np.cos(th)>-.2))  # sloping forehead, wide jaw
    H[i]=np.stack([x,yy,z],1)+hc
add('face',H,'orcskin','head',lambda p,P:p-hc,dens=1.6,kind='face')
for sd in (-1,1):
    add('eye%d'%sd,loft([(0,-.0125,0,.001,.001),(0,-.009,0,.009,.009),(0,0,0,.0125,.0125),(0,.009,0,.009,.009),(0,.0125,0,.001,.001)],10)+hc+np.array([.108,.013,.044*sd]),'eye','head',radial(),dens=2)
    # tusks: up from the lower jaw, curving out
    for q0,q1,r0,r1,n in (((.148,-.07,.046),(.166,-.032,.056),.0135,.0105,'a'),((.166,-.036,.056),(.164,.012,.066),.0105,.0015,'b')):
        f=lambda q:hc+np.array([q[0],q[1],q[2]*sd]); add('tusk%s%d'%(n,sd),tube(f(q0),f(q1),r0,r1,8,rows=4),'bone','head',radial())
    # ears: long, swept back
    E=[]
    for t in np.linspace(0,1,8):
        w=.036*(1-t)**.7*(.7+1.2*t*(1-t))+.001; o=hc+np.array([-.012-.075*t,.018+.05*t+.02*np.sin(t*3),sd*(.112+.115*t)])
        E.append([o+np.array([w*np.cos(a),w*1.15*np.sin(a),sd*-.012*(1-t)*np.cos(2*a)]) if 0 else o+np.array([w*np.cos(a)*.95,w*1.1*np.sin(a),.009*(1-t)*np.sin(2*a)-sd*.012*np.cos(a)]) for a in np.linspace(0,2*np.pi,11)])
    add('ear%d'%sd,E,'orcskin','head',radial(),kind='ear')
add('ring_e',tube(hc+np.array([-.03,-.012,.165]),hc+np.array([-.026,-.045,.17]),.007,.007,7,rows=3),'brass','head',radial())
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

# ---- arms: bare, thick ------------------------------------------------------------------------------------
for sd,L in ((-1,'L'),(1,'R')):
    sz,ez,wz=.335*sd,.4*sd,.425*sd
    def arm_w(p,L=L):
        W=np.zeros((len(p),NB)); c=ss(1.45,1.56,p[:,1])*.6; e=ss(1.09,1.21,p[:,1]); W[:,1]=c; W[:,B['ua'+L]]=(1-c)*e; W[:,B['fa'+L]]=(1-c)*(1-e); return W
    P=loft(resample([(0,1.57,.27*sd,.07,.07),(0,1.52,.31*sd,.105,.095),(0,1.43,.355*sd,.118,.106),(.0,1.34,.375*sd,.102,.092),(.006,1.25,.388*sd,.098,.088),(.002,1.15,ez,.078,.074),(.008,1.07,.408*sd,.088,.08),(.01,.97,.418*sd,.068,.062),(.01,.89,wz,.05,.047)],20),22)
    add('arm'+L,P,'orcskin',arm_w,radial(),kind='arm')
    add('bracer'+L,loft(resample([(.008,1.075,.407*sd,.09,.083),(.008,1.07,.408*sd,.1,.092),(.01,.99,.416*sd,.086,.079),(.01,.91,wz,.068,.064),(.01,.905,wz,.055,.052)],8),20),'leather','fa'+L,radial(),kind='bracer')
    for i,yc in enumerate((1.04,.94)): 
        r=.098-.02*i; add('band%s%d'%(L,i),loft([(.009,yc-.016,(.412+.006*i)*sd,r-.012,r-.02),(.009,yc-.016,(.412+.006*i)*sd,r,r-.007),(.009,yc+.016,(.412+.006*i)*sd,r+.003,r-.004),(.009,yc+.016,(.412+.006*i)*sd,r-.012,r-.02)],20),'iron','fa'+L,radial())
    add('fist'+L,loft(resample([(.012,.9,wz,.046,.042),(.02,.87,wz,.058,.046),(.028,.83,wz,.064,.05),(.028,.795,wz,.058,.046),(.022,.775,wz,.024,.022)],8),16,2.8),'orcskin','fa'+L,radial(),kind='fist')
    add('thumb'+L,tube((.055,.868,wz-sd*.025),(.078,.815,wz-sd*.036),.018,.015,8,rows=3),'orcskin','fa'+L,radial(),kind='fist')
# the iron plate on the sword arm's shoulder: two lames and three spikes
sz=.35
for i,(yc,r) in enumerate(((1.45,.158),(1.395,.158))):
    Q=[]
    for f in np.linspace(.1 if i==0 else 0,1,8):
        g=f*1.4 if i==0 else .7+f*.72; y=yc+np.cos(g)*r*.9; rad=np.sin(g)*r; aa=np.linspace(-2,2,19); Q.append(np.stack([np.sin(aa)*rad*1.02,np.full_like(aa,y),sz+.012*i+np.cos(aa)*rad],1))
    add('plate%d'%i,Q,'iron',lambda p:(lambda W:(W.__setitem__((slice(None),1),.3),W.__setitem__((slice(None),B['uaR']),.7),W)[2])(np.zeros((len(p),NB))),lambda p,P,yc=yc:p-np.array([0,yc-.03,sz]),riv='edge')
for ax,ay,az_ in ((0,.8,.75),(.55,.75,.45),(-.55,.75,.45)):
    n=np.array([ax,ay,az_]); n/=np.linalg.norm(n); o=np.array([0,1.45,sz]); add('spike%.1f'%ax,tube(o+n*.142,o+n*.235,.024,.002,9,rows=4),'iron',lambda p:(lambda W:(W.__setitem__((slice(None),1),.3),W.__setitem__((slice(None),B['uaR']),.7),W)[2])(np.zeros((len(p),NB))),radial())

# ---- the axe, through the right fist ---------------------------------------------------------------------
gx,gy,gz=.028,.832,.425
add('haft',tube((gx-.16,gy,gz),(gx+.56,gy,gz),.0175,.0165,10,rows=10),'haft','sword',radial(),kind='haft')
add('buttcap',tube((gx-.185,gy,gz),(gx-.15,gy,gz),.022,.022,10,rows=3),'iron','sword',radial())
hx=gx+.47; A_=[]
for t in np.linspace(0,1,9):   # from the haft down to the edge
    y=gy+.03-t*.215; half=.034+.1*t**1.5; cx=hx-.02*t; th_=.017*(1-t)**.8+.0012
    A_.append([np.array([cx+half*a+(.018*(1-a*a) if 0 else 0),y-(.028*(1-a*a))*t**2,gz+th_*b]) for a,b in ((-1,0),(-.8,.8),(0,1),(.8,.8),(1,0),(.8,-.8),(0,-1),(-.8,-.8),(-1,0))])
add('axehead',A_,'steel','sword',radial(),dens=1.3,kind='axe')
add('socket',box((hx,gy+.004,gz),(.042,.034,.03)),'iron','sword',radial())
add('beak',tube((hx,gy+.02,gz),(hx-.02,gy+.125,gz),.021,.003,8,rows=5),'iron','sword',radial())
for i in range(3): add('bind%d'%i,tube((hx-.1-.03*i,gy,gz),(hx-.078-.03*i,gy,gz),.022,.022,9,rows=3),'leather','sword',radial())

# ---- the shield: planks, an iron rim and boss, three claw marks in the army's colour ------------------------
sc=np.array([.05,.97,-.52]); RS=.3; aa=np.linspace(0,2*np.pi,33)
def dish(r,off): return np.stack([sc[0]+np.cos(aa)*r,sc[1]+np.sin(aa)*r,np.full_like(aa,sc[2]-off-.05*(1-(r/RS)**2))],1)
class _: pass
gridn=17
def disc(off):
    G=[]
    for v in np.linspace(-1,1,gridn):
        row=[]
        for u in np.linspace(-1,1,gridn):
            x,y=u*np.sqrt(1-v*v/2),v*np.sqrt(1-u*u/2); row.append((sc[0]+x*RS,sc[1]+y*RS,sc[2]-off-.05*(1-x*x-y*y)))
        G.append(row)
    return G
add('shF',disc(.014),'orcshield','shield',lambda p,P:np.tile([0,0,-1.],(len(p),1)),dens=1.2); add('shB',disc(0),'wood','shield',lambda p,P:np.tile([0,0,1.],(len(p),1)),dens=.6)
qa=np.linspace(0,2*np.pi,8); add('rim',[[sc+np.array([np.cos(a)*(RS+.014*np.cos(q)),np.sin(a)*(RS+.014*np.cos(q)),-.007+.02*np.sin(q)]) for q in qa] for a in np.linspace(0,2*np.pi,37)],'iron','shield',radial(),riv='rim')
add('shboss',[np.stack([sc[0]+np.cos(aa)*r,sc[1]+np.sin(aa)*r,np.full_like(aa,sc[2]-.058-h)],1) for h,r in ((-.01,.085),(.0,.088),(.012,.074),(.036,.052),(.05,.026),(.092,.002))],'iron','shield',lambda p,P:np.tile([0,0,-1.],(len(p),1)))

finish('grunt',PAINT,dict(blade_y=gy,strap=.97,head=hc,sc=sc,grip=gx))
