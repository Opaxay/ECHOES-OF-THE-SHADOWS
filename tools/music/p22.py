from engine import *
import synth as sy
from conte import *
# coulisses (vers 2:20). Une boîte à musique fatiguée joue la chanson, ralentit, s'arrête avant la fin ; on la remonte, elle repart trop vite. Autour, sur la pointe des pieds, les musiciens d'un théâtre.
# Derrière le rideau, on s'accorde : un la, celui qui tient sous tout le jeu.
NB=246
TEMPO=[(0,116),(6,118),(14,100),(19,62),(21,66),(25,112),(30,138),(40,130),(50,98),(55,82),(60,92),(84,92),(86,104),(106,102),(110,96),(130,90),(136,102),(146,88),(153,54),(158,60),(162,116),(184,112),(188,98),(210,94),(214,118),(222,104),(230,64),(233,58),(238,80),(NB,112)]
S=Song('22_coulisses',TEMPO,NB,tail=6,seed=2222)
rng=np.random.default_rng(22)
f=lambda *a:[(i/(len(a)-1),v) for i,v in enumerate(a)]
def larg(k): return lambda x:(lambda m:m+(x-m)*k)(x.mean(1,keepdims=True))
mb=S.track('boite',None,gain=-12.5,hall=.55,room=.3,lp=5000)
mg=S.track('boite_grave',None,gain=-15,hall=.6,room=.3,lp=3200)
pn=S.track('piano','upright',gain=7,pan=-.2,width=.8,hall=.45,room=.4,lp=2400,hp=45)
bp=S.track('pizz_basse','bpizz',gain=8,pan=.14,width=.6,hall=.45,room=.3,lp=1200)
ap=S.track('pizz_altos','apizz',gain=7,pan=.4,width=1.,hall=.55,room=.3,lp=2500)
vp=S.track('pizz_violons','vpizz',gain=7,pan=-.42,width=1.,hall=.55,room=.3,lp=2700)
hp=S.track('harpe','harp',gain=6,pan=.34,width=1.,hall=.6,lp=3200)
cl=S.track('clarinette','clarinet',gain=4,pan=-.1,width=.7,hall=.6,room=.3,lp=2300)
bs=S.track('basson','bassoon',gain=5.5,pan=.24,width=.7,hall=.55,room=.35,lp=2100)
rc=S.track('flute_bois','recorder',gain=5,pan=-.3,width=.7,hall=.7,room=.2,lp=2800)
vc=S.track('celli','celli',gain=1.5,pan=.3,width=1.3,hall=.7,lp=1700)
va=S.track('altos','violas',gain=0,pan=.1,width=1.4,hall=.75,lp=1900)
v1=S.track('violons','violins',gain=0,pan=-.3,width=1.5,hall=.85,lp=2100)
# derrière le rideau : tout est loin, le velours a mangé l'aigu
R=dict(width=1.1,hall=1.1,dry=.45)
ro=S.track('loin_hautbois','oboe',gain=4,pan=-.35,lp=950,**R)
rv=S.track('loin_violons','violins',gain=-2,pan=-.5,lp=900,**R)
ra=S.track('loin_altos','violas',gain=-1,pan=-.2,lp=850,**R)
rc_=S.track('loin_celli','celli',gain=0,pan=-.05,lp=750,**R)
for q in(v1,va,rv,ra): q.fx=larg(1.3)
def boite(b,p,g,tr=12,trk=None):
    m=P(p)+tr; t=S.t(b)+rng.normal(0,.007); k=trk or mb; k.add(max(0,t),sy.mbox(440*2**((m-69)/12),1.,rng).astype('f4'),10**(-34*(1-g)/20),rng.uniform(-.25,.15)); k.ev.append((t,1.,m,g))
def roule(b0,L,C,g,fin=24,grave=True,tr=12):
    """la boîte : le cylindre porte la chanson et une petite basse ; `fin` : le temps où le ressort n'en peut plus"""
    for b,d,p in L:
        if b<fin: boite(b0+b,p,g+(.05 if b%3==0 else -.02)-.10*max(0,(b-10)/14),tr)
    if grave:
        for m,(x,c) in enumerate(C):
            for i,p in((0,P(x)+36 if P(x)<33 else P(x)+24),(1,P(c[1])+12),(2,P(c[0])+12)):
                if m*3+i<fin: boite(b0+m*3+i,p,g-.20-(.06 if i else 0),0,mg)
