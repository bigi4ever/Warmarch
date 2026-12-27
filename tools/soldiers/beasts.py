# The beasts that are ridden and the siege engines. Build: OUT=assets/models/NAME python tools/soldiers/beasts.py NAME
import common
common.B.clear(); common.B.update({n:i for i,n in enumerate('body chest neck head tail1 tail2 fuL flL fuR flR huL hlL hfL huR hlR hfR wL1 wL2 wR1 wR2 seat'.split())}); common.NB=21
from kit import *
import sys
B=common.B; NB=21
def start(j): rig(j); CFG.update(grip=99,strap=9,points=.75)
def chain(*pts):
    """weights along x or y between bones: (bone, value) pairs, on axis"""
    ax,pts=pts[0],pts[1:]
    def f(p):
        W=np.zeros((len(p),NB)); v=p[:,ax]
        for i,(b,x) in enumerate(pts):
            lo=1 if i==0 else ss(pts[i-1][1],x,v); hi=0 if i==len(pts)-1 else ss(x,pts[i+1][1],v); W[:,B[b]]+=lo*(1-hi)
        return W
    return f
def barrel(R,nu=28,n=18,p=2.2):
    """rings across x: (x, y, up, down, half width)"""
    r=resample([q+(0,) for q in R],n); a=np.linspace(0,2*np.pi,nu+1)-np.pi/2; c,s=np.cos(a),np.sin(a); out=[]
    for x,y,u,d,z,_ in r: out.append(np.stack([np.full(nu+1,x),y+np.where(s>0,u,d)*np.sign(s)*np.abs(s)**(2/p),np.sign(c)*np.abs(c)**(2/p)*z],1))
    return np.array(out)
def drape(R,x0,x1,yb,off,mat,w,name='drape',n=16,kind='skirt',ragged=0,trim='#cfa24a',wave=.012,hips=()):
    """a cloth laid over a back: follows the body to its widest, then hangs"""
    r=np.array(R,float); out=[]
    for x in np.linspace(x0,x1,n):
        y,u,d,z=[np.interp(x,r[:,0],r[:,i]) for i in (1,2,3,4)]; row=[]
        for c,hw in hips: z=max(z,hw*np.exp(-((x-c)/.24)**4)) # room for the haunches
        for t in np.linspace(-1,1,29):
            k=abs(t); sg=np.sign(t)
            if k<.45: a=np.pi/2*(1-k/.45); row.append((x,y+(u+off)*np.sin(a)**.92,sg*(z+off)*np.cos(a)**.92))
            else: h=(k-.45)/.55; row.append((x,y-(y-yb)*h+(ragged*abs(np.sin(x*31+sg)) if h>.99 else 0),sg*(z+off+.03*h+wave*h*np.sin(x*21+sg))))
        out.append(row)
    P=np.array(out).transpose(1,0,2); add(name,P,mat,w,lambda p,Q:p-np.array([0,.9,0]),kind=kind,trim=trim)
def hoop(c,n,r,th,mat,w,name,flat=1.,m=22):
    n=np.array(n,float); n/=np.linalg.norm(n); u=np.cross(n,[0,0,1.]); u=u/np.linalg.norm(u) if np.linalg.norm(u)>.1 else np.array([1.,0,0]); v=np.cross(n,u); c=np.array(c,float); G=[]
    for a in np.linspace(0,2*np.pi,m):
        d=u*np.cos(a)+v*np.sin(a)*flat; G.append([c+d*(r+th*.55*np.cos(q))+n*th*1.5*np.sin(q) for q in np.linspace(0,2*np.pi,7)])
    add(name,G,mat,w,radial())
