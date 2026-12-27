# All buildings of the three peoples. python tools/world/buildings.py assets/world kingdom|orcs|undead [building...]
from shapes import *
import os
FAC=sys.argv[2]; K,O,D=FAC=='kingdom',FAC=='orcs',FAC=='undead'
WOOD={'kingdom':'#8a5c34','orcs':'#6a4426','undead':'#4c3f4c'}[FAC]; DARK={'kingdom':'#5e3c22','orcs':'#46301e','undead':'#33293a'}[FAC]
WALL={'kingdom':'#fff6e0','orcs':'#8a6238','undead':'#9a92b4'}[FAC]; BASE={'kingdom':'#c4bcae','orcs':'#8a7864','undead':'#6c6684'}[FAC]; ROOF={'kingdom':'#6f8cc8','orcs':'#d8b078','undead':'#6a5a92'}[FAC]; RL={'kingdom':SHINGLE,'orcs':HIDE,'undead':SHINGLE}[FAC]
GLOW={'kingdom':'#ffc252','orcs':'#ff7a2a','undead':'#8dff6a'}[FAC]; IRON='#8c8a88'; GOLD='#f0b84a'; BN='#e8dcc0'
def base(s=2.15,h=.2):
    if K: box((0,h/2,0),(s,h,s),STONE,BASE,bev=.03,caps='t'); [box((x,h+.02,z),(.2,.05,.2),STONE,BASE) for x in (-s/2+.1,s/2-.1) for z in (-s/2+.1,s/2-.1)]
    elif O:
        box((0,h/2-.03,0),(s-.06,h-.05,s-.06),EARTH,'#a8825a',bev=.05,caps='t')
        for i in range(22):
            a=i/22*TAU; x,z=np.cos(a),np.sin(a); m=max(abs(x),abs(z)); ball((x/m*(s/2-.06),.08,z/m*(s/2-.06)),.12+.05*(i%3==0),ROCK,'#9a8a78',n=8,s=(1.1,.8,1),rough=.25,seed=i,k=2)
    else: box((0,h/2,0),(s,h,s),RUBBLE,BASE,bev=.03,caps='t'); [spike((x,h,z),(x*1.05,h+.3,z*1.05),.05) for x in (-s/2+.08,s/2-.08) for z in (-s/2+.08,s/2-.08)]
def window(x,y,z,w=.15,h=.26,ry=0,bars=True):
    c=np.array([x,y,z]); n=np.array([np.sin(ry),0,np.cos(ry)]); u=np.array([np.cos(ry),0,-np.sin(ry)]); Y=np.array([0,1,0]); q=lambda a,b,o:c+u*a+Y*b+n*o
    a=np.linspace(0,np.pi,7); top=[q(np.cos(t)*w/2,h/2-w/2+np.sin(t)*w/2*(1.5 if D else 1),.012) for t in a][::-1]; G([top,[q(-np.cos(t)*w/2,-h/2,.012) for t in a]],BONE,GLOW,glow=1,out=n)
    fr=STONE if K else BONE if D else BOARDS; ft=BASE if K else BN if D else DARK; rope([q(-w*.6,-h/2,.02),q(-w*.6,h/2-w/2,.02),q(0,h/2+w*(.35 if D else .12),.02),q(w*.6,h/2-w/2,.02),q(w*.6,-h/2,.02)],[.026]*5,fr,ft,n=5,m=11); beam(q(-w*.75,-h/2-.01,.03),q(w*.75,-h/2-.01,.03),.06,.035,fr if K else BOARDS,ft if K else DARK)
    if bars: beam(q(0,-h/2,.02),q(0,h/2+.02,.02),.018,.018,BOARDS,DARK)
def door(x,z,w=.4,h=.6,y=.2,ry=0):
    c=np.array([x,y,z]); n=np.array([np.sin(ry),0,np.cos(ry)]); u=np.array([np.cos(ry),0,-np.sin(ry)]); Y=np.array([0,1,0]); q=lambda a,b,o:c+u*a+Y*b+n*o; a=np.linspace(0,np.pi,9)
    pk=1.5 if D else 1.; top=[q(np.cos(t)*w/2,h-w/2+np.sin(t)*w/2*pk,.015) for t in a][::-1]; G([top,[q(-np.cos(t)*w/2,h*.4,.015) for t in a],[q(-np.cos(t)*w/2,0,.015) for t in a]],BOARDS,WOOD if not D else '#5a4a5a',out=n,k=1.6)
    for b in (.25,.68): beam(q(-w/2,h*b,.025),q(w/2,h*b,.025),.02,.045,METAL,IRON)
    ball(q(w*.28,h*.45,.04),.028,METAL,GOLD if K else IRON,n=8); beam(q(-w*.7,.02,.07),q(w*.7,.02,.07),.16,.05,STONE if not O else BOARDS,BASE if not O else DARK)
    if O: 
        for s in (-1,1): post(q(s*w*.6,0,.03),q(s*w*.62,h+.08,.03),.05,BARK,'#8a6a48'); spike(q(s*w*.55,h+.05,.05),q(s*.04,h+.3,.1),.05)
    else: rope([q(-w*.58,0,.02),q(-w*.58,h-w/2,.02),q(-w*.42,h-w*.12,.02),q(0,h+w*(.3 if D else .1),.02),q(w*.42,h-w*.12,.02),q(w*.58,h-w/2,.02),q(w*.58,0,.02)],[.05]*7,STONE if K else BONE,BASE if K else BN,n=6,m=15,k=2)
def banner(x,z,y0=.2,h=1.5,s=.34):
    post((x,y0,z),(x,y0+h,z),.028,BARK if O else BOARDS,DARK); beam((x-.04,y0+h-.08,z),(x+s+.06,y0+h-.08,z),.028,.028,BOARDS,DARK); cloth((x+.02,y0+h-.1,z),(x+s,y0+h-.1,z),.62,tail=-.12 if not O else .1)
    if K: ball((x,y0+h+.03,z),.05,METAL,GOLD,n=8)
    elif D: skull((x,y0+h+.06,z),.08,eye=GLOW)
    else: spike((x,y0+h-.05,z),(x-.1,y0+h+.2,z),.035); spike((x,y0+h-.05,z),(x+.1,y0+h+.2,z),.035)
def crenels(x,z,r,y,n=9,h=.2,w=.55):
    for i in range(n):
        a=(i+.5)/n*TAU
        if D: spike((x+np.cos(a)*r,y,z+np.sin(a)*r),(x+np.cos(a)*r*1.12,y+h*1.8,z+np.sin(a)*r*1.12),.055)
        else: box((x+np.cos(a)*r,y+h/2,z+np.sin(a)*r),(TAU*r/n*w,h,.13),STONE,WALL,ry=np.pi/2-a,bev=.018,seg=.5,caps='t')
def cone_roof(x,z,y,r,h,tilt=(0,0),layer=None,tint=None,dye=0,n=22):
    p=[(h,.012),(h*.8,r*.15),(h*.5,r*.42),(h*.2,r*.78),(0,r*1.0),(-h*.03,r*1.03)]; lathe((x,y,z),dense(p,.25),RL if layer is None else layer,tint or ROOF,n=n,k=1.3,tilt=tilt,dye=dye); lathe((x,y-.03*h,z),[(0,r*1.03),(-.03,r*.95),(-.02,r*.5)],BOARDS,DARK,n=n)
