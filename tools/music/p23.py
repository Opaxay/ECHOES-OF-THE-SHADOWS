from engine import *
import synth as sy
from conte import *
# dessous (vers 2:30). La chanson, la nuit, chez celui qui l'a faite : un vieux piano, très lent. Le bercement a trois temps et le troisième reste vide, sauf une fois.
# Dessous, une grande roue de bois qui n'en finit pas de tourner : deux notes de harpe, tous les cinq temps, contre les trois du piano.
NB=144
S=Song('23_dessous',[(0,60),(24,62),(46,58),(50,62),(74,63),(96,60),(100,56),(122,50),(126,54),(138,58),(NB,60)],NB,tail=8,seed=2323,rub=.02)
rng=np.random.default_rng(23)
f=lambda *a:[(i/(len(a)-1),v) for i,v in enumerate(a)]
def larg(k): return lambda x:(lambda m:m+(x-m)*k)(x.mean(1,keepdims=True))
pn=S.track('piano','upright',gain=8,pan=-.08,width=.9,hall=.45,room=.45,lp=2000,hp=40)
pg=S.track('piano_gauche','upright',gain=6,pan=-.2,width=.9,hall=.4,room=.45,lp=1200)
hp=S.track('roue','harp',gain=5,pan=.38,width=.9,hall=.7,lp=1000)
cl=S.track('clarinette','clarinet',gain=3.5,pan=.18,width=.7,hall=.7,room=.2,lp=1700)
vc=S.track('celli','celli',gain=1.5,pan=.24,width=1.3,hall=.7,lp=1300)
va=S.track('altos','violas',gain=.5,pan=.05,width=1.4,hall=.8,lp=1600)
v1=S.track('violons','violins',gain=-1,pan=-.34,width=1.5,hall=.9,lp=1900)
cb=S.track('basses','bass',gain=1,pan=.05,width=.8,hall=.5,lp=550)
vb=S.track('choeur','choir',gain=.5,pan=-.1,width=1.5,hall=1.,dry=.7,lp=650,eq=[(270,3,1.),(900,-6,.9)])
mb=S.track('boite',None,gain=-14.5,hall=.8,room=.2,lp=4200)
for q in(v1,va,vb): q.fx=larg(1.3)
def boite(b,p,g,tr=12):
    m=P(p)+tr; t=S.t(b)+rng.normal(0,.01); mb.add(max(0,t),sy.mbox(440*2**((m-69)/12),1.,rng).astype('f4'),10**(-34*(1-g)/20),rng.uniform(-.3,.0)); mb.ev.append((t,1.,m,g))
B=lambda m,b=0.:(m-1)*3+b
# la roue : deux notes qui vont avec presque toute la chanson, tous les cinq temps, jamais au même endroit de la mesure
ROUE=[(0,'E2','E3'),(48,'G2','D3'),(67,'E2','E3'),(96,'A2','E3'),(102,'E2','E3'),(126,'C3','G3'),(132,'B2','F#3'),(138,'E2','E3')]
for i,b in enumerate(np.arange(1.5,NB-3,5.)):
    _,x,y=[r for r in ROUE if r[0]<=b][-1]; g=.42 if b<96 else .39; hp.note(b,3.4,x,g,jit=.02,rel=1.6); hp.note(b+.62,3.,y,g-.08,jit=.02,rel=1.6)
def berce(b0,C,g,trois=(),bars=range(8)):
    for m in bars:
        x,c=C[m]; r=P(x)+12 if P(x)<33 else P(x); b=b0+m*3
        pg.note(b,2.9,r,g,jit=.018,rel=.9); pg.note(b+1,1.9,c[:2],g-.10,jit=.018,rel=.8)
        if m in trois: pg.note(b+2,1.,c[1:],g-.10,jit=.015,rel=.6)
def chante(trk,b0,L,g,tr=0,vib=5,att=.12,arc=(0,.05,.03,-.04),**k):
    for i,(b,d,p) in enumerate(L):
        a=g+float(np.interp(b,[0,6,14,24],arc))+(.02 if b%3==0 else -.02); fin=i+1==len(L) or L[i+1][0]-(b+d)>.3 or d>=3
        if inst(trk.ins)['kind']=='sus': trk.note(b0+b,d+(0 if fin else .04),p,f(a-.07,a,a-.05) if d<2.5 else f(a-.07,a,a-.06,a-.24),tr=tr,jit=.015,att=att,vib=vib,rel=.8 if fin else .22,**k)
        else: trk.note(b0+b,d+(1. if fin else .2),p,a,tr=tr,jit=.016,rel=.9 if fin else .5)
def tapis(trk,b0,L,g,att=1.,rel=1.4,ens=2,**k):
    for m,n,p in L: trk.note(b0+m*3,n*3-.1,p,f(g-.14,g,g,g-.14),jit=.015,att=att,rel=rel,ens=ens,**k)