def valse(b0,C,g,bars=range(8),qui=('bp','ap'),court=.55):
    T=dict(bp=bp,pn=pn,ap=ap,vp=vp,hp=hp)
    for m in bars:
        x,c=C[m]; b=b0+m*3; n=qui[0]; lo=28 if n=='bp' else 25
        T[n].note(b,2.,x if P(x)>=lo else P(x)+12,g+(.03 if m%2==0 else 0),jit=.012,rel=.5)
        for i in(1,2):
            for n in qui[1:]: T[n].note(b+i-(.06 if i==1 else 0),court,c,g-.05-.03*(i==2)+rng.normal(0,.012),jit=.012,rel=.3)
def chante(trk,b0,L,g,tr=0,vib=5,att=.08,**k):
    for i,(b,d,p) in enumerate(L):
        a=g+.03*np.sin(np.pi*b/24)+(.02 if b%3==0 else -.02); fin=i+1==len(L) or L[i+1][0]-(b+d)>.3 or d>=3
        if inst(trk.ins)['kind']=='sus': trk.note(b0+b,d+(0 if fin else .05),p,f(a-.06,a,a-.05) if d<2.5 else f(a-.05,a,a-.06,a-.22),tr=tr,jit=.012,att=att,vib=vib,rel=.5 if fin else .16,**k)
        else: trk.note(b0+b,d+(1.2 if fin else .25),p,a,tr=tr,jit=.012,rel=.7 if fin else .35)
# ═ un (0-24) : la boîte seule. Il lui manque sa fin
roule(0,A1,CA1,.74,18)
# un pas ou deux dans le noir
for b,p,g in((21.5,'E2',.58),(23,'B2',.52),(24.5,'G3',.52),(27,'E2',.56),(28.3,'B3',.50)): hp.note(b,3,p,g,jit=.02,rel=1.2)
bp.note(27,2,'E2',.50,rel=.6)
# ═ deux (30-54) : on l'a remontée, trop
roule(30,A2,CA2,.72,24,False); valse(30,CA2,.47)
for b,d,p in((37,1.9,'B3'),(39,2.6,'G3'),(49.2,1.6,'D4'),(51,2.8,'F#3')): cl.note(b,d,p,f(.44,.52,.42),jit=.012,att=.08,rel=.35,vib=5)
for b,p,g in((54.5,'A2',.56),(56,'E3',.50),(57.5,'A3',.48)): hp.note(b,3,p,g,jit=.02,rel=1.2)
# ═ trois (58-86) : derrière le rideau, on s'accorde. Le hautbois donne le la, les cordes le prennent, cherchent leurs quintes, se taisent
ro.note(58.5,7.5,'A4',f(.10,.62,.66,.60,.16),att=.5,rel=.8)
for trk,b,d,n,g,c in((rv,61,8,['A4'],.60,14),(rc_,62,9,['A3'],.60,-12),(ra,63,8,['A3'],.60,10),(rv,67,9,['A4','E5'],.62,-9),(rc_,69,11,['D3','A3'],.64,8),(ra,69.5,10,['D4','A4'],.60,-10),(rv,74,7,['D4','A4'],.56,7),(rc_,77,7,['A2','D3'],.56,0),(ra,78,6,['G3','D4'],.50,6)):
    trk.note(b,d,n,f(.10,g-.06,g,g-.04,.12),att=.9,rel=1.4,ens=2,cents=c)
for b,p in((62.5,'A4'),(64,'E5'),(70,'B4'),(76.2,'D5'),(77.4,'E5')): boite(b,p,.60)
for b,p,g in((66,'A2',.46),(72,'D3',.46),(80,'G2',.46)): hp.note(b,4,p,g,jit=.02,rel=1.4)
# ═ quatre (86-110) : un vieux monsieur salue. Un basson, très digne, et les pizzicatos qui essaient de suivre
SAL=[(0,1.5,'E3'),(1.5,.5,'F#3'),(2,1,'G3'),(3,2.7,'B3'),(6,1.5,'A3'),(7.5,.5,'G3'),(8,1,'F#3'),(9,2.6,'G3'),(12,1.5,'C4'),(13.5,.5,'B3'),(14,1,'A3'),(15,2,'D4'),(17,1,'A3'),(18,2.8,'B3'),(21,1,'E3'),(22,1.6,'F#3')]
CS=[('E2',['G3','B3','E4']),('E2',['G3','B3','E4']),('D2',['F#3','A3','D4']),('E2',['G3','B3','E4']),('A1',['A3','C4','E4']),('D2',['F#3','A3','D4']),('G2',['G3','B3','D4']),('B1',['F#3','B3','D4'])]
chante(bs,86,SAL,.63,vib=5,att=.06); valse(86,CS,.48)
for b,p in((90.5,'E4'),(96.5,'E4'),(105.5,'D4')): vp.note(b,.6,p,.44,tr=12,jit=.01,rel=.3); vp.note(b+.5,.6,p,.40,tr=12,jit=.01,rel=.3)
# ═ cinq (110-134) : l'air. La boîte et le piano, et des cordes pour les tenir au chaud
for b,d,p in AIR+SUITE: boite(110+b,p,.72-.06*(b>12)); pn.note(110+b+.02,d+.4,p,.48,jit=.014,rel=.7)
for m,(x,c) in enumerate(CB):
    b=110+m*3; pn.note(b,2.8,P(x)+12 if P(x)<33 else x,.44,jit=.014,rel=.7); hp.note(b+1,1.8,c[0],.38,jit=.015,rel=.9); hp.note(b+2,1.6,c[1],.36,jit=.015,rel=.9)
