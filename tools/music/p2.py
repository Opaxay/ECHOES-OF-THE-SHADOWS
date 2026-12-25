from engine import *
import synth as sy
S=Song('2_la_ville_figee',[(0,64),(8,67),(30,68),(40,71),(56,68),(66,62),(72,52)],72,tail=5.8,seed=22,rub=.03)
# ---------- pistes
pno=S.track('piano','piano',gain=4,pan=.06,width=.8,hall=.8,lp=6500,eq=[(320,-2,.8)])
pnl=S.track('pianobas','piano',gain=-5,pan=-.1,hall=.75,lp=3200)
hp=S.track('harpe','harp',gain=-4,pan=-.38,width=1.1,hall=.9,lp=7500)
v1=S.track('violons1','violins',gain=-3,pan=-.42,width=1.4,hall=.8,eq=[(3200,-2.5,.8)])
v2=S.track('violons2','violins',gain=-6,pan=-.15,width=1.4,hall=.9,lp=6000)
va=S.track('altos','violas',gain=-5,pan=.25,width=1.4,hall=.9,lp=5500)
vc=S.track('celli','celli',gain=-3.5,pan=.42,width=1.3,hall=.75,lp=5000)
cb=S.track('basse','bass',gain=-6,pan=.2,width=.6,hall=.3,lp=1500)
cs=S.track('cellosolo','cellosolo',gain=0,pan=.2,width=1,hall=.95,lp=5200)
hn=S.track('cor','horn',gain=1,pan=-.3,width=1.2,hall=.8,lp=3000)
bv=S.track('echo','bowvib',gain=-2,pan=.6,width=1.5,hall=1.0,dry=.35)
ch=S.track('choeur','ooh',gain=-9,pan=0,width=1.5,hall=1.,dry=.5,lp=2600)
bl=S.track('cloche','tubbell',gain=-3,pan=.5,hall=1.1,dry=.35,lp=2600)
cy=S.track('cymbale','cymroll',gain=-6,pan=-.2,width=1.3,hall=.7,hp=300,lp=9000)
fx=S.track('timb',None,gain=-9,hall=.6,hp=38)
# ---------- harmonie : 8 mesures, basse de lamento ré-do-sib-sol/la | sib-la-sol-do
H=[ # (beat,dur, basse, celli, altos, violons2)
 (0,4,'D2','D3','A3','F4'),(4,2,'C2','C3','A3','E4'),(6,2,'C2','C3','A3','F4'),(8,4,'Bb1','Bb2','A3','F4'),   # après chaque do du thème : pas de ré à cet instant, dans aucune voix
 
 (12,2,'G1','G2','Bb3','D4'),(14,1,'A1','A2','A3','D4'),(15,1,'A1','A2','A3','C#4'),
 (16,4,'Bb1','Bb2','A3','D4'),(20,4,'A1','A2','A3','C4'),(24,4,'G1','G2','Bb3','F4'),(28,4,'C2','C3','G3','E4')]
def strings(b0,dy,parts=(1,1,1,1),only=None):
    for i,(b,d,x,c,a,v) in enumerate(H):
        if only and not(only[0]<=b<only[1]): continue
        e=dy(b0+b); f=dy(b0+b+d); cv=lambda k:[(0,max(.1,e*k)),(.5,min(1,(e+f)/2*k*1.12)),(1,max(.1,f*k))]
        if parts[0]: cb.note(b0+b,d+.1,x if P(x)>=30 else x,cv(.95),tr=12 if P(x)<31 else 0,att=.12,rel=.5)
        if parts[1]: vc.note(b0+b,d+.15,c,cv(.95),att=.14,rel=.6,ens=2)
        if parts[2]: va.note(b0+b,d+.15,a,cv(.9),att=.16,rel=.65,ens=2)
        if parts[3]: v2.note(b0+b,d+.15,v,cv(.9),att=.18,rel=.7,ens=2)
# ---------- arpèges de harpe (croches ou doubles)
A={0:['D3','A3','E4','F4','A4'],4:['C3','A3','E4','G4','C5'],6:['C3','A3','C4','F4','A4'],8:['Bb2','F3','C4','F4','A4'],12:['G2','D3','Bb3','D4','G4'],14:['A2','E3','A3','C#4','E4'],16:['Bb2','F3','D4','F4','A4'],20:['A2','F3','C4','E4','A4'],24:['G2','F3','Bb3','F4','A4'],28:['C3','G3','C4','E4','G4']}
def arp(b0,span,dy,sub=2,oct_=0):
    ks=sorted(A); b=span[0]
    while b<span[1]-1e-6:
        k=max(x for x in ks if x<=b); q=(b-k)*sub; n=A[k]; pat=[0,1,2,3,4,3,2,1] if sub==2 else [0,1,2,3,4,3,2,3,4,3,2,1,2,3,2,1]
        i=int(round(q))%len(pat); g=dy(b0+b); ac=.10 if i==0 else (.03 if i%4==0 else -.02*(i%2))
        hp.note(b0+b,1.8 if sub==2 else 1.1,n[pat[i]],g+ac+hp.rng.normal(0,.02),tr=oct_,jit=.012,rel=.9); b+=1/sub
