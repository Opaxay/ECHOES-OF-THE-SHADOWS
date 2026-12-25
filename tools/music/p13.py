from engine import *
import synth as sy
# La cour (3:14). Fa majeur, 6/8 à 42 (croche = 126), 68 mesures. Une vieille chanson à quatre vers ; le dernier s'arrête toujours une note trop tôt.
NB=68
S=Song('13_cour',[(0,126)],NB*6,tail=9,seed=1313)
rng=np.random.default_rng(13)
f=lambda *a:[(i/(len(a)-1),v) for i,v in enumerate(a)]
def larg(k): return lambda x:(lambda m:m+(x-m)*k)(x.mean(1,keepdims=True))
mg=S.track('piano_gauche','upright',gain=5,pan=-.18,width=.9,hall=.45,room=.35,lp=1700)
md=S.track('piano_chant','upright',gain=9.5,pan=-.05,width=.9,hall=.55,room=.4,lp=3600)
hp=S.track('harpe','harp',gain=1,pan=.32,width=1.,hall=.7,lp=8000)
cl=S.track('clarinette','clarinet',gain=2,pan=.12,width=.7,hall=.7,room=.3,lp=3400)
rc=S.track('flute_bois','recorder',gain=-1,pan=.3,width=.7,hall=1.1,dry=.65,lp=3500)
vx=S.track('verre','wine',gain=-4,pan=-.4,width=1.4,hall=1.1,dry=.6,lp=4000)
v2=S.track('violons','violins',gain=-1,pan=-.45,width=1.5,hall=.9,lp=2000)
va=S.track('altos','violas',gain=0,pan=.3,width=1.4,hall=.7,lp=2100)
vc=S.track('celli','celli',gain=1,pan=.4,width=1.2,hall=.6,lp=1800)
cp=S.track('pizz','cellopizz',gain=3,pan=.22,width=.8,hall=.5,lp=1500)
cb=S.track('basses','bass',gain=-3,pan=.1,width=.6,hall=.4,lp=800)
for q in(v2,va,vx): q.fx=larg(1.3)
B=lambda m,b=0.:m*6+b
# --- le balancement : longue-brève, longue-brève, comme une coque qui tire sur sa corde
def berce(m,c,g=.44,trk=None,haut=True,seul=False):
    x,t,q=[P(z) for z in c]; b=B(m); T=trk or mg
    T.note(b,5.6,x,g+.05,jit=.018,rel=.7)
    if seul: return
    T.note(b+2,3.4,t,g-.08,jit=.018,rel=.6); T.note(b+3,2.6,q,g-.03,jit=.018,rel=.6)
    if haut: T.note(b+5,1.,t,g-.12,jit=.02,rel=.5)
F_,CE,Dm,AmC,Bb,FA,Gm,Cs,A7,Am,C7=('F2','C3','A3'),('E2','C3','G3'),('D2','A2','F3'),('C2','A2','E3'),('Bb1','F2','D3'),('A1','F2','C3'),('G2','D3','Bb3'),('C2','G2','F3'),('A1','E2','C#3'),('A1','E2','C3'),('C2','G2','Bb2')
Bo=('Bb1','F2','A2')   # le do reste suspendu : la tierce, ré, n'est pas dite
VERS=[F_,CE,Dm,AmC,Bb,FA,Gm,Cs,Bb,FA,Gm,A7,Dm,AmC,Bo,Bo]
CH=[[(0,3,'A4',.60),(3,2,'C5',.62),(5,1,'A4',.52),(6,3,'G4',.60),(9,2,'F4',.54),(11,1,'G4',.52),(12,3,'A4',.60),(15,3,'D4',.52),(18,5.5,'E4',.54)],
    [(0,3,'A4',.60),(3,2,'C5',.64),(5,1,'D5',.62),(6,3,'C5',.66),(9,2,'Bb4',.58),(11,1,'A4',.54),(12,3,'G4',.60),(15,2,'A4',.56),(17,1,'F4',.50),(18,5.5,'G4',.54)],
    [(0,3,'Bb4',.64),(3,2,'D5',.68),(5,1,'C5',.62),(6,3,'A4',.62),(9,2,'F4',.54),(11,1,'A4',.56),(12,3,'G4',.60),(15,2,'Bb4',.60),(17,1,'A4',.54),(18,3,'F4',.56),(21,3,'E4',.52)],
    [(0,3,'D4',.58),(3,3,'A4',.64),(6,3,'G4',.60),(9,2,'E4',.54),(11,1,'F4',.52),(12,10,'C4',.54)]]
