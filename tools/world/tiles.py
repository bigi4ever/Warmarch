# The 16 surfaces that buildings, trees and the ground are covered with. Each is a square that repeats without a seam.
# python tools/world/tiles.py assets/world  ->  color.webp (alpha: leaf shapes), normal.webp, mix.webp (r: hollows, g: roughness, b: metal)
# In each picture: 4 x 4 squares of 512. Colours are kept neutral: the models tint them.
import numpy as np, sys, os
from scipy.ndimage import gaussian_filter
from scipy.spatial import cKDTree
from PIL import Image
OUT=sys.argv[1]; N=512; rng=np.random.default_rng(11)
y,x=np.mgrid[0:N,0:N]/N
def ss(a,b,v): t=np.clip((v-a)/(b-a),0,1); return t*t*(3-2*t)
def noise(f,ax=1.,ay=1.,p=1.6,hi=8):
    """soft repeating noise, 0..1, about f bumps across; ax, ay stretch it"""
    k=np.fft.fftfreq(N,1/N); kx,ky=np.meshgrid(k,k); r=np.hypot(kx/ax,ky/ay); a=np.where((r>f*.6)&(r<f*hi),np.maximum(r,1)**-p,0); z=np.fft.ifft2(np.fft.fft2(rng.standard_normal((N,N)))*a).real; z=(z-z.mean())/z.std(); return np.clip(.5+z*.22,0,1)
def vor(n,jit=.8,sx=1,sy=1):
    g=np.stack(np.meshgrid(np.arange(n*sx),np.arange(n*sy)),-1).reshape(-1,2)+.5+(rng.random((n*sx*n*sy,2))-.5)*jit; g=g/[n*sx,n*sy]; q=np.stack([x.ravel(),y.ravel()],1); sc=np.array([sx,sy])*1.
    t=cKDTree(np.mod(g,1)*[1,1],boxsize=1.); d,i=t.query(np.clip(q,0,.999999),k=2); return d[:,0].reshape(N,N)*n,d[:,1].reshape(N,N)*n,i[:,0].reshape(N,N)
def bricks(rows,cols,gap,jit=.0,rnd=.25,wob=.004):
    X=(x+(noise(6)-.5)*wob*2)%1; Y=(y+(noise(6)-.5)*wob*2)%1; r=np.floor(Y*rows).astype(int)%rows; fy=Y*rows-np.floor(Y*rows); e=np.zeros((N,N)); idn=np.zeros((N,N)); 
    for k in range(rows):
        cuts=np.sort((np.arange(cols)+.5*(k%2)+(rng.random(cols)-.5)*jit)/cols%1); m=r==k; xx=X[m]; i=np.searchsorted(cuts,xx); L=np.where(i==0,cuts[-1]-1,cuts[(i-1)%cols]); R=np.where(i==cols,cuts[0]+1,cuts[i%cols]); ex=np.minimum(xx-L,R-xx); ey=np.minimum(fy[m],1-fy[m])/rows; q=gap*rnd*8; d=np.where((ex<q)&(ey<q),q-np.hypot(q-ex,q-ey),np.minimum(ex,ey)); e[m]=d; idn[m]=k*31+(i%cols)*7
    return e,idn
def rid(i,s=1.): return np.modf(np.abs(np.sin(i*12.9898*s+4.1)*43758.5453))[0]
L=[]
def add(c,h,rough,met=0,alpha=1,k=1.,hollow=None):
    """c: colour (N,N,3) or grey; h: height in metres on a 1 m square"""
    c=c if c.ndim==3 else np.repeat(c[...,None],3,2); gx=(np.roll(h,-1,1)-np.roll(h,1,1))*N/2*k; gy=(np.roll(h,-1,0)-np.roll(h,1,0))*N/2*k; n=np.stack([-gx,-gy,np.ones((N,N))],-1); n/=np.linalg.norm(n,axis=2,keepdims=True)
    big=gaussian_filter(h,10,mode='wrap'); hol=np.clip(.75+(h-big)/(h.std()*3+1e-6)*.35,0,1) if hollow is None else hollow
    L.append((np.dstack([np.clip(c,0,1),np.ones((N,N))*alpha]),n*.5+.5,np.dstack([hol,np.ones((N,N))*rough,np.ones((N,N))*met])))