def tower(x,z,r,h,top='crown',y0=.2):
    tp=y0+h
    if O:
        q=r*.8
        for dx in (-q,q):
            for dz in (-q,q): post((x+dx*1.12,y0-.05,z+dz*1.12),(x+dx,tp+.05,z+dz),.075,BARK,'#a07c54')
        logwall(x,z,r*1.5,r*1.5,y0,h*.88); box((x,tp+.02,z),(r*2.5,.09,r*2.5),BOARDS,WOOD,grain='x')
        for s in (-1,1):
            for i in range(6): f=(i-2.5)/2.5*r*1.12; spike((x+f,tp,z+s*r*1.18),(x+f,tp+.42+.06*(i%2),z+s*r*1.22),.07,BARK,'#a07c54'); spike((x+s*r*1.18,tp,z+f),(x+s*r*1.22,tp+.42+.06*(i%2),z+f),.07,BARK,'#a07c54')
        window(x,y0+h*.55,z+r*.78,.15,.22)
        if top in('roof','mage'):
            hh=r*(2.4 if top=='mage' else 1.5)
            for dx in (-q,q):
                for dz in (-q,q): post((x+dx,tp,z+dz),(x+dx*.9,tp+.62,z+dz*.9),.045,BARK,'#a07c54')
            cone_roof(x,z,tp+.55,r*1.6,hh,dye=0); [rope([(x+np.cos(a)*r*.25,tp+.5+hh*.8,z+np.sin(a)*r*.25),(x,tp+.55+hh,z),(x-np.cos(a)*r*.5,tp+.62+hh*1.2,z-np.sin(a)*r*.5)],[.03,.028,.012],BARK,'#a07c54',n=5) for a in (0,2.1,4.2)]
        else: skull((x,tp+.25,z+r*1.3),.16,horn=1)
        return tp
    ti=WALL; tl=(0,0) if K else (.03*np.sign(x),0); st=STONE if K else RUBBLE
    lathe((x,y0,z),dense([(h,r),(h*.5,r*1.02),(.3,r*1.06),(.26,r*1.14),(0,r*1.18)],.28),st,ti,n=22,tilt=tl); xx=x+tl[0]*h
    lathe((xx,tp,z),[(.2,r*1.18),(.2,r*1.22),(.05,r*1.22),(-.12,r*1.0)],st,BASE,n=22); lathe((xx,tp+.2,z),[(0,r*1.2),(0,.01)],BOARDS if K else st,WOOD if K else BASE,n=22)
    lathe((x+tl[0]*h*.66,y0+h*.66,z),[(.07,r*1.03),(.07,r*1.05),(-.07,r*1.05),(-.07,r*1.03)],CLOTH,'#ffffff',n=22,dye=1)
    for i,a in enumerate((np.pi/2,np.pi/2+2.0,np.pi/2-2.0)): f=.42+.14*(i==0); xw=x+tl[0]*h*f; window(xw+np.cos(a)*r*1.02,y0+h*f,z+np.sin(a)*r*1.02,.13,.27,ry=np.pi/2-a)
    if top=='ruin': pass
    elif top in('crown','nest'):
        crenels(xx,z,r*1.12,tp+.2,max(8,int(r*16)))
        if D and top=='crown': skull((xx,tp+.55,z),.26,eye=GLOW,horn=1)
    elif D:
        hh=r*(3.6 if top=='mage' else 2.7); cone_roof(xx,z,tp+.2,r*1.12,hh,tilt=(.09*np.sign(x+.01),0),n=8); [spike((xx+np.cos(a)*r*1.15,tp+.12,z+np.sin(a)*r*1.15),(xx+np.cos(a)*r*1.45,tp+.6,z+np.sin(a)*r*1.45),.05) for a in np.arange(6)*TAU/6+.3]
    else:
        hh=r*(2.9 if top=='mage' else 2.2); cone_roof(xx,z,tp+.18,r*1.34,hh,layer=SHINGLE,tint='#ffffff' if top=='mage' else ROOF,dye=1 if top=='mage' else 0); ball((xx,tp+.24+hh,z),.065,METAL,GOLD,n=8); spike((xx,tp+.24+hh,z),(xx,tp+.55+hh,z),.02,METAL,GOLD)
    return tp
def logwall(x,z,w,d,y0,h,t='#a07c54'):
    n=max(3,int(round(h/.15)))
    for i in range(n):
        y=y0+(i+.5)*h/n; r=h/n*.54; e=.06
        for s in (-1,1):
            if i%2==0: rope([(x-w/2-e,y,z+s*d/2),(x,y,z+s*d/2),(x+w/2+e,y,z+s*d/2)],[r]*3,BARK,t,n=7,m=4,k=1.5); rope([(x+s*w/2,y+.01,z-d/2),(x+s*w/2,y+.01,z+d/2)],[r*.96]*2,BARK,t,n=7,m=3,k=1.5)
            else: rope([(x+s*w/2,y,z-d/2-e),(x+s*w/2,y,z),(x+s*w/2,y,z+d/2+e)],[r]*3,BARK,t,n=7,m=4,k=1.5); rope([(x-w/2,y+.01,z+s*d/2),(x+w/2,y+.01,z+s*d/2)],[r*.96]*2,BARK,t,n=7,m=3,k=1.5)
def gable(x,z,w,d,y,h,ov=.14,axis='x',layer=None,tint=None,sag=.03,th=.07):
    """a ridge along x (or z), two sloping sides with thickness"""
    L=(w if axis=='x' else d)+2*ov; B=(d if axis=='x' else w)/2+ov; nl=max(4,int(L/.25)); ns=6; lay=RL if layer is None else layer; ti=tint or ROOF
    sg=lambda t:-sag*np.sin(np.pi*t)
    def pt(t,s,b,up): 
        k=b*B; yy=y+h*(1-b*B/(B-ov*.55))+sg(t)+up+.05*b*b*h; a=-L/2+L*t; return (x+a,yy,z+s*k) if axis=='x' else (x+s*k,yy,z+a)
    for s in (-1,1):
        P=[[pt(t,s,b,th) for t in np.linspace(0,1,nl+1)] for b in np.linspace(0,1,ns+1)]; G(P,lay,ti,out=(0,1,0),k=1.4); Q=[[pt(t,s,b,0) for t in np.linspace(0,1,nl+1)] for b in np.linspace(0,1,3)]; G(Q,BOARDS,DARK,out=(0,-1,0))
        G([[pt(t,s,1,u) for t in np.linspace(0,1,nl+1)] for u in (th,0)],lay,ti,out=(0,0,s) if axis=='x' else (s,0,0),k=1.4)
        for t in (0,1): beam(pt(t,s,0,th*.4),pt(t,s,1,th*.4),.06,.11,BOARDS if not D else BONE,DARK if not D else BN)
    rope([pt(t,1,0,th+.01) for t in (0,.5,1)],[.05]*3,lay if K else (BARK if O else BONE),ti if K else ('#8a6a48' if O else BN),n=7,m=7)
    # the end walls under the slopes
    for t in (ov/L,1-ov/L):
        a=-L/2+L*t; W=B-ov; tri=[[((x+a,y+h*(1-abs(q))*v,z+q*W) if axis=='x' else (x+q*W,y+h*(1-abs(q))*v,z+a)) for q in np.linspace(-1,1,9)] for v in (1,.5,0)]; sgn=1 if t>.5 else -1; G(tri,(PLASTER if K else BOARDS if O else RUBBLE),WALL,out=(sgn,0,0) if axis=='x' else (0,0,sgn))
    return pt
