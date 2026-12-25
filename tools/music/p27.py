from engine import *
import synth as sy
# route (2:40). Une marche sans pas : deux balancements d'archets, l'un à gauche, l'autre à droite, qui ne touchent jamais le sol. Touches blanches ; fa majeur, mais toujours posé sur la.
# Un choeur chante un cantique, de l'autre côté de la plaine. Il se tait souvent. Quelqu'un, tout près, le fredonne.
NB=48
S=Song('27_route',[(0,71),(32,72),(60,70),(96,73),(134,72),(150,68),(172,70),(NB*4,71)],NB*4,tail=10,seed=2727)
rng=np.random.default_rng(27)
f=lambda *a:[(i/(len(a)-1),v) for i,v in enumerate(a)]
def larg(k): return lambda x:(lambda m:m+(x-m)*k)(x.mean(1,keepdims=True))
vh=S.track('choeur_hautes','ooh',gain=1,pan=.10,width=1.,hall=1.25,dry=.30,lp=1300,eq=[(420,2,.9)])
vb=S.track('choeur_basses','choir',gain=1.5,pan=.16,width=1.,hall=1.25,dry=.28,lp=750,eq=[(270,2.5,1.),(900,-5,.9)])
pg=S.track('pas_gauche','celli',gain=10,pan=-.42,width=1.1,hall=.65,lp=1300)
pd=S.track('pas_droit','violas',gain=8.5,pan=.42,width=1.1,hall=.7,lp=1700)
cb=S.track('basses','bass',gain=7,pan=.05,width=.8,hall=.5,lp=600)
cl=S.track('clarinette','clarinet',gain=7.5,pan=-.08,width=.7,hall=.55,room=.15,lp=2300)
hp=S.track('harpe','harp',gain=10,pan=-.22,width=1.1,hall=.6,lp=2700)
v1=S.track('violons','violins',gain=-1.5,pan=-.28,width=1.5,hall=.85,lp=2300)
vc=S.track('celli','celli',gain=2.5,pan=.26,width=1.2,hall=.7,lp=1700)
hn=S.track('cor','hornmute',gain=8,pan=.32,width=.9,hall=1.05,dry=.55,lp=1600)
v1.fx=larg(1.2)
B=lambda m,b=0.:(m-1)*4+b
#  gauche (grave), droite (milieu), basse posée
C={'F':('A2',['F3','C4'],'F2'),'C':('G2',['E3','C4'],'C3'),'Dm':('A2',['F3','D4'],'D3'),'Am':('A2',['E3','C4'],'A2'),'G':('B2',['D3','G3'],'G2')}
def pas(m,c,g,d=True,ga=True):
    """gauche, droite : chaque appui enfle et s'efface avant d'avoir touché"""
    x,y,_=C[c]
    if ga: pg.note(B(m),2.15,x,f(.12,g,g-.03,.12),att=.55,rel=.55,ens=2,jit=.015)
    if d: pd.note(B(m,2),2.15,y,f(.12,g-.03,g-.06,.12),att=.55,rel=.55,ens=1,jit=.015)
