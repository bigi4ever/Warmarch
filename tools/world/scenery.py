# Trees, bushes, rocks, grass, reeds, flowers, graves and road pillars. python tools/world/scenery.py assets/world
from shapes import *
def crown(c,r,n,size,tint2,seed,s=(1,1,1)):
    ball(c,r*.68,GRASS,'#a0a0a0',n=8,s=s,rough=.12,seed=seed,k=2); parts[-1]['dye']=1 # a dark heart, so that the sky does not show through
    R=np.random.default_rng(seed); c=np.array(c,float); s=np.array(s)
    for i in range(n):
        y=1-2*(i+.5)/n; a=i*2.39996; d=np.array([np.cos(a)*np.sqrt(1-y*y),y,np.sin(a)*np.sqrt(1-y*y)]); q=c+d*r*s*(.72+.2*R.random()); g=.72+.28*(y+1)/2+R.random()*.12; leafcard(q,size*(.85+.35*R.random()),d+R.normal(0,.25,3)+[0,.25,0],'#%02x%02x%02x'%tuple(int(min(1,g)*255) for _ in range(3)),rot=R.random()*6,ref=c-np.array([0,r*.35,0]))
def birch(seed):
    R=np.random.default_rng(seed); k=.22*(seed-1.5); rope([(0,-.2,0),(.03,1.4,.02),(k*.5,3.0,.04),(k,4.6,0)],[.2,.13,.1,.035],BONE,'#fff6ea',n=8,m=8,k=1.2)
    for i in range(4): a=i*1.9+seed; y=1.9+i*.55; rope([(k*.3,y,0),(np.cos(a)*.5,y+.45,np.sin(a)*.5),(np.cos(a)*.75,y+.8,np.sin(a)*.75)],[.05,.035,.012],BONE,'#d8cec0',n=5,m=4)
    crown((k*.8,3.9,0),1.05,26,1.25,None,seed,(1,1.65,1)); crown((k*.3+.55,2.75,.25),.6,9,.95,None,seed+5); crown((k*.3-.5,2.95,-.3),.55,8,.95,None,seed+9)
def oak(seed):
    rope([(0,-.25,0),(.04,.5,.02),(-.04,1.5,.03),(.02,2.5,0)],[.46,.29,.24,.17],BARK,'#a07c58',n=9,m=8)
    for i in range(5): a=i*1.2566+seed; rope([(0,-.1,0),(np.cos(a)*.35,.02,np.sin(a)*.35),(np.cos(a)*.62,-.12,np.sin(a)*.62)],[.16,.11,.03],BARK,'#8a6a4a',n=6,m=5)
    for i in range(4): a=i*1.6+seed*.7; rope([(0,1.9,0),(np.cos(a)*.6,2.6,np.sin(a)*.6),(np.cos(a)*1.1,3.2,np.sin(a)*1.1)],[.13,.1,.03],BARK,'#a07c58',n=6,m=5)
    crown((0,3.7,0),1.35,26,1.6,None,seed,(1.05,.85,1.05)); crown((1.05,3.05,.5),.8,11,1.3,None,seed+3); crown((-.95,3.15,-.45),.85,11,1.3,None,seed+4); crown((.05,3.0,-1.0),.7,8,1.2,None,seed+6)
def pine(seed):
    R=np.random.default_rng(seed); rope([(0,-.2,0),(.02,2.4,0),(0,5.6,0)],[.24,.15,.02],BARK,'#8a6242',n=8,m=7)
    for j,(y,r) in enumerate(((1.35,1.55),(2.0,1.4),(2.65,1.2),(3.3,.98),(3.95,.74),(4.6,.5),(5.15,.28))):
        n=max(5,int(r*7)); 
        for i in range(n):
            a=(i+.5*(j%2))/n*TAU+R.random()*.3; d=np.array([np.cos(a),0,np.sin(a)]); s=np.array([-d[2],0,d[0]]); w=.34*r+.14; P=[[np.array([0,y+.42-t*(.62+.1*r)-.1*t*t,0])+d*r*t*(.94+.1*R.random()*(t>0))+s*u*w*(.25+.75*np.sin(min(t*1.25,1)*np.pi/2))-np.array([0,.12*abs(u)*t,0]) for u in (-1,0,1)] for t in (.05,.5,1)]
            g='#%02x%02x%02x'%((int((.62+.36*(j/6)+.1*R.random())*255),)*3); G(P,LEAF,g,uv=[[(u,v) for u in (.1,.5,.9)] for v in (.5,.72,1.02)],out=np.array([0,y-.6,0]),center=2,sway=.5,dye=1)
