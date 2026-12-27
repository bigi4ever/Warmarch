# All soldiers, one short recipe each. Build: OUT=assets/models/NAME python tools/soldiers/units.py NAME
from kit import *
import sys
def footman():
    rig(HUMAN); import footman as f
def grunt(): rig(ORC); import grunt as g
# ---- the kingdom -------------------------------------------------------------------------------------------------
def archer():
    rig(HUMAN); legs('hose:#5b4a34','boot'); tunic('cloth:#5f7038',.6,trim='#3c4a24'); belt(); pouch(); arms('cloth:#c9b98f',None,None,'leather'); 
    for sd,L in ((-1,'L'),(1,'R')): add('brace'+L,loft(resample([(.002,1.06,.306*sd,.056,.054),(.002,1.055,.306*sd,.064,.061),(.006,.93,.314*sd,.051,.049),(.006,.925,.314*sd,.042,.04)],6),16),'leather','fa'+L,radial(),kind='bracer')
    strap(); head('skin'); hood('cloth'); quiver('leather'); bow('haft:#7a4a26')
def spearman():
    rig(HUMAN); legs('hose','boot',True); parts_=footbody(); head('skin'); aventail(); mantle(); arms('mail','steel',None,'leather'); kettle(); spear(2.05,.8); kite_shield()
def footbody():
    torso_=[(0,.80,0,.17,.2),(0,.93,0,.155,.182),(0,1.04,0,.145,.17),(.004,1.18,0,.165,.195),(.008,1.32,0,.172,.215),(.0,1.42,0,.14,.205),(-.008,1.48,0,.1,.13),(-.01,1.53,0,.075,.08)]
    add('hauberk',loft(resample(torso_,12),26,2.3),'mail',cloth_w,radial()); add('mailskirt',folds(loft(resample([(0,.93,0,.162,.19),(0,.8,0,.17,.202),(0,.66,0,.184,.218)],7),32,2.2),.004,7,.9,.6),'mail',cloth_w,radial(),hem=1)
    tunic('cloth',.68,.92); belt()
def kettle(mat='steel'):
    hc=np.array(CFG['head']); R=[(0,.02,0,.135,.118),(0,.022,0,.215,.2),(0,.03,0,.218,.203),(0,.062,0,.15,.133)]+[(0,.062+np.sin(f)*.135,0,.147*np.cos(f)**.8+.001,.13*np.cos(f)**.8+.001) for f in np.linspace(.05,np.pi/2,8)]
    add('kettle',loft(R,32,2.05)+hc,mat,'head',radial(),kind='dome',dens=1.2); add('kband',loft([(0,.066,0,.149,.132),(0,.067,0,.155,.138),(0,.092,0,.153,.136),(0,.093,0,.146,.129)],32,2.05)+hc,'brass','head',radial(),kind='brow')
def berserker():
    rig(HUMAN); legs('cloth','boot'); torso('skin'); fur_kilt('fur:#6a4a30',.62); belt('leather','iron'); bare_arms('skin','leather',1.16); widen(1.14); strap(k=1.08); add('collar',loft(resample([(.0,1.62,0,.1,.105),(0,1.6,0,.15,.17),(0,1.52,0,.22,.31),(0,1.42,0,.23,.345),(0,1.4,0,.21,.33)],8),40,2.1),'fur:#6a4a30',fur_w,radial(),kind='mantle')
    CFG['beard']='#a4532a'; head('skin'); hair('hair:#a4532a',1.06,.05); beard('hair:#a4532a',.26,.085); J['head']=(0,1.53,0); great_axe(1.2,.32)
def fur_kilt(mat,hem,dye=None):
    a=.03 if orc() else 0; K=loft(resample([(0,.97,0,.165+a,.19+a),(0,.86,0,.19+a,.22+a),(0,hem+.08,0,.22+a,.25+a),(0,hem,0,.225+a,.258+a)],8),40,2.2); i=np.arange(41)%40; K[-1,:,1]-=.05*np.abs(np.sin(i*1.9)); add('fkilt',K,mat,cloth_w,radial(),kind='kilt')
def robed(mat,trim,**k): toes(); robe(mat,trim=trim,**k)
def mage():
    rig(HUMAN); robed('cloth','#e0b85a'); wide_sleeves('cloth',trim='#e0b85a',skin='skin'); belt('leather','gold'); mantle('cloth',kind='mantle'); CFG['beard']='#d8d2c4'; hc=head('skin','eye:#3a6a9a'); hair('hair:#cfc8ba',1.05,.1); beard('hair:#d8d2c4',.36,.085); hat('cloth','#e0b85a')
    x,y,z=staff(1.8,.88); crook(x,y,z); gem((x+.09,y,z),.05,'#7fd0ff')
