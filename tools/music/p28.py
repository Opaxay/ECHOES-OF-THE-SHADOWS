from engine import *
import synth as sy
from timbres import bronze
# attelage (2:44). La éolien. Un chant de halage, très lent. Une mesure dure 4,1 s, deux fois le pas de la masse dans le lieu (2,05 s) : une moitié pour tirer, une moitié pour reprendre son souffle.
# Ni cloche, ni chaîne, ni tambour : le joueur les prendrait pour des sons du lieu. Le bronze est frotté, les cordes graves enflent et lâchent.
NB=40; Q=4.1/4
S=Song('28_attelage',[(0,60/Q),(NB*4,60/Q)],NB*4,tail=9,seed=2828)
rng=np.random.default_rng(28)
f=lambda *a:[(i/(len(a)-1),v) for i,v in enumerate(a)]
def larg(k): return lambda x:(lambda m:m+(x-m)*k)(x.mean(1,keepdims=True))
NEZ=[(270,2.5,1.),(900,-6,.9)]
bz=S.track('bronze',None,gain=-5.5,hall=.8,dry=.7,lp=1500)
cb=S.track('basses','bass',gain=5,pan=.05,width=.8,hall=.45,lp=650)
bp=S.track('pizz_basse','bpizz',gain=8.5,pan=.02,width=.6,hall=.6,lp=600)
ti=S.track('celli_tire','celli',gain=5.5,pan=-.22,width=1.2,hall=.6,lp=1100)
vc=S.track('celli_chant','celli',gain=3,pan=.22,width=1.1,hall=.65,room=.1,lp=1700)
bs=S.track('basson','bassoon',gain=2,pan=.12,width=.7,hall=.65,lp=1700)
va=S.track('altos','violas',gain=.5,pan=.36,width=1.3,hall=.75,lp=1900)
v1=S.track('violons','violins',gain=0,pan=-.32,width=1.5,hall=.85,lp=2200)
vb=S.track('foule','choir',gain=3.5,pan=0,width=1.6,hall=.95,dry=.75,lp=800,eq=NEZ)
hn=S.track('cor','hornmute',gain=4.5,pan=-.3,width=.9,hall=1.,dry=.6,lp=1600)
hp=S.track('harpe','harp',gain=6,pan=.28,width=1.,hall=.65,lp=2000)
v1.fx=larg(1.2)
B=lambda m,b=0.:(m-1)*4+b
#  basse, tenue du tirage, deux notes du souffle
C={'Am':('A1','E3',['C4','E4']),'F':('F1','C3',['C4','F4']),'G':('G1','D3',['B3','D4']),'Dm':('D2','D3',['A3','F4']),'C':('C2','G2',['G3','E4']),'Am2':('A1','A2',['A3','E4'])}
def tire(m,c,g,pince=True,haut=True):
    """tirer : ça se tend pendant deux temps, puis ça lâche"""
    x,y,_=C[c]; lo=P(x) if P(x)>=28 else P(x)+12
    cb.note(B(m),2.15,lo,f(g-.22,g-.10,g,g-.02),att=.18,rel=.8); ti.note(B(m,.05),2.1,y,f(g-.26,g-.12,g,g-.04),att=.30,rel=.7,ens=2)
    if pince: bp.note(B(m),3,lo,g-.02,jit=.008,rel=.8)
    if haut: ti.note(B(m,.15),2.0,P(y)+(7 if c in('Am2','F','C','G','Dm') else 5) if c!='G' else P('G3'),f(g-.32,g-.20,g-.08,g-.14),att=.35,rel=.7,ens=1)
def souffle(m,c,g,trk=None):
    """reprendre son souffle : deux notes qui redescendent"""
    a,b=C[c][2]; t=trk or va; t.note(B(m,2.1),1.7,b,f(g-.06,g,g-.10,g-.24),att=.28,rel=.7,ens=1); t.note(B(m,2.1),1.7,a,f(g-.10,g-.04,g-.14,g-.26),att=.32,rel=.7,ens=1)
def ho(m,p,g,b=.12,d=1.75):
    """la foule, bouche fermée : elle attrape la note par en dessous, et la laisse tomber"""
    for q in(p if isinstance(p,list) else [p]): vb.play(S.t(B(m,b))+rng.uniform(-.03,.03),d*Q,P(q),f(g-.20,g-.03,g,g-.16),att=.28,rel=.7,ens=2,gliss=(-1.,.30))
def fro(m,p,T,g,seed,b=0.): bz.add(max(0,S.t(B(m,b))-.4),bronze(p,T,seed),g); bz.ev.append((S.t(B(m,b)),T*.8,P(p),g*.5))
A=[(0,2,'E3'),(2,1,'A3'),(3,1,'B3'),(4,3,'C4'),(8,1.5,'B3'),(9.5,.5,'A3'),(10,1,'G3'),(11,1,'B3'),(12,3,'A3'),
   (16,2,'A3'),(18,1,'C4'),(19,1,'D4'),(20,3,'E4'),(24,1.5,'D4'),(25.5,.5,'C4'),(26,1,'B3'),(27,1,'G3'),(28,3.2,'A3')]