def hall(w,h,d,x,z,axis='x',win=True,rh=None):
    y0=.2; fz=z+d/2; rh=rh or (.62 if K else .7 if O else .95)
    if K:
        box((x,y0+.16,z),(w+.08,.32,d+.08),RUBBLE,BASE,caps='t'); box((x,y0+h/2+.12,z),(w,h-.24,d),PLASTER,WALL,caps='')
        for s in (-1,1):
            for t in np.linspace(-.5,.5,max(3,int(w/.42)+1)): beam((x+t*w,y0+.3,z+s*(d/2+.005)),(x+t*w,y0+h,z+s*(d/2+.005)),.05,.07,BOARDS,WOOD)
            for yy in (.33,h*.68,h-.02): beam((x-w/2-.02,y0+yy,z+s*(d/2+.008)),(x+w/2+.02,y0+yy,z+s*(d/2+.008)),.05,.06,BOARDS,WOOD)
            for t in (-.5,0,.5): beam((x+s*(w/2+.005),y0+.3,z+t*d),(x+s*(w/2+.005),y0+h,z+t*d),.05,.07,BOARDS,WOOD)
            beam((x+s*(w/2+.008),y0+h*.68,z-d/2),(x+s*(w/2+.008),y0+h*.68,z+d/2),.05,.06,BOARDS,WOOD); beam((x+s*(w/2+.004),y0+.35,z-d*.46),(x+s*(w/2+.004),y0+h*.66,z-.03),.03,.05,BOARDS,WOOD); beam((x+s*(w/2+.004),y0+.35,z+d*.46),(x+s*(w/2+.004),y0+h*.66,z+.03),.03,.05,BOARDS,WOOD)
        if win: [window(x+q*w,y0+h*.5,fz+.02,.15,.22) for q in (-.31,.31)]
        gable(x,z,w,d,y0+h-.02,rh,axis=axis); cx=x+w*.3; box((cx,y0+h+rh*.62,z-d*.22),(.2,rh*1.35,.2),RUBBLE,'#d8ccb8'); box((cx,y0+h+rh*1.32,z-d*.22),(.26,.07,.26),STONE,BASE)
    elif O:
        logwall(x,z,w,d,y0,h)
        if win: [window(x+q*w,y0+h*.55,fz+.07,.15,.18) for q in (-.33,.33)]
        gable(x,z,w,d,y0+h-.03,rh,ov=.2,axis=axis,sag=.07)
        for s in (-1,1):
            e=(x+s*(w/2+.17),y0+h+rh+.05,z) if axis=='x' else (x,y0+h+rh+.05,z+s*(d/2+.17))
            for t in (-1,1): o=np.array([0,0,t*.3]) if axis=='x' else np.array([t*.3,0,0]); post(np.array(e)-o*.6+[0,-.25,0],np.array(e)+o+[0,.35,0],.035,BARK,'#a07c54')
        for i in range(7): f=(i-3)/3.; xx=x+f*w*.45; spike((xx,y0+h+.02,fz+.22),(xx,y0+h-.16-.05*(i%2),fz+.26),.022)
    else:
        box((x,y0+h/2,z),(w,h,d),RUBBLE,WALL,caps=''); box((x,y0+.06,z),(w+.14,.12,d+.14),STONE,BASE,caps='t'); box((x,y0+h,z),(w+.1,.08,d+.1),STONE,BASE)
        for sx in (-1,1):
            for zz in (z-d/2,z+d/2): box((x+sx*w/2,y0+h*.42,zz),(.18,h*.84,.2),STONE,BASE,bev=.03); spike((x+sx*w/2,y0+h*.82,zz),(x+sx*(w/2+.08),y0+h*1.25,zz),.06)
        if win: [window(x+q*w,y0+h*.55,fz+.01,.14,.34) for q in (-.29,.29)]
        gable(x,z,w,d,y0+h+.02,rh,ov=.08,axis=axis,sag=.05)
        for i in range(4): t=(i-1.5)/3; p=(x+t*w,y0+h+rh+.04,z) if axis=='x' else (x,y0+h+rh+.04,z+t*d); spike(p,(p[0],p[1]+.32,p[2]),.045)
def barrel(x,z,h=.36,r=.14,y=.2,t='#a8733e'): lathe((x,y,z),[(h,r*.82),(h*.5,r),(0,r*.82)],BOARDS,t,n=12,k=1.6); lathe((x,y+h-.02,z),[(0,r*.8),(0,.01)],BOARDS,DARK,n=12); [lathe((x,y+h*f,z),[(.02,r*g),(.02,r*g+.012),(-.02,r*g+.012),(-.02,r*g)],METAL,IRON,n=12) for f,g in ((.2,.94),(.8,.94))]
def crate(x,z,s=.3,ry=0,y=.2,t='#c49a62'): box((x,y+s/2,z),(s,s,s),BOARDS,t,ry=ry,k=1.8); [box((x,y+f,z),(s*1.06,.035,s*1.06),BOARDS,WOOD,ry=ry,caps='tb' if 0 else 't') for f in (.03,s-.02)]
def brazier(x,z,h=.42):
    for a in (0,2.1,4.2): post((x+np.cos(a)*.14,.2,z+np.sin(a)*.14),(x+np.cos(a)*.04,.2+h,z+np.sin(a)*.04),.02,METAL,'#5a5450')
    lathe((x,.2+h,z),[(.1,.15),(.1,.17),(0,.13),(-.05,.04)],METAL,'#6a625c',n=12); flame(x,.2+h+.1,z,.12)
def flame(x,y,z,r): 
    for i,(dx,dz,s) in enumerate(((0,0,1),(.4,.2,.65),(-.4,.1,.7),(.05,-.4,.6))): rope([(x+dx*r,y-.03,z+dz*r),(x+dx*r*1.2,y+r*.9*s,z+dz*r),(x+dx*r*.5,y+r*2.5*s,z+dz*r*.6)],[r*.55*s,r*.6*s,.003],BONE,GLOW if i%2==0 else ('#ffd06a' if not D else '#d8ffb0'),n=6,m=6,glow=1,move=BOB)
def lantern(x,y,z): box((x,y,z),(.09,.12,.09),BONE,GLOW,glow=1); [box((x,y+s*.075,z),(.12,.03,.12),METAL,'#5a5450') for s in (-1,1)]
def skullpost(x,z,h=1.15): post((x,.2,z),(x,.2+h,z),.04,BARK,'#a07c54'); skull((x,.28+h,z),.13,horn=1); cloth((x-.09,.12+h,z+.03),(x+.09,.12+h,z+.03),.3,tail=.06,n=4,m=4)
def spikes(n,r,h=.5,skip=None):
    for i in range(n):
        a=i/n*TAU+.2
        if abs((a-np.pi/2+np.pi)%TAU-np.pi)<.45: continue
        spike((np.cos(a)*r,.12,np.sin(a)*r),(np.cos(a)*r*1.18,.12+h,np.sin(a)*r*1.18),.07)
def rack(x,z,kind='sword',ry=0):
    beam((x-.28,.55,z),(x+.28,.55,z),.05,.05,BOARDS,WOOD); [post((x+s*.26,.2,z),(x+s*.26,.62,z),.03,BOARDS,WOOD) for s in (-1,1)]
    for i in range(3):
        xx=x+(i-1)*.17
        if D: spike((xx,.95,z+.05),(xx,.24,z+.12),.028,METAL,'#8a8890')
        elif O: post((xx,.22,z+.1),(xx,.85,z+.04),.016,BARK,'#a07c54'); box((xx+.05,.78,z+.05),(.13,.17,.02),METAL,'#b8b6b2')
        else: box((xx,.6,z+.06),(.045,.6,.014),METAL,'#d8dce2',rx=.1); box((xx,.88,z+.04),(.15,.03,.03),METAL,GOLD)
def target(x,z,r=.38):
    y=.95; [post((x+s*.28,.2,z-.12),(x+s*.08,y+r*.7,z),.03,BOARDS,WOOD) for s in (-1,1)]; post((x,.2,z-.4),(x,y,z-.04),.03,BOARDS,WOOD); n=24; a=np.linspace(0,TAU,n+1); ring=lambda R,o:[(x+np.cos(t)*R,y+np.sin(t)*R,z+o) for t in a]
    G([ring(r*.94,-.06),ring(r,-.05),ring(r,.05),ring(r*.94,.06)],THATCH,'#e8d8a8',out=(0,0,0),k=1.5); parts[-1]['out']=np.array([x,y,z]); parts[-1]['center']=1
    for i,(R0,R1,c,dy) in enumerate(((.94,.7,'#f4ecd8',0),(.7,.46,'#ffffff',1),(.46,.22,'#f4ecd8',0),(.22,.005,'#d8402c',0))): G([ring(r*R0,.06),ring(r*R1,.062)],CLOTH if i else THATCH,c,out=(0,0,1),dye=dy)
    for (dx,dy_) in ((.05,.07),(-.14,.02),(.1,-.16)): post((x+dx,y+dy_,z+.05),(x+dx*1.2,y+dy_+.05,z+.42),.009,BOARDS,'#d8b888')
def hay(x,z,s=.42): box((x,.2+s*.35,z),(s*1.2,s*.7,s*.8),THATCH,'#f4d88a',bev=.05,ry=.2,k=1.4)
def fence(x0,x1,z,n=5):
    for t in np.linspace(x0,x1,n): post((t,.15,z),(t,.62,z),.035,BARK if O else BOARDS,WOOD)
    for y in (.34,.54): beam((x0-.05,y,z+.02),(x1+.05,y,z+.02),.03,.06,BOARDS if not D else BONE,WOOD if not D else BN)