def crook(x,y,z,mat='haft',r=.09):
    for i in range(3): a=i*2.094; d=np.array([0,np.cos(a),np.sin(a)]); add('claw%d'%i,rope([np.array([x-.03,y,z])+d*.01,np.array([x+.03,y,z])+d*.055,np.array([x+.1,y,z])+d*.075,np.array([x+.17,y,z])+d*.04],[.014,.014,.011,.004],7),mat,'sword',radial())
def hat(mat,trim):
    hc=np.array(CFG['head']); R=[(0,.048,0,.13,.115),(0,.05,0,.26,.25),(0,.058,0,.262,.252),(0,.075,0,.15,.138),(0,.1,0,.14,.128),(-.005,.2,0,.112,.104),(-.03,.32,0,.075,.07),(-.085,.43,0,.045,.043),(-.16,.5,0,.022,.021),(-.2,.505,0,.002,.002)]
    P=loft(resample(R,24),34,2.0)+hc; P[2:7,:,1]-=.028*np.cos(np.linspace(0,4*np.pi,35)); add('hat',P,mat,'head',radial(),kind='plain'); add('hband',loft([(0,.082,0,.146,.134),(0,.083,0,.152,.14),(0,.118,0,.143,.131),(0,.119,0,.137,.125)],34)+hc,'gold','head',radial())
def cleric():
    rig(HUMAN); robed('cloth:#d9cfb6','#cfa24a'); wide_sleeves('cloth:#d9cfb6',skin='skin'); belt('leather','gold'); panel('cloth',w=.07,y0=1.38,y1=.25); mantle('cloth',k=1.13,drop=.035); CFG['beard']='#6a4a2c'; head('skin'); hood('cloth:#d9cfb6',point=.4); beard('hair:#6a4a2c',.14,.07)
    x,y,z=staff(1.8,.88); a=np.linspace(0,2*np.pi,19); add('halo',[[np.array([x+.12,y,z])+np.array([np.cos(t)*(.1+.014*np.cos(q)),np.sin(t)*(.1+.014*np.cos(q)),.014*np.sin(q)]) for q in np.linspace(0,2*np.pi,8)] for t in a],'gold','sword',radial()); gem((x+.12,y,z),.045,'#fff0a0')
    for i in range(8): t=i*np.pi/4; d=np.array([np.cos(t),np.sin(t),0]); add('ray%d'%i,tube(np.array([x+.12,y,z])+d*.11,np.array([x+.12,y,z])+d*(.17 if i%2 else .2),.011,.001,6,rows=3),'gold','sword',radial())
def rider_k(cloak=True):
    rig(HUMAN); legs('hose','boot',True); footbody(); head('skin'); aventail(); mantle(); arms('mail','steel','steel','leather')
def knight():
    rider_k(); helmet('steel','gold',True); hc=np.array(CFG['head']); add('plume',rope([hc+[.05,.21,0],hc+[-.03,.3,0],hc+[-.14,.29,0],hc+[-.24,.17,0],hc+[-.27,.05,0]],[.012,.05,.06,.045,.006],9,flat=.55),'cloth','head',radial(),kind='plain'); cape(y1=.62,w1=.36); sword(); kite_shield()
def gryphon_rider():
    rider_k(); helmet('steel','gold',True); hc=np.array(CFG['head'])
    for sd in (-1,1):
        for i in range(3): add('wng%d%d'%(sd,i),rope([hc+[.01,.075+.02*i,.12*sd],hc+[-.05,.13+.035*i,.16*sd],hc+[-.17+.03*i,.17+.05*i,.17*sd]],[.018,.022,.003],7,flat=.4),'gold','head',radial())
    cape(y1=.7,w1=.34); spear(1.9,.6)
def worker_k():
    rig(HUMAN); legs('hose:#6a5538','boot'); tunic('cloth:#a88350',.66,trim='#6b4a28'); belt(); pouch(); apron(); arms('cloth:#d8c9a4',None,None,'skin',False); head('skin'); hair(); CFG['beard']='#5a3a22'
    hc=np.array(CFG['head']); add('straw',loft(resample([(0,.045,0,.13,.115),(0,.047,0,.24,.235),(0,.056,0,.24,.235),(0,.078,0,.15,.138),(0,.13,0,.13,.12),(0,.18,0,.09,.083),(0,.19,0,.003,.003)],12),30)+hc,'cloth:#d3b266','head',radial(),kind='plain'); hammer()