T=lambda g,*rgb:g[...,None]*np.array(rgb)
# 0 cut stone
e,i=bricks(6,3,.012,.35); r=rid(i); m=ss(.002,.012,e); s=noise(5); f=noise(40,p=1.); cr=ss(.03,0,np.abs(noise(7,p=1.3)-.5))*m
g=(.66+.2*(r-.5)+.18*(s-.5)+.16*(f-.5))*(.5+.5*m)*(1-.22*cr); add(T(g,1.02,1,.96),.012*m+.006*(r-.5)*m+.004*f*m-.004*cr,.86)
# 1 field stones in mortar
a,b,i=vor(7,.75); d=b-a; m=ss(.05,.24,d); r=rid(i); g=(.6+.28*(r-.5)+.2*(noise(30,p=1.)-.5))*(.42+.58*m); add(T(g,1.02,1,.97),.03*m**.6+.004*noise(40),.9)
# 2 plaster
s=noise(3); f=noise(50,p=.8); cr=ss(.012,0,np.abs(noise(4,p=1.5)-.5))*ss(.5,.62,noise(3)); st=ss(.62,.8,noise(4)); g=.8+.12*(s-.5)+.07*(f-.5)-.1*st-.2*cr; add(T(g,1.02,1,.95),.003*s+.0016*f-.003*cr,.93)
# 3 boards, running along y
nb=6; b=np.floor(x*nb); fx=x*nb-b; e=np.minimum(fx,1-fx)/nb; m=ss(.001,.007,e); r=rid(b+3); gr=noise(26,1,.05,1.1,6); g2=noise(60,1,.04,.9,5); kn=ss(.8,.95,noise(7,1,.5)); g=(.6+.3*(r-.5)+.42*(gr-.5)+.22*(g2-.5))*(.35+.65*m)*(1-.35*kn); add(T(g,1.08,.98,.86),.008*m+.005*gr+.002*g2,.85)
# 4 shingles: rows overlapping downwards (y down)
rows,cols=8,6; r0=np.floor(y*rows); fy=y*rows-r0; X=x*cols+.5*(r0%2); ci=np.floor(X); fx=X-ci; r=rid(r0*17+ci%cols*5); lip=.06*r; ed=np.minimum(fx,1-fx)/cols; m=ss(.001,.006,ed); bot=ss(.985-lip,.93-lip,fy); h=.022*fy*bot+.004*r; sh=ss(0,.16,fy)*.45+.55; g=(.62+.34*(r-.5)+.16*(noise(24,1,.3)-.5))*(.45+.55*m*np.maximum(bot,.35))*sh; add(T(g,1,1,1.01),h*m+.002*noise(30),.78)
# 5 thatch: straw running along y, in layers
f=noise(70,1,.045,.8,4); f2=noise(26,1,.08,1.,6); ly=(y*3+.08*np.sin(x*2*np.pi*3)+.1*(noise(12,1,1)-.5))%1; g=(.45+.6*(f-.35)+.35*(f2-.5))*(.55+.5*ss(0,.25,ly)); add(T(np.clip(g+.12,.05,1),1.12,.96,.66),.012*f+.01*f2+.018*ly,.95)
# 6 hides sewn together
a,b,i=vor(3,.7); d=b-a; m=ss(.02,.09,d); r=rid(i); f=noise(20); st=ss(.03,.01,np.abs(d-.12))*(np.sin((x+y*1.7)*2*np.pi*34)>.2); g=(.58+.34*(r-.5)+.34*(f-.5))*(.4+.6*m); c=T(g,1.12,.95,.75); c=c*(1-st[...,None])+st[...,None]*np.array([.8,.7,.5]); add(c,.012*m+.006*f+.003*st,.88)
# 7 bark, along y
w=noise(9,1,.16,1.3,6); w2=noise(30,1,.12,1.1,5); cr=ss(.16,.0,np.abs(w-.5)); g=(.55+.35*(w2-.5)+.25*(w-.5))*(1-.6*cr); add(T(g,1.06,.98,.88),.03*(1-cr)+.01*w2,.95)
# 8 bone and smooth stone
s=noise(4); f=noise(30,p=1.1); cr=ss(.016,0,np.abs(noise(6,p=1.4)-.5)); pit=ss(.72,.84,noise(34)); g=.8+.16*(s-.5)+.12*(f-.5)-.22*cr-.18*pit; add(T(g,1.02,1,.93),.004*s+.002*f-.004*cr-.004*pit,.62)
# 9 metal: hammered, a little worn
d=noise(16,p=1.2); sc=noise(60,1,.12,.8,4); ru=ss(.6,.78,noise(6)); g=.66+.2*(d-.5)+.16*(sc-.5); c=T(g,1,1,1.02); c=c*(1-ru[...,None]*.5)+T(ru*.5*g,.75,.5,.34); add(c,.006*d+.001*sc,.38+.2*sc+.3*ru,1-.55*ru)
# 10 cloth
wv=np.sin(x*2*np.pi*96)*np.sin(y*2*np.pi*96); s=noise(5,1,.4); g=.78+.16*(s-.5)+.05*wv+.06*(noise(40)-.5); add(g,.0006*wv+.012*s,.92)
# 11 rock
a,b,i=vor(4,.95); r=rid(i); s=noise(3); f=noise(12,p=1.3); f2=noise(50,p=.9); cr=ss(.07,.0,b-a); g=(.58+.2*(r-.5)+.28*(f-.5)+.16*(f2-.5))*(1-.4*cr); add(T(g,1.01,1,.98),.05*(r*.5+f)*1.0*(1-.5*cr)+.006*f2,.92)
# 12 grass: thousands of blades
def blades(n,l0,l1,w,hue,shape='blade'):
    c=np.zeros((N,N,3)); h=np.zeros((N,N)); S=2; im=np.zeros((N*S,N*S,4),np.float32)
    from PIL import ImageDraw
    I=Image.new('RGB',(N*S,N*S),(0,0,0)); Hh=Image.new('L',(N*S,N*S),0); D=ImageDraw.Draw(I); E=ImageDraw.Draw(Hh)
    for k in range(n):
        px,py=rng.random(2)*N*S; an=rng.normal(-np.pi/2,.75) if shape=='blade' else rng.random()*6.28; ln=rng.uniform(l0,l1)*S; dx,dy=np.cos(an)*ln,np.sin(an)*ln; q=k/n; col=hue(q,rng.random()); lv=int(40+q*200*rng.uniform(.8,1))
        nx,ny=-np.sin(an)*w*S*rng.uniform(.6,1.2),np.cos(an)*w*S; 
        for ox in (-N*S,0,N*S):
            for oy in (-N*S,0,N*S):
                X0,Y0=px+ox,py+oy
                if not(-60*S<X0<N*S+60*S and -60*S<Y0<N*S+60*S): continue
                P=[(X0+nx,Y0+ny),(X0-nx,Y0-ny),(X0+dx,Y0+dy)] if shape=='blade' else [(X0,Y0),(X0+dx*.35+nx*2,Y0+dy*.35+ny*2),(X0+dx*.75+nx*1.6,Y0+dy*.75+ny*1.6),(X0+dx,Y0+dy),(X0+dx*.75-nx*1.6,Y0+dy*.75-ny*1.6),(X0+dx*.35-nx*2,Y0+dy*.35-ny*2)]
                D.polygon(P,fill=col); E.polygon(P,fill=lv)
    I=np.asarray(I.resize((N,N),Image.LANCZOS))/255.; Hh=np.asarray(Hh.resize((N,N),Image.LANCZOS))/255.; return I,Hh
