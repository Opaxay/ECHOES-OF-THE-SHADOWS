from engine import *
import synth as sy
# ré mineur -> ré majeur : la note qui manquait au thème arrive avec la lumière, puis tout se fige (quinte à vide)
NB=16
S=Song('6_premier_ciel',[(0,58),(8,60),(16,64),(28,66),(32,60),(40,60),(47,58),(56,56),(64,50)],NB*4,tail=7,seed=66,rub=.02)
rng=np.random.default_rng(6)
cs=S.track('cellosolo','cellosolo',gain=5,pan=.1,hall=.85,lp=5200)
hn=S.track('cors','horn',gain=6,pan=-.3,width=1.2,hall=.9,lp=4000)
tb=S.track('trombones','trombone',gain=1,pan=.35,width=1.2,hall=.8,lp=3000)
v1=S.track('violons1','violins',gain=-1,pan=-.45,width=1.4,hall=.75,eq=[(3200,-2,.8)],lp=9000)
v0=S.track('violons_8va','violinsolo',gain=-7,pan=-.4,width=1.5,hall=.9,lp=9000,eq=[(3000,-2.5,.8)])
v2=S.track('violons2','violins',gain=-3,pan=-.12,width=1.4,hall=.8,lp=7000)
va=S.track('altos','violas',gain=-2,pan=.25,width=1.4,hall=.8,lp=6000)
vc=S.track('celli','celli',gain=-1,pan=.45,width=1.3,hall=.7,lp=5000)
cb=S.track('basses','bass',gain=0,pan=.2,width=.8,hall=.5,lp=1400)
sv=S.track('harmonique','violinsolo',gain=-6,pan=-.5,hall=1.2,dry=.4,lp=7000)
hp=S.track('harpe','harp',gain=3,pan=-.35,width=1.2,hall=.8,lp=8000)
pn=S.track('piano','piano',gain=5,pan=.08,width=.9,hall=.85,lp=6500)
ch=S.track('choeur','ooh',gain=-1,width=1.6,hall=1.1,dry=.5,lp=3200)
aa=S.track('choeur_a','choir',gain=-5,width=1.4,hall=1.1,dry=.4,lp=4000)
tm=S.track('timbales','timp',gain=6,pan=.1,hall=.8,lp=2500)
tr=S.track('roulement','timproll',gain=2,pan=.1,hall=.7,lp=1800)
bd=S.track('gc','bdrum',gain=9,hall=.8,lp=900)
cy=S.track('cymbale','cymroll',gain=0,pan=-.2,width=1.3,hall=.7,hp=300,lp=10000)
bl=S.track('cloches','tubbell',gain=2,pan=.5,hall=1.1,dry=.4,lp=4500)
gl=S.track('glock','glock',gain=2,pan=.55,width=1.3,hall=1.,lp=9000)
f=lambda *a:[(i/(len(a)-1),v) for i,v in enumerate(a)]
def pad(b,d,n,dy,cbn=True,e=2,att=.16,rel=.55):
    """basse, celli, altos, vl2"""
    x,c,a,v=n
    if x: cb.note(b,d+.1,x if P(x)>=30 else P(x)+12,dy,att=att,rel=rel)
    if c: vc.note(b,d+.12,c,dy,att=att,rel=rel,ens=e)
    if a: va.note(b,d+.12,a,dy,att=att,rel=rel,ens=e)
    if v: v2.note(b,d+.12,v,dy,att=att,rel=rel,ens=e)