def sol(m,c,g,n=4): cb.note(B(m),n-.3,C[c][2] if P(C[c][2])<45 else P(C[c][2])-12,f(g-.12,g,g-.03,g-.14),att=.5,rel=.7)
L1=[(0,1.5,'A4'),(1.5,.5,'G4'),(2,1,'F4'),(3,1,'A4'),(4,3,'C5'),(8,1.5,'D5'),(9.5,.5,'C5'),(10,1,'A4'),(11,1,'F4'),(12,3.2,'G4')]
L2=[(0,1.5,'A4'),(1.5,.5,'G4'),(2,1,'F4'),(3,1,'A4'),(4,3,'D5'),(8,1.5,'C5'),(9.5,.5,'A4'),(10,1,'G4'),(11,1,'E4'),(12,3.4,'A4')]
L3=[(0,2,'E5'),(2,1,'D5'),(3,1,'C5'),(4,2,'B4'),(6,1.4,'G4'),(8,1.5,'A4'),(9.5,.5,'B4'),(10,1,'C5'),(11,1,'D5'),(12,3.2,'E5')]
L4=[(0,1.5,'F5'),(1.5,.5,'E5'),(2,1,'D5'),(3,1,'C5'),(4,3,'A4'),(8,1.5,'G4'),(9.5,.5,'A4'),(10,1,'C5'),(11,1,'G4'),(12,3.4,'A4')]
H1,H2,H3,H4=['F','C','Dm','C'],['F','Dm','C','F'],['Am','G','F','C'],['Dm','F','C','F']
def chante(trk,m0,L,g,tr=0,vib=5,att=.10,arc=(0,.04,.05,-.03),n=16.,b0=0.,**k):
    for i,(b,d,p) in enumerate(L):
        a=g+float(np.interp(b,[0,n*.3,n*.65,n],arc))+(.02 if b%4==0 else -.015); fin=i+1==len(L) or L[i+1][0]-(b+d)>.4
        if inst(trk.ins)['kind']=='sus': trk.note(B(m0,b0+b),d+(0 if fin else .10),p,f(a-.07,a,a-.05) if d<=2 else f(a-.08,a,a-.05,a-.22),tr=tr,jit=.012,att=att,vib=vib,rel=.8 if fin else .18,**k)
        else: trk.note(B(m0,b0+b),d+(2 if fin else .5),p,a,tr=tr,jit=.014,rel=1. if fin else .5)
def cantique(m0,L,H,g,bas=True):
    """le choeur, loin : l'air, la même chose en bas, et une voix du milieu qui ne bouge presque pas"""
    chante(vh,m0,L,g,vib=0,att=.20,ens=2); chante(vb,m0,L,g-.05,tr=-12,vib=0,att=.22,ens=2)
    if bas:
        for i,c in enumerate(H): vb.note(B(m0+i),3.5,P(C[c][0])+(12 if P(C[c][0])<48 else 0),f(g-.24,g-.14,g-.16,g-.30),att=.4,rel=.8,ens=1)
def arpege(m,c,g,k=(0,1,2,3)):
    x,y,_=C[c]; N=[P(x),P(y[0]),P(y[1]),P(y[0])+12]
    for i in k: hp.note(B(m,i),2.4 if i==0 else 1.7,N[i],g+(.04 if i==0 else -.03)+rng.normal(0,.012),jit=.016,rel=1.)