def apron(): panel('cloth',w=.11,y0=1.3,y1=.55,follow=('tunic','tskirt'),name='apron')
def hammer(m='iron'):
    gx,gy,gz=hand(); haft(-.1,.42); add('hh',box((gx+.4,gy,gz),(.05,.1,.05)),m,'sword',radial())
# ---- the clans ---------------------------------------------------------------------------------------------------
def orc_mid(k=.86,straps=True,bracer='leather',boot='boot'):
    rig(ORC); orc_legs(toe='boot',boot=boot); orc_torso(straps=straps); orc_kilt(); orc_arms(bracer=bracer); widen(k)
def axethrower():
    orc_mid(.87); orc_mantle('hide:#6b5138'); orc_head(); 
    gx,gy,gz=hand(); haft(-.1,.42,.0165); axe_blade(gx+.34,gy,gz,'steel',-1,.17,.085); add('sock',box((gx+.34,gy,gz),(.036,.03,.027)),'iron','sword',radial())
    for i,(z,s) in enumerate(((-.1,1),(.1,-1))):  # two more on the back
        a,b=np.array([-.25,1.05,z]),np.array([-.3,1.6,-z*1.3]); add('spare%d'%i,rope([a,b],[.016,.016],8),'haft','chest',radial()); d=(b-a)/np.linalg.norm(b-a); c=a+d*.46; R=[]
        for t in np.linspace(0,1,7): R.append([c+np.array([0,0,s*(-.02+t*.17)])+d*(.03+.085*t**1.6)*u+np.array([(.015*(1-t)+.001)*v,0,0]) for u,v in ((-1,0),(0,1),(1,0),(0,-1),(-1,0))])
        add('spb%d'%i,R,'steel','chest',radial())
def trapper():
    orc_mid(.88,False); tunic('hide:#7a5c3a',.72); belt('leather','bone'); orc_head(False); hood('fur:#6f5c48',kind='mantle',k=1.14,point=.2,face=.66); hc=np.array(CFG['head'])
    # the beast's head worn as a hood: ears, snout, teeth
    for sd in (-1,1): add('bear%d'%sd,rope([hc+[-.03,.2,.09*sd],hc+[-.03,.27,.12*sd],hc+[-.02,.32,.125*sd]],[.04,.034,.004],8,flat=.5),'fur:#6f5c48','head',radial()); add('beye%d'%sd,box(tuple(hc+[.14,.17,.055*sd]),(.012,.012,.014)),'iron:#1a1512','head',radial())
    add('snout',rope([hc+[.06,.19,0],hc+[.17,.175,0],hc+[.24,.15,0],hc+[.25,.145,0]],[.075,.062,.042,.02],10,flat=.75),'fur:#6f5c48','head',radial()); add('bnose',box(tuple(hc+[.25,.16,0]),(.016,.016,.024)),'iron:#1a1512','head',radial())
    for sd in (-1,1):
        for x in (.16,.2,.23): add('bt%d%.2f'%(sd,x),tube(hc+[x,.135,.04*sd*(1.2-x*2)],hc+[x+.005,.09,.04*sd*(1.2-x*2)],.009,.001,6,rows=3),'bone','head',radial())
    cape('fur:#6f5c48',1.48,.5,.2,.3,ragged=.08); 
    x,y,z=spear(2.2,.85,'bone',leaf=.055,tl=.32)
    for s in (1,-1): add('barb%d'%s,rope([(x-.01,y,z),(x+.06,y+.09*s,z),(x+.16,y+.1*s,z)],[.018,.014,.002],7),'bone','sword',radial())
    for i in range(3): add('fth%d'%i,rope([(x-.1-.05*i,y,z),(x-.16-.05*i,y-.1,z+.01),(x-.2-.05*i,y-.2,z)],[.006,.02,.003],6,flat=.3),'cloth','sword',radial(),kind='plain')
    a=np.linspace(0,2*np.pi,17); add('trap',[[np.array([-.02,.8,.29])+np.array([np.cos(t)*(.1+.011*np.cos(q)),np.sin(t)*(.1+.011*np.cos(q)),.011*np.sin(q)]) for q in np.linspace(0,2*np.pi,7)] for t in a],'iron','hips',radial())
    for i in range(10): t=i*.628; d=np.array([np.cos(t),np.sin(t),0]); add('tt%d'%i,tube(np.array([-.02,.8,.29])+d*.1,np.array([-.02,.8,.29])+d*.055,.009,.001,5,rows=3),'iron','hips',radial(),dens=.6)