# I. l'ombre (mes. 1-2) : le violoncelle du puits, une seule note de lumière très haut
sv.note(0,8.5,'A5',f(.05,.30,.36,.34),att=2.5,rel=1.5); cb.note(0,4.2,'D2',f(.10,.42,.44),att=1.2,rel=.8); cb.note(4,4.2,'C2',f(.44,.46),att=.4,rel=.8)
cs.legato([(0.5,1.2,'D3',.50),(1.7,1.3,'A3',f(.56,.66,.58)),(3,1,'G3',.54),(4,1.5,'E3',f(.52,.60,.54)),(5.5,.5,'F3',.52),(6,2,'C3',f(.52,.56,.34))],0,vib=16)
va.note(4,2.1,['A3','E4'],f(.12,.34,.34),att=.8,rel=.6,ens=2); va.note(6,2.2,['A3','F4'],f(.34,.40),att=.3,rel=.6,ens=2); vc.note(4,4.1,'C3',f(.12,.36,.40),att=.8,rel=.6,ens=2)
# II. le seuil (mes. 3-4) : cor
hn.legato([(0,1.5,'F3',f(.44,.54,.50)),(1.5,1.5,'C4',f(.56,.68,.60)),(3,1,'Bb3',.58),(4,1.5,'G3',f(.54,.60,.56)),(5.5,.5,'A3',.54),(6,2,'E3',f(.54,.60,.50))],8,vib=0,ov=.06,port=0,rel=.5)
pad(8,4,('Bb1',['Bb2','F3'],'D4','A4'),f(.36,.44,.46)); pad(12,2,('G1',['G2','D3'],'Bb3','G4'),f(.46,.50)); pad(14,1,('A1',['A2','E3'],'D4','A4'),.50); pad(15,1,('A1',['A2','E3'],'C#4','A4'),f(.50,.54))
def harp(b,notes,g,sub=4,n=16):
    for i in range(n):
        k=[0,1,2,3,4,3,2,1][i%8]; hp.note(b+i/sub,1.2,notes[k],g+(.08 if i%8==0 else 0)+(.02*(i/n))+rng.normal(0,.02),jit=.008,rel=.9)
harp(8,['Bb2','F3','D4','F4','A4'],.40,2,8); harp(12,['G2','D3','Bb3','D4','G4'],.42,2,4); harp(14,['A2','E3','A3','C#4','E4'],.44,2,4)
# III. la montée (mes. 5-8)
v1.note(16,.01,'D5',.1) if False else None
M1=[(16,1.5,'D5',.58),(17.5,1.5,'A5',.68),(19,1,'G5',.62),(20,1.5,'E5',.62),(21.5,.5,'F5',.62),(22,2,'C6',.72),(24,1.5,'Bb5',.72),(25.5,.5,'A5',.66),(26,1,'F5',.66),(27,1,'G5',.70),(28,2,'A5',f(.70,.80)),(30,1,'Bb5',.80),(31,1,'C#6',f(.82,.94))]
sh=lambda dy:f(dy-.04,dy+.05,dy-.02) if np.isscalar(dy) else dy
for b,d,p,dy in M1: v1.note(b,d+.1,p,sh(dy),att=.08,rel=.3,ens=2)
for b,d,p,dy in M1[6:]: v2.note(b,d+.1,p,sh(dy if np.isscalar(dy) else .82),tr=-12,att=.08,rel=.3,ens=2,gain=2)
for b,d,p,dy in M1[:6]: cs.note(b,d+.05,p,(dy if np.isscalar(dy) else .7)-.1,tr=-12,vib=15,att=.08,rel=.25)
pad(16,4,('Bb1',['Bb2','F3'],['D4','A3'],'F4'),f(.50,.56,.56)); pad(20,4,('A1',['A2','F3'],['C4','A3'],'F4'),f(.56,.62)); pad(24,4,('G1',['G2','D3'],['Bb3','F4'],None),f(.62,.68)); pad(28,2,('A1',['A2','E3'],['D4','G4'],None),f(.68,.76)); pad(30,2,('A1',['A2','E3'],['C#4','G4'],None),f(.78,.94),rel=.3)
harp(16,['Bb2','F3','A3','D4','F4'],.46); harp(20,['A2','F3','C4','E4','A4'],.50); harp(24,['G2','D3','Bb3','F4','A4'],.54); harp(28,['A2','E3','A3','D4','G4'],.58,4,8); harp(30,['A2','E3','C#4','G4','A4'],.62,4,8)
for b,d,p in [(20,4,'C4'),(24,2,'D4'),(26,2,'F4'),(28,2,'E4'),(30,2,'G4')]: hn.note(b,d+.05,p,f(*(np.interp(b+d*x,[20,32],[.40,.82]) for x in(0,.5,1))),att=.1,rel=.3)
for b,d,p in [(24,4,['D5','Bb4']),(28,2,['D5','A4']),(30,2,['C#5','E5'])]: ch.note(b,d+.1,p,f(*(np.interp(b+d*x,[24,32],[.35,.85]) for x in(0,1))),att=.5,rel=.5)
for i in range(20): tr.play(S.t(28+i*.2),S.t(.2)*1.6,P('A2'),.22+.62*(i/19)**1.4,rel=.12,jit=0)
cy.play(S.t(32)-3.62,4.6,60,.86,rel=2.)
for i,p in enumerate(['A3','C#4','E4','G4','A4','C#5','E5','G5','A5','C#6','E6','A6']): hp.note(31+i/12,1.5,p,.5+.02*i,jit=.004,rel=.8)
# IV. le ciel (mes. 9-12) : si b majeur (cadence évitée), do, puis RÉ — la note manquante
L=[(32,1.5,'D5',.86),(33.5,1.5,'A5',.96),(35,1,'G5',.88),(36,1.5,'E5',.88),(37.5,.5,'F5',.86),(38,2,'C6',f(.90,.98,1.)),(40,5.2,'D6',f(.98,1.,.94,.80)),(45.2,2.8,'C#6',f(.80,.76,.60))]
for b,d,p,dy in L:
    v1.note(b,d+.1,p,sh(dy),att=.05,rel=.35,ens=3); v0.note(b,d+.1,p,sh(dy),tr=12,att=.06,rel=.35,ens=3)
    v2.note(b,d+.1,p,sh(dy),tr=-12,att=.05,rel=.35,ens=2,gain=2)
    pn.note(b,min(d,3)+.2,p,(dy if np.isscalar(dy) else .9)-.2,tr=0,jit=.01,rel=.6)
    if b<40: pn.note(b,d+.2,p,(dy if np.isscalar(dy) else .9)-.26,tr=12,jit=.01,rel=.6); hn.note(b,d+.03,p,(dy if np.isscalar(dy) else .92)-.20,tr=-12,att=.06,rel=.2,ens=2)