def eyeball(c,r,mat,b='head',name='e'): add(name,loft([(0,-r,0,.001,.001),(0,-.7*r,0,.72*r,.72*r),(0,0,0,r,r),(0,.7*r,0,.72*r,.72*r),(0,r,0,.001,.001)],10)+np.array(c),mat,b,radial(),dens=2)
def horse_(coat,mane,cloth,eye,armour=None,trim='#cfa24a',ragged=0):
    J4=dict(body=(-.2,1.1,0),chest=(.35,1.12,0),neck=(.52,1.22,0),head=(1.0,1.8,0),tail1=(-.76,1.24,0),tail2=(-.98,.95,0),seat=(-.04,1.52,0))
    for L,s in (('L',-1),('R',1)): J4.update({'fu'+L:(.46,1.02,.15*s),'fl'+L:(.5,.6,.15*s),'hu'+L:(-.56,1.12,.15*s),'hl'+L:(-.44,.82,.16*s),'hf'+L:(-.7,.54,.155*s)})
    start(J4)
    R=[(-.80,1.14,.04,.04,.04),(-.77,1.15,.15,.16,.14),(-.62,1.14,.25,.27,.245),(-.36,1.12,.245,.28,.27),(0,1.09,.245,.29,.27),(.3,1.10,.275,.3,.25),(.5,1.13,.27,.3,.225),(.66,1.13,.19,.24,.165),(.74,1.12,.05,.08,.05)]
    bw=chain(0,('body',-.1),('chest',.3)); add('barrel',barrel(R),coat,bw,radial())
    add('neck',rope([(.4,1.18,0),(.56,1.36,0),(.74,1.57,0),(.9,1.74,0),(1.0,1.8,0)],[.26,.22,.165,.125,.1],18,16,flat=.62),coat,lambda p:(lambda t,h:np.stack([0*t]*0+[(1-t)*(i==B['chest'])+t*(1-h)*(i==B['neck'])+t*h*(i==B['head']) for i in range(NB)],1))(ss(.42,.66,p[:,0]),ss(.88,1.0,p[:,0])),radial())
    H=np.array([1.0,1.8,0]); add('head',rope([(.93,1.8,0),(1.0,1.81,0),(1.08,1.75,0),(1.18,1.63,0),(1.27,1.52,0),(1.33,1.44,0),(1.35,1.41,0)],[.075,.115,.128,.095,.07,.074,.045],18,18,flat=.68),coat,'head',radial(),dens=1.4)
    add('jowl',rope([(.99,1.72,0),(1.06,1.66,0),(1.16,1.55,0),(1.24,1.47,0)],[.06,.095,.06,.03],14,10,flat=.62),coat,'head',radial())
    for s in (-1,1):
        add('ear%d'%s,rope([(.97,1.88,.045*s),(.96,1.95,.06*s),(.985,2.02,.06*s)],[.026,.03,.002],8,flat=.6),coat,'head',radial()); eyeball((1.095,1.765,.08*s),.021,eye,name='eye%d'%s)
        add('brw%d'%s,rope([(1.05,1.8,.076*s),(1.1,1.795,.09*s),(1.14,1.75,.08*s)],[.006,.016,.005],7),coat,'head',radial()); eyeball((1.325,1.468,.045*s),.014,'iron:#17120f',name='nos%d'%s)
        for u,x0 in (('f',0),('h',0)):
            L='R' if s>0 else 'L'
        z=.15*s
        add('fore'+L,rope([(.44,1.2,.14*s),(.46,1.02,.155*s),(.47,.84,z),(.49,.68,z),(.5,.6,z)],[.1,.125,.095,.066,.062],14,14),coat,lambda p,L=L:(lambda c,e:np.stack([c*(i==B['chest'])+(1-c)*e*(i==B['fu'+L])+(1-c)*(1-e)*(i==B['fl'+L]) for i in range(NB)],1))(ss(1.0,1.2,p[:,1])*.7,ss(.55,.65,p[:,1])),radial())
        add('cannon'+L,rope([(.5,.64,z),(.505,.58,z),(.5,.5,z),(.495,.3,z),(.495,.2,z),(.52,.13,z),(.53,.1,z)],[.05,.063,.046,.04,.052,.046,.05],12,16),coat,'fl'+L,radial())
        add('hoof'+L,loft([(.545,.12,z,.045,.045),(.55,.11,z,.06,.058),(.565,.0,z,.082,.072),(.565,.0,z,.01,.01)],14),'iron:#2c2621','fl'+L,radial())
        add('haunch'+L,rope([(-.58,1.26,.12*s),(-.55,1.1,.15*s),(-.48,.92,.165*s),(-.47,.8,.16*s),(-.56,.68,z),(-.69,.56,z)],[.11,.175,.15,.115,.082,.056],16,18),coat,lambda p,L=L:(lambda c,e:np.stack([c*(i==B['body'])+(1-c)*e*(i==B['hu'+L])+(1-c)*(1-e)*(i==B['hl'+L]) for i in range(NB)],1))(ss(1.05,1.28,p[:,1])*.75,ss(.72,.9,p[:,1])),radial())
        add('shank'+L,rope([(-.66,.6,z),(-.715,.55,z),(-.7,.46,z),(-.67,.3,z),(-.66,.2,z),(-.635,.13,z),(-.625,.1,z)],[.045,.063,.05,.042,.053,.046,.05],12,16),coat,'hf'+L,radial()); add('hhoof'+L,loft([(-.61,.12,z,.045,.045),(-.605,.11,z,.06,.058),(-.59,.0,z,.08,.072),(-.59,.0,z,.01,.01)],14),'iron:#2c2621','hf'+L,radial())
        for nm,x,b in (('ff',.51,'fl'),('hf',-.645,'hf')):
            if not armour: add('fet%s%s'%(nm,L),loft(resample([(x,.24,z,.035,.035),(x,.21,z,.066,.062),(x-.01,.12,z,.085,.08),(x-.012,.07,z,.08,.078)],5),12),mane,b+L,radial())
    # mane and tail: locks of hair
    N=[(.96,1.9),(.86,1.84),(.77,1.75),(.69,1.65),(.61,1.55),(.53,1.45),(.46,1.38)]
    for i,(x,y) in enumerate(N):
        b='head' if i==0 else 'neck' if i<5 else 'chest'
        for s in (-1,1): add('mn%d%d'%(i,s),rope([(x+.01,y-.05,.0),(x-.02,y+.005,.05*s),(x-.045,y-.13,.115*s),(x-.05,y-.27-.02*(i%2),.135*s)],[.03,.052,.045,.003],8,9,flat=.45),mane,b,radial())
    add('forel',rope([(.97,1.9,0),(1.03,1.92,.0),(1.1,1.86,.012),(1.15,1.76,.02)],[.03,.035,.026,.002],8,flat=.6),mane,'head',radial())
    tw=chain(1,('tail2',.85),('tail1',1.05)); 
    for i,(dz,dx,l) in enumerate(((0,0,0),(-.045,.03,.1),(.045,.02,.06),(-.02,-.035,.14),(.025,-.03,.02))): add('tl%d'%i,rope([(-.74,1.27,dz*.3),(-.86+dx*.5,1.23,dz*.6),(-.95+dx,1.0,dz),(-.96+dx,.7,dz*1.3),(-.92+dx,.42+l,dz)],[.03,.05,.062,.05,.003],9,12,flat=.75),mane,tw,radial())
    drape(R,-.66,.3,.62,.02,cloth,bw,ragged=ragged,trim=trim,hips=((-.55,.325),))
    drape(R,.34,.66,.74,.02,cloth,'chest','peytral',9,ragged=ragged,trim=trim,hips=((.46,.285),))
    add('saddle',[[(x,1.355+.05*(abs(t)<.99)*1+h*(1-abs(t))**.7-.17*abs(t)**2.2,.235*t) for t in np.linspace(-1,1,13)] for x,h in ((-.36,.0),(-.35,.12),(-.28,.09),(-.14,.02),(.0,.015),(.12,.05),(.17,.1),(.18,.0))],'leather',bw,facing(0,1,0)); hoop((-.1,1.09,0),(1,0,0),.31,.014,'leather',bw,'girth',.93)
    for c,n,r in (((1.24,1.555,0),(.72,-.7,0),.083),((1.04,1.78,0),(.85,-.5,0),.135)): hoop(c,n,r,.01,'leather','head','br%.1f'%r,.74)
    for s in (-1,1): add('rein%d'%s,rope([(1.24,1.52,.06*s),(1.0,1.45,.13*s),(.6,1.5,.15*s),(.32,1.62,.05*s)],[.007]*4,5,12),'leather',lambda p:(lambda h,t:np.stack([h*(i==B['head'])+(1-h)*t*(i==B['neck'])+(1-h)*(1-t)*(i==B['chest']) for i in range(NB)],1))(ss(.85,1.15,p[:,0]),ss(.4,.7,p[:,0])),radial(),dens=.5)
    if armour: add('chamf',[[np.array([1.005,1.905,0])+np.array([.73,-.68,0])*d+np.array([.66,.7,0])*(.018+.03*(1-abs(t))-.055*t*t)+np.array([0,0,w*t]) for t in np.linspace(-1,1,9)] for d,w in ((-.02,.03),(.0,.06),(.1,.09),(.17,.07),(.28,.06),(.4,.055),(.43,.03))],armour,'head',facing(.7,.7,0),riv='edge')