# ---------- thème : 7 notes attendues, la 7e (le ré) manque toujours
T1=[(0,1.5,'D5',.60),(1.5,1.5,'A5',.70),(3,1,'G5',.60),(4,1.5,'E5',.60),(5.5,.5,'F5',.55),(6,2,'C5',.56),
    (8,1.5,'F5',.62),(9.5,1.5,'C6',.67),(11,1,'Bb5',.64),(12,1.5,'G5',.62),(13.5,.5,'A5',.58),(14,2,'E5',.56)]
T2=[(16,1.5,'D5',.62),(17.5,1.5,'A5',.72),(19,1,'G5',.63),(20,1.5,'E5',.62),(21.5,.5,'F5',.60),(22,2,'C6',.69),
    (24,1.5,'Bb5',.70),(25.5,.5,'A5',.60),(26,1,'F5',.58),(27,1,'G5',.56),(28,1.5,'E5',.54),(29.5,2.5,'C5',.50)]
# === intro (2 mes.)
# le morceau finit sur do et recommence ici : pas de ré avant la première note du thème, sinon la boucle donnerait la note qui manque
for i,p in enumerate(['A2','E3','A3','C4','E4','C4','A3','E3']): hp.note(i/2,1.8,p,.42+.01*i+(.10 if i==0 else .03 if i==4 else -.02*(i%2)),jit=.012,rel=.9)
for i,(b,p) in enumerate([(4,'A2'),(4.5,'A3'),(5,'E4'),(5.5,'F4'),(6,'C5'),(6.5,'A4'),(7,'F4'),(7.5,'E4')]): hp.note(b,1.8,p,.48-.01*i,rel=.9)
cb.note(0,8.1,'A1',[(0,.2),(.5,.45),(1,.42)],att=1.2,rel=.6); vc.note(2,6.1,'A2',[(0,.12),(.7,.42),(1,.36)],att=1.,rel=.7,ens=2); va.note(4,4.1,'A3',[(0,.12),(.7,.38),(1,.34)],att=1.,rel=.7,ens=2)
bl.note(0,8,'A3',.45); pnl.note(0,6,['A1','E2'],.42,strum=.02)
# === A (mes. 3-10) piano seul
dA=lambda b:np.interp(b,[8,12,16,22,24,34,38,40],[.36,.40,.42,.46,.42,.52,.50,.58])
strings(8,dA,(1,1,1,0)); 
for (b,d,x,c,a,v) in H[4:]: v2.note(8+b,d+.15,v,[(0,.3),(.5,.42),(1,.36)],att=.3,rel=.8,ens=2)
arp(8,(0,32),lambda b:np.interp(b,[8,24,38],[.42,.46,.50]))
for b,d,p,dy in T1+T2:
    pno.note(8+b,d+.35,p,dy+.08,jit=.014,rel=.6); 
    if d>=1.5 : pno.note(8+b,d+.3,p,dy-.20,tr=12,jit=.012,rel=.6)
