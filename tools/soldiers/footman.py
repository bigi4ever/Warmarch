# The kingdom's footman: helmet, mail, a surcoat in the army's colour, sword and kite shield.
from common import *
J.update({'hips':(0,.95,0),'chest':(0,1.1,0),'head':(0,1.53,0),
 'uaL':(0,1.42,-.27),'faL':(0,1.13,-.305),'uaR':(0,1.42,.27),'faR':(0,1.13,.305),
 'thL':(0,.93,-.11),'shL':(.01,.52,-.125),'ftL':(-.02,.1,-.13),'thR':(0,.93,.11),'shR':(.01,.52,.125),'ftR':(-.02,.1,.13),
 'sword':(.02,.835,.315),'shield':(.03,.98,-.365)})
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
    add('greave'+L,shell([(-.004,.445,kz,.094,.09),(-.004,.44,kz,.1,.094),(-.016,.34,kz,.092,.082),(-.022,.22,az,.074,.068),(-.02,.14,az,.07,.064),(-.018,.132,az,.064,.06)],-1.75,1.75,13),'steel','sh'+L,radial(),riv='ends')
    q=np.linspace(0,1,6); aa=np.linspace(-1.5,1.5,11); K=[]
    for t in np.linspace(-1,1,7):
        r=np.sqrt(max(0,1-t*t*.86)); K.append(np.stack([.012+np.cos(aa)*r*.1+.012*r,.525+t*.072+0*aa,kz+np.sin(aa)*r*.092],1))
    add('knee'+L,K,'steel',lambda p,L=L:(lambda W:(W.__setitem__((slice(None),B['th'+L]),.5),W.__setitem__((slice(None),B['sh'+L]),.5),W)[2])(np.zeros((len(p),NB))),radial())

# ---- body -------------------------------------------------------------------------------------------------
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
add('belt',ring(.962,.187,.214,.024,.014),'leather','hips',radial(),kind='belt')
add('buckle',box((.192,.962,0),(.012,.034,.036)),'gold','hips',radial())
add('pouch',box((.09,.9,.215),(.05,.055,.03)),'leather','hips',radial())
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

# ---- paint -------------------------------------------------------------------------------------------------
def paint_skin(q,s,t,a,b,A,p,k,n1,n2,n3,grime,low):
    H=np.zeros(a.shape); rough=np.full(a.shape,.8); met=np.zeros(a.shape); mk=np.zeros(a.shape)
    P_=q-hc; X,Y,Z=P_[...,0],P_[...,1],np.abs(P_[...,2]); c=np.ones(a.shape+(3,))*hexc('#c98f6b')*(.9+.2*n1)[...,None]
    G=lambda y0,z0,sy,sz:np.exp(-((Y-y0)/sy)**2-((Z-z0)/sz)**2)*(X>0)
    c=lerp(c,hexc('#b5654a'),np.clip(.6*G(-.03,.045,.022,.022)+.55*G(-.022,0,.014,.016),0,1)); c=lerp(c,hexc('#8c4b3c'),np.clip(G(-.07,0,.009,.024),0,1)*.75)
    br=ss(.45,.7,G(.036,.034,.007,.02)); beard=ss(-.035,-.05,Y)*(X>-.02)*(1-ss(.35,.6,G(-.07,0,.006,.02))); mus=ss(.3,.6,G(-.05,.012,.007,.026)); hr=np.clip(np.maximum(np.maximum(br,beard*.92),mus),0,1)
    hb=noise(q*np.array([1,.25,1.]),420); c=lerp(c,hexc('#5a3a22')*(.55+.9*hb)[...,None],hr); H+=hr*(hb*.002+.0015); c=lerp(c,hexc('#5e3526'),np.clip(G(.012,.036,.011,.02),0,1)*.45); rough=.55+.3*hr; c=c*(1-.3*grime)[...,None]
    return c,H,rough,met,mk
def paint_eye(q,s,t,a,b,A,p,k,n1,n2,n3,grime,low):
    H=np.zeros(a.shape); rough=np.full(a.shape,.8); met=np.zeros(a.shape); mk=np.zeros(a.shape)
    d=q-q.mean((0,1)); r=np.hypot(d[...,1],d[...,2]); c=np.ones(a.shape+(3,))*hexc('#e8e0d6'); ir=(r<.0062)&(d[...,0]>0); c[ir]=hexc('#3a5a78'); c[(r<.003)&(d[...,0]>0)]=.03; rough[:]=.2
    return c,H,rough,met,mk
def paint_shield(q,s,t,a,b,A,p,k,n1,n2,n3,grime,low):
    H=np.zeros(a.shape); rough=np.full(a.shape,.8); met=np.zeros(a.shape); mk=np.zeros(a.shape)
    X=q[...,0]-sc[0]; Y=q[...,1]-sc[1]; gr=noise(q*np.array([1,.08,1.]),120); wear=ss(.62,.72,fbm(q+2,24))*.7
    c=np.ones(a.shape+(3,))*(.78+.16*(gr-.5)+.2*(n1-.5))[...,None]; mk[:]=1; H+=gr*.0009+.0012*(1-wear)
    hw=.235*np.sqrt(np.clip(1-((np.clip((.27-Y)/.68,.32,1)-.32)/.68)**2.1,0,1)); e=np.minimum(hw-np.abs(X),.27-Y)
    gd=np.maximum(ss(.030,.027,np.abs(e-.045)*1.0+.017),gaussian_filter(tower(X,Y-.02,.27),1.2)); gd=gd*(1-wear*.7)
    c=lerp(c,hexc('#d6aa4c')*(.75+.5*n2)[...,None],gd); mk=mk*(1-gd); met=gd*.6; rough=.55+0*n1-.15*gd
    c=lerp(c,hexc('#6b4c30')*(.7+.6*gr)[...,None],wear*.75); mk=mk*(1-wear*.75); 
    ct=ss(.012,.0,np.abs(X*.8+Y*.6-.06+.01*(n2-.5)))*(np.abs(X*.6-Y*.8)<.09); ct=np.maximum(ct,ss(.01,.0,np.abs(X*.95-Y*.3+.09))*(np.abs(Y+.08)<.07)); H-=ct*.003; c=lerp(c,hexc('#4a3423'),ct*.8); mk=mk*(1-ct*.8)
    c=c*(1-.4*grime)[...,None]
    return c,H,rough,met,mk
finish('footman',dict(skin=paint_skin,eye=paint_eye,shield=paint_shield),dict(blade_y=gy,strap=1.02))