def ribs(x,z,n,gap,w,h,y=.2):
    for k in range(n):
        for s in (-1,1): rope([(x+s*w,y,z+k*gap),(x+s*w*1.25,y+h*.55,z+k*gap),(x+s*w*.75,y+h*.95,z+k*gap),(x+s*.03,y+h*1.08,z+k*gap)],[.055,.05,.04,.012],BONE,BN,n=7,m=9)
def crystal(x,y,z,r,h,move=FIXED,tint=None): 
    a=np.linspace(0,TAU,7); G([[(x+np.cos(t)*R,y+hh,z+np.sin(t)*R) for t in a] for hh,R in ((h,.002),(h*.62,r),(-h*.2,r*.8),(-h*.5,.002))],BONE,tint or GLOW,glow=1,move=move,out='rows')
def nest(y,r=.62):
    for i in range(26): a=i*2.4; q=r*(.8+.25*rng.random()); c=np.array([np.cos(a)*q,y+.02+.05*(i%4),np.sin(a)*q]); t=np.array([-np.sin(a),rng.normal(0,.18),np.cos(a)])*.3; rope([c-t,c+np.array([0,.03,0]),c+t],[.018,.024,.01],BARK if not D else BONE,'#b08a5c' if not D else BN,n=5,m=4)
    lathe((0,y,0),[(.02,r*.8),(-.01,.01)],THATCH,'#c8b070',n=14)
    for x,z,s in ((0,0,1),(.2,.12,.85),(-.17,.13,.9)): ball((x,y+.12*s,z),.12*s,BONE,GLOW if D else '#fff4dc',n=12,s=(.85,1.15,.85),glow=.6 if D else 0)
def lodgebanner(x=0,y=1.6,z=.7,w=.4,h=.8): cloth((x-w/2,y,z),(x+w/2,y,z),h,tail=-.14); beam((x-w/2-.05,y+.01,z),(x+w/2+.05,y+.01,z),.035,.035,BOARDS,DARK)
# ---- the buildings -------------------------------------------------------------------------------------------------
def barracks():
    base(); hall(1.5,.98,1.1,-.14,-.28); door(-.14,.28 if not O else .33,.38,.62); tower(.74,-.52,.32,1.65,'crown' if not O else 'roof'); banner(.72,.72,h=1.5); rack(-.72,.8)
    if O: spikes(9,1.02); brazier(.32,.82); 
    elif D: skull((-.14,1.12,.36),.16,eye=GLOW); ribs(-.14,.5,3,.18,.27,.75)
    else: barrel(.42,.86,.32,.12); lodgebanner(-.14,1.13,.33,.3,.3) if 0 else None; box((-.98,.42,.35),(.04,.4,.34),BOARDS,'#ffffff',dye=1)
def range_():
    base(); tower(-.5,-.42,.45,1.55,'roof'); door(-.5,.08 if not O else -.03,.3,.52); target(.52,.4); barrel(.82,-.62,.4,.13); [post((.82+dx,.45,-.62),(.82+dx*2.2,.98,-.62+dx),.011,BOARDS,'#d8b888') for dx in (-.06,0,.06,.03)]; banner(-1.0,.72,h=1.35); fence(.1,.98,-.95,4); crate(.35,-.7,.26,.3)
    if O: skullpost(.95,-.1)
    if D: skull((.1,.32,.85),.12); ribs(.52,-.75,2,.25,.25,.5)
def pikeyard():
    base(); hall(1.2,.85,1.0,-.34,-.42); door(-.34,.1 if not O else .15,.34,.52)
    for i in range(4): x=.5+i*.14; post((x,.2,.5),(x+.02,1.95,.42),.022,BARK if O else BOARDS,WOOD); spike((x+.02,1.93,.42),(x+.024,2.25,.405),.045,METAL if not O else BONE,'#dfe4ea' if not O else BN)
    for y in (.6,1.35): beam((.42,y,.44),(1.02,y,.44),.05,.07,BOARDS,WOOD)
    [post((x,.2,.44),(x,1.45,.44),.035,BOARDS,WOOD) for x in (.42,1.02)]; fence(-.98,.05,.88,5); banner(.8,-.78,h=1.6); hay(-.75,.55,.3) if not D else skull((-.7,.34,.6),.14); barrel(.72,-.3)
    if O: skullpost(.98,.9,.9)
    if D: skull((.72,1.6,.46),.12,eye=GLOW)
def warlodge():
    base()
    if K:
        lathe((0,.2,-.12),dense([(1.05,.8),(.3,.82),(.0,.86)],.25),PLASTER,WALL,n=16); lathe((0,.2,-.12),[(.3,.85),(.3,.9),(0,.93)],RUBBLE,BASE,n=16)
        for i in range(12): a=i/12*TAU; beam((np.cos(a)*.82,.5,-.12+np.sin(a)*.82),(np.cos(a)*.8,1.28,-.12+np.sin(a)*.8),.06,.06,BOARDS,WOOD)
        cone_roof(0,-.12,1.22,1.12,1.25,layer=THATCH,tint='#f0d08a'); [rope([(s*.1,2.3,-.12),(s*.16,2.62,-.12),(s*.36,2.8,-.12)],[.05,.04,.01],BOARDS,WOOD,n=6) for s in (-1,1)]
    elif O: tower(0,-.15,.8,1.0,'roof')
    else: tower(0,-.15,.78,1.2,'roof')
    door(0,.72 if K else .52 if O else .78,.44,.66)
    for s in (-1,1): z=.92 if not O else .95; c=np.array([s*.62,.92,z]); beam((s*.62-.02,.2,z),(s*.62,1.3,z-.03),.045,.045,BARK if O else BOARDS,WOOD); box(c+[s*.09,.2,0],(.24,.3,.03),METAL,'#c8c8c6',rz=s*.12); box(c+[-s*.09,.2,0],(.2,.24,.03),METAL,'#c8c8c6',rz=-s*.12); n=18; a=np.linspace(0,TAU,n+1); G([[(s*.62+np.cos(t)*R,.66+np.sin(t)*R,z+o) for t in a] for R,o in ((.005,.09),(.06,.08),(.065,.05),(.2,.04),(.22,.02),(.22,-.01))],BOARDS,'#ffffff',out=(0,0,1),dye=1)
    if O: brazier(.95,.35); brazier(-.95,.35); spikes(9,1.02)
    if D: lathe((.78,.2,.35),[(.22,.2),(.22,.24),(.1,.26),(0,.18)],METAL,'#6a6474',n=14); ball((.78,.42,.35),.18,BONE,GLOW,n=12,s=(1,.35,1),glow=1); skull((-.78,.34,.35),.15)
    if K: hay(.85,-.8,.34); barrel(-.88,.3)
    banner(-.95,-.78,h=1.75)
def stable():
    base(); hall(1.85,.8,.95,0,-.48,win=False); [door(x,.0 if not O else .04,.42,.54) for x in (-.45,.45)]; fence(-.98,.98,.92,6); box((-.55,.32,.42),(.62,.2,.26),BOARDS,WOOD); box((-.55,.415,.42),(.54,.02,.18),BONE,'#5a9ad0' if not D else GLOW,glow=.7 if D else .15)
    if D: skull((.62,.38,.45),.2,horn=1); ribs(.2,.4,2,.2,.2,.4)
    else: hay(.62,.42); hay(.85,.16,.3); box((.6,.6,.42),(.3,.14,.24),THATCH,'#f4d88a',bev=.04,ry=.5)
    banner(-.98,.32,h=1.3)
    if O: skullpost(.98,.95,.75)
    n=16; a=np.linspace(-.7,np.pi+.7,n+1); rope([(np.cos(t)*.11,1.02+np.sin(t)*.13 if not O else .99+np.sin(t)*.13,.04 if not O else .1) for t in a],[.022]*(n+1),METAL,GOLD if K else IRON,n=6,m=17)
