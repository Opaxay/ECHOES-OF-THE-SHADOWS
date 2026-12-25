from engine import *
import synth as sy
from timbres import tronc,bronze
# generique, version un : « de main en main » (4/4, 66). Un vieux piano, tout près, dans une petite pièce. Il joue l'air et s'arrête où il s'est toujours arrêté ;
# un autre le reprend à cet endroit, puis un autre. La basse, elle, ne dit l'air qu'une seule fois, une note par quartier : ré, la, sol, mi, fa, do. La septième tombe à 72,727 s.
FIN,NB=72.727,20*4; QUEUE=44
def carte(k): return [(b,v*k) for b,v in((0,61),(3,64),(6,62),(8,60),(11.5,57),(12,66),(22,66),(24,65),(28,67),(44,68),(56,67),(68,68),(72,65),(76,61),(80,54),(88,54),(NB+QUEUE,54))]
k=1.
for _ in range(6): S=Song('18_generique',carte(k),NB+QUEUE,tail=.5,seed=1818); k*=S.t(NB)/FIN
S=Song('18_generique',carte(k),NB+QUEUE,tail=.5,seed=1818)
rng=np.random.default_rng(18)
f=lambda *a:[(i/(len(a)-1),v) for i,v in enumerate(a)]
def larg(k): return lambda x:(lambda m:m+(x-m)*k)(x.mean(1,keepdims=True))
NEZ=[(270,3.5,1.),(900,-6,.9)]
pn=S.track('piano','upright',gain=12,pan=-.06,width=.8,hall=.16,room=.55,lp=3900,hp=45)
pg=S.track('piano_gauche','upright',gain=8,pan=-.2,width=.8,hall=.18,room=.5,lp=1900)
rc=S.track('flute_bois','recorder',gain=6,pan=.28,width=.7,hall=.6,room=.35,lp=3400)
cl=S.track('clarinette','clarinet',gain=4,pan=-.34,width=.7,hall=.55,room=.35,lp=2800)
ap=S.track('pizz','apizz',gain=7.5,pan=.4,width=1.,hall=.5,room=.3,lp=2600)
bp=S.track('pizz_basse','bpizz',gain=8,pan=.1,width=.6,hall=.4,room=.2,lp=1100)
hp=S.track('harpe','harp',gain=6,pan=.34,width=1.1,hall=.6,lp=5000)
lm=S.track('lamelles','vibes',gain=8,pan=.12,width=.9,hall=.75,lp=2600)
vb=S.track('choeur_basses','choir',gain=3,pan=.12,width=1.5,hall=.9,lp=700,eq=NEZ)
vo=S.track('choeur_hauts','ooh',gain=2.5,pan=-.16,width=1.7,hall=1.,lp=1250,eq=[(300,2,1.),(1100,-3,.9)])
mb=S.track('boite',None,gain=-12.5,hall=.8,lp=5200)
vc=S.track('celli','celli',gain=2,pan=.38,width=1.3,hall=.65,lp=2100)
va=S.track('altos','violas',gain=0,pan=.22,width=1.4,hall=.75,lp=2300)
v2=S.track('violons2','violins',gain=-1.5,pan=-.2,width=1.5,hall=.85,lp=2400)
v1=S.track('violons1','violins',gain=-.5,pan=-.5,width=1.6,hall=.9,lp=2900)
hn=S.track('cor','horn',gain=3,pan=.3,width=1.1,hall=1.05,dry=.65,lp=2100)
cb=S.track('basses','bass',gain=2,pan=.08,width=.7,hall=.45,lp=800)
bz=S.track('bronze',None,gain=-13,hall=.8,dry=.8,lp=1600)
tb=S.track('tronc',None,gain=-20,hall=.6,room=.4,lp=1500)
sv=S.track('harmonique','bowvib',gain=-2,pan=-.2,width=1.3,hall=1.,dry=.7,lp=4200)
for q in(v1,v2,va,vo): q.fx=larg(1.3)
B=lambda m,b=0.:(m-1)*4+b
TH=[(0,1.5,'D4'),(1.5,1.5,'A4'),(3,1,'G4'),(4,1.5,'E4'),(5.5,.5,'F4'),(6,2,'C4')]
AR=[0,.06,0,-.01,-.03,-.03]           # l'arc de la phrase
def air(trk,m,g,tr=0,tenue=0.,sus=True,n=6,ens=1,att=.08,**k):
    for (b,d,p),a in list(zip(TH,AR))[:n]:
        d+=tenue if p=='C4' else 0
        if sus: trk.note(B(m,b),d+.06,p,f(g+a-.07,g+a,g+a-.05) if d<2.2 else f(g+a-.05,g+a,g+a-.08,g+a-.26),tr=tr,att=att,rel=.28 if d<1.9 else .9,ens=ens,jit=.014,**k)
        else: trk.note(B(m,b),d+.5,p,g+a,tr=tr,jit=.016,rel=.9,**k)