def vers(m0,k,trk,off=0,tr=0,legato=False,jq=99,**kw):
    for b,d,p,g in CH[k]:
        if b>=jq: break
        if legato: trk.note(B(m0)+b,d*(.97 if d<4 else 1),p,f(g-.10+off,g+off,g-.08+off) if d<5 else f(g-.08+off,g+off,g-.10+off,g-.34+off),tr=tr,att=.09,rel=.25 if d<5 else 1.3,**kw)
        else: trk.note(B(m0)+b,d+.35,p,g+off,tr=tr,jit=.018,rel=.6,**kw)
def nap(trk,m,d,n,dy,att=.8,rel=1.4,ens=2,**k): trk.note(B(m),d*6,n,dy,att=att,rel=rel,ens=ens,**k)
# I (mes. 1-4) : le balancement seul
for i,c in enumerate([F_,Cs,F_,Cs]): berce(i,c,.50,haut=i%2==0)
# II (mes. 5-20) : la chanson, un doigt sur un vieux piano ; elle s'arrête sur sa dernière marche
for i,c in enumerate(VERS): berce(4+i,c,.43,haut=i%4!=3 and i<14,seul=i==15)
for k in range(4): vers(4+4*k,k,md)
for m,d,n,g in((12,2,['F3','D4'],.34),(14,1,['Bb3','D4'],.36),(15,1,['A3','C#4'],.34),(16,1,['A3','D4'],.34),(17,1,['G3','C4'],.34),(18,2,['A3','F4'],.32)): nap(va,m,d,n,f(g-.14,g,g-.12),att=.9,rel=1.4)
# III (mes. 21-24) : on attend la suite
berce(20,Am,.42,haut=False); berce(21,C7,.42,haut=False); berce(22,Am,.41,haut=False); berce(23,Cs,.42)
md.note(B(21),.9,'E4',.40,jit=.02,rel=.5); md.note(B(21,1),2,'F4',.42,jit=.02,rel=.6); md.note(B(21,3),6,'C4',.40,jit=.02,rel=.9)
nap(vx,20.3,3,['A4','E5'],f(.05,.40,.36,.06),att=2.,rel=2.)
# IV (mes. 25-40) : reprise, clarinette ; altos et violoncelles la portent sans la pousser
for i,c in enumerate(VERS): 
    berce(24+i,c,.40,trk=hp,haut=i%2==0 and i<14,seul=i>13); cp.note(B(24+i),3,P(c[0]) if P(c[0])>=36 else P(c[0])+12,.44,rel=.7,jit=.015)
for k in range(4): vers(24+4*k,k,cl,.04,legato=True)
for k in(1,2): vers(24+4*k,k,md,-.18,tr=12)
PAD=[(0,1,'F2',['C4','F4']),(1,1,'E2',['C4','E4']),(2,1,'D3',['A3','F4']),(3,1,'C3',['A3','C4']),(4,1,'Bb2',['F3','D4']),(5,1,'A2',['F3','C4']),(6,1,'G2',['Bb3','D4']),(7,1,'C3',['F3','Bb3']),(8,1,'Bb2',['F3','D4']),(9,1,'A2',['F3','C4']),(10,1,'G2',['D4','F4']),(11,1,'A2',['A3','C#4']),(12,1,'D3',['A3','F4']),(13,1,'C3',['G3','E4']),(14,2,'Bb2',['F3','A3'])]
for i,(m,d,x,n) in enumerate(PAD):
    g=.38+.10*np.sin(np.pi*min(1,m/14)); nap(vc,24+m,d,x,f(g-.08,g,g-.06) if d==1 else f(g,g-.04,.10),att=.35,rel=.8 if d==1 else 1.8); nap(va,24+m,d,n,f(g-.12,g-.03,g-.10) if d==1 else f(g-.04,g-.06,.08),att=.45,rel=.9 if d==1 else 1.8)