def magetower():
    base(); h=2.4; tower(0,0,.54,h,'mage'); door(0,.6 if not O else .44,.32,.56)
    top=.2+h+(.62+.54*2.9 if K else .2+.54*3.6 if D else .62+.54*2.4*1.15); crystal(.05 if not D else .3,top+.45,0,.15,.36,BOB)
    for i in range(4): a=i*TAU/4+.4; x,z=np.cos(a)*.88,np.sin(a)*.88; crystal(x,.36,z,.07,.3); crystal(x+.1,.3,z+.05,.045,.2); ball((x+.03,.2,z),.12,ROCK,BASE,n=8,s=(1,.6,1),rough=.2,k=2)
    if not O:
        box((.0,1.62,.62),(.62,.07,.3),STONE,BASE); [post((x,1.65,.74),(x,1.86,.74),.018,METAL,GOLD if K else IRON) for x in np.linspace(-.28,.28,5)]; beam((-.3,1.87,.74),(.3,1.87,.74),.03,.03,METAL,GOLD if K else IRON); [beam((s*.22,1.35,.5),(s*.22,1.6,.7),.05,.06,STONE,BASE) for s in (-1,1)]
        n=30; [box((np.cos(a)*(.73-.0),.2+.045*i+.03,np.sin(a)*.73),(.17,.06,.3),STONE,BASE,ry=-a) for i,a in ((i,np.pi/2+.6+i*.21) for i in range(17))]
    else: skull((.0,1.75,.62),.18,horn=1); skullpost(.92,.92,.9); brazier(-.9,.85)
    if D: skull((0,1.05,.66),.13,eye=GLOW)
def temple():
    base()
    if K:
        for i,(s,y) in enumerate(((1.95,.25),(1.78,.34))): box((0,y,.02),(s,.1,s),BONE,'#f0e6d2',k=1.4)
        box((0,.95,-.32),(1.36,1.14,.95),STONE,'#fff8ea',caps=''); door(0,.16,.42,.78,.39)
        for x in (-.66,-.24,.24,.66): lathe((x,.39,.52),[(1.08,.07),(.5,.082),(.0,.09)],BONE,'#fffaf0',n=12); [box((x,y,.52),(.24,.07,.24),BONE,'#f0e6d2') for y in (.42,1.46)]
        box((0,1.55,.05),(1.66,.13,1.72),BONE,'#fff4e0'); box((0,1.56,.93),(1.5,.09,.03),CLOTH,'#ffffff',dye=1); gable(0,.05,1.5,1.6,1.61,.52,ov=.1,axis='z',tint=ROOF)
        crystal(0,2.62,.6,.1,.24,BOB); n=20; rope([(np.cos(t)*.14,1.8+np.sin(t)*.14,.9) for t in np.linspace(0,TAU,n+1)],[.02]*(n+1),METAL,GOLD,n=6,m=21); ball((0,1.8,.9),.06,BONE,GLOW,n=8,glow=1); [brazier_k(x,.88) for x in (-.88,.88)]
    elif O:
        for x,z,r,h,dy in ((-.45,.1,.46,.82,1),(.5,.35,.35,.62,1)):
            lathe((x,.24,z),dense([(h,r*.92),(h*.5,r*1.04),(0,r*.9)],.2),BOARDS,'#ffffff',n=20,dye=dy,k=1.5); lathe((x,.24+h,z),[(.0,r*.93),(.02,r*.6),(.02,.01)],HIDE,'#f4dcb0',n=20,k=1.2)
            for y in (.05,h-.05): lathe((x,.24+y,z),[(.04,r*.94),(.04,r*1.0),(-.04,r*1.0),(-.04,r*.94)],BARK,'#8a6a48',n=20)
            for i in range(12): a=i/12*TAU; b=a+TAU/24; rope([(x+np.cos(a)*r*1.0,.24+h-.05,z+np.sin(a)*r*1.0),(x+np.cos(b)*r*1.06,.24+h/2,z+np.sin(b)*r*1.06),(x+np.cos(a+TAU/12)*r*1.0,.29,z+np.sin(a+TAU/12)*r*1.0)],[.011]*3,CLOTH,'#e8d8b0',n=5,m=4)
        [rope([(-.2+s*.1,1.12,.1),(.1+s*.12,1.45,.3)],[.02,.025],BARK,'#a07c54',n=6,m=3) for s in (0,1)]; box((.42,1.25,-.62),(.3,2.1,.26),BARK,'#a07c54',bev=.06,k=1.5); skull((.42,2.5,-.55),.24,horn=1,eye=GLOW); skull((.42,1.75,-.47),.17); lodgebanner(.42,1.5,-.46,.26,.6); spikes(9,1.0); brazier(-.85,-.7); brazier(.95,-.2)
    else:
        box((0,.26,0),(1.8,.14,1.35),STONE,BASE,caps='t'); box((0,.52,0),(1.35,.4,.85),RUBBLE,WALL,caps=''); box((0,.75,0),(1.55,.1,1.02),STONE,BASE); crystal(0,1.3,0,.2,.46,BOB)
        for x in (-.86,.86): lathe((x,.2,-.55),dense([(1.75,.02),(1.45,.15),(0,.22)],.3),STONE,WALL,n=4); box((x,1.0,-.36),(.07,.6,.03),BONE,GLOW,glow=1); skull((x,.42,.62),.15,eye=GLOW); 
        ribs(0,-.62,2,.32,.6,1.5); [skull((-.5+i*.25,.86,.42-.03*(i%2)),.075,ry=(i-2)*.3) for i in range(5)]; [(lathe((x,.8,z),[(.13,.02),(.12,.03),(0,.035)],BONE,'#f4ecd8',n=8),flame(x,.95,z,.03)) for x,z in ((-.6,.3),(.6,.3),(-.62,-.3),(.62,-.3))]
def brazier_k(x,z): lathe((x,.38,z),[(.5,.12),(.44,.14),(.4,.05),(.1,.05),(0,.11)],METAL,GOLD,n=12); flame(x,.9,z,.09)
def ghost(a,r,y,k=1.,lean=.35):
    """a spirit that circles the tower (ORBIT turns it): hood, arms held out, a tail of rags trailing behind"""
    f=np.array([-np.sin(a),0,np.cos(a)]); u=np.array([0,1.,0]); o=np.array([np.cos(a)*r,y,np.sin(a)*r]); s=np.cross(f,u); q=lambda x,h,z=0:o+k*(f*x+u*h+s*z); T='#bfffc8'; m=dict(move=ORBIT,glow=.5)
    rope([q(-.5,-.32),q(-.36,-.24),q(-.2,-.1),q(-.05,.06),q(.03,.2),q(.06,.3)],[.004,.05*k,.1*k,.13*k,.12*k,.07*k],CLOTH,T,n=10,m=12,**m)
    for z in (-1,1): rope([q(-.42,-.12,z*.1),q(-.25,-.05,z*.1),q(-.08,.02,z*.07)],[.003,.035*k,.05*k],CLOTH,T,n=6,m=7,**m); rope([q(.03,.2,z*.11),q(.1,.1,z*.17),q(.26,.13,z*.13),q(.36,.17,z*.11)],[.05*k,.045*k,.04*k,.006],CLOTH,T,n=6,m=8,**m)
    ball(q(.06,.36),.1*k,CLOTH,T,n=12,s=(1,1.15,1),**m); rope([q(.05,.44),q(-.03,.5),q(-.14,.48)],[.08*k,.055*k,.004],CLOTH,T,n=8,m=6,**m)
    for z in (-1,1): ball(q(.15,.38,z*.04),.022*k,BONE,'#0c1a12',n=6,s=(1,1.4,1),move=ORBIT)
    ball(q(.15,.31),.024*k,BONE,'#0c1a12',n=6,s=(1,1.7,1),move=ORBIT)