def dead(seed):
    R=np.random.default_rng(seed); t='#7a6e6c'; l=.25*(-1)**seed; rope([(0,-.25,0),(.05,1.0,.05),(l,2.3,-.05),(l*.6,3.4,.1),(l*1.6,4.5,.15)],[.36,.22,.17,.1,.012],BARK,t,n=8,m=11)
    for i in range(4): a=i*1.7+seed; rope([(0,-.05,0),(np.cos(a)*.4,.05,np.sin(a)*.4),(np.cos(a)*.75,-.12,np.sin(a)*.75)],[.13,.08,.02],BARK,t,n=6,m=5)
    for i in range(7):
        a=i*2.3+seed; y=1.7+i*.36; L=1.25-.11*i; d=np.array([np.cos(a),0,np.sin(a)]); o=np.array([l*.8,y,0]); p=o+d*L*.55+[0,.28,0]; e=o+d*L+[0,.75,0]; rope([o,p,e],[.085-.007*i,.05,.006],BARK,t,n=5,m=5)
        for s in (-1,1): q=np.array([-d[2],0,d[0]])*s; rope([p,p+d*.2+q*.3+[0,.2,0],p+d*.25+q*.5+[0,.5,0]],[.035,.022,.004],BARK,t,n=4,m=3)
def rock(seed,flat=.7):
    R=np.random.default_rng(seed+20); f=np.linspace(np.pi/2,-np.pi/2,9); a=np.linspace(0,TAU,13); Dv=np.array([np.stack([np.cos(a)*np.cos(q),np.full(13,np.sin(q)),np.sin(a)*np.cos(q)],1) for q in f]); cut=R.normal(size=(9,3)); cut/=np.linalg.norm(cut,axis=1,keepdims=True); r=np.min(np.stack([(.62+.3*R.random())/np.maximum(Dv@c,.3) for c in cut]),0); r=np.minimum(r,1.15); P=Dv*r[...,None]*[1,flat,1]; G(P,ROCK,'#ffffff',dye=1,uv=np.stack(np.meshgrid(np.linspace(0,4,13),np.linspace(0,2,9)),-1),out=np.zeros(3),center=1)
def tuft(seed,h=.8,n=9,w=.05,spread=.35):
    R=np.random.default_rng(seed)
    for i in range(n):
        a=R.random()*6.28; d=np.array([np.cos(a),0,np.sin(a)]); s=np.array([-d[2],0,d[0]]); o=d*spread*.35*R.random(); H=h*(.6+.5*R.random()); b=spread*(.5+R.random()); g='#%02x%02x%02x'%((int((.7+.3*R.random())*255),)*3); P=[[o+d*b*t*t+np.array([0,H*(t-.18*t*t),0])+s*w*u*(1-t**1.6) for u in (-1,1)] for t in (1,.6,.25,0)]; G(P,PLASTER,g,out=np.array([0,1.,0]),sway=1.,ao=False,dye=1,move=3); parts[-1]['center']=2; parts[-1]['out']=np.array([0,-1.2,0])
def flower(seed):
    R=np.random.default_rng(seed)
    for i in range(5):
        x,z=R.normal(0,.22,2); h=.3+.25*R.random(); rope([(x,0,z),(x+.02,h*.6,z),(x+.05,h,z)],[.012,.01,.008],PLASTER,'#5a8a34',n=3,m=3); n=6; a=np.linspace(0,TAU,n+1); G([[(x+.05+np.cos(t)*r,h+y,z+np.sin(t)*r) for t in a] for r,y in ((.012,.02),(.07,.045),(.085,.01))],BONE,'#ffffff',dye=1,out=(0,1,0)); ball((x+.05,h+.03,z),.026,BONE,'#f8c838',n=6)