def shorten(k,H=(1.0,1.8,0),d=(.66,-.75,0)):
    """the head, from the eyes to the nose, k times its length; the bridle and the reins follow"""
    H=np.array(H,float); d=np.array(d); d=d/np.linalg.norm(d)
    for p in common.parts:
        t=(p['P']-H)@d; far=np.maximum(0,t-.05)*(p['P'][...,0]>.97); p['P']=p['P']-far[...,None]*(1-k)*d
def horse(): horse_('coat:#7d4a28','hair:#2c1a10','cloth','eye:#2a1a10'); shorten(.76)
def darkhorse(): horse_('coat:#1d1b1f','hair:#0e0d10','rag','glow:#8dff6a','steel:#55504f',ragged=.08); shorten(.76); CFG['points']=.3
def paws(coat,x,z,b,name,claw='bone:#4a4038',k=1.):
    add('paw'+name,rope([(x-.05,.055,z),(x+.0,.06,z),(x+.07,.05,z),(x+.115,.035,z)],[.045*k,.062*k,.062*k,.03*k],12,8,flat=1.05),coat,b,radial())
    for i in range(3): add('cw%s%d'%(name,i),rope([(x+.085,.05,z+(i-1)*.036),(x+.135,.04,z+(i-1)*.04),(x+.165,.004,z+(i-1)*.042)],[.013,.012,.001],6),claw,b,radial(),dens=.7)
def legs4(coat,hy,k=1.,front=True,fx=.36,hx=-.42,low=None):
    low=low or coat
    for s,L in ((-1,'L'),(1,'R')):
        z=.17*s
        if front:
            add('fore'+L,rope([(fx-.02,hy+.12,.15*s),(fx,hy-.06,z),(fx+.0,hy-.26,z),(fx+.03,.42,z),(fx+.04,.36,z)],[.1*k,.13*k,.095*k,.062*k,.055*k],14,14),coat,lambda p,L=L:(lambda c,e:np.stack([c*(i==B['chest'])+(1-c)*e*(i==B['fu'+L])+(1-c)*(1-e)*(i==B['fl'+L]) for i in range(NB)],1))(ss(hy-.1,hy+.1,p[:,1])*.7,ss(.36,.47,p[:,1])),radial())
            add('shin'+L,rope([(fx+.03,.44,z),(fx+.04,.38,z),(fx+.03,.2,z),(fx+.04,.07,z)],[.05*k,.06*k,.046*k,.05*k],12,10),low,'fl'+L,radial()); paws(low,fx+.06,z,'fl'+L,'f'+L)
        add('haunch'+L,rope([(hx-.0,hy+.1,.12*s),(hx+.02,hy-.05,.16*s),(hx+.1,hy-.24,z),(hx+.09,hy-.34,z),(hx-.05,.42,z),(hx-.16,.34,z)],[.1*k,.17*k,.13*k,.1*k,.066*k,.046*k],16,18),coat,lambda p,L=L:(lambda c,e:np.stack([c*(i==B['body'])+(1-c)*e*(i==B['hu'+L])+(1-c)*(1-e)*(i==B['hl'+L]) for i in range(NB)],1))(ss(hy-.1,hy+.12,p[:,1])*.75,ss(hy-.4,hy-.24,p[:,1])),radial())
        add('shank'+L,rope([(hx-.14,.38,z),(hx-.175,.34,z),(hx-.14,.2,z),(hx-.1,.07,z)],[.04*k,.054*k,.042*k,.048*k],12,10),low,'hf'+L,radial()); paws(low,hx-.09,z,'hf'+L,'h'+L)
def joints4(hy,fx=.36,hx=-.42,**k):
    J4={}
    for L,s in (('L',-1),('R',1)): J4.update({'fu'+L:(fx,hy-.02,.16*s),'fl'+L:(fx+.035,.41,.17*s),'hu'+L:(hx,hy,.16*s),'hl'+L:(hx+.1,hy-.32,.17*s),'hf'+L:(hx-.165,.35,.17*s)})
    J4.update(k); return J4
