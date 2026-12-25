from engine import *
import synth as sy
# matin (26 s, puis du silence). Ne boucle pas. Trois temps : une lueur, l'air qui monte par en dessous, et la note à 11,500 s exactement ; elle s'ouvre, puis tout se retire et il ne reste qu'elle.
FIN,NB=11.5,12; QUEUE=26
def carte(k): return [(b,v*k) for b,v in((0,60),(4,60),(8,61),(10.5,57),(12,52),(16,56),(20,54),(NB+QUEUE,54))]
k=1.
for _ in range(6): S=Song('20_matin',carte(k),NB+QUEUE,tail=.5,seed=2020); k*=S.t(NB)/FIN
S=Song('20_matin',carte(k),NB+QUEUE,tail=.5,seed=2020)
rng=np.random.default_rng(20)
f=lambda *a:[(i/(len(a)-1),v) for i,v in enumerate(a)]
def larg(k): return lambda x:(lambda m:m+(x-m)*k)(x.mean(1,keepdims=True))
sv=S.track('harmonique','violinsolo',gain=-6,pan=-.4,width=1.4,hall=1.2,dry=.5,lp=5000)
bw=S.track('lames_archet','bowvib',gain=-3,pan=.35,width=1.3,hall=1.1,dry=.6,lp=4500)
cl=S.track('clarinette','clarinet',gain=1,pan=-.1,width=.8,hall=.8,lp=2700)
v1=S.track('violons1','violins',gain=2,pan=-.5,width=1.6,hall=.9,lp=3000)
v2=S.track('violons2','violins',gain=0,pan=-.15,width=1.5,hall=.9,lp=2600)
va=S.track('altos','violas',gain=2,pan=.22,width=1.4,hall=.8,lp=2400)
vc=S.track('celli','celli',gain=2,pan=.42,width=1.3,hall=.7,lp=2100)
cb=S.track('basses','bass',gain=1,pan=.1,width=.7,hall=.45,lp=850)
hn=S.track('cors','horn',gain=3,pan=.25,width=1.2,hall=1.05,dry=.65,lp=2200)
hp=S.track('harpe','harp',gain=6,pan=-.3,width=1.2,hall=.7,lp=6000)
pn=S.track('piano','upright',gain=5,pan=.05,width=.9,hall=.7,lp=3200)
vo=S.track('voix','ooh',gain=2,pan=-.1,width=1.8,hall=1.15,dry=.55,lp=1900)
vb=S.track('voix_basses','choir',gain=1,pan=.12,width=1.6,hall=1.05,dry=.6,lp=1300)
cy=S.track('cymbale','cymroll',gain=-9,pan=-.1,width=1.4,hall=.8,hp=350,lp=6000)
for q in(v1,v2,va,vo): q.fx=larg(1.35)
def nap(trk,b,d,n,dy,att=.5,rel=1.,ens=2,**k): trk.note(b,d,n,dy,att=att,rel=rel,ens=ens,**k)
# la lueur
sv.note(0,7.,'A5',f(.05,.34,.36,.20),att=2.2,rel=1.6); bw.note(.8,6.,'E5',f(.05,.42,.40,.16),att=2.,rel=1.6)
nap(v2,1.4,2.8,['F4','A4'],f(.05,.22,.32),att=1.6,rel=1.2); nap(va,2.2,2.,['F3','D4'],f(.05,.20,.32),att=1.2,rel=1.)
hp.note(2.6,3,'F4',.30,rel=1.); hp.note(3.1,3,'A4',.32,rel=1.); hp.note(3.55,3,'D5',.30,rel=1.) if False else None
# l'air, par en dessous (mes. 2-3) : si bémol, do
L=[(0,1.5,'D4',.46),(1.5,1.5,'A4',.54),(3,1,'G4',.52),(4,1.5,'E4',.56),(5.5,.5,'F4',.58),(6,2.02,'C5',f(.62,.70,.78))]
e=lambda g,k_=0.: [(x,max(.06,y+k_)) for x,y in (f(g-.06,g,g-.03) if np.isscalar(g) else g)]
for i,(b,d,p,g) in enumerate(L):
    b+=4; h=.12 if b<11 else .08
    cl.note(b,d+.05,p,e(g),att=.08,rel=.25,vib=5); va.note(b,d+.08,p,e(g,-.04),att=.1,rel=.3,ens=2)
    if i>1: v1.note(b,d+.08,p,e(g,-.06+.02*i),tr=12,att=.12,rel=.25 if i<5 else .10,ens=3); v2.note(b,d+.08,p,e(g,-.04),att=.1,rel=.25,ens=2)
    if i>2: hn.note(b,d+.03,p,e(g,-.10),att=.09,rel=.2)
    pn.note(b,d+.4,p,(g if np.isscalar(g) else .66)-.10,jit=.012,rel=.7)
