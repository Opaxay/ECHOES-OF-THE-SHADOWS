from engine import *
import synth as sy
# La maison (2:17). fa# mineur, choral d'archets et de cors, valeurs longues inégales, 4/4 à 63 avec respirations de fin de phrase. 36 mesures.
NB=36
tp=[(0,63),(30,63),(34,57),(36,63),(58,63),(62,55),(64,62),(86,64),(100,63),(106,56),(108,62),(126,64),(136,58),(140,54),(144,54)]
S=Song('10_maison',tp,NB*4,tail=9,seed=1010,rub=.012)
f=lambda *a:[(i/(len(a)-1),v) for i,v in enumerate(a)]
def larg(k): return lambda x:(lambda m:m+(x-m)*k)(x.mean(1,keepdims=True))
v1=S.track('violons1','violins',gain=1,pan=-.3,width=1.1,hall=.7,lp=2600)
v2=S.track('violons2','violins',gain=0,pan=-.1,width=1.1,hall=.7,lp=3000)
va=S.track('altos','violas',gain=2,pan=.15,width=1.1,hall=.65,lp=2800)
vc=S.track('celli','celli',gain=7,pan=.25,width=1.,hall=.55,lp=2400,eq=[(170,2,.8)])
cb=S.track('basses','bass',gain=0,pan=.1,width=.6,hall=.4,lp=900)
hn=S.track('cors','horn',gain=2,pan=-.2,width=1.1,hall=.8,lp=2600)
oo=S.track('choeur','ooh',gain=-3,width=1.5,hall=1.1,dry=.5,lp=3000)
sv=S.track('harmonique','violinsolo',gain=-1,pan=-.35,width=1.2,hall=1.1,dry=.5,lp=5000)
pn=S.track('piano','piano',gain=1,pan=.1,width=.9,hall=1.1,lp=3500)
gr=S.track('grain',None,gain=-11,hall=0)
def env(d,g,nx=0): return f(g-.16,g-.02,g,g-.05) if d>2.4 else f(g-.08,g,g-.05)
def ch(L,trk,off=0.,ens=2,att=.22,rel=.6,**k):
    for b,d,p,g in L: trk.note(b,d+.12,p,env(d,g+off),att=att,rel=rel,ens=ens,**k)
# La ligne grave mène (celli + basses à l'octave), notes tenues puis passages brefs ; la voix haute répond par des tenues. Réf. : départ conjoint montant 2 temps longs ; ici sixte descendante puis remontée.
G1=[(0,3.5,'A2',.62),(3.5,1,'C#3',.60),(4.5,3.5,'F#2',.64),(8,2.5,'D3',.66),(10.5,1.5,'B2',.66),
    (12,5,'G#2',.78),(17,1,'A2',.76),(18,1.5,'E3',.80),(19.5,1,'D3',.78),(20.5,3.5,'A2',.78),
    (24,2.5,'B2',.70),(26.5,1.5,'F#2',.70),(28,2,'C#3',.68),(30,4.5,'C#2',.64)]
H1=[(1,4,'E4',.56),(5,3,'C#4',.56),(8,3,'F#4',.62),(11,1,'E4',.60),(12,3,'E4',.70),(15,2,'B4',.76),(17,1.5,'A4',.74),(18.5,2,'G#4',.76),(20.5,4,'C#5',.76),(24.5,2,'D5',.70),(26.5,2,'A4',.66),(28.5,2,'G#4',.62),(30.5,4,'E#4' if False else 'G#4',.56)]
A1=[(1,4,'C#4',.52),(5,3,'A3',.52),(8,4,'A3',.56),(12,5,'B3',.66),(17,2,'C#4',.68),(19,1.5,'B3',.68),(20.5,3.5,'E4',.70),(24,2.5,'F#4',.62),(26.5,2,'D4',.60),(28.5,2.5,'E4',.56),(31,3.5,'C#4',.52)]
def grave(L,off=0,oct_=True):
    ch(L,vc,off,att=.18,rel=.5)
    if oct_: ch([(b,d,P(p)-12 if P(p)-12>=30 else P(p),g) for b,d,p,g in L],cb,off-.10,ens=1,att=.22,rel=.5)
