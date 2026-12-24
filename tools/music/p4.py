from engine import *
import synth as sy
# fa phrygien, 4/4 ; ils n'y voient pas : ils écoutent. La musique s'arrête quand ils tendent l'oreille.
NB=17
S=Song('4_les_veilleurs',[(0,69),(24,70),(40,68),(48,71),(63,74),(64,66),(68,62)],NB*4,tail=6,seed=44)
rng=np.random.default_rng(9)
he=S.track('coeur',None,gain=-11.5,hall=.12,hp=42)
bd=S.track('gc','bdrum',gain=4,hall=.7,lp=1400)
cb=S.track('basse','bass',gain=0,pan=.1,width=.8,hall=.4,lp=1100)
bt=S.track('basse_trem','btrem',gain=-4,pan=-.1,width=.9,hall=.5,lp=1200)
bn=S.track('basson','bassoon',gain=-1,pan=-.2,hall=.8,lp=3000)
tb=S.track('trombone','trombone',gain=3,pan=.3,hall=.8,lp=1800)
cs=S.track('cellosolo','cellosolo',gain=0,pan=.15,hall=.9,lp=4200)
cl=S.track('legno_c','cspic',gain=10,pan=.38,width=1.3,hall=.55,room=.35,hp=170,lp=5200)
al=S.track('legno_a','aspic',gain=11,pan=-.45,width=1.3,hall=.6,room=.35,hp=300,lp=5500)
wd=S.track('bois',None,gain=-23,hall=.6,room=.6,lp=5000)
ct=S.track('trem_c','ctrem',gain=-1,pan=.4,width=1.4,hall=.7,lp=4500)
at=S.track('trem_a','atrem',gain=-2,pan=.1,width=1.4,hall=.8,lp=5000)
vt=S.track('trem_v','vtrem',gain=-3,pan=-.4,width=1.5,hall=.9,lp=6500)
bl=S.track('cloche','tubbell',gain=2,pan=.6,width=1.3,hall=1.3,dry=.12,lp=2200)
sc=S.track('frottis','cymscrape',gain=0,pan=-.6,hall=.9,dry=.5,hp=500,lp=7000)
gg=S.track('gong','gongscrape',gain=-3,pan=.3,hall=1,dry=.5,lp=1500)
tr=S.track('timb_roul','timproll',gain=1,hall=.6,lp=1500)
wn=S.track('air',None,gain=-33,hall=.5)
f=lambda *a:[(i/(len(a)-1),v) for i,v in enumerate(a)]
w=sy.wind(S.body+2,90,420,18,.14); w*=np.clip((len(w)/SR-np.arange(len(w))/SR)/4,0,1)[:,None]*np.clip(np.arange(len(w))/SR/2,0,1)[:,None]; wn.add(0,w)
def lub(b,a=1.):
    t=S.t(b); he.add(t,sy.heart(a,112,43.65,.27,1.9)); he.add(t+.33,sy.heart(a*.55,98,43.65,.20,1.9)); bd.play(t,2.5,60,.42+.38*a,jit=0); bd.play(t+.33,1.5,60,.30+.30*a,jit=0)
for b in range(NB):
    if b==10: continue
    a={0:.55,1:.55,11:.45,16:.6}.get(b,np.interp(b,[2,9,12,15],[.62,.8,.75,1.]))
    lub(b*4,a)
    if 2<=b<=9 or 12<=b<=15: lub(b*4+2,a*.8)
    if b>=14 and b<16: lub(b*4+1,a*.6); lub(b*4+3,a*.7)
# bourdon
cb.note(0,20.2,'F2',f(.10,.40,.44,.40),tr=0,att=1.5,rel=.8); cb.note(20,20,'F2',f(.40,.48,.55),att=.5,rel=.25)
cb.note(44,4.2,'F2',f(.05,.35,.42),att=1.2,rel=.4); cb.note(48,16,'F2',f(.44,.6,.74),att=.4,rel=.18); cb.note(64,4,'F2',f(.38,.30,.06),att=.3,rel=2)
bt.note(24,16,'F1',f(.12,.40,.62),tr=0,att=1.,rel=.15); bt.note(48,16,'F1',f(.40,.6,.86),att=.5,rel=.12)
# motif des veilleurs : demi-ton, triton, demi-ton
W=[(0,1.5,'F2',.60),(1.5,.5,'Gb2',.60),(2,2,'C3',f(.62,.72,.66)),(4,3.2,'B2',f(.66,.64,.20)),(8,1.5,'F2',.62),(9.5,.5,'Gb2',.62),(10,2,'Db3',f(.66,.76,.70)),(12,1,'C3',.68),(13,1,'B2',.66),(14,2,'Bb2',f(.66,.6,.2))]
bn.legato(W,8,vib=4,ov=.06,port=.2)
for b,d,p,dy in W: cb.note(8+b,d+.05,P(p),dy if np.isscalar(dy) else dy,att=.08,rel=.2,gain=-3)
cs.legato([(b,d,P(p)+12,(dy+.02 if np.isscalar(dy) else [(x,y+.02) for x,y in dy]),{} if i%4 else {}) for i,(b,d,p,dy) in enumerate(W)],24,vib=16,ov=.10,port=.8)
bn.legato([(b,d,p,(dy-.06 if np.isscalar(dy) else [(x,max(.1,y-.06)) for x,y in dy])) for b,d,p,dy in W],24,vib=4,ov=.06,port=.2)
W2=[(0,1.5,'F3',.72),(1.5,.5,'Gb3',.74),(2,2,'C4',f(.76,.86,.80)),(4,2.8,'B3',f(.78,.76,.5)),(6.8,.6,'C4',.7),(7.4,.6,'Db4',.74),(8,1.5,'F3',.76),(9.5,.5,'Gb3',.78),(10,2,'Db4',f(.8,.9,.84)),(12,1,'C4',.84),(13,1,'D4',.88),(14,1,'E4',.92),(15,.9,'F4',f(.92,1.))]
cs.legato(W2,48,vib=18,ov=.10,port=.8)
for b,d,p,dy in W2: tb.note(48+b,d+.03,P(p)-12,(dy-.22 if np.isscalar(dy) else [(x,y-.20) for x,y in dy]),att=.08,rel=.2)
# col legno : pas de bois, irréguliers
PA=[(0,'F3',.6),(3,'F3',.42),(6,'Gb3',.55),(10,'F3',.5),(11,'F3',.36),(14,'C3',.44)]
PB=[(0,'F3',.66),(2,'F3',.40),(3,'F3',.46),(6,'Gb3',.62),(8,'F3',.54),(10,'F3',.46),(11,'C4',.42),(13,'F3',.44),(14,'Gb3',.52)]
PC=[(i,['F3','F3','C4','F3','Gb3','F3','F3','C3'][i%8],[.7,.42,.50,.44][i%4]) for i in range(16)]
def step(b,p,g): 
    for s_,n,v in p:
        bb=b*4+s_/4; cl.note(bb,.10,n,np.clip(v*g+cl.rng.normal(0,.03),.1,1),jit=.007,rel=.05); wd.add(S.t(bb)+rng.normal(0,.006),sy.tick(rng.uniform(700,1300),rng),v*g,rng.uniform(.1,.6))