def bloodrager():
    rig(ORC); red='orcskin:#7e7a38'; orc_legs(cuff='fur:#3a2620',trousers='hide:#4a2a20'); orc_torso(red); orc_kilt(hide='fur:#3a2620'); orc_arms(red,'iron'); orc_plate(1); orc_plate(-1); widen(1.12); orc_head(False,red,'eye:#ff4a1e',at=(.1,1.75,0)); horned(1.2)
    great_axe(1.35,.36,k=1.25)
    for i in range(3): z=(i-1)*.12; c=np.array([.235-.03*abs(i-1),.88,z]); add('trophy%d'%i,loft(resample([(0,.05,0,.02,.02),(0,.035,0,.05,.045),(0,0,0,.056,.05),(.008,-.04,0,.036,.032),(.01,-.06,0,.01,.01)],7),12)+c,'bone','hips',radial(),kind='body')
def horned(k=1.,mat='iron'): dome(mat,mat,1.08,np.array(CFG['head'])+[-.015,0,0]); horns('bone',k,up=1.15)
def shaman():
    rig(ORC); robe('hide:#6b4c30',kind='plain',ragged=.07,y1=.08); toes('orcskin'); orc_arms(bracer='fur'); widen(.86); panel('cloth',w=.085,y0=1.2,y1=.3); belt('leather','bone'); orc_mantle('fur:#7a6248'); hc=orc_head(False,eye='eye:#ff8a2a')
    # a skull with antlers over the brow, feathers behind
    add('mask',loft(resample([(-.01,.24,0,.02,.02),(-.005,.215,0,.09,.085),(.0,.14,0,.145,.125),(.012,.08,0,.145,.12),(.03,.05,0,.12,.095)],9),26)+hc,'bone','head',radial(),kind='body')
    for sd in (-1,1):
        A=[hc+[0,.17,.08*sd],hc+[-.02,.27,.15*sd],hc+[-.0,.4,.2*sd],hc+[.05,.52,.19*sd]]; add('ant%d'%sd,rope(A,[.022,.019,.015,.003],8),'bone','head',radial()); add('ant2%d'%sd,rope([A[1],A[1]+[.08,.06,.03*sd],A[1]+[.12,.13,.02*sd]],[.015,.012,.002],7),'bone','head',radial()); add('ant3%d'%sd,rope([A[2],A[2]+[-.07,.05,.05*sd],A[2]+[-.09,.12,.06*sd]],[.013,.01,.002],7),'bone','head',radial())
    for i in range(5): a=(i-2)*.35; add('fea%d'%i,rope([hc+[-.1,.12,.04*(i-2)],hc+[-.17,.25,.09*(i-2)],hc+[-.24,.36,.13*(i-2)]],[.006,.028,.004],7,flat=.3),'cloth','head',radial(),kind='plain')
    for i in range(9): a=-1.2+i*.3; c=np.array([np.cos(a)*.24,1.33-.05*np.cos(a)*1.2,np.sin(a)*.27]); add('bead%d'%i,box(tuple(c),(.016,.026,.016)),'bone','chest',radial())
    x,y,z=staff(1.85,.9,r=.02); crook(x,y,z,'bone'); gem((x+.09,y,z),.055,'#ff8a2a')