def bush(seed): crown((0,.45,0),.62,16,.85,None,seed,(1.15,.75,1.15))
def grave(seed):
    if seed==0: box((0,.42,0),(.62,.84,.16),STONE,'#d8d4e0',bev=.05,rx=-.08,rz=.05); a=np.linspace(0,np.pi,9); G([[(np.cos(t)*.31,.8+np.sin(t)*.3,s) for t in a] for s in (.07,-.09)],STONE,'#d8d4e0',out=(0,1,0)); [G([[(np.cos(t)*.31*r,.8+np.sin(t)*.3*r,s) for t in a] for r in (1,.01)],STONE,'#d8d4e0',out=(0,0,s)) for s in (.07,-.09)]; box((0,.05,.5),(.7,.12,.95),EARTH,'#8a7c74',bev=.05); skull((.28,.17,.62),.1,ry=.4)
    elif seed==1: box((0,.62,0),(.15,1.25,.13),ROCK,'#c8c4d2',bev=.03,rz=-.08); box((-.04,.88,0),(.62,.15,.13),ROCK,'#c8c4d2',bev=.03,rz=-.08); ball((0,.02,0),.34,ROCK,'#a8a4b0',n=8,s=(1,.4,1),rough=.2)
    else: post((0,-.1,0),(.05,1.15,0),.05,BARK,'#8a7468'); post((-.3,.75,.02),(.36,.86,.02),.04,BARK,'#8a7468'); skull((.03,1.02,.08),.13)
def bones(seed):
    for i in range(4): spike((.1*i-.2,.02,-.15),(.12*i-.24,.05,.3),.028,bend=(0,.3,0))
    skull((-.4,.1,.1),.13,ry=.8); post((.3,.04,-.2),(.6,.04,.2),.03,BONE,'#e8dcc0'); ball((.6,.05,.2),.05,BONE,'#e8dcc0',n=6)
def shroom(seed):
    for x,z,s in ((0,0,1),(.22,.1,.7),(-.16,.16,.55)): lathe((x,0,z),[(.26*s,.03*s),(0,.05*s)],BONE,'#d8d0c0',n=7); lathe((x,.2*s,z),dense([(.17*s,.01),(.13*s,.1*s),(.0,.19*s),(-.02*s,.15*s),(.02*s,.03*s)],.2),BONE,'#ffffff',n=10,dye=1,glow=.55)
def pillar(seed):
    h=3.0; box((0,.22,0),(1.4,.46,1.4),STONE,BS,bev=.06); lathe((0,.44,0),dense([(h,.42),(h*.5,.47),(0,.52)],.3),STONE,BS,n=14); 
    for y in (.52,h+.36): lathe((0,y,0),[(.12,.48),(.06,.58),(-.06,.58),(-.12,.5)],BONE,BS,n=14)
    box((0,h+.62,0),(1.22,.32,1.22),STONE,BS,bev=.05); box((0,h+.86,0),(.9,.2,.9),STONE,BS,bev=.05,ry=.05)
    for i in range(5): a=i*1.25; ball((np.cos(a)*.85,.08,np.sin(a)*.85),.17,ROCK,BS,n=8,rough=.25,seed=i,k=2)
BS='#d0ccda'
def stub(seed): box((0,.22,0),(1.4,.46,1.4),STONE,BS,bev=.06); lathe((0,.44,0),dense([(1.25,.44),(0,.52)],.3),STONE,BS,n=14,top=1); lathe((0,1.69,0),[(0,.44),(.12,.2),(.04,.01)],ROCK,BS,n=14); lathe((0,.52,0),[(.12,.48),(.06,.58),(-.06,.58),(-.12,.5)],BONE,BS,n=14); P0=len(parts); lathe((0,0,0),dense([(1.1,.42),(0,.44)],.4),STONE,BS,n=12); lathe((0,1.1,0),[(0,.42),(.01,.01)],ROCK,BS,n=12); [p.update(P=turn(p['P'],np.zeros(3),.6,np.pi/2-.05)+np.array([1.9,.4,.6])) for p in parts[P0:]]; [p.update(axis=(np.array([1.9,.4,.6]),(0,0)),out='rows') for p in parts[P0:]]
if __name__=='__main__':
    out=[]; L=[('birch',birch,3),('oak',oak,3),('pine',pine,2),('dead',dead,3),('rock',rock,3),('tuft',tuft,3),('flower',flower,2),('bush',bush,2),('grave',grave,3),('bones',bones,1),('shroom',shroom,1),('pillar',pillar,1),('stub',stub,1)]
    for n,f,k in L:
        for i in range(k): f(i); pack(n+str(i),out)
    for i in range(2): tuft(i+7,1.25,8,.028,.3); pack('reed%d'%i,out)
    save(sys.argv[1]+'/scenery.bin',out)