def wolf():
    f='fur:#6d6863'; d='fur:#3f3b3c'; start(joints4(.86,.36,-.42,body=(-.1,.9,0),chest=(.25,.92,0),neck=(.42,1.0,0),head=(.72,1.22,0),tail1=(-.6,1.0,0),tail2=(-.86,.86,0),seat=(-.06,1.29,0)))
    R=[(-.66,.92,.03,.03,.03),(-.62,.93,.12,.12,.11),(-.46,.92,.19,.2,.19),(-.2,.9,.2,.2,.2),(.08,.9,.22,.25,.215),(.3,.92,.25,.28,.22),(.46,.95,.2,.23,.17),(.54,.95,.06,.08,.06)]
    bw=chain(0,('body',-.12),('chest',.22)); add('barrel',barrel(R),f,bw,radial(),kind='kilt'); legs4(f,.86,1.,low='fur:#565152')
    nw=lambda p:(lambda t,h:np.stack([(1-t)*(i==B['chest'])+t*(1-h)*(i==B['neck'])+t*h*(i==B['head']) for i in range(NB)],1))(ss(.3,.52,p[:,0]),ss(.6,.74,p[:,0]))
    add('neck',rope([(.3,.96,0),(.46,1.06,0),(.6,1.16,0),(.72,1.22,0)],[.25,.225,.18,.13],18,12,flat=.85),f,nw,radial())
    rg=np.random.default_rng(5)
    for r in range(4):   # the ruff: rows of long tufts
        t=r/3; c=np.array([.62-.3*t,1.17-.2*t,0]); n=np.array([.83,.55,0]); u=np.array([-.55,.83,0]); rad=.15+.07*t
        for i in range(11): a=i*2*np.pi/11+r*.28; q=u*np.cos(a)*1.05+np.array([0,0,1.])*np.sin(a)*.92; l=.19+.07*rg.random(); add('rf%d_%d'%(r,i),rope([c+q*rad*.8,c+q*(rad+.055)-n*.07,c+q*(rad+.05)-n*l],[.045,.06,.003],7,6,flat=.5),d if (i in(0,1,10) or r==3) else f,nw,radial(),dens=.75)
    h=np.array([.78,1.25,0]); add('head',rope([h+[-.12,.0,0],h+[-.05,.03,0],h+[.04,.035,0],h+[.12,-.01,0],h+[.2,-.035,0],h+[.3,-.05,0],h+[.345,-.055,0]],[.09,.13,.128,.085,.064,.054,.03],16,16,flat=.86),f,'head',radial(),dens=1.4)
    add('jaw',rope([h+[-.02,-.08,0],h+[.08,-.105,0],h+[.2,-.125,0],h+[.29,-.13,0]],[.05,.055,.038,.02],12,9,flat=.95),d,'head',radial()); eyeball(h+[.345,-.035,0],.026,'iron:#17120f',name='nose')
    for s in (-1,1):
        eyeball(h+[.105,.045,.072*s],.017,'glow:#ffb02a',name='ey%d'%s); add('br%d'%s,rope([h+[.03,.08,.07*s],h+[.09,.08,.075*s],h+[.14,.045,.05*s]],[.012,.02,.006],7),d,'head',radial())
        add('ear%d'%s,rope([h+[-.06,.1,.075*s],h+[-.08,.19,.105*s],h+[-.075,.27,.11*s]],[.045,.04,.003],8,flat=.5),f,'head',radial())
        for x,l in ((.29,.05),(.22,.028),(.16,.024)): add('tu%d%.2f'%(s,x),tube(h+[x,-.075,.036*s+.01*s*(x<.25)],h+[x+.005,-.075-l,.036*s+.01*s*(x<.25)],.011,.001,6,rows=3),'bone','head',radial(),dens=.7)
        add('tl%d'%s,tube(h+[.26,-.115,.028*s],h+[.262,-.07,.03*s],.01,.001,6,rows=3),'bone','head',radial(),dens=.7)
    add('tail',rope([(-.6,1.0,0),(-.72,.98,0),(-.88,.86,0),(-1.02,.7,0),(-1.1,.55,0)],[.05,.075,.1,.08,.004],12,16),f,chain(0,('tail2',-.92),('tail1',-.75)),radial(),kind='kilt'); add('tailt',rope([(-.98,.74,0),(-1.06,.62,0),(-1.13,.48,0)],[.05,.07,.003],10,8),d,'tail2',radial())
    drape(R,-.36,.14,.62,.025,'rag',bw,ragged=.06,n=11,hips=((-.38,.315),)); add('saddle',[[(x,1.115+h*(1-abs(t))**.7-.13*abs(t)**2.2,.2*t) for t in np.linspace(-1,1,13)] for x,h in ((-.3,.02),(-.29,.11),(-.2,.06),(-.05,.03),(.06,.06),(.1,.11),(.11,.02))],'leather',bw,facing(0,1,0)); hoop((-.08,.9,0),(1,0,0),.245,.014,'leather',bw,'girth',.92)
    add('collar',rope([(.36,1.27,0),(.36,1.2,.2),(.42,.98,.25),(.52,.82,.12),(.54,.78,0),(.52,.82,-.12),(.42,.98,-.25),(.36,1.2,-.2),(.36,1.27,0)],[.02]*9,7,26),'leather','neck',radial())