pad(32,4,('Bb1',['Bb2','F3'],['D4','F4'],None),f(.86,.88)); pad(36,2,('C2',['C3','G3'],['E4','G4'],None),f(.88,.88)); pad(38,2,('C2',['C3','A3'],['F4','C4'],None),f(.88,.94)); pad(40,4,('D2',['D3','A3'],['F#4','A4'],None),f(.96,.92)); pad(44,4,('C#2',['C#3','A3'],['E4','A4'],None),f(.84,.70))
harp(32,['Bb2','F3','D4','F4','A4'],.60); harp(36,['C3','G3','C4','E4','G4'],.62); harp(40,['D3','A3','D4','F#4','A4'],.66); harp(44,['C#3','A3','C#4','E4','A4'],.54)
for b,n,g in((32,['Bb1','F2'],.72),(36,['C2','G2'],.74),(40,['D2','A2'],.80),(44,['C#2','A2'],.58)): pn.note(b,3.8,n,g,strum=.02,rel=.7); 
for b,d,n in((32,4,['Bb2','F3']),(36,2,['C3','G3']),(38,2,['C3','A3']),(40,4.1,['D3','A3'])): tb.note(b,d,n,f(.66,.74,.62 if b<40 else .35),att=.08,rel=.4)
for b,d,n,g in((32,4,['F5','D5'],.86),(36,2,['G5','E5'],.88),(38,2,['A5','F5'],.92),(40,4,['F#5','A5'],.96),(44,4,['E5','A5'],.70)):
    ch.note(b,d+.2,n,f(g-.08,g,g-.05),att=.25,rel=.9); aa.note(b,d+.2,[P(x)-12 for x in n],f(g-.1,g,g-.05),att=.3,rel=.9)