def nap(trk,b,d,n,dy,att=.5,rel=1.1,ens=2,**k): trk.note(b,d,n,dy,att=att,rel=rel,ens=ens,**k)
def boite(b,p,g):
    q=440*2**((P(p)-69)/12); t=S.t(b)+rng.normal(0,.008); x=sy.mbox(q,1.,rng); mb.add(max(0,t),x.astype('f4'),10**(-34*(1-g)/20),rng.uniform(-.35,.1)); mb.ev.append((t,1.,P(p),g))
# ═══ un (mes. 1-3) : lui, seul. Une main, puis à peine l'autre
for b,d,p,g,j in((0,1.55,'D4',.50,0),(1.5,1.6,'A4',.60,.02),(3,1.05,'G4',.52,.01),(4,1.6,'E4',.50,0),(5.5,.55,'F4',.45,.02),(6,5.2,'C4',.50,.03)): pn.note(b+j,d+.25,p,g,jit=.012,rel=.8,gain=5.5)
for b,d,p,g in((2,2,'D3',.34),(4.03,2,'A2',.36),(6.06,2.,'D3',.36),(7,1.2,'A3',.28),(8.05,3.6,'D2',.40),(9.55,2.2,'A2',.30)): pg.note(b,d+.2,p,g,jit=.015,rel=.8,gain=5)
# ═══ deux (mes. 4-6), basse la : une flûte de bois le relève où il s'est arrêté ; le pas de danse, avec son troisième temps ; et la vieille chanson répond
air(rc,4,.58,tenue=1.2,vib=7)
def pas(m,x,n,g=.46,q=(1,2)):
    pg.note(B(m),3.4,x,g-.02,jit=.014,rel=.8); bp.note(B(m),1.8,P(x) if P(x)<59 else P(x)-12,g-.02,jit=.012,rel=.6)
    for i in q: ap.note(B(m,i),.5,n,g-.05-.04*(i-1),strum=.018,jit=.014,rel=.35); pn.note(B(m,i),.7,n,g-.18-.03*(i-1),jit=.014,rel=.4)
pas(4,'A2',['E3','C4']); pas(5,'A2',['F3','C4']); pas(6,'A2',['E3','C4'],.44,(1,2,3))
for b,d,p,g in((0,1.5,'A4',.50),(1.5,1,'C5',.54),(2.5,.5,'A4',.46),(3,1.2,'G4',.48)): cl.note(B(6,b),d+.05,p,f(g-.08,g,g-.06),att=.09,rel=.3 if b<3 else .8,vib=5)
# ═══ trois (mes. 7-8), basse sol : des lames de métal, et des gens qui chantent bouche fermée
air(lm,7,.60,tr=12,sus=False); 
for m,x,t,a,s in((7,'G2','D3','B3','G4'),(8,'G2','E3','C4','G4')):
    vb.note(B(m),4.2,[x,t],f(.34,.52,.50,.40),att=.5,rel=.9,ens=2); vo.note(B(m),4.2,[a,s],f(.30,.50,.47,.36),att=.55,rel=.9,ens=2)