# ═ un (mes. 1-9) : la roue, puis le piano, seul ; il cherche la chanson
berce(3,CA1,.48); chante(pn,3,A1,.60); tapis(vc,3,[(4,2,'A2'),(6,2,['E2','B2'])],.40)
# ═ deux (mes. 10-17) : la deuxième phrase, et une clarinette qui la connaît aussi
berce(27,CA2,.48); chante(pn,27,A2,.60); tapis(vc,27,[(0,1,'E3'),(1,1,'D3'),(2,1,'C3'),(3,1,'B2'),(4,1,'A2'),(5,1,'C3'),(6,1,'G2'),(7,1,'D3')],.44)
for b,d,p in((34,1.9,'G3'),(36.2,1.6,'B3'),(38,2.6,'D4'),(46,1.4,'B3'),(48,2.6,'F#3')): cl.note(b,d,p,f(.38,.48,.42,.30),jit=.015,att=.12,rel=.5,vib=5)
# ═ trois (mes. 18-25) : l'air, tout bas, aux cordes ; le piano n'a plus que son bercement
chante(va,51,AIR,.60,ens=2,vib=0,att=.18); chante(va,51,SUITE,.58,ens=2,vib=0,att=.18); chante(vc,51,AIR,.54,tr=-12,ens=2,vib=0,att=.18); berce(51,CB,.45)
tapis(cb,51,[(0,1,'E2'),(1,1,'D2'),(2,1,'C2'),(3,2,'G1'),(5,1,'B1'),(6,1,'C2'),(7,1,'B1')],.46)
for b,p in((60.5,'D5'),(62,'B4'),(63.6,'G4'),(71.5,'F#5')): pn.note(b,2.2,p,.40,jit=.02,rel=1.)
# ═ quatre (mes. 26-33) : tout le monde y est. Ici, et seulement ici, le troisième temps n'est pas vide
berce(75,CA1,.50,range(8)); chante(pn,75,A1,.62); chante(v1,75,A1,.56,ens=3,vib=0,att=.16); chante(cl,75,[(0,6,'G3'),(6,3,'G3'),(9,3,'B3'),(12,3,'C4'),(15,3,'A3'),(18,5,'G3')],.42)
tapis(va,75,[(0,2,['G3','B3']),(2,1,['G3','C4']),(3,1,['G3','B3']),(4,1,['A3','C4']),(5,1,['F#3','A3']),(6,1,['G3','B3']),(7,1,['F#3','B3'])],.48,att=.6,rel=.9); tapis(vc,75,[(0,1,'E3'),(1,1,'D3'),(2,1,'C3'),(3,1,'B2'),(4,1,'A2'),(5,1,'D3'),(6,1,'E3'),(7,1,'B2')],.50,att=.6,rel=.9)
tapis(cb,75,[(0,1,'E2'),(1,1,'D2'),(2,1,'C2'),(3,1,'B1'),(4,1,'A1'),(5,1,'D2'),(6,1,'E2'),(7,1,'B1')],.46); tapis(vb,75,[(0,2,['E3','B3']),(2,1,['E3','G3']),(3,1,['D3','G3']),(4,1,['E3','A3']),(5,1,['D3','A3']),(6,1,['E3','B3']),(7,1,['D3','B3'])],.42,att=.8)
# ═ cinq (mes. 34-41) : ils repartent. Une boîte à musique, presque arrêtée, finit la phrase à leur place, moins sa fin
for b,d,p in A2[:7]+[(12,2,'C5'),(14,1,'D5'),(15.2,2,'E5')]: boite(100+b*1.12,p,.74-.011*b)
for m,(x,c) in enumerate(CA2[:6]): pg.note(100+m*3.36,3.,P(x)+12 if P(x)<33 else x,.40-.01*m,jit=.02,rel=1.2)
tapis(vb,100,[(0,2.2,['E3','B3']),(2.24,2.2,['C3','G3']),(4.5,2.6,['A2','E3'])],.42)
# ═ six (mes. 42-48) : la roue, deux notes de piano, et l'on recommence
for b,p,g in((124.5,'B4',.55),(127,'G4',.52),(133,'A4',.53),(135.5,'F#4',.50)): pn.note(b,3.2,p,g,jit=.02,rel=1.3)
tapis(vc,124,[(0,2.5,['C3','G3']),(2.8,2.2,['B2','F#3'])],.46); pg.note(126,4,'C3',.46,rel=1.2); pg.note(132.3,4,'B2',.46,rel=1.2)
if __name__=='__main__':
    render(S,hall=ir(3.6,.022,seed=231,bright=.62),room=ir(.6,.003,seed=232,bright=.7,length=.8),target=-20,comp_kw=dict(thr=-25,ratio=1.35,att=.1,rel=.7),width=.95,table=6,wetg=.7)
