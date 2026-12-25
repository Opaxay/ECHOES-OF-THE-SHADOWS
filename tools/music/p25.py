from engine import *
import synth as sy
# atelier (vers 2:40). Presque rien. Une berceuse de cinq notes en fa, que quelqu'un joue d'un doigt pour ne réveiller personne. Une chaleur vient dessous, s'éloigne, revient.
# Rien ne frappe, rien ne monte de deux notes toutes seules (cet appel-là appartient au jeu). Vers -28 LUFS une fois en place.
NB=120
S=Song('25_atelier',[(0,47),(20,48),(40,46),(64,48),(90,46),(110,43),(NB,47)],NB,tail=10,seed=2525,rub=.03)
rng=np.random.default_rng(25)
f=lambda *a:[(i/(len(a)-1),v) for i,v in enumerate(a)]
def larg(k): return lambda x:(lambda m:m+(x-m)*k)(x.mean(1,keepdims=True))
pn=S.track('piano','upright',gain=8,pan=-.06,width=.8,hall=.4,room=.6,lp=1500,hp=45)
lm=S.track('lamelles','vibes',gain=10.5,pan=.2,width=.9,hall=.8,lp=1500)
hp=S.track('harpe','harp',gain=9,pan=.26,width=.9,hall=.6,lp=1100)
vc=S.track('celli','celli',gain=0,pan=.18,width=1.3,hall=.8,lp=900)
va=S.track('altos','violas',gain=-1,pan=-.1,width=1.4,hall=.9,lp=1200)
vx=S.track('voix','ooh',gain=1,pan=-.12,width=1.1,hall=1.,dry=.7,lp=900,eq=[(300,2,1.),(1000,-5,.9)])
cl=S.track('clarinette','clarinet',gain=2.5,pan=.1,width=.7,hall=.8,room=.2,lp=1300)
for q in(vc,va,vx): q.fx=larg(1.25)
hes=lambda k=.03:float(np.clip(rng.normal(0,k),-.07,.07))
# mesures de trois noires, très lentes
B=lambda m,b=0.:(m-1)*3+b
BER=[(0,2,'A4'),(2,1,'G4'),(3,2.8,'F4'),(6,2,'C5'),(8,1,'A4'),(9,2.8,'G4'),(12,2,'A4'),(14,1,'G4'),(15,2,'F4'),(17,1,'D4'),(18,4,'C4')]
BE2=[(0,2,'A4'),(2,1,'G4'),(3,2.8,'F4'),(6,2,'C5'),(8,1,'D5'),(9,2.8,'A4'),(12,2,'G4'),(14,1,'F4'),(15,2,'D4'),(17,1,'G4'),(18,4,'F4')]
CO=[('F2','C3'),('F2','C3'),('A2','E3'),('C3','E3'),('D3','A3'),('Bb2','F3'),('C3','G3')]; CO2=[('F2','C3'),('F2','C3'),('A2','E3'),('D3','A3'),('G2','D3'),('C3','G3'),('F2','C3')]
def chante(trk,b0,L,g,tr=0,sel=None,**k):
    for i,(b,d,p) in enumerate(L):
        if sel and i not in sel: continue
        a=g+(.03 if b%3==0 else -.03)+rng.normal(0,.012)
        if inst(trk.ins)['kind']=='sus': trk.note(b0+b,d-.05,p,f(a-.10,a,a-.04,a-.18),tr=tr,jit=.02,att=.25,rel=.6,**k)
        else: trk.note(b0+b+hes(),d+.7,p,a,tr=tr,jit=.012,rel=1.1)
def main_gauche(b0,C,g,trk=pn,ne=()):
    for i,(x,y) in enumerate(C):
        if i in ne: continue
        trk.note(b0+i*3+hes(),2.8,x,g,jit=.015,rel=1.1); trk.note(b0+i*3+1+hes(),2.,y,g-.08,jit=.015,rel=1.)
def chaleur(b0,L,g,att=2.2,rel=2.6):
    """elle s'approche, elle s'éloigne"""
    for i,(d,n) in enumerate(L):
        vc.note(b0,d,n[0],f(.12,g,g,.14),att=att,rel=rel,ens=2); va.note(b0+.2,d-.3,n[1:],f(.10,g-.02,g-.02,.10),att=att,rel=rel,ens=2); b0+=d
# ═ un : un doigt
chante(pn,3,BER,.56); main_gauche(3,CO,.42,ne=(1,3)); chaleur(6,[(8,('F2','C3','A3')),(8,('D3','A3'))],.40)
# ═ deux : la chaleur s'en va ; quelques notes
for b,p,g in((29,'C5',.46),(32,'A4',.44),(35.5,'G4',.44)): lm.note(b,5,p,g,jit=.02,rel=1.6)
hp.note(28,4,'F2',.44,rel=1.6); hp.note(34,4,'C3',.40,rel=1.6)
# ═ trois : elle revient, et quelqu'un fredonne avec elle, bouche fermée
chante(pn,42,BE2,.54); main_gauche(42,CO2,.43); chante(vx,42,BE2,.50,ens=1); chaleur(39,[(9,('F2','C3','A3')),(6,('A2','C4','E4')),(6,('G2','D3','Bb3')),(5,('F2','C3','A3'))],.48)
# ═ quatre : il manque des notes, elle ne dort pas encore tout à fait
for b,p,g in((69,'A4',.44),(71.6,'F4',.43),(76,'C5',.44),(79,'G4',.42)): lm.note(b,5,p,g,jit=.02,rel=1.6)
hp.note(68,4,'D3',.42,rel=1.6); hp.note(74,4,'A2',.42,rel=1.6); hp.note(80,3,'C3',.38,rel=1.6)
# ═ cinq : la berceuse à la clarinette, dans le grave ; le piano ne fait plus que tenir sa main
chante(cl,84,BER,.52,tr=-12,vib=4); main_gauche(84,CO,.42); chaleur(82,[(8,('F2','C3','A3')),(6,('C3','E3','G3')),(9,('Bb2','F3','D4'))],.46)
# ═ six : elle s'endort au milieu de la phrase
chante(pn,108,BER,.56,sel=(0,1,2,3)); main_gauche(108,CO,.44,ne=(1,2,3,4,5,6))
if __name__=='__main__':
    render(S,hall=ir(3.4,.02,seed=251,bright=.55),room=ir(.5,.002,seed=252,bright=.7,length=.7),target=-22,comp_kw=dict(thr=-28,ratio=1.3,att=.12,rel=.9),width=.9,table=6,wetg=.7)