def wing(s,mat,cov,span=1.95,chord=.62,y=1.3,x0=.18):
    """one wing, spread sideways: an arm, long flight feathers, and two rows of coverts over them"""
    L='L' if s<0 else 'R'; w1,w2='w%s1'%L,'w%s2'%L; zr=.18; zk=J[w2][2]*s
    def W_(z): 
        W=np.zeros((len(z),NB)); t=ss(zk-.1,zk+.1,z*s); W[:,B[w1]]=1-t; W[:,B[w2]]=t; return W
    def arm(z): u=(z-zr)/(span-zr); return np.array([x0+.16*np.sin(min(u,1)*2.4)-.1*u*u,y+.05*np.sin(u*3),z*s])
    add('arm'+L,rope([arm(z) for z in (zr-.06,.45,zk,1.3,span*.86)],[.085,.07,.055,.04,.012],10,18,flat=.8),cov,lambda p:W_(p[:,2]),radial())
    def feather(nm,z,l,sweep,w,dy,m,up=0):
        o=arm(z)+np.array([0,dy,0]); d=np.array([-np.cos(sweep),-.03,s*np.sin(sweep)]); v=np.array([np.sin(sweep)*1.,0,s*np.cos(sweep)]); G=[]
        for t in np.linspace(0,1,6): ww=w*np.interp(t,[0,.15,.6,.88,1],[.45,.8,1,.72,.08]); G.append([o+d*l*t+v*ww*e+np.array([0,.012*(1-e*e)-.05*t*t*l+up*t,0]) for e in (-1,-.4,.4,1)])
        b=np.zeros(NB); k=ss(zk-.12,zk+.12,z); b[B[w1]]=1-k; b[B[w2]]=k; add(nm+L,G,m,lambda p:np.tile(b,(len(p),1)),facing(0,1,0),dens=.62)
    n=17
    for i in range(n): u=i/(n-1); z=zr+.06+(span-zr-.08)*u; feather('p%d'%i,z,chord*(.86+.62*ss(.45,.85,u)-.1*ss(.9,1,u)),.02+1.15*ss(.4,1,u)**1.2,.075,-.012-.003*(i%2),mat)
    for i in range(14): u=i/13; z=zr+.03+(span-zr-.22)*u; feather('c%d'%i,z,chord*.56*(1-.25*u),.02+1.0*ss(.4,1,u)**1.2,.08,.016+.002*(i%2),cov)
    for i in range(12): u=i/11; z=zr+.02+(span-zr-.4)*u; feather('d%d'%i,z,chord*.3*(1-.2*u),.02+.9*ss(.4,1,u)**1.2,.08,.036+.002*(i%2),cov)
def beak(h,mat,k=1.):
    P=[h+np.array([.1,.0,0])*k,h+np.array([.17,.005,0])*k,h+np.array([.245,-.02,0])*k,h+np.array([.285,-.075,0])*k,h+np.array([.28,-.13,0])*k]; add('beak',rope(P,[.06*k,.056*k,.043*k,.024*k,.002],12,14,flat=.72),mat,'head',radial(),dens=1.4)
    add('beakl',rope([h+np.array([.09,-.055,0])*k,h+np.array([.17,-.07,0])*k,h+np.array([.225,-.085,0])*k],[.036*k,.03*k,.004],10,8,flat=.8),mat,'head',radial())
def talon(z,x,b,name,skin,k=1.,y=.0,back=True):
    for i in range(3): f=(i-1)*.42; d=np.array([np.cos(f),0,np.sin(f)]); o=np.array([x,.06+y,z]); add('tn%s%d'%(name,i),rope([o,o+d*.09*k+[0,.01,0],o+d*.16*k+[0,-.02,0]],[.03*k,.027*k,.02*k],7),skin,b,radial(),dens=.8); add('tc%s%d'%(name,i),rope([o+d*.15*k+[0,-.01,0],o+d*.2*k+[0,.0,0],o+d*.24*k+[0,-.055,0]],[.02*k,.017*k,.001],6),'iron:#241f1c',b,radial(),dens=.8)
    if back: o=np.array([x,.06+y,z]); add('tb'+name,rope([o,o+[-.07*k,.0,0],o+[-.12*k,-.05,0]],[.026*k,.02*k,.001],6),'iron:#241f1c',b,radial(),dens=.8)
def fly_joints(**k):
    j=dict(wL1=(.18,1.3,-.2),wR1=(.18,1.3,.2),wL2=(.3,1.34,-.92),wR2=(.3,1.34,.92)); j.update(k); return j
def saddle(y,x,R,bw,wd=.2): add('saddle',[[(x+a,y+h*(1-abs(t))**.7-.13*abs(t)**2.2,wd*t) for t in np.linspace(-1,1,13)] for a,h in ((-.24,.02),(-.23,.1),(-.14,.05),(.0,.02),(.12,.05),(.16,.1),(.17,.02))],'leather',bw,facing(0,1,0))
def gryphon_beast():
    lion='coat:#b07a3c'; fe='feather:#8a5c30'; pl='plumage:#d9c39a'; cov='plumage:#a06c38'; CC='feather:#a8743e'
    start(fly_joints(**joints4(1.0,.38,-.46,body=(-.1,1.05,0),chest=(.25,1.08,0),neck=(.46,1.2,0),head=(.76,1.56,0),tail1=(-.68,1.14,0),tail2=(-1.05,.95,0),seat=(-.1,1.42,0)))); CFG['tip']='#3a2616'; CFG['points']=0
    R=[(-.72,1.06,.03,.03,.03),(-.68,1.07,.13,.13,.12),(-.5,1.05,.2,.22,.2),(-.2,1.03,.2,.22,.2),(.1,1.04,.23,.27,.22),(.32,1.08,.27,.3,.23),(.48,1.12,.22,.25,.18),(.58,1.12,.06,.08,.06)]
    bw=chain(0,('body',-.12),('chest',.22)); add('barrel',barrel(R),lion,bw,radial()); legs4(lion,1.0,front=False,hx=-.46)
    nw=lambda p:(lambda t,h:np.stack([(1-t)*(i==B['chest'])+t*(1-h)*(i==B['neck'])+t*h*(i==B['head']) for i in range(NB)],1))(ss(.3,.55,p[:,0]),ss(1.42,1.56,p[:,1]))
    add('neckf',rope([(.1,1.06,0),(.3,1.12,0),(.5,1.22,0),(.64,1.4,0),(.72,1.55,0),(.74,1.64,0)],[.24,.285,.25,.185,.14,.09],20,20,flat=.86)[::-1],pl,nw,radial())
    h=np.array([.78,1.62,0]); add('head',rope([h+[-.12,.02,0],h+[-.05,.04,0],h+[.03,.03,0],h+[.11,.0,0],h+[.15,-.01,0]],[.07,.118,.115,.08,.05],16,14,flat=.88),'plumage:#eadcb8','head',radial()); beak(h,'bone:#e0a02c')
    for s in (-1,1):
        eyeball(h+[.075,.03,.075*s],.02,'glow:#ffb52e',name='ey%d'%s); add('brw%d'%s,rope([h+[.0,.075,.07*s],h+[.07,.07,.09*s],h+[.13,.03,.06*s]],[.01,.022,.006],7),'plumage:#c79f62','head',radial())
        add('ear%d'%s,rope([h+[-.04,.1,.06*s],h+[-.1,.19,.09*s],h+[-.17,.25,.1*s]],[.03,.034,.002],8,flat=.5),CC,'head',radial())
        L='L' if s<0 else 'R'; z=.17*s; add('fore'+L,rope([(.36,1.14,.15*s),(.38,.96,z),(.39,.78,z),(.41,.6,z)],[.1,.13,.1,.05],14,12)[::-1],pl,lambda p,L=L:(lambda c:np.stack([c*(i==B['chest'])+(1-c)*(i==B['fu'+L]) for i in range(NB)],1))(ss(.9,1.1,p[:,1])*.7),radial()); J['fl'+L]=(.41,.55,z)
        add('tars'+L,rope([(.41,.66,z),(.415,.5,z),(.41,.25,z),(.42,.08,z)],[.04,.042,.034,.036],10,10),'bone:#d89a2c','fl'+L,radial()); talon(z,.43,'fl'+L,'f'+L,'bone:#d89a2c')
        wing(s,fe,CC)
    add('tail',rope([(-.68,1.14,0),(-.85,1.14,0),(-1.05,.98,0),(-1.2,.86,0),(-1.36,.9,0)],[.045,.036,.03,.028,.024],9,18),lion,chain(0,('tail2',-1.12),('tail1',-.92)),radial()); add('tuft',rope([(-1.32,.89,0),(-1.42,.93,0),(-1.56,1.0,0)],[.03,.075,.003],10,8),'fur:#6b4322','tail2',radial())
    drape(R,-.4,.06,.74,.022,'cloth',bw,n=10,hips=((-.44,.33),)); saddle(1.255,-.1,R,bw); hoop((-.02,1.04,0),(1,0,0),.262,.014,'leather',bw,'girth',.9)