def haunted():
    """the wraiths' tower: its top is broken open, a soul fire burns in it and spirits circle round"""
    tp=tower(0,0,.62,1.75,'ruin'); door(0,.7,.34,.58); R=np.random.default_rng(4)
    for i in range(14):   # what is left of the upper wall: high at the back, broken away in front
        a=(i+.5)/14*TAU; h=.16+.62*(.5-.5*np.sin(a))**1.4+.2*R.random(); c,s=np.cos(a),np.sin(a); box((c*.63,tp+.18+h/2,s*.63),(.3,h,.15),RUBBLE,WALL,ry=np.pi/2-a,rx=0,bev=.02,seg=.3)
        if i%3==1: box((c*.63,tp+.24+h,s*.63),(.15,.16,.13),RUBBLE,WALL,ry=np.pi/2-a+.3,bev=.02)
    for a in (np.pi*1.5-.75,np.pi*1.5+.75): c,s=np.cos(a),np.sin(a); rope([(c*.63,tp+.6,s*.63),(c*.66,tp+1.15,s*.66),(c*.42,tp+1.6,s*.42),(c*.1,tp+1.72,s*.1)],[.075,.06,.045,.008],BONE,BN,n=8,m=12)
    for i in range(3): a=i*2.1+.4; flame(np.cos(a)*.17,tp+.24,np.sin(a)*.17,.15)
    flame(0,tp+.3,0,.26)
    for a0,r0 in ((0,.66),(np.pi,.66)):   # chains wound round the tower
        P=[(np.cos(a0+t*3.4)*(r0+.03),.5+t*1.15,np.sin(a0+t*3.4)*(r0+.03)) for t in np.linspace(0,1,15)]; rope(P,[.022]*15,METAL,'#6a6872',n=5,m=46,k=2)
    for x,z,h,t in ((-.84,.72,.42,.1),(.86,-.7,.36,-.12)): box((x,.2+h/2,z),(.26,h,.09),STONE,BASE,rz=t,bev=.03)
    skull((-.55,.3,.93),.1,eye=GLOW); banner(.86,.86,h=1.4)
    ghost(.5,1.02,2.35,1.05); ghost(.5+TAU/3,.98,2.75,.95); ghost(.5+2*TAU/3,1.06,2.0,.9)
def aerie():
    base()
    if D: return haunted()
    if O:
        for x in (-.62,.62):
            for z in (-.62,.62): post((x*1.1,.1,z*1.1),(x,2.35,z),.085,BARK,'#a07c54')
        for s in (-1,1): beam((-.65,.35,s*.66),(.65,1.9,s*.64),.06,.06,BARK,'#a07c54'); beam((s*.66,.35,.65),(s*.64,1.9,-.65),.06,.06,BARK,'#a07c54')
        box((0,2.3,0),(1.72,.1,1.72),BOARDS,WOOD,grain='x'); spikes(8,1.0); y=2.36; skull((0,2.2,.95),.2,horn=1); [beam((-.12+.0,.3+i*.24,.72),(.2,.3+i*.24,.72),.04,.04,BARK,'#a07c54') for i in range(8)]
    else: tower(0,0,.62,2.0,'nest'); door(0,.7,.34,.58); y=2.42
    nest(y,.55); banner(.86,.86,h=1.4); [rope([(s*.3,y+.03,-.3),(s*.42,y+.09,-.42),(s*.6,y+.06,-.5)],[.004,.05,.004],BONE,'#f0e4c8',n=5,flat=.2) for s in (-1,1)]
def workshop():
    base(); hall(1.4,.95,1.1,-.32,-.38); door(-.32,.19 if not O else .25,.6,.66); c=RUBBLE if not O else ROCK; box((.46,1.2,-.68),(.36,2.0,.36),c,BASE); box((.46,2.24,-.68),(.44,.1,.44),STONE,BASE); flame(.46,2.32,-.68,.1)
    n=24; a=np.linspace(0,TAU,n+1); x0,y0,z0=.74,.66,.62; P=lambda r,o:[(x0+np.cos(t)*r,y0+np.sin(t)*r,z0+o) for t in a]
    G([P(.36,-.05),P(.45,-.05),P(.45,.05),P(.36,.05),P(.36,-.05)],BOARDS,WOOD,out='rows',move=SPIN); [beam((x0-np.cos(t)*.38,y0-np.sin(t)*.38,z0),(x0+np.cos(t)*.38,y0+np.sin(t)*.38,z0),.05,.06,BOARDS,WOOD,move=SPIN) for t in np.arange(4)*np.pi/4]; G([P(.01,.08),P(.09,.08),P(.09,-.08),P(.01,-.08)],METAL,IRON,out='rows',move=SPIN)
    post((.08,.2,.6),(.08,2.2,.45),.05,BOARDS,WOOD); beam((.08,2.2,.2),(.08,2.3,1.05),.06,.07,BOARDS,WOOD); post((.08,2.24,1.0),(.08,1.5,1.0),.01,CLOTH,'#d8c8a0'); rope([(.08,1.52,1.0),(.08,1.42,1.03),(.08,1.36,.98),(.08,1.42,.93)],[.02,.02,.02,.008],METAL,IRON,n=6); crate(-.88,.8,.28,.2); barrel(-.55,.86); crate(-.9,.45,.22,.5)
    ball((.1,.36,.95),.15,ROCK,'#b0a89c',n=10,rough=.2,k=2); ball((.32,.31,.97),.11,ROCK,'#a09a90',n=10,rough=.2,seed=3,k=2)
    if D: crystal(-.32,2.45,-.38,.11,.26,BOB); skull((-.32,1.12,.24),.13,eye=GLOW)
    if O: skull((-.32,1.12,.42),.14,horn=1)
def tower_():
    base(); h=2.4; tower(0,0,.55,h,'crown'); door(0,.62 if not O else .45,.3,.52); y=.2+h+.2
    if K: post((0,y-.1,0),(0,y+1.05,0),.03,BOARDS,DARK); cloth((.02,y+1.0,0),(.55,y+.98,0),.34,tail=0,sway=.1); ball((0,y+1.08,0),.05,METAL,GOLD,n=8); [barrel(.9*s,.85,.32,.12) for s in (-1,1)]; [box((s*.5,.95,.42),(.05,.05,.3),BOARDS,WOOD) for s in ()]
    if O: brazier(.9,.9); spikes(9,1.0); banner(-.9,.8,h=1.4)
    if D: banner(.88,.86,h=1.4)