def drummer():
    orc_mid(1.0,bracer='fur'); orc_mantle(); orc_head()
    c=np.array([.5,.98,0]); a=np.linspace(0,2*np.pi,29); prof=[(-.21,.215),(-.21,.225),(-.19,.235),(0,.262),(.19,.235),(.21,.225),(.21,.215)]
    add('drum',[np.stack([c[0]+np.cos(a)*r,np.full_like(a,c[1]+h),c[2]+np.sin(a)*r],1) for h,r in prof],'cloth','chest',radial(),kind='plain')
    for s in (1,-1): add('head%d'%s,[np.stack([c[0]+np.cos(a)*r,np.full_like(a,c[1]+s*(.214+.004*(1-r/.24))),c[2]+np.sin(a)*r],1) for r in (.236,.2,.12,.004)],'hide:#c9ad82','chest',facing(0,s,0)); add('hoop%d'%s,[np.stack([c[0]+np.cos(a)*r,np.full_like(a,c[1]+s*h),c[2]+np.sin(a)*r],1) for h,r in ((.18,.238),(.18,.25),(.215,.248),(.215,.232))],'iron','chest',radial(),riv='edge')
    for i in range(12): t=i*2*np.pi/12; u=t+.26; P=lambda t,h:c+np.array([np.cos(t)*.268,h,np.sin(t)*.268]); add('cord%d'%i,rope([P(t,-.18)*[1,1,1],P((t+u)/2,0)+0,P(u,.18)],[.007,.007,.007],5),'cloth:#d8c9a0','chest',radial(),dens=.4,kind='plain')
    for sd in (-1,1): add('dst%d'%sd,rope([c+[-.12,.12,.2*sd],np.array([.12,1.4,.24*sd]),np.array([-.05,1.56,.17*sd]),np.array([-.24,1.3,.06*sd])],[.018,.02,.02,.016],7,flat=.5),'leather','chest',radial())
    gx,gy,gz=hand()
    for sd,b in ((1,'sword'),(-1,'shield')):
        if sd<0: J['shield']=(gx,gy,-gz)
        add('stick%d'%sd,tube((gx-.08,gy,gz*sd),(gx+.32,gy,gz*sd),.014,.012,7,rows=4),'haft',b,radial(),kind='haft'); add('knob%d'%sd,loft([(0,-.04,0,.002,.002),(0,-.03,0,.03,.03),(0,0,0,.043,.043),(0,.03,0,.03,.03),(0,.04,0,.002,.002)],10)+np.array([gx+.33,gy,gz*sd]),'hide:#c9ad82',b,radial())
def wolfrider(): orc_mid(.9); orc_mantle(); orc_plate(1); orc_head(); axe(); 
def vulture_rider(): 
    orc_mid(.84); orc_mantle('fur:#4a3c34'); orc_head(); hc=np.array(CFG['head']); add('gog',loft([(0,.0,0,.139,.122),(0,.002,0,.149,.13),(0,.036,0,.148,.129),(0,.038,0,.137,.12)],28)+hc+[.0,.0,0],'leather','head',radial()); axe(L=.5)
def worker_o(): orc_mid(.84); orc_head(True); hammer()
# ---- the dead ----------------------------------------------------------------------------------------------------
def bones(**k): rig(HUMAN); skel_body(); skel_legs(); skel_arms()
def loin(mat='rag',y1=.5): 
    for s0,nm in ((0,'f'),(np.pi,'b')):
        aa=np.linspace(s0-.8,s0+.8,15); R=[]
        for t in np.linspace(0,1,10):
            y=.985-t*(.985-y1); hem=(.05*np.abs(np.sin(np.arange(15)*2.1)))*(t>.99); R.append(np.stack([np.cos(aa)*(.115+.06*t),np.full_like(aa,y)+hem,np.sin(aa)*(.185+.03*t)],1))
        R=np.array(R); R[...,0]+=np.sign(np.cos(s0))*np.sin(aa*7+1)*.014*ss(.95,.6,R[...,1]); add('loin'+nm,R,mat,cloth_w,lambda p,P:p*np.array([1,0,1]),kind='panel')
    add('lbelt',ring(.985,.125,.19,.022,.012),'leather','hips',radial(),kind='belt')
def skeleton():
    bones(); loin(); skull(); dome('iron:#6a5a48','iron:#6a5a48',.99,np.array(CFG['head'])+[-.01,.005,0]); 
    for sd,L in ((1,'R'),): add('sp',shell([(0,1.52,.25*sd,.05,.05),(0,1.5,.26*sd,.09,.085),(0,1.44,.275*sd,.115,.105),(0,1.38,.28*sd,.118,.108)],-3.0,3.0,18),'iron:#6a5a48',share('chest','ua'+L),radial(),riv='edge')
    sword('steel','iron'); shield_dead()