def vulture_beast():
    fe='feather:#3d3230'; cov='feather:#5a4a42'; pl='plumage:#4a3d38'; CFGt='#16110f'
    start(fly_joints(**joints4(1.0,.38,-.3,body=(-.1,1.05,0),chest=(.2,1.1,0),neck=(.46,1.2,0),head=(.9,1.5,0),tail1=(-.6,1.08,0),tail2=(-.85,1.05,0),seat=(-.08,1.42,0)))); CFG['tip']=CFGt; CFG['points']=0
    R=[(-.7,1.06,.02,.02,.02),(-.62,1.07,.1,.1,.13),(-.4,1.05,.18,.2,.2),(-.1,1.03,.22,.26,.235),(.15,1.04,.25,.3,.245),(.36,1.1,.23,.28,.2),(.5,1.16,.16,.18,.14),(.56,1.17,.04,.05,.04)]
    bw=chain(0,('body',-.12),('chest',.22)); add('barrel',barrel(R)[::-1],pl,bw,radial())
    nw=lambda p:(lambda t,h:np.stack([(1-t)*(i==B['chest'])+t*(1-h)*(i==B['neck'])+t*h*(i==B['head']) for i in range(NB)],1))(ss(.36,.56,p[:,0]),ss(.78,.9,p[:,0]))
    add('neck',rope([(.38,1.18,0),(.54,1.24,0),(.66,1.28,0),(.74,1.38,0),(.84,1.49,0),(.9,1.52,0)],[.12,.09,.066,.06,.062,.06],14,20),'skin:#a8685a',nw,radial(),kind='arm')
    rg=np.random.default_rng(2)
    for r in range(2):   # the ruff
        for i in range(16): a=i*2*np.pi/16+r*.2; n=np.array([.85,.45,0]); u=np.array([-.45,.85,0]); q=u*np.cos(a)+np.array([0,0,1.])*np.sin(a); c=np.array([.52-.04*r,1.235-.02*r,0]); add('rf%d_%d'%(r,i),rope([c+q*.07,c+q*(.16+.03*r)+n*.02,c+q*(.24+.03*rg.random()+.03*r)-n*.09],[.022,.05,.003],7,6,flat=.45),'feather:#b9a78e' if r==0 else 'feather:#8f7d68','neck',radial(),dens=.75)
    h=np.array([.94,1.55,0]); add('head',rope([h+[-.11,-.02,0],h+[-.05,.02,0],h+[.03,.02,0],h+[.1,-.005,0],h+[.14,-.01,0]],[.055,.092,.092,.066,.045],14,14,flat=.86),'skin:#b0604f','head',radial(),kind='arm'); beak(h+[-.02,.0,0],'bone:#c9b27a',1.05)
    for s in (-1,1):
        L='L' if s<0 else 'R'; eyeball(h+[.055,.025,.068*s],.017,'glow:#ff7a2a',name='ey%d'%s); add('brw%d'%s,rope([h+[-.02,.06,.055*s],h+[.05,.055,.075*s],h+[.1,.02,.055*s]],[.008,.017,.005],7),'skin:#7c4438','head',radial(),kind='arm'); wing(s,fe,cov,2.05,.66)
        z=.16*s; hx=-.12; J['hu'+L]=(hx,.98,z); J['hl'+L]=(hx+.08,.68,z); J['hf'+L]=(hx-.03,.42,z)
        add('thigh'+L,rope([(hx-.02,1.08,.12*s),(hx,.94,z),(hx+.05,.78,z),(hx+.07,.64,z)],[.1,.135,.1,.04],14,12)[::-1],pl,lambda p,L=L:(lambda c:np.stack([c*(i==B['body'])+(1-c)*(i==B['hu'+L]) for i in range(NB)],1))(ss(.9,1.05,p[:,1])*.7),radial())
        add('shk'+L,rope([(hx+.08,.7,z),(hx+.02,.55,z),(hx-.03,.42,z)],[.036,.034,.034],9),'bone:#8a7a5c','hl'+L,radial()); add('tars'+L,rope([(hx-.03,.44,z),(hx,.25,z),(hx+.03,.08,z)],[.036,.03,.034],9),'bone:#8a7a5c','hf'+L,radial()); talon(z,hx+.04,'hf'+L,'h'+L,'bone:#8a7a5c',1.1)
    for i in range(7): f=(i-3)*.16; o=np.array([-.58,1.08,.03*(i-3)]); d=np.array([-np.cos(f),-.06,np.sin(f)]); v=np.array([np.sin(f),0,np.cos(f)]); add('tf%d'%i,[[o+d*.62*t+v*.07*np.interp(t,[0,.2,.75,1],[.4,.8,1,.1])*e+np.array([0,.012*(1-e*e)-.004*abs(i-3)+.003*(i%2),0]) for e in (-1,-.4,.4,1)] for t in np.linspace(0,1,7)],fe,chain(0,('tail2',-.95),('tail1',-.7)),facing(0,1,0),dens=.7)
    drape(R,-.4,.1,.76,.022,'rag',bw,n=10,ragged=.06,hips=((-.12,.30),)); saddle(1.25,-.08,R,bw); hoop((-.0,1.03,0),(1,0,0),.262,.014,'leather',bw,'girth',.94)