# les cors chantent le thème en majeur sous la note tenue
hn.legato([(0,1.5,'D4',f(.80,.86,.82)),(1.5,1.5,'A4',f(.84,.92,.86)),(3,1,'G4',.82),(4,1.5,'E4',f(.76,.80,.76)),(5.5,.5,'F#4',.74),(6,2,'C#4',f(.70,.70,.50))],40,vib=0,ov=.06,port=0,rel=.5,ens=2)
cs.legato([(0,1.5,'D3',.8),(1.5,1.5,'A3',.86),(3,1,'G3',.8),(4,1.5,'E3',.76),(5.5,.5,'F#3',.74),(6,2,'C#3',f(.70,.70,.5))],40,vib=16)
for b,p,v in((32,'A#2',.80),(36,'C3',.78),(39.5,'A2',.60),(39.75,'A2',.7),(40,'D3',.95),(44,'A2',.5)): tm.play(S.t(b),2.6,P(p),v,rel=.8); 
for b,v in((32,.85),(36,.6),(40,1.)): bd.play(S.t(b),3,60,v)
bl.note(40,8,'D4',.80,rel=2); bl.note(40,8,'A4',.55,rel=2)
for b,p in((40,'D6'),(40.5,'A6'),(41,'F#6'),(41.5,'D7'),(42,'A6'),(43,'F#6'),(44,'E6'),(45,'A6'),(46.5,'C#7')): gl.note(b,3,p,.62,jit=.015)
# V. le soleil ne bouge pas (mes. 13-16) : sol lydien, sol mineur, puis la quinte à vide
N=[(48,1.5,'F#5',.62),(49.5,1.5,'C#6',.70),(51,1,'B5',.60),(52,1.5,'G5',.56),(53.5,.5,'A5',.52),(54,3,'E5',f(.52,.50,.18))]
for b,d,p,dy in N: v1.note(b,d+.1,p,sh(dy),att=.12,rel=.5,ens=2); pn.note(b,d+.4,p,(dy if np.isscalar(dy) else .5)-.02,jit=.015,rel=.7)
pad(48,4,('G1',['G2','D3'],['B3','F#4'],None),f(.56,.56,.52),att=.2,rel=.8); pad(52,2,('G1',['G2','D3'],['Bb3','D4'],None),f(.50,.48),rel=.8); pad(54,2,('G1',['G2','D3'],['Bb3','D4'],None),f(.46,.36),rel=.9)
harp(48,['G2','D3','B3','F#4','A4'],.44,2,8); harp(52,['G2','D3','Bb3','E4','G4'],.40,2,6)
ch.note(48,4,['F#5','B4'],f(.55,.55,.45),att=.5,rel=1.2); ch.note(52,3,['E5','Bb4'],f(.45,.4,.15),att=.5,rel=1.5)
cs.legato([(0,3,'B3',f(.48,.56,.50)),(3,1,'A3',.48),(4,3,'Bb3',f(.50,.54,.36)),(7,3.8,'A3',f(.40,.44,.1))],48,vib=16,rel=1.2)
sv.note(54.5,9.2,'A5',f(.05,.34,.36,.30,.05),att=2,rel=2.); v2.note(55,8.2,'D5',f(.05,.30,.30,.05),att=1.5,rel=2.,ens=2)
cb.note(56,7.4,'D2',f(.20,.38,.34,.05),att=.8,rel=2.); vc.note(56,7.2,['D3','A3'],f(.12,.32,.28,.04),att=1.,rel=2.,ens=2)
for b,p,v in((56.5,'D5',.42),(58,'A5',.46),(59.5,'G5',.38),(60.5,'E5',.34)): pn.note(b,5,p,v,jit=.02,rel=1.5)
for b,v in((56,.42),(59.9,.34),(63.8,.26)): bl.note(b,7,'D4',v,rel=2.5)
render(S,hall=ir(5.4,.03,seed=23,bright=1.),target=-15,comp_kw=dict(thr=-22,ratio=1.6,att=.08,rel=.5),width=.85,post=lambda x:shelf(bell_eq(x,280,-1.5,.7),7000,1),wetg=.82,ride=[(0,3),(8,3),(16,2),(30,0),(46,0),(52,2),(64,4)])