def shield_dead(): J['shield']=(.03,.98,-.365); round_shield('orcshield:','iron:#6a5a48',.25)
def bonearcher(): bones(); loin(); skull(); hood('rag',kind='mantle',point=.8); quiver('leather','cloth:#9aa08a'); bow('bone','bone','steel','cloth:#9aa08a')
def bonepike():
    bones(); loin(); D='steel:#75706c'; add('plate',loft(resample([(0,1.0,0,.13,.17),(0,1.005,0,.15,.185),(.0,1.1,0,.155,.19),(.008,1.28,0,.182,.225),(.004,1.4,0,.165,.225),(0,1.46,0,.12,.16),(0,1.47,0,.1,.13)],14),32,2.3),D,'chest',radial(),riv='edge')
    for sd,L in ((-1,'L'),(1,'R')):
        add('sp'+L,shell([(0,1.52,.25*sd,.05,.05),(0,1.505,.26*sd,.1,.095),(0,1.44,.275*sd,.13,.12),(0,1.37,.285*sd,.132,.122)],-3.05,3.05,20),D,share('chest','ua'+L),radial(),riv='edge'); add('sspk'+L,tube((0,1.5,.29*sd),(0,1.6,.38*sd),.022,.002,8,rows=4),D,share('chest','ua'+L),radial()); add('gre'+L,shell([(-.004,.46,.125*sd,.05,.05),(-.004,.45,.125*sd,.066,.062),(-.016,.3,.127*sd,.062,.056),(-.02,.14,.13*sd,.05,.046)],-1.9,1.9,13),D,'sh'+L,radial(),riv='ends')
    skull(); dome(D,'iron',1.03,nose=True); hc=np.array(CFG['head']); add('crst',rope([hc+[.05,.2,0],hc+[0,.3,0],hc+[-.1,.29,0],hc+[-.18,.18,0]],[.01,.03,.034,.006],8,flat=.4),'cloth','head',radial(),kind='plain')
    x,y,z=spear(2.35,.9,'steel',leaf=.045,tl=.34); axe_blade(x-.03,y,z,'steel',-1,.17,.07,'hal'); add('hk',rope([(x-.03,y,z),(x-.03,y+.1,z),(x-.08,y+.15,z)],[.018,.014,.002],7),'steel','sword',radial())
def ghoul():
    rig(HUMAN); sk='skin:#8b9a7a'; J.update(head=(.06,1.5,0)); CFG['sores']=1
    for sd,L in ((-1,'L'),(1,'R')):
        hz,kz,az=.105*sd,.125*sd,.13*sd
        add('leg'+L,loft(resample([(-.01,.98,hz,.085,.085),(0,.85,hz,.082,.078),(.005,.7,.115*sd,.066,.06),(.012,.55,kz,.054,.052),(.0,.44,kz,.058,.05),(-.012,.32,kz,.052,.046),(-.02,.2,az,.036,.034),(-.02,.08,az,.036,.034)],18),16),sk,lambda p,L=L:(lambda a,b:a*ss(.3,.35,p[:,1])[:,None]+b*(1-ss(.3,.35,p[:,1]))[:,None])(blend('th'+L,'sh'+L,.48,.57)(p),blend('sh'+L,'ft'+L,.07,.13)(p)),radial(),kind='arm')
        add('heel'+L,box((-.03,.04,az),(.05,.036,.036)),sk,'ft'+L,radial(),kind='arm')
        for i in range(3): z=az+(i-1)*.032*sd; add('toe%s%d'%(L,i),rope([(-.01,.05,az),(.08,.045,z),(.14,.03,z*1.02)],[.026,.022,.014],7),sk,'ft'+L,radial(),kind='arm'); add('tcl%s%d'%(L,i),rope([(.135,.03,z*1.02),(.17,.025,z*1.03),(.195,.004,z*1.04)],[.011,.008,.001],6),'bone:#6a5c48','ft'+L,radial())
    T=loft(resample([(0,.84,0,.11,.15),(0,.95,0,.11,.15),(.0,1.05,0,.095,.13),(-.004,1.18,0,.125,.17),(-.008,1.32,0,.15,.205),(-.02,1.42,0,.14,.21),(-.01,1.49,0,.1,.14),(.02,1.55,0,.065,.07),(.04,1.6,0,.06,.06)],26),34,2.1)
    y=T[...,1]; ribs=np.sin((y-1.12)/.052*np.pi*2)*ss(1.08,1.16,y)*ss(1.42,1.34,y)*.007; c=T.mean(1,keepdims=True); d=T-c; d/=np.linalg.norm(d,axis=2,keepdims=True)+1e-6; T=T+d*ribs[...,None]; add('gtorso',T,sk,cloth_w,radial(),kind='flesh')
    for i in range(9): yy=.98+.062*i; add('spn%d'%i,box((-.105-.03*np.sin(i/8*3),yy,0),(.016,.016,.012)),sk,'chest',radial(),kind='flesh',dens=.6)
    loin('rag',.55); bare_arms(sk,None,.8); parts[:]=[p for p in parts if p['name'][:4] not in('fist','thum')]
    for sd,L in ((-1,'L'),(1,'R')):
        wz=.315*sd; add('palm'+L,box((.015,.86,wz),(.036,.04,.026)),sk,'fa'+L,radial(),kind='arm')
        for i in range(4): z=wz+(i-1.5)*.022; o=np.array([.02+.012*i*0,.83,z]); add('fg%s%d'%(L,i),rope([o,o+[.03,-.07,(i-1.5)*.008],o+[.05,-.12,(i-1.5)*.014]],[.013,.012,.009],7),sk,'fa'+L,radial(),kind='arm'); add('cl%s%d'%(L,i),rope([o+[.048,-.115,(i-1.5)*.014],o+[.085,-.175,(i-1.5)*.02],o+[.14,-.21,(i-1.5)*.02]],[.0125,.009,.001],7),'bone:#d8cba8','fa'+L,radial())
    J['sword']=(.02,.835,.315); head(sk,None) if 0 else skull('skin:#8b9a7a','#ff5a3a',at=(.07,1.64,0)); hc=np.array(CFG['head'])
    parts[:]=[p for p in parts if p['name']!='jaw']; add('jawg',rope([hc+[-.02,-.05,-.078],hc+[.0,-.115,-.074],hc+[.08,-.155,-.045],hc+[.12,-.155,0],hc+[.08,-.155,.045],hc+[.0,-.115,.074],hc+[-.02,-.05,.078]],[.014,.024,.026,.03,.026,.024,.014],9),sk,'head',radial(),kind='flesh')
    for sd in (-1,1):
        for i,z in enumerate((.012,.034,.05)): add('tl%d%d'%(sd,i),tube(hc+[.118-.012*i*i,-.135,z*sd],hc+[.13-.012*i*i,-.098,z*sd],.008,.001,5,rows=3),'bone','head',radial(),dens=.6); add('tu%d%d'%(sd,i),tube(hc+[.112-.008*i,-.072,z*sd],hc+[.118-.008*i,-.112,z*sd],.008,.001,5,rows=3),'bone','head',radial(),dens=.6)
        add('gear%d'%sd,rope([hc+[-.02,.01,.09*sd],hc+[-.06,.05,.15*sd],hc+[-.12,.1,.17*sd]],[.022,.026,.002],8,flat=.4),sk,'head',radial(),kind='flesh')