pg.note(B(7),3.6,'G2',.42,jit=.014,rel=.8); pg.note(B(8),3.6,'G2',.40,jit=.014,rel=.8); bp.note(B(7),2,'G2',.44,rel=.6); bp.note(B(8),2,'G2',.42,rel=.6)
x=bronze('G2',8.6,181); bz.add(S.t(B(7))-.6,x,.8); bz.ev.append((S.t(B(7)),8.,43.,.4))
for i,p in enumerate(['G3','B3','D4','G4','B3','D4','G4','D4','G3','C4','E4','G4','C4','E4','G4','E4']): hp.note(B(7,i/2),1.3,p,.34+(.05 if i%4==0 else 0),jit=.012,rel=.9)
nap(rc,B(7),3.9,'D4',f(.30,.40,.36),ens=1,vib=5); nap(rc,B(8),3.8,'C4',f(.36,.38,.12),ens=1,vib=5)
# ═══ quatre (mes. 9-10), basse mi : une boîte à musique, et le piano dessous pour ne pas la laisser seule
for (b,d,p),a in zip(TH,AR): boite(B(9,b),P(p)+24,.74+a); pn.note(B(9,b)+.02,d+.4,p,.42+a,tr=12,jit=.014,rel=.8)
for b,p in((1,'G5'),(2.5,'B5'),(4.75,'C6'),(7,'E5'),(7.5,'G5')): boite(B(9,b),p,.58)
for m,x,n in((9,'E2',['G3','B3','E4']),(10,'E2',['G3','C4','E4'])):
    vc.note(B(m),4.1,P(x)+12 if P(x)<36 else x,f(.36,.44,.40),att=.35,rel=.8,ens=2); cb.note(B(m),4.1,x,f(.30,.40,.36),att=.35,rel=.8); va.note(B(m),4.1,n[:2],f(.30,.42,.38),att=.45,rel=.8,ens=2); vb.note(B(m),4.2,[P(x)+12,n[0]],f(.28,.40,.38,.26),att=.6,rel=1.,ens=1)
    pg.note(B(m),3.6,P(x) if P(x)>=25 else P(x)+12,.42,jit=.014,rel=.8)
nap(cl,B(9),3.9,'E4',f(.28,.38,.34),ens=1,att=.4,vib=4); nap(cl,B(10),1.9,'G4',f(.34,.40,.36),ens=1,att=.2,vib=4); nap(cl,B(10,2),2.2,'E4',f(.36,.38,.16),ens=1,att=.2,vib=4)
for i,p in enumerate(['E3','B3','E4','G4','B4','G4','E4','B3','E3','C4','E4','G4','C5','G4','E4','C4']): hp.note(B(9,i/2),1.3,p,.36+(.05 if i%4==0 else 0),jit=.012,rel=.9)
# ═══ cinq (mes. 11-12), basse fa : les violoncelles, au grave, la harpe qui boite un peu
air(vc,11,.66,tr=-12,ens=2,vib=0); air(cl,11,.46,vib=6)
for m,n in((11,['A3','C4','F4']),(12,['A3','C4','E4'])):
    va.note(B(m),4.1,n[1:],f(.40,.48,.46),att=.4,rel=.8,ens=2); cb.note(B(m),4.1,'F2',f(.38,.46,.42),att=.35,rel=.8); vo.note(B(m),4.2,[n[2],P('A4') if m==11 else P('G4')],f(.30,.44,.42,.34),att=.6,rel=1.,ens=1)
nap(v2,B(11),4.1,'A4',f(.20,.40,.42),att=1.); nap(v2,B(12),4.1,'C5',f(.40,.46,.46),att=.4)
pg.note(B(11),3.6,'F2',.46,jit=.014,rel=.8); pg.note(B(12),3.6,'F2',.46,jit=.014,rel=.8)
for m,L in((11,['F3','C4','F4','A4','G4','A4','C5']),(12,['F3','C4','E4','A4','C5','E5','C5'])):
    for b,p in zip((0,.58,1.,1.58,2.,2.58,3.),L): hp.note(B(m,b),1.4,p,.42+(.05 if b in(0,2) else 0),jit=.012,rel=.9)
# ═══ six (mes. 13-20), basse do, la plus longue. D'abord très large et presque vide : un cor, loin, et des pas
air(hn,13,.62,ens=1,vib=0,tenue=.6); air(vo,13,.46,tr=0,ens=2)
cb.note(B(13),16.3,'C2',f(.44,.50,.50,.56),att=.6,rel=.6); vb.note(B(13),8.2,['C3','G3'],f(.30,.46,.46,.44),att=1.,rel=.8,ens=2)
nap(sv,B(13,.5),7.4,'G5',f(.10,.44,.40,.10),ens=1,att=1.6,rel=2.)
x=bronze('C3',15.,182); bz.add(S.t(B(13))-.5,x,.9); bz.ev.append((S.t(B(13)),14.,48.,.45))
for k_ in range(6):
    for b,v in((0,.62),(1,.52),(2,.56)):
        q=v+.02*k_; t=S.t(B(13+k_,b))+rng.normal(0,.007); y=ss.sosfilt(ss.butter(1,900+4200*q**2,fs=SR,output='sos'),tronc((110.,111.5,109.2)[int(b)],rng)); tb.add(t,y.astype('f4'),10**(-34*(1-q)/20),rng.uniform(-.08,.08)); tb.ev.append((t,.3,45.,q))