def market():
    base()
    for x in (-.86,.86):
        for z,h in ((-.52,1.62),(.6,1.3)): post((x,.2,z),(x,h,z),.045,BARK if O else BOARDS,WOOD)
    n=8; W=1.96
    for i in range(n):
        x0=-W/2+W*i/n; x1=x0+W/n; d=i%2==0; tint={'kingdom':'#fff4dc','orcs':'#d8b078','undead':'#6a5a92'}[FAC] if not d else '#ffffff'; lay=CLOTH if not O or d else HIDE
        prof=[(-.66,1.62),(-.1,1.56),(.4,1.4),(.78,1.24),(.8,1.1)]; P=[[(x,y-.035*np.sin(np.pi*(x-x0)/(x1-x0))*(0 if j<4 else -1)-(.07*np.sin(np.pi*(x-x0)/(x1-x0)) if j==4 else 0),z) for x in np.linspace(x0,x1,5)] for j,(z,y) in enumerate(prof)]; G(P,lay,tint,out=(0,1,.3),dye=1 if d else 0)
    box((0,.52,.2),(1.6,.64,.62),BOARDS,WOOD,caps=''); box((0,.86,.2),(1.74,.06,.74),BOARDS,'#c49a62',grain='x'); box((0,.62,.53),(1.3,.3,.02),CLOTH,'#ffffff',dye=1)
    F=['#e0402c','#f0a030','#7ab03a','#f4d060'] if not D else ['#8dff6a','#c8b8e8','#e8dcc0','#6a5a92']
    for j,x in enumerate((-.62,-.2)): box((x,.92,.22),(.34,.1,.4),BOARDS,'#c49a62',caps='',seg=.6); [ball((x+(q%3-1)*.09,.98+.02*(q%2),.1+(q//3)*.11),.055,BONE,F[(j*2+q%2)%4],n=8) for q in range(9)]
    for q,(x,z,h) in enumerate(((.3,.15,.14),(.44,.25,.09),(.42,.08,.06),(.58,.18,.12))): lathe((x,.89,z),dense([(h,.065),(0,.07)],.03),METAL,GOLD,n=12); lathe((x,.89+h,z),[(0,.065),(.004,.01)],METAL,GOLD,n=12)
    crate(-.72,.92,.32,.15); crate(-.38,.95,.24,.5); barrel(.88,.92,.4,.15); barrel(.6,.98,.3,.12); lantern(.86,1.12,.66); lantern(-.86,1.12,.66); ball((-.9,.36,-.85),.2,CLOTH,'#e0cfa0',n=10,s=(1,.95,.9)); ball((-.58,.33,-.88),.17,CLOTH,'#cdb98a',n=10,s=(1,.9,.9)); crate(.5,-.85,.34,.1)
    if D: skull((.76,1.02,.22),.12,eye=GLOW)
    if O: skull((0,1.62,.62),.15,horn=1)
def keep():
    s=4.6; box((0,.12,0),(s,.24,s),(STONE if K else EARTH if O else RUBBLE),BASE if not O else '#a8825a',bev=.05,caps='t')
    def wall(x0,z0,x1,z1,h=1.25,t=.34):
        L=np.hypot(x1-x0,z1-z0); ry=np.arctan2(-(z1-z0),x1-x0); c=((x0+x1)/2,(z0+z1)/2); box((c[0],.24+h/2,c[1]),(L,h,t),STONE if K else RUBBLE,WALL,ry=ry,caps='t'); n=max(2,int(L/.34)); d=np.array([x1-x0,z1-z0])/L; nr=np.array([d[1],-d[0]])
        for i in range(n):
            q=np.array([x0,z0])+d*L*(i+.5)/n
            if K: box((q[0],.24+h+.11,q[1]),(L/n*.56,.22,t*.8),STONE,WALL,ry=ry,seg=.5)
            else: spike((q[0],.24+h-.05,q[1]),(q[0]*1.03,.24+h+.42,q[1]*1.03),.07)
    if K:
        r=1.0; lathe((0,.24,-.35),dense([(3.2,r),(1.6,r*1.02),(.45,r*1.07),(.4,r*1.16),(0,r*1.2)],.3),STONE,WALL,n=32); lathe((0,3.44,-.35),[(.3,r*1.2),(.3,r*1.24),(.1,r*1.24),(-.18,r)],STONE,BASE,n=32); lathe((0,3.74,-.35),[(0,r*1.22),(0,.01)],BOARDS,WOOD,n=32); crenels(0,-.35,r*1.14,3.74,16,.24)
        for i in range(14): a=i/14*TAU; box((np.cos(a)*r*1.06,3.42,-.35+np.sin(a)*r*1.06),(.09,.2,.2),STONE,BASE,ry=np.pi/2-a,seg=.5)
        lathe((0,2.35,-.35),[(.09,r*1.025),(.09,r*1.05),(-.09,r*1.05),(-.09,r*1.025)],CLOTH,'#ffffff',n=32,dye=1); lathe((0,3.74,-.35),dense([(1.0,.62),(0,.66)],.3),STONE,WALL,n=22); lathe((0,4.74,-.35),[(.12,.7),(0,.74),(-.1,.62)],STONE,BASE,n=22); cone_roof(0,-.35,4.82,.86,1.55); ball((0,6.4,-.35),.07,METAL,GOLD); post((0,6.3,-.35),(0,7.1,-.35),.028,BOARDS,DARK); cloth((.02,7.05,-.35),(.62,7.03,-.35),.38,sway=.1)
        [window(np.cos(a)*.66,4.3,-.35+np.sin(a)*.66,.15,.34,ry=np.pi/2-a) for a in np.arange(5)*TAU/5+np.pi/2]; [window(np.cos(a)*r*1.01,y,-.35+np.sin(a)*r*1.01,.17,.36,ry=np.pi/2-a) for y,a in ((2.9,np.pi/2),(2.9,np.pi/2+.7),(2.9,np.pi/2-.7),(1.75,np.pi/2+.5),(1.75,np.pi/2-.5),(2.9,-np.pi/2),(1.9,-.2),(1.9,np.pi+.2))]; lodgebanner(0,2.72,.72,.46,.95)
        for x,z,rr,h,rf in ((-1.75,1.6,.5,1.95,1),(1.75,1.6,.5,1.95,1),(-1.75,-1.7,.5,2.3,1),(1.75,-1.7,.5,2.3,1)): tower(x,z,rr,h,'roof',y0=.22)
        wall(-1.4,-1.75,1.4,-1.75); wall(-1.8,-1.3,-1.8,1.2); wall(1.8,-1.3,1.8,1.2); wall(-1.4,1.65,-.72,1.65); wall(.72,1.65,1.4,1.65)
        box((0,1.05,1.68),(1.4,1.62,.62),STONE,WALL,caps='t'); box((0,1.9,1.7),(1.56,.14,.76),STONE,BASE); [box((x,2.08,2.0),(.2,.22,.13),STONE,WALL,seg=.5) for x in np.linspace(-.64,.64,5)]; door(0,2.0,.74,1.05,.22); [window(s*.53,1.45,2.0,.11,.24) for s in (-1,1)]; cloth((-.62,1.78,2.05),(-.4,1.78,2.05),.0+.3,n=4,m=4) if 0 else None
        [lantern(s*.62,.95,2.06) for s in (-1,1)]; [box((0,.24+.02-.0*i,2.12+.12*i),(1.0+.1*i,.1-.03*i,.2),STONE,BASE) for i in range(2)]
    elif O:
        for i in range(44):
            a=i/44*TAU
            if abs((a-np.pi/2+np.pi)%TAU-np.pi)<.3: continue
            h=1.45+.22*rng.random(); x,z=np.cos(a)*2.05,np.sin(a)*2.05; rope([(x,.1,z),(x*1.01,h*.6,z*1.01),(x*1.03,h,z*1.03),(x*1.035,h+.32,z*1.035)],[.135,.13,.12,.006],BARK,'#a88458',n=7,m=6,k=1.5)
        for y in (.65,1.2): rope([(np.cos(a)*1.93,y,np.sin(a)*1.93) for a in np.linspace(np.pi/2+.32,np.pi/2+TAU-.32,30)],[.045]*30,BARK,'#8a6a48',n=6,m=40)
        lathe((0,.2,-.25),dense([(1.7,1.12),(0,1.2)],.3),BOARDS,WALL,n=20,k=1.3)
        for i in range(10): a=i/10*TAU+.15; post((np.cos(a)*1.24,.15,-.25+np.sin(a)*1.24),(np.cos(a)*1.14,2.0,-.25+np.sin(a)*1.14),.075,BARK,'#a07c54')
        cone_roof(0,-.25,1.85,1.75,1.7,n=24); lathe((0,3.35,-.25),dense([(.9,.02),(.35,.35),(0,.5),(-.12,.52)],.25),CLOTH,'#ffffff',n=18,dye=1)
        for a in (0,1.05,2.1,3.14,4.2,5.25): rope([(np.cos(a)*.22,3.9,-.25+np.sin(a)*.22),(np.cos(a)*.05,4.3,-.25+np.sin(a)*.05),(-np.cos(a)*.35,4.95,-.25-np.sin(a)*.35)],[.05,.05,.02],BARK,'#a07c54',n=6)
        [rope([(s*.9,2.6,.95),(s*1.35,3.1,1.15),(s*1.3,3.9,1.25),(s*.85,4.4,1.2)],[.15,.13,.09,.006],BONE,BN,n=9,m=12) for s in (-1,1)]; door(0,.98,.72,1.1,.2); skull((0,1.95,1.3),.36,horn=1,eye=GLOW); [window(np.cos(a)*1.17,1.15,-.25+np.sin(a)*1.17,.2,.28,ry=np.pi/2-a) for a in (np.pi/2+.75,np.pi/2-.75,0,np.pi)]
        for x in (-.85,.85):
            for dx in (-.26,.26):
                for dz in (-.26,.26): post((x+dx*1.15,.1,2.0+dz*1.15),(x+dx,2.55,2.0+dz),.06,BARK,'#a07c54')
            box((x,2.35,2.0),(.86,.09,.86),BOARDS,WOOD,grain='x'); [beam((x-.42,y,2.0+s*.4),(x+.42,y,2.0+s*.4),.04,.07,BARK,'#a07c54') for y in (2.55,2.72) for s in (-1,1)]; [post((x+dx,2.35,2.0+dz),(x+dx,3.0,2.0+dz),.04,BARK,'#a07c54') for dx in (-.36,.36) for dz in (-.36,.36)]; cone_roof(x,2.0,2.95,.72,.65); lodgebanner(x,2.3,2.46,.42,.9)
        beam((-.8,2.1,2.05),(.8,2.1,2.05),.12,.12,BARK,'#8a6a48'); [rope([(s*.55,.2,2.3),(s*.72,1.0,2.45),(s*.5,1.7,2.42),(s*.12,2.0,2.3)],[.13,.11,.07,.006],BONE,BN,n=8,m=10) for s in (-1,1)]; [brazier(x,2.15) for x in (-1.6,1.6)]; skull((0,2.3,2.15),.24,horn=1)
        [spike((np.cos(a)*2.2,.12,np.sin(a)*2.2),(np.cos(a)*2.55,.75,np.sin(a)*2.55),.085) for a in np.arange(13)/13*TAU+np.pi/2+.24]
    else:
        lathe((0,.24,-.35),dense([(1.75,1.12),(.4,1.2),(0,1.32)],.3),RUBBLE,WALL,n=24); lathe((0,2.0,-.35),[(.2,1.26),(.2,1.32),(0,1.32),(-.15,1.12)],STONE,BASE,n=24); lathe((0,2.2,-.35),[(0,1.3),(0,.1)],STONE,BASE,n=24); [spike((np.cos(a)*1.24,2.1,-.35+np.sin(a)*1.24),(np.cos(a)*1.5,2.85,-.35+np.sin(a)*1.5),.09) for a in np.arange(12)/12*TAU]
        lathe((0,2.2,-.35),dense([(1.95,.74),(0,.86)],.3),RUBBLE,WALL,n=20); lathe((0,3.2,-.35),[(.08,.83),(.08,.86),(-.08,.86),(-.08,.83)],CLOTH,'#ffffff',n=20,dye=1); lathe((0,4.12,-.35),[(.2,.88),(.2,.94),(0,.94),(-.14,.76)],STONE,BASE,n=20); [spike((np.cos(a)*.9,4.2,-.35+np.sin(a)*.9),(np.cos(a)*1.15,4.95,-.35+np.sin(a)*1.15),.075) for a in np.arange(8)/8*TAU+.2]
        cone_roof(0,-.35,4.3,.9,2.5,n=8); crystal(0,7.35,-.35,.2,.5,BOB); [window(np.cos(a)*.81,2.95,-.35+np.sin(a)*.81,.19,.5,ry=np.pi/2-a) for a in np.arange(6)/6*TAU+np.pi/2]; [window(np.cos(a)*1.17,1.25,-.35+np.sin(a)*1.17,.18,.48,ry=np.pi/2-a) for a in (np.pi/2+.55,np.pi/2-.55,0,np.pi,-np.pi/2)]
        for x,z,h in ((-1.7,1.6,2.0),(1.7,1.6,2.0),(-1.7,-1.65,2.5),(1.7,-1.65,2.5)): tower(x,z,.48,h,'roof',y0=.22)
        wall(-1.4,-1.7,1.4,-1.7); wall(-1.75,-1.3,-1.75,1.2); wall(1.75,-1.3,1.75,1.2); wall(-1.4,1.62,-.65,1.62); wall(.65,1.62,1.4,1.62)
        box((0,1.0,1.62),(1.35,1.55,.5),STONE,BASE,caps='t'); door(0,1.9,.7,1.0,.22); skull((0,2.05,1.85),.4,eye=GLOW,horn=1); ribs(0,2.0,3,.17,.52,1.35,.15); [skull((s*.95,.36,2.12),.15,eye=GLOW,ry=s*.3) for s in (-1,1)]; banner(1.35,2.1,h=1.5); banner(-1.6,2.1,h=1.5); skull((0,3.75,.55),.26,eye=GLOW)
def rubble(big):
    k=2.1 if big else 1.; R=np.random.default_rng(4 if big else 9); box((0,.05,0),(2.05*k,.1,2.05*k),EARTH,'#6a5c50',bev=.05,caps='t'); lay=STONE if K else BARK if O else RUBBLE; ti=WALL if not O else '#7a5c3c'
    for i in range(9 if big else 6):   # broken walls
        a=i/(9 if big else 6)*TAU+.3; h=.3+R.random()*(1.5 if big else .8); x,z=np.cos(a)*.75*k,np.sin(a)*.75*k; w=.42*k
        if O: [post((x+(j-1)*.17,.08,z),(x+(j-1)*.2+R.normal(0,.08),h*(.6+.5*R.random()),z+R.normal(0,.06)),.075,BARK,ti) for j in range(3)]
        else:
            n=4; tops=[h*(.55+.6*R.random()) for _ in range(n+1)]
            for s in (-1,1): G(turn([[(x-w/2+w*j/n,.08+(tops[j])*(1-v),z+s*.12) for j in range(n+1)] for v in (0,.5,1)],np.array([x,0,z]),np.pi/2-a),lay,ti,out=turn(np.array([x,0,z+s]),np.array([x,0,z]),np.pi/2-a)-np.array([x,0,z]))
            G(turn([[(x-w/2+w*j/n,.08+tops[j],z+s*.12) for j in range(n+1)] for s in (-1,1)],np.array([x,0,z]),np.pi/2-a),lay,ti,out=(0,1,0)); [G(turn([[(x+q*w/2,.08+tops[0 if q<0 else -1]*(1-v),z+s*.12) for s in (-1,1)] for v in (0,1)],np.array([x,0,z]),np.pi/2-a),lay,ti,out=turn(np.array([x+q,0,z]),np.array([x,0,z]),np.pi/2-a)-np.array([x,0,z])) for q in (-1,1)]
    for i in range(34 if big else 18): s=.07+R.random()*.13; p=(R.random(2)-.5)*1.75*k; ball((p[0],.08+s*.5,p[1]),s,ROCK if not O else BARK,BASE,n=7,rough=.3,seed=i,s=(1.2,.7,1),k=2)
    for i in range(6 if big else 4): p=(R.random(2)-.5)*1.2*k; an=R.random()*6; l=.5*k; post((p[0],.12,p[1]),(p[0]+np.cos(an)*l,.2+.45*R.random(),p[1]+np.sin(an)*l),.05,BARK,'#3a3230')
    for i in range(8 if big else 5): p=(R.random(2)-.5)*1.1*k; ball((p[0],.13,p[1]),.05,BONE,'#ff5a1e',n=6,glow=.8)
    if D or O: skull((.3*k,.25,.35*k),.14*(1.3 if big else 1),ry=.5)
    post((-.6*k,.1,-.45*k),(-.4*k,1.0,-.45*k),.03,BOARDS,DARK); cloth((-.42*k,.92,-.45*k),(-.12*k,.88,-.45*k),.4,tail=.15)
def gilding(lv):
    e=1.1
    for s in (-1,1): beam((-e,.215,s*1.07),(e,.215,s*1.07),.05,.05,METAL,GOLD); beam((s*1.07,.215,-e),(s*1.07,.215,e),.05,.05,METAL,GOLD)
    P=[(-.98,-.98),(.98,-.98)]+([(-.98,.98),(.98,.98)] if lv>2 else [])
    for x,z in P: post((x,.2,z),(x,1.72,z),.032,METAL,GOLD); cloth((x,1.64,z),(x-np.sign(x)*.34,1.64,z),.42,tail=-.08,n=5,m=5); (skull((x,1.8,z),.08,eye=GLOW) if not K else ball((x,1.77,z),.06,METAL,GOLD,n=8))
    if lv>2: [(post((x,.2,1.03),(x,.5,1.03),.03,METAL,GOLD),lantern(x,.6,1.03)) for x in (-.6,.6)]
B={'barracks':barracks,'range':range_,'pikeyard':pikeyard,'warlodge':warlodge,'stable':stable,'magetower':magetower,'temple':temple,'aerie':aerie,'workshop':workshop,'tower':tower_,'market':market,'keep':keep,'ruin':lambda:rubble(0),'ruin_big':lambda:rubble(1),'level2':lambda:gilding(2),'level3':lambda:gilding(3)}
if __name__=='__main__':
    out=[]; names=[a for a in sys.argv[3:] if a[0]!='-'] or list(B)
    for n in names: B[n](); pack(n,out,pivot=(.74,.66,.62))
    path=sys.argv[1]+'/'+FAC+'.bin'
    if len(names)<len(B) and os.path.exists(path): out=merge(path,out) # only these were built again: the rest stay as they are
    save(path,out)