DARK='cloth:#2b2838'
def deathrider():
    rig(HUMAN); D='steel:#55504f'; legs('hose:#1e1c26','boot:#1c1a22',True,D); 
    add('plate',loft(resample([(0,.96,0,.15,.18),(0,1.0,0,.155,.186),(.0,1.1,0,.165,.196),(.008,1.28,0,.196,.24),(.004,1.4,0,.176,.232),(0,1.47,0,.125,.16),(0,1.52,0,.09,.1)],16),32,2.3),D,'chest',radial(),riv='edge'); K=loft(resample([(0,.98,0,.165,.195),(0,.8,0,.2,.23),(0,.64,0,.225,.26)],8),40,2.2); add('dsk',folds(K,.018,7,.95,.65),'cloth',cloth_w,radial(),kind='hem',trim='#9a958c'); belt('leather','iron')
    arms('mail:#5c5856',D,D,'leather:#26222c'); skull(); dome(D,D,1.05); horns('iron:#3c3836',1.,up=1.1); mantle('cloth',kind='mantle'); cape(DARK,y1=.55,w1=.36,ragged=.1,trim='#4a4858'); sword('steel','iron')
def hexer():
    rig(HUMAN); robe('cloth:#4d3a72',trim='#b9a0e0',ragged=.1); wide_sleeves('cloth:#4d3a72',trim='#b9a0e0',flare=.13); skel_hands(); belt('leather','iron'); mantle('cloth',k=1.14,drop=.04); skull(); hood('cloth:#4d3a72',trim='#b9a0e0',point=1.2)
    for i,z in enumerate((-.2,.2)): c=np.array([.08,.86,z*1.08]); add('fl%d'%i,loft([(0,-.05,0,.002,.002),(0,-.045,0,.03,.03),(0,0,0,.036,.036),(0,.03,0,.014,.014),(0,.055,0,.014,.014),(0,.056,0,.002,.002)],10)+c,'glow:#5fbf3a','hips',radial())
    x,y,z=staff(1.8,.88,'haft:#3a2f3a'); crook(x,y,z,'iron:#4a4456'); gem((x+.09,y,z),.052,'#9dff5a')
def skel_hands():
    n=len(parts); skel_arms(); parts[n:]=[p for p in parts[n:] if p['name'][:3] not in ('hum',)]