HA=['Am','F','G','Am2','Dm','C','G','Am']
R=[(0,2,'C5'),(2,1,'B4'),(3,1,'A4'),(4,3,'E5'),(8,1.5,'D5'),(9.5,.5,'C5'),(10,1,'A4'),(11,1,'C5'),(12,3,'B4'),
   (16,2,'A4'),(18,1,'B4'),(19,1,'C5'),(20,2,'D5'),(22,1,'C5'),(23,1,'A4'),(24,2,'G4'),(26,1,'A4'),(27,1,'B4'),(28,3.2,'A4')]
HR=['Am','C','F','G','F','Dm','C','Am']
def chante(trk,m0,L,g,tr=0,vib=4,att=.11,arc=(0,.03,.05,-.02),n=32.,**k):
    for i,(b,d,p) in enumerate(L):
        a=g+float(np.interp(b,[0,n*.3,n*.65,n],arc))+(.02 if b%4==0 else -.015); fin=i+1==len(L) or L[i+1][0]-(b+d)>.4
        trk.note(B(m0,b),d+(0 if fin else .08),p,f(a-.07,a,a-.05) if d<=1.5 else f(a-.10,a,a-.04,a-.22 if fin else a-.08),tr=tr,jit=.012,att=att,vib=vib,rel=.8 if fin else .18,**k)
# ═ 1-2 : le bronze, et quelqu'un tire
fro(1,'A2',8.2,.62,281); tire(1,'Am2',.46); tire(2,'Am2',.42,haut=False); souffle(2,'Am2',.40)
# ═ 3-10 : le chant, aux violoncelles. La foule ne fait que respirer avec
for i,c in enumerate(HA):
    tire(3+i,c,.48,pince=i%4!=3,haut=i%4!=3)
    if i in(1,3,5,7): souffle(3+i,c,.42)
chante(vc,3,A,.62,vib=3,ens=2); ho(4,'A2',.50); ho(6,'E3',.50); ho(8,'G2',.52); ho(10,'E3',.48)
# ═ 11-12 : on lâche
fro(11,'A2',8.0,.58,282); hp.note(B(11,2),4,'E4',.42,jit=.01,rel=1.4); hp.note(B(12,0),4,'C4',.42,jit=.01,rel=1.4); ho(12,'A2',.42)
# ═ 13-20 : la foule prend le chant, tout bas. Les cordes tirent
for i,c in enumerate(HA):
    tire(13+i,c,.54,pince=i%4!=3)
chante(vb,13,A,.64,vib=0,att=.18,ens=3); chante(bs,13,A,.50,vib=3)
for m,b,d,p in((14,2,1.8,'A3'),(16,2,1.8,'C4'),(18,2,1.8,'G4'),(20,2,1.8,'E4')): hn.note(B(m,b),d,p,f(.44,.54,.48,.32),att=.25,rel=.9,vib=3)
# ═ 21-28 : quelqu'un lève la tête. Violons, et plus d'effort dessous : seulement le souffle
for i,c in enumerate(HR):
    x,y,z=C[c]; g=.46+.02*(i in(1,2,5)); cb.note(B(21+i),3.7,P(x) if P(x)>=28 else P(x)+12,f(g-.12,g,g-.04,g-.16),att=.4,rel=.8)
    va.note(B(21+i,.1),3.6,z,f(g-.16,g-.02,g-.05,g-.18),att=.5,rel=.8,ens=1)
    for b,q in((0,P(y)),(1.5,P(z[0])),(3,P(z[1]))): hp.note(B(21+i,b),2,q,.42 if b else .45,jit=.014,rel=1.)
chante(v1,21,R,.60,vib=0,att=.14,ens=3); chante(vc,21,R,.50,tr=-12,vib=0,att=.15,ens=2)
ho(24,'D3',.46,b=2); ho(28,['A2','E3'],.50,b=.12)
# ═ 29-33 : plus personne ne tire. L'air du jeu, au cor ; sa dernière note manque
fro(29,'A2',7.6,.50,283)
for b,d,p in((0,2,'D4'),(2,2,'A4'),(4,3,'G4'),(7,1,'E4'),(8,3.7,'F4'),(12,4.6,'C4')): hn.note(B(30,b),d+(.06 if d<3.5 else 0),p,f(.52,.60,.56) if d<3.5 else f(.50,.60,.54,.34),att=.16,rel=.3 if d<3.5 else 1.3,vib=3,jit=.012)
for m,c in((31,'C'),(32,'F'),(33,'Am')): va.note(B(m),3.6,C[c][2],f(.16,.36,.33,.16),att=.7,rel=.9,ens=1); cb.note(B(m),3.5,P(C[c][0])+(12 if P(C[c][0])<28 else 0),f(.18,.38,.34,.18),att=.6,rel=.8)
# ═ 34-40 : tout bas, ils recommencent ; il ne reste que la première moitié du chant
for i,c in enumerate(['Am2','Am','F','G','Am2']): tire(34+i,c,(.42,.46,.46,.46,.42)[i],pince=i!=4,haut=i in(1,2,3))
chante(vc,35,A[:9],.58,vib=3,ens=2,n=16.,arc=(0,.03,.02,-.04)); chante(vb,35,A[:9],.50,vib=0,att=.18,ens=2,n=16.,arc=(0,.03,.02,-.06))
souffle(38,'Am2',.40); fro(39,'A2',7.8,.52,284); ho(40,'A2',.38)
if __name__=='__main__':
    render(S,hall=ir(4.8,.032,seed=281,bright=.55),target=-20,comp_kw=dict(thr=-25,ratio=1.35,att=.1,rel=.8),width=1.,table=16,wetg=.62)