for b in range(2,10): step(b,PA if b<5 else PB,np.interp(b,[2,9],[.75,1.05]))
for b in range(12,16): step(b,PB if b==12 else PC,np.interp(b,[12,15],[.85,1.25]))
for b in list(range(4,10))+list(range(12,16)):
    for s_,n,v in ([(5,'B3',.44),(12,'C4',.5)] if b<12 else [(2,'C4',.5),(5,'B3',.5),(7,'C4',.42),(12,'Db4',.6),(15,'C4',.5)]):
        al.note(b*4+s_/4,.10,n,v,jit=.007,rel=.05); wd.add(S.t(b*4+s_/4),sy.tick(rng.uniform(1300,2100),rng),v*.7,-.5)
# trémolos : une voix qui grimpe demi-ton par demi-ton
UP=['Ab4','A4','Bb4','B4']; UP2=['C5','Db5','E5','F5']
for i in range(4):
    g=.40+.09*i; b=(6+i)*4; vt.note(b,4.08,UP[i],f(g-.06,g,g+.06),att=.3,rel=.12 if i==3 else .4); at.note(b,4.08,['F4','F4','Gb4','F4'][i],f(g-.06,g,g+.06),att=.3,rel=.12 if i==3 else .4); ct.note(b,4.08,['C4','Db4','Db4','D4'][i],f(g-.08,g-.02,g+.05),att=.3,rel=.12 if i==3 else .4)
    g=.52+.11*i; b=(12+i)*4; vt.note(b,4.05,UP2[i],f(g-.05,g,g+.07),att=.2,rel=.10 if i==3 else .3,ens=2); at.note(b,4.05,['Ab4','A4','Bb4','B4'][i],f(g-.05,g,g+.07),att=.2,rel=.10 if i==3 else .3); ct.note(b,4.05,['F4','F4','G4','Ab4'][i],f(g-.05,g,g+.05),att=.2,rel=.10 if i==3 else .3)
vt.note(60,4.05,'Gb5',f(.3,.7,.98),att=.8,rel=.1)
ct.note(8,16,'F3',f(.05,.26,.30,.26),att=2,rel=1); at.note(16,8,'C4',f(.03,.24,.28),att=2,rel=1)
# le silence : ils écoutent
vt.note(39.8,7.6,'C6',f(.04,.30,.34,.05),att=1.2,rel=1.5,gain=2); vt.note(41.5,5.5,'Db6',f(.03,.26,.05),att=1.2,rel=1.5)
sc.play(S.t(41.4),3.2,60,.42,cents=-700); sc.play(S.t(20.5),3,60,.30,cents=-1200,pan=.5); gg.play(S.t(40.02),8,60,.62,cents=-500,rel=2)
gg.play(S.t(64),6,60,.55,cents=-300,rel=2)
# cloche fêlée, au loin (deux partiels qui battent)
for b,v in((2.5,.50),(18.3,.52),(42.6,.72),(45.4,.52),(65.5,.55)):
    bl.note(b,7,'B4',v,cents=-38,jit=0,rel=2.5); bl.note(b,7,'B4',v*.8,cents=-14,jit=0,rel=2.5,pan=.3)
tr.play(S.t(56),S.t(64)-S.t(56),P('F3'),f(.12,.45,.82),ins='timproll',rel=.12) if False else None
for b,d,v0,v1_ in((56,4,.25,.52),(60,4,.50,.86)):
    n=12; [tr.play(S.t(b+i*d/n),S.t(d/n)*1.5,P('F2'),v0+(v1_-v0)*i/n,rel=.10,jit=0) for i in range(n)]
well=ir(1.1,.008,seed=31,bright=1.1,early=2.4,er_span=.12,build=.006)
render(S,hall=ir(4.2,.024,seed=17,bright=.8),room=well,target=-15.5,comp_kw=dict(thr=-22,ratio=1.7,att=.05,rel=.35),width=.85,post=lambda x:shelf(bell_eq(x,240,-1,.7),6500,1.5))