def necro():
    rig(HUMAN); robe('cloth:#2c2838',trim='#8a8f78',ragged=.12); wide_sleeves('cloth:#2c2838',trim='#8a8f78',flare=.12); skel_hands(); belt('leather','bone'); panel('cloth',w=.07,y0=1.2,y1=.25); 
    M=loft(resample([(.0,1.56,0,.11,.115),(0,1.54,0,.15,.16),(0,1.47,0,.21,.27),(0,1.38,0,.23,.31),(0,1.36,0,.22,.3)],8),36,2.1); add('bm',M,'cloth',lambda p:fur_w(p),radial(),kind='mantle',trim='#8a8f78')
    for sd in (-1,1):
        for i in range(3): add('ms%d%d'%(sd,i),rope([(-.05-.03*i,1.46,(.2+.03*i)*sd),(-.09-.04*i,1.6,(.26+.03*i)*sd),(-.05-.04*i,1.74-.05*i,(.27+.04*i)*sd)],[.026,.02,.002],8),'bone','chest',radial(),kind='body')
    skull(); hc=np.array(CFG['head'])
    hood('cloth:#2c2838',trim='#8a8f78',point=.6)
    for i in range(7): a=(i-3)*.42; o=hc+[np.cos(a)*.14-.012,.13,np.sin(a)*.128]; add('crn%d'%i,rope([o,o+[.01*np.cos(a),.06,.01*np.sin(a)],o+[.015,.12+.03*(i%2),.02*np.sin(a)]],[.018,.014,.001],7),'bone','head',radial(),kind='body')
    x,y,z=staff(1.75,.85,'bone'); 
    c=np.array([x+.06,y,z]); H=parts; n=len(parts); at=np.array([0,0,0.]); skull('bone','#8dff6a',at=(0,0,0)); S_=np.array([[0,1,0],[1,0,0],[0,0,1.]])
    for p in parts[n:]: p['P']=(p['P']@S_)*.95+c+np.array([.0,0,0]); W=np.zeros_like(p['W']); W[:,B['sword']]=1; p['W']=W; p['out']=radial() if p['name']!='skull' else away(c); p['name']='st_'+p['name']; p['kind']='body' if p.get('kind')!='skull' else 'skull2'
    CFG['head']=hc; CFG['head2']=c
def wraith():
    rig(HUMAN); G='cloth:#66759a'; J['cape']=(0,.95,0); J['extra']=(0,.5,0)
    U=[(-.5,.05,0,.004,.004),(-.42,.12,0,.05,.05),(-.26,.3,0,.12,.13),(-.12,.55,0,.17,.2),(-.03,.8,0,.18,.215),(0,1.0,0,.17,.2),(.004,1.18,0,.186,.225),(.01,1.31,0,.196,.255),(.004,1.40,0,.176,.24),(-.004,1.455,0,.14,.18),(-.004,1.51,0,.095,.105)]
    def w(p): W=np.zeros((len(p),NB)); t=ss(.95,1.16,p[:,1]); e=ss(.85,.35,p[:,1]); W[:,1]=t; W[:,0]=(1-t)*(1-e); W[:,B['cape']]=(1-t)*e*(1-e*.6); W[:,B['extra']]=(1-t)*e*e*.6; return W
    P=folds(folds(loft(resample(U,30),46,2.1),.03,6,1.0,.4),.012,11,1.1,.5,3)[::-1]; add('wrobe',P,G,w,radial(),kind='plain')
    for i in range(8): a=i*.785+.3; q=np.array([np.cos(a),0,np.sin(a)]); y=.92-.05*(i%3); add('wisp%d'%i,rope([np.array([-.02,y,0])+q*.18,np.array([-.14,y-.3,0])+q*.25,np.array([-.36,y-.58,0])+q*.2,np.array([-.62,y-.76-.05*(i%2),0])+q*.12],[.05,.06,.035,.002],7,12,flat=.25),G if i%2 else 'cloth',w,radial(),kind='plain')
    wide_sleeves(G,kind='plain',flare=.14); skel_hands(); mantle('cloth',k=1.2,drop=.04); skull('bone:#a8c4d8','#a8ffe8'); hood(G,kind='plain',point=1.3,k=1.06)
def worker_u(): rig(HUMAN); skel_legs(); robe('cloth:#403a55',kind='plain',ragged=.12,y1=.25); wide_sleeves('cloth:#403a55',kind='plain'); skel_hands(); belt('leather','iron'); skull(); hood('cloth',point=.7); hammer()
if __name__=='__main__':
    n=sys.argv[1]; globals()[n]()
    if n not in('footman','grunt'): finish(n,PAINT,CFG)