grave(G1,.05); ch(H1,v2,.05); ch(A1,va,.04); ch([(b,d,p,g) for b,d,p,g in H1 if b>=11],v1,-.04); ch([(b,d,p,g) for b,d,p,g in G1 if 11<b<30],hn,-.14,ens=1)
# II (mes. 9-15) : la maison vide ; le haut seul, pédale de do#, une descente
H2=[(35.5,3,'E5',.58),(38.5,1,'D5',.56),(39.5,4,'C#5',.60),(43.5,1.5,'B4',.56),(45,3.5,'F#4',.58),(49,3,'A4',.58),(52,1,'G#4',.56),(53,1.5,'E4',.56),(54.5,4,'F#4',.56)]
B2=[(37,3,'G#4',.52),(40,3.5,'E4',.52),(44,4.5,'D4',.52),(49,4,'C#4',.52),(53.5,5,'B3',.50)]
ch(H2,v1,.13); ch(H2,sv,.02,tr=12); ch(B2,v2,.12); ch([(40,4,'A3',.50),(45,4,'A3',.50),(50,3.5,'F#3',.54),(54.5,4.5,'D3',.56)],va,.12); ch([(49.5,4,'D3',.60),(53.5,1.5,'B2',.60),(55,4.5,'E2',.62)],vc,.08,rel=.8); ch([(38,5,'C#5',.42),(48,5,'F#4',.42)],oo,att=.8,rel=1.4)
# III (mes. 16-25) : l'unisson à trois octaves, puis la crue
U=[(59.5,5,'C#3',.62),(65,1.5,'E3',.62),(66.5,4,'B2',.64)]
ch(U,vc,.05); ch([(b,d,P(p)+12,g) for b,d,p,g in U],va,.04); ch([(b,d,P(p)+24,g) for b,d,p,g in U],v1,.05); ch([(60,10,'E5',.40)],sv,att=1.5)
G3=[(71,2.5,'F#3',.70),(73.5,1,'E3',.70),(74.5,1,'G#3',.74),(75.5,2.5,'D3',.76),(78,2,'B2',.78),(80,3.5,'F#2',.80),(83.5,1,'A2',.80),(84.5,.75,'C#3',.80),(85.25,2.25,'G#2',.82),(87.5,1.5,'D3',.82),(89,2.5,'E2',.80),(91.5,1.5,'A2',.74)]
H3=[(71,3.5,'A4',.70),(74.5,2,'B4',.74),(76.5,2.5,'F#5',.80),(79,1,'E5',.78),(80,2.5,'C#5',.80),(82.5,1,'A4',.76),(83.5,1.75,'E5',.82),(85.25,1.25,'D5',.80),(86.5,2.5,'B4',.80),(89,1.5,'G#5',.84),(90.5,2.5,'E5',.76)]
A3=[(71,2.5,'C#4',.64),(73.5,2,'D4',.66),(75.5,2.5,'A4',.70),(78,2,'F#4',.72),(80,3.5,'A4',.72),(83.5,1.75,'G#4',.74),(85.25,2.25,'F#4',.72),(87.5,1.5,'F#4',.72),(89,4,'B4',.70)]
grave(G3); ch(H3,v1); ch(H3,v2,-.10,tr=-12); ch(A3,va); ch(G3,hn,-.12,ens=1)
# IV (mes. 24-27) : une seule tenue, octave
for tr,p,g in((v1,'C#5',.56),(sv,'C#6',.52),(v2,'E4',.50),(va,'A3',.48)): tr.note(93.5,8,p,f(g-.1,g,g-.02,g-.2),att=.5,rel=1.5,ens=2)
pn.note(95,6,'C#5',.38,rel=1.5); pn.note(97.5,6,'A4',.34,rel=1.5); pn.note(99.5,6,'E5',.36,rel=1.5)
# V (mes. 26-33) : le sommet, plus haut dans l'aigu que dans le grave
G5=[(102,3,'B2',.80),(105,.75,'C#3',.80),(105.75,2.75,'F#2',.82),(108.5,1.5,'A2',.82),(110,2.5,'D3',.84),(112.5,3,'G#2',.86),(115.5,3.5,'C#3',.88),(119,3.5,'A2',.90),(122.5,1.5,'B2',.86),(124,5.5,'F#2',.80)]
H5=[(102,2,'D5',.80),(104,1.75,'F#5',.82),(105.75,2.75,'A4',.80),(108.5,1.5,'C#5',.82),(110,1,'F#5',.84),(111,1.5,'A5',.88),(112.5,2,'E5',.84),(114.5,1,'D5',.84),(115.5,3.5,'G#5',.90),(119,2.5,'C#6',.94),(121.5,1,'A5',.88),(122.5,1.5,'F#5',.84),(124,5.5,'A5',.80)]
A5=[(102,3.75,'F#4',.72),(105.75,2.75,'C#4',.72),(108.5,1.5,'E4',.74),(110,2.5,'D4',.76),(112.5,3,'B4',.76),(115.5,3.5,'E4',.78),(119,3.5,'E4',.80),(122.5,1.5,'D4',.76),(124,5.5,'C#4',.72)]
grave(G5,-.03); ch(H5,v1,-.08); ch(H5,v2,-.13,tr=-12); ch(A5,va,-.06); ch(G5,hn,-.10,ens=1); ch([(b,d,P(p)-12,g) for b,d,p,g in H5 if b>=110],hn,-.14,ens=1); ch([(115.5,3.5,['G#4','E5'],.62),(119,5,['A4','E5'],.64),(124,5,['C#5','F#4'],.56)],oo,att=.6,rel=1.2)
# VI (mes. 33-36) : ce qui reste
v1.note(130,6.5,'E5',f(.5,.58,.52,.30),att=.5,rel=1.5,ens=2); sv.note(130.5,9,'E6',f(.4,.56,.50,.2),att=.8,rel=2.,ens=2); v2.note(130,4,'G#4',f(.5,.54,.4),att=.5,rel=1.2,ens=2); vc.note(129.8,3.4,'B2',f(.66,.60,.4),att=.3,rel=1.,ens=2)
v1.note(136.5,4,'C#5',f(.40,.46,.2),att=.6,rel=2.,ens=2); sv.note(139.5,3.4,'C#6',f(.3,.42,.1),att=.8,rel=1.6,ens=2); pn.note(137.5,6,'C#5',.34,rel=1.5)
_g=sy.souffle_boucle(S.body,-50.,seed=103,f1=1500,f2=3500); gr.add(0,_g)
if __name__=='__main__':
    render(S,hall=ir(4.2,.022,seed=101,bright=1.),target=-15.5,comp_kw=dict(thr=-18,ratio=1.5,att=.1,rel=.6),width=.72,post=lambda x:shelf(bell_eq(bell_eq(x,1450,5.5,.7),160,2.,.8),2700,-7),table=12)