# ---- siege engines: bones body (frame), chest -> wheel in front, neck -> wheel behind, head -> the arm, tail1 -> its load ----
FR,W1,W2,ARM,LOAD='body','chest','neck','head','tail1'
def beam(a,b,w,h,mat,bone_=FR,name=None):
    a,b=np.array(a,float),np.array(b,float); d=b-a; l=np.linalg.norm(d); d/=l; u=np.array([0,1.,0]) if abs(d[1])<.9 else np.array([1.,0,0]); v=np.cross(d,u); v/=np.linalg.norm(v); u=np.cross(v,d); q=[(-1,-.8),(-.8,-1),(.8,-1),(1,-.8),(1,.8),(.8,1),(-.8,1),(-1,.8),(-1,-.8)]; R=[]
    for t,k in ((0,.02),(0,.9),(.015,1),(.25,1.),(.5,1),(.75,1.),(.985,1),(1,.9),(1,.02)): R.append([a+d*l*t+(v*x*w+u*y*h)*k for x,y in q])
    add(name or 'beam%d'%len(parts),R,mat,bone_,radial())
def wheel(x,z,r,b,wood,iron,solid=False,th=.045):
    a=np.linspace(0,2*np.pi,25); c=np.array([x,r,z]); P=lambda r_,h:np.stack([c[0]+np.cos(a)*r_,c[1]+np.sin(a)*r_,np.full_like(a,c[2]+h)],1); n='w%.1f%.1f'%(x,z)
    add('rim'+n,[P(r*.8,-th),P(r*.97,-th),P(r*.97,th),P(r*.8,th),P(r*.8,-th)],wood,b,lambda p,Q:np.concatenate([(p-c)[:len(p)//5*0]]+[p-c]) if 0 else radial()(p,Q) if 0 else (p-c)*np.array([0,0,1])+.001*(p-c),kind=None); add('tyre'+n,[P(r*.965,-th*1.05),P(r,-th*1.0),P(r,th*1.0),P(r*.965,th*1.05)],iron,b,lambda p,Q:(p-c)*np.array([1,1,0]),riv='rimx')
    if solid:
        for s in (-1,1): add('disc%s%d'%(n,s),[P(r*k,s*th*.6) for k in (.9,.5,.02)],wood,b,facing(0,0,s))
    else:
        for i in range(8): t=i*np.pi/4; d=np.array([np.cos(t),np.sin(t),0]); beam(c+d*.05,c+d*r*.84,.022,.022,wood,b)
    add('hub'+n,[P(q,h) for q,h in ((.002,-th*1.9),(.06,-th*1.8),(.085,-th),(.085,th),(.06,th*1.8),(.002,th*1.9))],iron,b,lambda p,Q:p-c)
def rock(c,r,mat,b,seed=1,name='rock'):
    nv,nu=14,20; G=[]
    for f in np.linspace(-1.55,1.55,nv): a=np.linspace(0,2*np.pi,nu+1); G.append(np.stack([np.cos(a)*np.cos(f),np.full_like(a,np.sin(f)),np.sin(a)*np.cos(f)],1))
    G=np.array(G); G=G*(r*(.78+.42*fbm(G+seed*3.1,1.7,2)))[...,None]; add(name,G+np.array(c),mat,b,away(c))
def cart(wood,iron,solid=False,wl=.36):
    start(dict(body=(0,.4,0),chest=(.55,wl,0),neck=(-.55,wl,0),head=(.12,1.12,0),tail1=(-.86,.98,0)))
    for z in (-.36,.36): beam((-.86,.56,z),(.9,.56,z),.055,.075,wood)
    for x in (-.8,-.2,.35,.84): beam((x,.58,-.42),(x,.58,.42),.05,.05,wood)
    for x,b in ((.55,W1),(-.55,W2)):
        beam((x,wl,-.5),(x,wl,.5),.032,.032,wood,b); [wheel(x,z,wl,b,wood,iron,solid) for z in (-.5,.5)]
    for z in (-.36,.36): beam((-.28,.6,z),(.12,1.2,z),.05,.05,wood); beam((.5,.6,z),(.12,1.2,z),.05,.05,wood); beam((.12,.6,z),(.12,1.24,z),.045,.045,wood); hoop((.12,1.12,z),(0,0,1),.05,.02,iron,FR,'ax%.1f'%z)
    beam((.12,1.12,-.44),(.12,1.12,.44),.036,.036,iron if iron!='x' else wood); beam((-.62,.7,-.42),(-.62,.7,.42),.045,.045,wood); add('winch',loft([(0,-.2,0,.05,.05),(0,-.2,0,.065,.065),(0,.2,0,.065,.065),(0,.2,0,.05,.05)],12)@np.array([[1,0,0],[0,0,1],[0,1,0.]])+np.array([-.62,.7,0]),'cloth:#a08a5c',FR,radial(),kind='grip')
def catapult():
    w='beam:#8a6038'; cart(w,'iron'); beam((.42,1.02,0),(-.9,1.0,0),.05,.055,w,ARM); beam((.0,1.17,0),(-.35,1.16,0),.055,.02,'iron',ARM)
    add('cup',loft([(0,-.06,0,.02,.02),(0,-.05,0,.12,.12),(0,.02,0,.17,.17),(0,.05,0,.18,.18),(0,.05,0,.165,.165),(0,-.02,0,.1,.1),(0,-.035,0,.01,.01)],18)+np.array([-.86,1.08,0]),'iron',ARM,radial()); rock((-.86,1.19,0),.15,'boulder',LOAD); add('cw',box((.4,.93,0),(.11,.13,.14)),'iron',ARM,radial(),riv='edge')
    beam((.12,1.28,-.4),(.12,1.28,.4),.06,.05,w)
    for z in (-1,1): add('mant%d'%z,[[(x,y+.0,z*(.43+.01*np.sin(x*30)*(1-(y-.42)/.45))) for x in np.linspace(-.34,.4,11)] for y in (.9,.75,.6,.42)],'cloth',FR,facing(0,0,z),kind='skirt')
    beam((-.8,.6,.3),(-.8,1.75,.3),.018,.018,w); add('flag',[[(-.8-u*.5,1.72-v*.3-.05*u,.3+.05*np.sin(u*6)) for u in np.linspace(0,1,9)] for v in (0,.5,1)],'cloth',FR,facing(0,0,1),kind='skirt')
def boulder():
    w='beam:#6a4526'; cart(w,'iron:#5a5048',True,.38); beam((.45,1.0,0),(-.9,1.0,0),.07,.07,w,ARM)
    add('sling',loft([(0,-.05,0,.02,.02),(0,-.045,0,.13,.13),(0,.04,0,.2,.2),(0,.045,0,.185,.185),(0,-.02,0,.11,.11),(0,-.03,0,.01,.01)],16)+np.array([-.86,1.08,0]),'hide',ARM,radial()); rock((-.86,1.22,0),.2,'boulder:#6e665c',LOAD,3)
    rock((.44,.9,0),.17,'boulder:#5c564e',ARM,5,'cw')
    for z in (-.36,.36):
        for i,x in enumerate((.95,.9)): add('tsk%.1f%d'%(z,i),rope([(x-.1,.56+.1*i,z),(x+.16,.6+.1*i,z*1.12),(x+.36,.8+.12*i,z*1.05)],[.05,.04,.003],9),'bone',FR,radial())
        add('wrap%.1f'%z,box((.12,.86,z),(.075,.05,.075)),'cloth:#a08a5c',FR,radial(),kind='grip')
    beam((.12,1.3,-.46),(.12,1.3,.46),.06,.06,w); drapes('rag'); n=len(parts); CFG['head2']=np.array([.98,.72,0]); headskull((.98,.72,0),'bone',1.5)
    for s in (-1,1): add('spk%d'%s,tube((.12,1.3,.42*s),(.12,1.42,.66*s),.045,.002,8,rows=4),'iron',FR,radial())
def drapes(mat):
    for z in (-1,1): add('mant%d'%z,[[(x,y+(.05*np.sin(x*40) if y<.45 else 0),z*(.43+.012*np.sin(x*25)*(1-(y-.42)/.45))) for x in np.linspace(-.4,.4,13)] for y in (.94,.75,.6,.4)],mat,FR,facing(0,0,z),kind='panel')
def headskull(c,mat,k=1.,eye=None):
    h0=CFG['head']; n=len(parts); skull(mat,eye,at=(0,0,0)); c=np.array(c,float)
    for p in parts[n:]:
        p['P']=p['P']*k+c; W=np.zeros((p['W'].shape[0],NB)); W[:,B[FR]]=1; p['W']=W; p['out']=away(c) if p['name']=='skull' else radial(); p['kind']='body' if p['name']!='skull' else 'skull'
    CFG['head']=c; CFG['skullk']=k
def bonecart():
    w='beam:#463a46'; cart(w,'iron:#4d4a50',False,.37); beam((.42,1.02,0),(-.9,1.0,0),.045,.05,'bone',ARM)
    add('cup',loft([(0,-.06,0,.02,.02),(0,-.05,0,.12,.12),(0,.05,0,.19,.19),(0,.05,0,.17,.17),(0,-.02,0,.1,.1),(0,-.035,0,.01,.01)],16)+np.array([-.86,1.08,0]),'iron:#4d4a50',ARM,radial()); rock((-.86,1.2,0),.16,'glow:#8dff6a',LOAD,2); rock((.42,.9,0),.15,'boulder:#4c4852',ARM,5,'cw')
    for i in range(5):
        x=-.7+.33*i
        for s in (-1,1): add('rb%d%d'%(i,s),rope([(x,.62,.38*s),(x+.02,.85,.56*s),(x+.04,1.1,.52*s),(x+.06,1.3-.05*abs(i-2),.3*s)],[.034,.032,.026,.004],8,11,flat=.7),'bone',FR,radial(),kind='body')
    drapes('rag'); headskull((1.0,.74,0),'bone',1.5,'#8dff6a')
    for s in (-1,1): add('hn%d'%s,rope([(.94,.84,.13*s),(1.0,.95,.26*s),(1.12,1.1,.3*s)],[.045,.035,.002],9),'bone',FR,radial())
    for x in (-.8,.86): beam((x,.6,-.34),(x,1.5,-.34),.016,.016,w); rock((x,1.53,-.34),.055,'glow:#8dff6a',FR,4,'lan%.1f'%x)
if __name__=='__main__':
    n=sys.argv[1]; globals()[n]()
    if n in('catapult','boulder','bonecart'): common.NB=NB
    finish(n,PAINT,CFG)