for b,d,p in [(8,4,'D2'),(12,4,'C2'),(16,4,'Bb1'),(20,2,'G1'),(22,2,'A1'),(24,4,'Bb1'),(28,4,'A1'),(32,4,'G1'),(36,3.6,'C2')]: pnl.note(b,d,[p,P(p)+12],.44,strum=.03,rel=.5)
# échos lointains (la mélodie se répond à elle-même, deux temps plus tard)
for b,d,p,dy in [(14.5,1,'F5',.5),(15.2,2.4,'C5',.48),(23,2.5,'E5',.5),(31,1.8,'C6',.45),(38.6,2.5,'C5',.5)]: bv.note(b,d,p,dy,tr=0,rel=1.6)
# violoncelle : réponse discrète sur les tenues
cs.legato([(6.2,.8,'A3',.40),(7,1,'C4',.42)],8); cs.legato([(14,1,'E4',.40),(15,1.1,'C#4',.42)],8); cs.legato([(22,1,'E4',.42),(23,1,'F4',.46),(24,2,'Bb3',[(0,.46),(.4,.52),(1,.40)]),(26,2,'A3',.42),(28,3.6,'G3',[(0,.42),(.4,.48),(1,.3)])],8)
# === levée vers le tutti (mes. 9-10)
v1.note(32,4.1,'F5',[(0,.02),(.4,.30),(1,.52)],att=1.2,rel=.4,ens=2); v1.note(36,4.05,'E5',[(0,.48),(.5,.60),(1,.80)],att=.2,rel=.25,ens=2); v2.note(36,4.05,'G4',[(0,.42),(.5,.58),(1,.80)],att=.2,rel=.25,ens=2,gain=2)
hn.note(36,4,'C4',[(0,.12),(.5,.32),(1,.60)],att=.4,rel=.2)
cy.play(S.t(40)-3.62,3.7,60,.62,rel=1.2)
for i,p in enumerate(['C3','E3','G3','C4','E4','G4','C5','E5','G5','C6','E6','G6']): hp.note(39+i/12,1.5,p,.40+.018*i,jit=.004,rel=.8)
# === A' (mes. 11-18) : tutti puis retrait
dB=lambda b:np.interp(b,[38,40,44,48,50,55,57,60,64,68,72],[.55,.72,.74,.80,.86,.80,.70,.58,.42,.36,.25])
strings(40,dB,(1,1,1,1),(0,24)); strings(40,dB,(1,1,1,0),(24,32))
arp(40,(0,16),lambda b:np.interp(b,[40,48,56],[.52,.60,.52]),4); arp(40,(16,28),lambda b:np.interp(b,[56,68],[.52,.40]))
sh=lambda dy:[(0,dy*.92),(.45,min(1,dy*1.1)),(1,dy*.9)]
for off,g in((0,.16),(-12,.10)):
    for b,d,p,dy in T1+T2[:6]:
        k=1. if b<16 else np.interp(b,[16,22],[.92,.78])
        (v1 if off==0 else v2).note(40+b,d+.12,p,sh((dy+g)*k),tr=off,att=.07,rel=.32,ens=3 if off==0 else 2,gain=0 if off==0 else 3)
for b,d,p,dy in T1[:6]+T1[6:]: pno.note(40+b,d+.2,p,dy-.05,tr=12,jit=.012,rel=.6,gain=-4)
# contrechant celli
CC=[(0,3,'F4',.60),(3,1,'E4',.56),(4,2,'C4',.56),(6,.5,'D4',.58),(6.5,.5,'E4',.60),(7,1,'F4',.64),(8,3,'Bb3',.62),(11,1,'C4',.60),(12,2,'Bb3',.62),(14,1,'A3',.60),(15,1,'C#4',.62),(16,3,'D4',.60),(19,1,'F4',.56),(20,2,'E4',.52),(22,1,'C4',.48),(23,1,'E4',.48)]
cs.legato([(b,d,p,[(0,dy),(.5,dy+.08),(1,dy)]) for b,d,p,dy in CC],40,vib=16)
for b,d,p,dy in CC: vc.note(40+b,d+.1,p,dy+.05,att=.1,rel=.35,ens=2)
for b,d,p in [(0,4,'A3'),(4,4,'A3'),(8,4,'C4'),(12,2,'D4'),(14,2,'E4'),(16,3.5,'D4')]: hn.note(40+b,d,p,[(0,.35),(.5,.62),(1,.4)],att=.1,rel=.5)
for b,d,p in [(0,4,'D4'),(4,2,'E4'),(6,2,'F4'),(8,4,'F4'),(12,2,'G4'),(14,2,'E4'),(16,4,'F4'),(20,4,'E4')]: ch.note(40+b,d+.3,[p,P(p)+12],[(0,.6),(.5,.8),(1,.6)],att=.5,rel=1.)
for b,d,p in [(40,4,'D2'),(44,4,'C2'),(48,4,'Bb1'),(52,2,'G1'),(54,2,'A1'),(56,4,'Bb1'),(60,4,'A1'),(64,4,'G1'),(68,5,'C2')]: pnl.note(b,d,[p,P(p)+12],np.interp(b,[40,48,56,68],[.68,.70,.56,.40]),strum=.03,rel=.6)
fx.add(S.t(40),sy.heart(.36,70,36.7,.55)); fx.add(S.t(48),sy.heart(.40,70,38.9,.6))
# retrait : le piano finit seul, sur do -- jamais ré
for b,d,p,dy in T2[6:]: pno.note(40+b,d+.4,p,dy+.04-.004*(b-24),jit=.02,rel=.7)
cs.legato([(64,2,'Bb3',.44),(66,2,'A3',.42),(68,3.4,'G3',[(0,.42),(.4,.42),(1,.18)])],0)
bv.note(70.2,3,'C5',.5,rel=2.); bl.note(70.5,6,'A4',.30)
v2.note(68,3.6,'E4',[(0,.3),(.5,.36),(1,.12)],att=.6,rel=1.2,ens=2)
render(S,hall=ir(5.0,.026,seed=7,bright=.95),target=-15.5,comp_kw=dict(thr=-24,ratio=1.6,att=.08,rel=.5),post=lambda x:shelf(bell_eq(x,280,-1.2,.7),7000,.5),width=.85,ride=[(0,3),(8,3),(34,3),(39.5,1),(40,0),(56,0),(62,2),(72,3)])