# ═ 1-4 : le balancement, tout seul
for m,c in((1,'F'),(2,'C'),(3,'F')): pas(m,c,.44)
pas(4,'C',.38,d=False); hp.note(B(2,0),4,'C5',.44,jit=.01,rel=1.4); hp.note(B(4,0),5,'G4',.44,jit=.01,rel=1.4)
# ═ 5-15 : au loin, on chante. Deux phrases, et l'air entre elles
for i,c in enumerate(H1[:3]): pas(5+i,c,.40)
cantique(5,L1,H1,.62); hp.note(B(9,0),5,'C5',.44,jit=.01,rel=1.4); hp.note(B(9,2),4,'G4',.40,jit=.01,rel=1.4)
for i,c in enumerate(H2[:3]): pas(10+i,c,.42)
cantique(10,L2,H2,.64)
for b,d,p in((0,1.5,'C5'),(1.5,.5,'A4'),(2,1,'G4'),(3,1,'A4'),(4,2.8,'E4')): cl.note(B(14,b),d+(.05 if d<2 else 0),p,f(.46,.54,.48) if d<2 else f(.44,.52,.46,.28),att=.10,rel=.2 if d<2 else .8,vib=4,jit=.012)
pas(15,'C',.36,ga=False)
# ═ 16-24 : tout près, quelqu'un reprend la suite à mi-voix ; le choeur ne répond que la fin des phrases
for i,c in enumerate(H3): arpege(16+i,c,.42)
for i,c in enumerate(H4): arpege(20+i,c,.43,(0,1,2,3) if i!=3 else (0,1))
chante(cl,16,L3,.58,tr=-12,vib=4); chante(cl,20,L4,.58,tr=-12,vib=4,arc=(0,.03,0,-.06))
for i,c in enumerate(H3+H4[:3]): pd.note(B(16+i),3.7,C[c][1],f(.20,.36,.34,.18),att=.7,rel=.8,ens=1)
for m,b,d,p in((19,1,2.4,'E5'),(21,1,2.4,'A4'),(23,3,1,'G4'),(24,0,3,'A4')): vh.note(B(m,b),d,p,f(.42,.54,.48,.30),att=.3,rel=1.,ens=2)
# ═ 25 : rien
hp.note(B(25,0),5,'A3',.40,jit=.01,rel=1.6)
# ═ 26-33 : le cantique et ceux qui marchent, ensemble. Pour une fois la basse est posée
for i,c in enumerate(H1+H2): pas(26+i,c,.50); sol(26+i,c,.46); arpege(26+i,c,.42,(0,2,3) if i%4!=3 else (0,))
cantique(26,L1,H1,.66); cantique(30,L2,H2,.68)
chante(v1,26,L1,.58,vib=0,att=.13,ens=3); chante(v1,30,L2,.61,vib=0,att=.13,ens=3)
chante(vc,30,L2,.50,tr=-12,vib=0,att=.15,ens=2)
# ═ 34-37 : ça monte
for i,c in enumerate(H3): pas(34+i,c,.50); sol(34+i,c,.46); arpege(34+i,c,.43,(0,1,2,3))
cantique(34,L3,H3,.68,bas=False); chante(v1,34,L3,.62,vib=0,att=.13,ens=3); chante(vc,34,L3,.54,tr=-12,vib=0,att=.15,ens=2)
# ═ 38-43 : et ça s'arrête au bord. Un cor, l'air du jeu ; il lui manque sa fin
for b,d,p in((2,1.9,'D4'),(4,2.9,'A4'),(7,1,'G4'),(8,2.9,'E4'),(11,1,'F4'),(12,5.5,'C4')): hn.note(B(38,b),d+(.08 if d<2 else 0),p,f(.50,.60,.56) if d<2.5 else f(.50,.60,.55,.36),att=.16,rel=.3 if d<3 else 1.2,vib=3,jit=.012)
for m,c in((39,'F'),(40,'C'),(41,'F')): pd.note(B(m),3.7,C[c][1],f(.18,.36,.34,.18),att=.7,rel=.9,ens=1)
hp.note(B(41,0),5,'A2',.40,jit=.01,rel=1.4)
# ═ 43-48 : le balancement repart, de moins en moins sûr ; le choeur est passé derrière la colline
for m,c,g in((43,'C',.42),(44,'F',.42),(45,'Am',.40),(46,'F',.38)): pas(m,c,g,d=m!=46)
for b,d,p in((0,1.5,'A4'),(1.5,.5,'G4'),(2,1,'F4'),(3,1,'A4'),(4,3.6,'C5')): vh.note(B(45,b),d+.05,p,f(.40,.50,.46) if d<2 else f(.40,.50,.42,.22),att=.24,rel=.25 if d<2 else 1.4,ens=2); vb.note(B(45,b),d+.05,P(p)-12,f(.36,.45,.41) if d<2 else f(.36,.45,.37,.2),att=.24,rel=.25 if d<2 else 1.4,ens=2)
if __name__=='__main__':
    render(S,hall=ir(5.6,.045,seed=271,bright=.62),target=-20,comp_kw=dict(thr=-25,ratio=1.35,att=.1,rel=.8),width=1.,table=16,wetg=.7,ride=[(0,2.5),(16,0),(98,0),(104,-1.5),(148,-1),(156,1.5),(176,3),(192,2.5)])