pg.note(B(13),7.,'C2',.46,rel=1.); pg.note(B(15),3.8,'C2',.48,rel=.8); pg.note(B(16),3.8,'C2',.50,rel=.8)
# puis tous. L'air aux violons ; les vieilles tournures de chaque quartier dessous
air(v1,15,.66,tr=12,ens=2); air(v2,15,.56,ens=2); air(pn,15,.58,tr=12,sus=False); air(pn,15,.50,sus=False)
for m,c,a,o in((15,'F3',['A3','D4'],['F4','A4']),(16,'E3',['G3','C4'],['E4','G4'])):
    vc.note(B(m),4.1,['C3',c],f(.50,.56,.54),att=.3,rel=.7,ens=2); va.note(B(m),4.1,a,f(.46,.54,.52),att=.35,rel=.7,ens=2); vo.note(B(m),4.2,o,f(.40,.54,.52,.46),att=.5,rel=.9,ens=2); vb.note(B(m),4.2,['C3',c],f(.40,.54,.52,.46),att=.5,rel=.9,ens=2)
for b,d,p,g in((0,1.5,'A4',.48),(1.5,1,'C5',.54),(2.5,.5,'A4',.48),(3,1,'C5',.50),(4,1.5,'G4',.52),(5.5,.5,'A4',.46),(6,1.9,'G4',.50)): cl.note(B(15,b),d+.04,p,f(g-.07,g,g-.05),att=.08,rel=.3,vib=5)     # la chanson
for b,d,p,g in((2,.5,'A4',.50),(2.5,.5,'B4',.46),(3,.5,'C5',.52),(6,1,'E5',.56),(7,.95,'C5',.50)): rc.note(B(15,b),d+.02,p,f(g-.05,g,g-.05),att=.05,rel=.2)                          # la danse
for b,p in((0,'E5'),(1,'G5'),(1.5,'A5'),(2.5,'G5'),(4,'E5'),(5,'C5'),(5.5,'E5')): lm.note(B(16,b),2.4,p,.44,jit=.014,rel=1.)                                                                        # la berceuse
def harpe(m,n,g):
    for i in range(8): hp.note(B(m,i/2),1.3,n[[0,1,2,3,4,3,2,1][i]],g+(.05 if i%4==0 else 0),jit=.012,rel=.9)
harpe(15,['C3','F3','A3','D4','F4'],.46); harpe(16,['C3','G3','C4','E4','G4'],.46)
# l'air enfin deux fois plus lent : ré, la | sol, mi | fa | do
G=.70
LG=[(0,2,'D5',G),(2,2,'A5',G+.05),(4,2,'G5',G+.02),(6,2,'E5',G),(8,4,'F5',f(G-.02,G+.03,G)),(12,3.3,'C5',f(G-.05,G-.10,G-.24,.22))]
for b,d,p,g in LG:
    e=f(g-.05,g,g-.03) if np.isscalar(g) else g; dn=lambda k_:[(x,max(.08,y-k_)) for x,y in e]; r=.3 if b<12 else 1.6
    v1.note(B(17,b),d+.08,p,e,att=.1,rel=r,ens=3); v2.note(B(17,b),d+.08,p,dn(.06),tr=-12,att=.1,rel=r,ens=2); vc.note(B(17,b),d+.08,p,dn(.08),tr=-24,att=.12,rel=r,ens=2); hn.note(B(17,b),d+.04,p,dn(.12),tr=-12,att=.1,rel=r)
    q=max(v for _,v in e); pn.note(B(17,b),d+.4,[P(p),P(p)-12],q-.12,jit=.014,rel=.9)