nap(cb,4,4.05,'Bb1',f(.18,.38,.42),att=1.,rel=.5,ens=1); nap(vc,4,4.05,['Bb2','F3'],f(.18,.38,.44),att=.8,rel=.5); 
nap(cb,8,4.03,'C2',f(.44,.54,.70),att=.3,rel=.2,ens=1); nap(vc,8,4.03,['C3','G3'],f(.44,.56,.70),att=.3,rel=.2)
nap(vb,6,2.05,['F3','Bb3'],f(.10,.36,.42),att=.9,rel=.5); nap(vb,8,4.02,['G3','C4'],f(.40,.54,.72),att=.4,rel=.22); nap(vo,8,2.1,['E4','G4'],f(.20,.44,.50),att=.7,rel=.5); nap(vo,10,2.02,['F4','A4'],f(.48,.60,.74),att=.4,rel=.22)
for i,p in enumerate(['Bb2','F3','Bb3','D4','F4','D4','Bb3','F3']): hp.note(4+i/2,1.4,p,.36+.01*i,jit=.01,rel=.9)
for i,p in enumerate(['C3','G3','C4','E4','G4','C5','G4','E4']): hp.note(8+i/2,1.4,p,.44+.012*i,jit=.01,rel=.9)
for i,p in enumerate(['C4','E4','G4','C5','E5','G5','C6']): hp.note(11.05+i/7.6,1.2,p,.44+.03*i,jit=.004,rel=.6)
cy.play(FIN-3.62,5.6,60,.60,rel=2.2)
# ═══ 11,500 s
def ouvre(trk,d,n,g,att=.10,rel=2.4,ens=2,b=12.,c=(1.,1.,.86,.62,.34),**k): trk.note(b,d,n,f(*(g*x for x in c)),att=att,rel=rel,ens=ens,jit=.004,**k)
v1.note(12,8.4,'D6',f(.78,.82,.78,.68,.52,.36,.18),att=.07,rel=2.8,ens=3,jit=.004); v2.note(12,9.8,'D5',f(.74,.78,.72,.62,.52,.42,.24),att=.08,rel=3.0,ens=3,jit=.004)
ouvre(hn,5.8,'D4',.72,att=.09,ens=2); ouvre(cb,6.4,'D2',.72,ens=1); ouvre(vc,6.6,['D3','A3'],.70); pn.note(12,9,['D3','A3','D4'],.60,strum=.012,jit=.004,rel=2.); pn.note(12,9,['D5','D6'],.56,jit=.004,rel=2.)
# la tierce s'ouvre, passe par sol, revient, et s'en va avant le reste
for trk,n1,n2,n3,g in((va,['F#4','A4'],['G4','B4'],['F#4','A4'],.68),(vo,['F#4','A4'],['G4','B4'],['F#4','A4'],.70),(vb,['A3','D4'],['B3','D4'],['A3','D4'],.68)):
    trk.note(12,3.05,n1,f(g,g+.03,g-.06),att=.14,rel=.4,ens=2,jit=.006); trk.note(15,1.55,n2,f(g-.10,g-.06,g-.12),att=.22,rel=.45,ens=2); trk.note(16.5,1.8,n3,f(g-.14,g-.20,g-.36,.14),att=.24,rel=1.5,ens=2)
for i,p in enumerate(['D3','A3','D4','F#4','A4','D5','F#5','A5','D6']): hp.note(12+i/6,2.6,p,.62-.012*i,jit=.005,rel=1.4)
for b,p,g in((15,'G3',.42),(15.5,'B3',.38),(16,'D4',.38),(16.5,'D3',.42),(17.1,'A3',.37),(17.8,'D4',.35),(18.6,'A4',.32),(19.8,'D5',.32)): hp.note(b,3.,p,g,jit=.012,rel=1.3)
bw.note(17,5.4,'D5',f(.10,.42,.40,.16),att=1.6,rel=2.6)
if __name__=='__main__':
    print('la note a',round(S.t(NB),4),'corps',S.body)
    render(S,hall=ir(5.4,.03,seed=201,bright=.85),target=-17,comp_kw=dict(thr=-22,ratio=1.4,att=.08,rel=.6),width=.92,wetg=.62,table=2,ride=[(0,5),(6,4),(9,1.8),(11.6,0),(12,0),(16,0),(19,1.5),(60,1.5)])