c,h=blades(9000,16,34,1.5,lambda q,r:tuple(int(v*255) for v in np.array([.62+.2*r,.72+.12*r,.4+.1*r])*(.3+.72*q))); add(c*(.85+.3*noise(4)[...,None]),gaussian_filter(h,.7,mode='wrap')*.03,.95)
# 13 trodden earth with small stones
s=noise(4); f=noise(18,p=1.2); f2=noise(60,p=.7); a,b,i=vor(17,.95); r=rid(i); st=(r>.8)*ss(.42,.26,a); g=.6+.2*(s-.5)+.26*(f-.5)+.16*(f2-.5); c=T(g,1.08,1,.88); c=c*(1-st[...,None])+T(st*(.62+.3*rid(i,2.)),1,1,.98); add(c,.012*f+.003*f2+.016*st*(1-(a/.42)**2),.95)
# 14 leaves: a spray of them on nothing (alpha)
def spray(seed):
    from PIL import ImageDraw
    S=2; I=Image.new('RGBA',(N*S,N*S),(110,110,100,0)); D=ImageDraw.Draw(I); Hh=Image.new('L',(N*S,N*S),0); E=ImageDraw.Draw(Hh); R=np.random.default_rng(seed); n=250
    for k in range(n):
        q=k/n; a=R.random()*6.28; rr=(R.random()**.6)*.4*N*S; px,py=N*S/2+np.cos(a)*rr,N*S/2+np.sin(a)*rr; an=a+R.normal(0,.7); ln=R.uniform(26,44)*S; w=ln*.27; dx,dy=np.cos(an),np.sin(an); g=(.42+.55*q)*(.85+.3*R.random()); col=tuple(int(np.clip(v*g,0,1)*255) for v in (1.,1.,.94))+(255,)
        P=[(px+dx*ln*t-dy*w*b,py+dy*ln*t+dx*w*b) for t,b in ((0,0),(.25,.8),(.55,1),(.8,.6),(1,0),(.8,-.6),(.55,-1),(.25,-.8))]; D.polygon(P,fill=col); D.line([(px,py),(px+dx*ln*.92,py+dy*ln*.92)],fill=tuple(int(v*.72) for v in col[:3])+(255,),width=2*S); E.polygon(P,fill=int(60+190*q))
    return np.asarray(I.resize((N,N),Image.LANCZOS))/255.,np.asarray(Hh.resize((N,N),Image.LANCZOS))/255.
I,h=spray(4); add(I[...,:3],gaussian_filter(h,1.2)*.03,.8,alpha=I[...,3])
# 15 fallen leaves on soft ground
c,h=blades(2600,12,24,2.6,lambda q,r:tuple(int(v*255) for v in np.array([.86,.78-.16*r,.6-.2*r])*(.34+.66*q)*(.75+.35*r)),'leaf'); add(c,gaussian_filter(h,.8,mode='wrap')*.03,.92)
def sheet(k): return np.concatenate([np.concatenate([L[r*4+c][k] for c in range(4)],1) for r in range(4)],0)
def save(a,f,q): Image.fromarray((np.clip(a,0,1)*255).astype(np.uint8)).save(OUT+'/'+f,quality=q,exact=True); print(f,os.path.getsize(OUT+'/'+f)//1024,'KB')
save(sheet(0),'color.webp',80); save(sheet(1),'normal.webp',74); save(sheet(2),'mix.webp',66)
print([tuple(np.round(l[0][...,:3].mean((0,1)),2)) for l in L])