def tapis(trk,b0,L,g,att=.6,rel=1.,ens=2,**k):
    for m,n,p in L: trk.note(b0+m*3,n*3-.1,p,f(g-.12,g,g,g-.12),jit=.015,att=att,rel=rel,ens=ens,**k)
tapis(vc,110,[(0,1,'E3'),(1,1,'D3'),(2,1,'C3'),(3,2,'G2'),(5,1,'B2'),(6,1,'C3'),(7,1,'B2')],.52); tapis(va,110,[(0,1,['G3','B3']),(1,1,['F#3','A3']),(2,1,['G3','C4']),(3,2,['G3','B3']),(5,1,['F#3','B3']),(6,1,['G3','C4']),(7,1,['F#3','B3'])],.52)
tapis(v1,110,[(0,1,'E4'),(1,1,'D4'),(2,1,'E4'),(3,2,'D4'),(5,1,'D4'),(6,1,'E4'),(7,1,'D4')],.50)
# ═ six (134-162) : elle recommence, plus lasse encore
roule(134,A1,CA1,.72,22)
for m in(0,2,4): x,c=CA1[m]; hp.note(134+m*3,4,P(x)+12 if P(x)<33 else x,.42,jit=.02,rel=1.3)
tapis(vc,134,[(0,2,'E3'),(2,2,'C3'),(4,1,'A2'),(5,1,'D3'),(6,2,'E3')],.42)
for b,p,g in((157.5,'B2',.54),(159,'F#3',.48),(160.5,'B3',.46)): hp.note(b,3,p,g,jit=.02,rel=1.2)
# ═ sept (162-186) : sans elle, en cachette, rien que des cordes pincées
chante(vp,162,A1,.60); valse(162,CA1,.48)
for b,d,p in((169,1.8,'G3'),(171,2.7,'B3'),(180.2,1.7,'G3'),(182,2.6,'F#3')): bs.note(b,d,p,f(.42,.50,.40),jit=.012,att=.08,rel=.35,vib=4)
# ═ huit (186-210) : l'air encore, à la clarinette, presque pour lui-même
chante(cl,186,AIR,.60,vib=5); chante(cl,186,SUITE,.56,vib=5); valse(186,CB,.44,qui=('hp','ap'),court=.6)
tapis(va,186,[(0,1,['G3','B3']),(1,1,['F#3','A3']),(2,1,['G3','C4']),(3,2,['G3','B3']),(5,1,['F#3','B3']),(6,1,['G3','C4']),(7,1,['F#3','B3'])],.44)
# ═ neuf (212-246) : la boîte, une flûte de bois qui la suit, et le ressort qui lâche
roule(212,A2,CA2,.72,17); chante(rc,212,A2[:7],.48,vib=5); valse(212,CA2,.42,range(4),qui=('bp','ap'))
for b,p,g in((232.5,'A2',.56),(236,'E3',.50),(239.5,'B2',.54),(242.5,'F#3',.48)): hp.note(b,4,p,g,jit=.02,rel=1.3)
tapis(vc,212,[(5,3,'A2'),(9,2,'B2')],.40,att=1.2,rel=1.6)
if __name__=='__main__':
    render(S,hall=ir(3.,.018,seed=221,bright=.8),room=ir(.7,.004,seed=222,bright=.8,length=.9),target=-20,comp_kw=dict(thr=-25,ratio=1.4,att=.08,rel=.6),width=.95,table=6,wetg=.7)