AC=[(0,2,'C3',['F3','A3'],['D4','F4'],['A4','F4']),(2,2,'C3',['E3','A3'],['C4','E4'],['A4','E4']),(4,2,'C3',['G3','B3'],['D4','E4'],['G4','E4']),(6,2,'C3',['E3','A3'],['C4','E4'],['A4','E4']),(8,2,'C3',['F3','A3'],['C4','F4'],['A4','F4']),(10,2,'C3',['F3','A3'],['D4','F4'],['A4','F4']),(12,2.6,'C3',['E3','G3'],['C4','E4'],['G4','E4'])]
for b,d,x,t,a,o in AC:
    g=float(np.interp(b,[0,4,8,10,12],[.58,.64,.66,.64,.48])); e=f(g-.05,g,g-.03) if b<12 else f(g,g-.10,.12); r=.5 if b<12 else 1.7
    va.note(B(17,b),d+.1,a,e,att=.2,rel=r,ens=2); vb.note(B(17,b),d+.15,[P(x)]+[P(z) for z in t[:1]],e,att=.3,rel=r,ens=2); vo.note(B(17,b),d+.15,o,e,att=.3,rel=r,ens=2); 
    pg.note(B(17,b),d+.3,[P(x)]+[P(z) for z in t],g-.14,strum=.02,jit=.012,rel=.8)
cb.note(B(17),15.2,'C2',f(.56,.62,.64,.60,.14),att=.3,rel=1.2); pg.note(B(17),7.6,'C2',.56,rel=1.); pg.note(B(19),6.5,'C2',.54,rel=1.4)
harpe(17,['C3','F3','A3','E4','A4'],.50); harpe(18,['C3','G3','B3','E4','G4'],.50); harpe(19,['C3','F3','A3','D4','F4'],.48)
for b,p,g in((0,'C3',.44),(.5,'G3',.36),(1,'C4',.38),(1.5,'E4',.34),(2,'G4',.36)): hp.note(B(20,b),3.,p,g,jit=.014,rel=1.2)
for b,p in((0,'A6'),(2,'A6'),(4,'G6'),(6,'E6'),(8,'F6'),(12,'C6')): boite(B(17,b),p,.62 if b<12 else .52)
bz.add(S.t(B(17))-.3,bronze('C3',12.,183),.9)
# ═══ sept (72,727 s) : la note. Lui, seul, comme au début. Elle reste ; les autres viennent s'asseoir autour, un par un, puis s'en vont
D=B(21); fin=S.t(D); at=lambda s:float(np.interp(fin+s,S._t,S._g))      # s secondes après la note
pn.play(fin,16.,P('D4'),.64,rel=2.,gain=6); pg.play(fin+.012,14.,P('D3'),.44,rel=2.,gain=4); pg.play(fin+1.9,12.,P('A2'),.32,rel=2.,gain=4); pg.play(fin+3.4,12.,P('D2'),.36,rel=2.,gain=4)
def vient(trk,s,d,p,g,att,rel=3.,ens=2,**k): trk.play(fin+s,d,P(p),f(g*.4,g,g*.95,g*.55),att=att,rel=rel,ens=ens,**k)
vient(vc,2.6,11.,'D3',.40,1.4); vient(vc,3.4,8.2,'A3',.34,1.4); vient(vb,4.4,6.6,'A3',.42,1.2,ens=1); vient(vo,5.2,5.6,'F#4',.42,1.3,ens=1); vient(va,4.8,6.4,'F#4',.30,1.6)
hp.play(fin+6.1,7,P('A4'),.38,rel=1.5); lm.play(fin+7.4,7,P('D5'),.44,rel=2.); lm.play(fin+7.42,7,P('F#5'),.32,rel=2.)
t=fin+8.9; mb.add(t,sy.mbox(440*2**((P('A5')-69)/12),1.,rng).astype('f4'),10**(-34*(1-.60)/20),-.2); mb.ev.append((t,1.,P('A5'),.6))
vient(sv,6.,12.5,'D5',.48,2.6,4.,1); vient(v2,6.,12.,'D4',.40,2.6,4.); vient(rc,10.4,3.8,'A4',.36,.5,1.2,1,vib=5)
if __name__=='__main__':
    print('la note a',round(S.t(NB),3),'corps',S.body)
    render(S,hall=ir(4.6,.026,seed=181,bright=.78),room=ir(.55,.004,seed=182,bright=.7,early=1.6,er_span=.035,build=.004),target=-18.5,comp_kw=dict(thr=-24,ratio=1.35,att=.09,rel=.7),width=.95,wetg=.60,table=4)
