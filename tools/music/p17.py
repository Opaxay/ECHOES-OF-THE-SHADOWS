from engine import *
import synth as sy
# Les lampes (3:35). Do / la mineur, 3/4 à 58 puis de plus en plus lâche, 64 mesures. Une berceuse qu'on oublie peu à peu : à chaque reprise il lui manque des notes.
# Elle doit pouvoir s'arrêter n'importe quand : ni élan, ni attente, aucune dissonance tenue, rien qui monte.
NB=64
S=Song('17_lampes',[(0,58),(54,58),(100,56),(140,53),(165,50),(192,48)],NB*3,tail=10,seed=1717,rub=.0)
rng=np.random.default_rng(17)
f=lambda *a:[(i/(len(a)-1),v) for i,v in enumerate(a)]
def larg(k): return lambda x:(lambda m:m+(x-m)*k)(x.mean(1,keepdims=True))
lm=S.track('lamelles','vibes',gain=8,pan=.06,width=.9,hall=.8,lp=1500)
up=S.track('piano','upright',gain=6,pan=-.14,width=.9,hall=.7,lp=1100)
hp=S.track('harpe','harp',gain=6,pan=.2,width=1.,hall=.65,lp=1700)
vx=S.track('voix','ooh',gain=0,pan=-.05,width=1.3,hall=1.1,dry=.7,lp=850,eq=[(300,3,1.),(1000,-5,.9)])
vb=S.track('voix_basses','choir',gain=-2,pan=.15,width=1.5,hall=1.,dry=.7,lp=600)
vc=S.track('celli','celli',gain=-2,pan=.25,width=1.3,hall=.8,lp=1100)
for q in(vx,vb,vc): q.fx=larg(1.25)
B=lambda m,b=0.:(m-1)*3+b
hes=lambda k:rng.normal(0,k)
# --- le bercement : un grave, puis sa réponse au troisième temps ; plus tard, plus de réponse
def berce(m,c,g,rep=True):
    x,y=c; hp.note(B(m),2.9,x,g,jit=.02,rel=1.4); up.note(B(m),2.8,x,g-.12,jit=.02,rel=.9)
    if rep: hp.note(B(m,2),2.4,y,g-.12,jit=.03,rel=1.2)
Cc,FA,Am,EG,CG,DA,Ff=('C3','G3'),('F2','C3'),('A2','E3'),('G2','E3'),('G2','C3'),('A2','F3'),('F2','C3')
def chante(m0,L,g,h=0.,trks=(('lm',0.),)):
    for i,(b,d,p) in enumerate(L):
        frotte=i+1<len(L) and abs(P(L[i+1][2])-P(p))==1; t=B(m0,b)+hes(h); q=g+(.05 if b%3==0 else -.02)+hes(.012)
        for n,z in trks:
            if n=='lm': lm.note(t,d-.1 if frotte else d+1.4,p,q+z,jit=.012,rel=.5 if frotte else 1.3)
            elif n=='up': up.note(t,d+.5,p,q+z,jit=.015,rel=.8)
            elif n=='up8': up.note(t,d+.5,p,q+z,tr=-12,jit=.015,rel=.8)
            else: vx.note(t+.06,min(d,3)*.95,p,f(q+z-.16,q+z,q+z-.05,q+z-.22),att=.35,rel=1.,ens=1)
#        a : quatre mesures                       b : quatre mesures                          le thème, et sa place vide
V1=[(0,2,'E4'),(2,1,'G4'),(3,2,'A4'),(5,1,'G4'),(6,2,'E4'),(8,1,'C4'),(9,3,'E4'), (12,2,'E4'),(14,1,'G4'),(15,2,'C5'),(17,1,'G4'),(18,2,'A4'),(20,1,'E4'),(21,3,'G4'), (24,3,'D4'),(27,2,'A4'),(29,1,'G4'),(30,2,'E4'),(32,1,'F4'),(33,5,'C4')]
V2=[(0,2,'E4'),(3,3,'A4'),(6,2,'E4'),(8,1,'C4'), (12,2,'E4'),(14,1,'G4'),(15,3,'C5'),(18,3,'A4'), (24,3,'D4'),(27,2,'A4'),(29,1,'G4'),(30,2,'E4'),(32,1,'F4'),(34,5,'C4')]
V3=[(0,3,'E4'),(8,3,'C4'), (14,2,'G4'),(16,4,'C5'), (24,3,'D4'),(27.5,3,'A4'),(31,3,'G4')]
V4=[(3,3,'E4'),(9.5,4,'D4'),(13,5,'A4')]
AC=[Cc,FA,Am,EG,Cc,Ff,Am,CG,DA,FA,Cc,Am]
# I (mes. 1-18) : la berceuse, presque entière
berce(1,Am,.50); berce(2,FA,.50)
for i,c in enumerate(AC): berce(3+i,c,.52)
chante(3,V1,.56,0,(('lm',0.),('up8',-.10)))
for i,c in enumerate((FA,Am,FA,Am)): berce(15+i,c,.48-.01*i,i<3)
for m,d,n,g in((3,4,['C3','G3'],.30),(7,4,['C3','G3'],.32),(11,3.6,['A2','E3'],.32),(15,3.6,['F2','C3'],.28)): vc.note(B(m),d*3,n,f(.05,g,g,.05),att=2.,rel=2.,ens=2)
# II (mes. 19-33) : une voix, bouche fermée, la reprend ; des notes manquent
for i,c in enumerate(AC): berce(19+i,c,.48,i in(0,2,4,6,8,10))
chante(19,V2,.52,.05,(('lm',-.03),('vx',.02)))
for i,c in enumerate((FA,Am,FA)): berce(31+i,c,.44-.01*i,i==0)
for m,d,n,g in((19,4,['C3','G3'],.44),(23,4,['C3','G3'],.44),(27,2,['A2','F3'],.44),(29,2,['C3','G3'],.44),(31,3,['A2','E3'],.40)): vb.note(B(m),d*3-1.2,n,f(.10,g,g-.03,.10),att=1.4,rel=1.2,ens=1)
# III (mes. 34-49) : quelques notes tiennent encore
for i,c in enumerate(AC): 
    if i not in(3,7,10): berce(34+i,c,.44,i in(4,))
chante(34,V3,.50,.12,(('lm',-.02),('up8',-.14)))
for m,c in((46,Am),(48,FA)): berce(m,c,.42,False)
for m,d,n,g in((38,3,['C3','G3'],.38),(42,3,['A2','F3'],.38),(46,3,['A2','E3'],.36)): vb.note(B(m),d*3-.6,n,f(.08,g,g-.03,.08),att=1.6,rel=2.,ens=1)
# IV (mes. 50-64) : trois notes, puis le balancement, puis la dernière lampe
for m,c,g in((50,Cc,.44),(52,Am,.44),(53,DA,.43),(55,FA,.43),(57,Am,.42),(59,FA,.41),(62,Am,.40)): berce(m,c,g,False)
chante(50,V4,.51,.10,(('lm',-.02),))
if __name__=='__main__':
    render(S,hall=ir(4.4,.028,seed=171,bright=.65),target=-20,comp_kw=dict(thr=-26,ratio=1.3,att=.1,rel=.8),width=.95,table=12)