nap(v2,32,2,['F4','D5'],f(.10,.36,.30),att=1.4,rel=1.6); nap(v2,34,2,['Bb4','F5'],f(.20,.36,.14),att=1.,rel=1.6)
# V (mes. 41-50) : le milieu de la nuit ; la chanson n'est plus là, seulement sa place
MID=[('Bb1','F2','A2'),('Bb1','F2','C3'),Am,Am,('G1','F2','Bb2'),('G1','F2','C3'),FA,('Bb1','F2','C3'),Cs,C7]
for i,c in enumerate(MID): berce(40+i,c,.38,haut=i in(1,5,7)); 
for m,d,n,g in((40,2,['A3','C4','F4'],.36),(42,2,['G3','C4','E4'],.38),(44,2,['A3','C4','F4'],.40),(46,1,['A3','C4','F4'],.40),(47,1,['A3','C4','F4'],.38),(48,2,['F3','Bb3','G4'],.36)): nap(va,m,d,n[:2],f(g-.16,g,g-.12),att=1.,rel=1.6); nap(v2,m,d,n[2],f(g-.18,g-.02,g-.14),att=1.2,rel=1.6)
for m,b,d,p,g in((40,3,9,'F5',.46),(42,3,8,'E5',.48),(44,0,6,'C5',.48),(45,0,6,'F5',.50),(46,3,9,'A5',.48),(48,3,9,'G5',.46)): vx.note(B(m,b),d,p,f(g-.24,g,g-.06,g-.3),att=.6,rel=2.)
for m,b,p in((41,3,'C5'),(43,3,'G4'),(45,3,'Bb4'),(47,0,'A4'),(47,3,'F4'),(49,0,'G4')): md.note(B(m,b),4,p,.42,tr=12,jit=.02,rel=.9)
# VI (mes. 51-58) : les deux premiers vers, de plus loin, par une autre fenêtre
for i in range(8): berce(50+i,VERS[i],.38,trk=hp,haut=False); 
for k in(0,1): vers(50+4*k,k,rc,-.02,legato=True)
for m,d,n,g in((50,2,'C4',.30),(52,2,'A3',.32),(54,2,'F3',.34),(56,2,'G3',.34)): nap(va,m,d,n,f(g-.12,g,g-.12),att=1.2,rel=1.6)
for i in(0,2,4,6): cp.note(B(50+i),4,[P(VERS[i][0]) if P(VERS[i][0])>=36 else P(VERS[i][0])+12],.40,rel=.8)
# VII (mes. 59-64) : le dernier vers, seul, deux fois plus lent. Il s'arrête au même endroit
FIN=[(0,6,'D4',.56),(6,6,'A4',.62),(12,4,'G4',.58),(16,2,'E4',.54),(18,6,'F4',.56),(24,12,'C4',.52)]
for b,d,p,g in FIN:
    e=f(g-.10,g,g-.08) if b<24 else f(g-.04,g,g-.12,.08); r=.45 if b<24 else 2.4
    va.note(B(58)+b,d+.12,p,[(q,z+.04) for q,z in e],att=.16,rel=r,ens=2); vc.note(B(58)+b,d+.12,p,e,tr=-12,att=.18,rel=r,ens=2); md.note(B(58)+b,d+.4,p,g-.06,jit=.02,rel=.8)
for m,c in((58,Dm),(59,FA),(60,Cs),(61,('A1','F2','C3')),(62,('F2','A2','E3'))): berce(m,c,.36,haut=False,seul=m>60)
nap(cb,58,1,'D2',f(.2,.36,.3),att=.6,rel=.8); nap(cb,59,1,'A1',f(.3,.36,.3),att=.4,rel=.8); nap(cb,60,1,'C2',f(.3,.36,.3),att=.4,rel=.8); nap(cb,61,1,'A1',f(.3,.36,.3),att=.4,rel=.8); nap(cb,62,2,'F2',f(.3,.34,.08),att=.4,rel=2.)
# VIII (mes. 65-68) : le balancement, jusqu'au début
for i,c in enumerate([Am,Cs,Am,C7]): berce(64+i,c,.44+.02*i,haut=i%2==1)
room=ir(.8,.006,seed=131,bright=.6,early=1.7,er_span=.05,build=.004)
if __name__=='__main__':
    render(S,hall=ir(3.6,.024,seed=132,bright=.9),room=room,target=-17,comp_kw=dict(thr=-22,ratio=1.5,att=.08,rel=.5),width=.95,post=lambda x:shelf(bell_eq(x,320,-2,.7),2500,2.5),table=24)
