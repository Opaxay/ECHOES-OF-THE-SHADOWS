from engine import *
import synth as sy
from timbres import tronc,bronze
# generique, version deux : « la danse reprend » (3/4, vers 99). Une clarinette toute seule, qui se chante l'air pour elle ; la danse arrêtée au deuxième temps retrouve son troisième.
# Ici l'air est entier à chaque tour, comme une vraie chanson de rue. Quatre tours, puis un dernier deux fois plus large. La note qui reste tombe à 72,727 s.
FIN,NB=72.727,120; QUEUE=62
def carte(k): return [(b,v*k) for b,v in((0,84),(6,92),(12,84),(18,88),(23,82),(24,98),(60,101),(96,102),(108,98),(116,88),(120,78),(130,76),(NB+QUEUE,76))]
k=1.
for _ in range(6): S=Song('19_generique',carte(k),NB+QUEUE,tail=.5,seed=1919); k*=S.t(NB)/FIN
S=Song('19_generique',carte(k),NB+QUEUE,tail=.5,seed=1919)
rng=np.random.default_rng(19)
f=lambda *a:[(i/(len(a)-1),v) for i,v in enumerate(a)]
def larg(k): return lambda x:(lambda m:m+(x-m)*k)(x.mean(1,keepdims=True))
NEZ=[(270,3.5,1.),(900,-6,.9)]
cl=S.track('clarinette','clarinet',gain=7,pan=-.05,width=.7,hall=.3,room=.5,lp=3300)
rc=S.track('flute_bois','recorder',gain=5,pan=.3,width=.7,hall=.55,room=.35,lp=3500)
bp=S.track('pizz_basse','bpizz',gain=8,pan=.1,width=.6,hall=.4,room=.25,lp=1300)
ap=S.track('pizz','apizz',gain=6.5,pan=-.35,width=1.1,hall=.5,room=.3,lp=3000)
hp=S.track('harpe','harp',gain=6,pan=.36,width=1.1,hall=.6,lp=5500)
pn=S.track('piano','upright',gain=8,pan=-.18,width=.8,hall=.35,room=.4,lp=3400)
lm=S.track('lamelles','vibes',gain=7,pan=.14,width=.9,hall=.75,lp=2600)
mb=S.track('boite',None,gain=-13,hall=.8,lp=5200)
vb=S.track('choeur_basses','choir',gain=3,pan=.12,width=1.5,hall=.9,lp=700,eq=NEZ)
vo=S.track('choeur_hauts','ooh',gain=3,pan=-.16,width=1.7,hall=1.,lp=1250,eq=[(300,2,1.),(1100,-3,.9)])
vc=S.track('celli','celli',gain=2,pan=.38,width=1.3,hall=.6,lp=2200)
va=S.track('altos','violas',gain=1,pan=.2,width=1.4,hall=.7,lp=2400)
v2=S.track('violons2','violins',gain=-1.5,pan=-.2,width=1.5,hall=.8,lp=2500)
v1=S.track('violons1','violins',gain=-.5,pan=-.5,width=1.6,hall=.85,lp=3000)
hn=S.track('cor','horn',gain=3,pan=.3,width=1.1,hall=1.,dry=.65,lp=2100)
cb=S.track('basses','bass',gain=1,pan=.08,width=.7,hall=.4,lp=800)
bz=S.track('bronze',None,gain=-15,hall=.8,dry=.8,lp=1500)
tb=S.track('tronc',None,gain=-19,hall=.6,room=.4,lp=1500)
for q in(v1,v2,va,vo): q.fx=larg(1.3)
B=lambda m,b=0.:(m-1)*3+b
# l'air, huit mesures, entier : la septième note arrive à la cinquième mesure, et la phrase continue d'elle-même
AIR=[(0,2,'D4',0),(2,1,'A4',.05),(3,3,'G4',.0),(6,2,'E4',-.01),(8,1,'F4',-.03),(9,3,'C4',-.02),(12,3,'D4',.02),(15,1,'E4',-.04),(16,1,'F4',-.02),(17,1,'A4',.03),(18,2,'G4',0),(20,1,'E4',-.04),(21,2.6,'A3',-.05)]
def air(trk,m,g,tr=0,sus=True,ens=1,fin=99,**k):
    for b,d,p,a in AIR:
        if b>=fin: break
        if sus: trk.note(B(m,b),d*(1.02 if d<3 else .97),p,f(g+a-.07,g+a,g+a-.05) if d<2.5 else f(g+a-.05,g+a,g+a-.04,g+a-.22),tr=tr,att=.07,rel=.22 if d<2.5 else .6,ens=ens,jit=.012,**k)
        else: trk.note(B(m,b),d+.5,p,g+a,tr=tr,jit=.015,rel=.8,**k)
def nap(trk,m,d,n,dy,att=.45,rel=.9,ens=2,**k): trk.note(B(m),d*3+.1,n,dy,att=att,rel=rel,ens=ens,**k)
AC=dict(Dm=('D2',['F3','A3']),G=('G2',['B3','D4']),Am=('A2',['C4','E4']),FC=('C2',['F3','A3']),Dg=('D2',['F3','B3']),F=('F2',['A3','C4']),C=('C2',['E3','G3']),As=('A2',['E3','A3']),Bb=('A2',['F3','C4']))
SUITE=['Dm','G','Am','FC','Dg','F','C','As']
def pas(m,c,g=.50,trois=True,h=False):
    x,n=AC[c]; bp.note(B(m),2.2,x,g+.04,jit=.012,rel=.6)
    for i in(1,2) if trois else (1,): ap.note(B(m,i),.55,n,g-.06-.05*(i==2),strum=.018,jit=.012,rel=.3)
    if h: hp.note(B(m),2.8,P(x)+12,g-.06,jit=.012,rel=.9); [hp.note(B(m,i),1.6,P(q)+12,g-.13,jit=.012,rel=.8) for i,q in((1,n[0]),(2,n[1]))]
def boite(b,p,g):
    t=S.t(b)+rng.normal(0,.008); mb.add(max(0,t),sy.mbox(440*2**((P(p)-69)/12),1.,rng).astype('f4'),10**(-34*(1-g)/20),rng.uniform(-.35,.1)); mb.ev.append((t,1.,P(p),g))
# ═══ un (1-8) : seule
air(cl,1,.56,vib=7); 
# ═══ deux (9-16) : la danse, enfin sur ses trois temps ; flûte de bois
for i,c in enumerate(SUITE): pas(9+i,c,.50)
air(rc,9,.58,vib=6)
for m,d,p,g in((9,1,'A3',.40),(10,1,'B3',.42),(11,1,'C4',.42),(12,1,'A3',.40),(13,1,'B3',.44),(14,1,'C4',.44),(15,1,'C4',.42),(16,1,'A3',.36)): cl.note(B(m),d*2.9,p,f(g-.08,g,g-.08),att=.1,rel=.3)
# ═══ trois (17-24) : des lames, des voix bouche fermée, la harpe
for i,c in enumerate(SUITE): pas(17+i,c,.50,h=True)
air(lm,17,.60,tr=12,sus=False); air(cl,17,.48,vib=6)
for i,(x,a) in enumerate([(['D3','A3'],['F4','A4']),(['D3','B3'],['D4','G4']),(['E3','A3'],['C4','E4']),(['F3','A3'],['C4','F4']),(['D3','B3'],['F4','G4']),(['F3','A3'],['C4','F4']),(['G3','C4'],['E4','G4']),(['E3','A3'],['C4','E4'])]):
    g=.46+.01*i; nap(vb,17+i,1,x,f(g-.12,g,g-.08),att=.4,ens=2); nap(vo,17+i,1,a,f(g-.14,g-.02,g-.10),att=.4,ens=2)
bz.add(S.t(B(17)),bronze('A2',7.,191),.7); bz.add(S.t(B(21)),bronze('G2',7.,192),.7)
# ═══ quatre (25-32) : le vieux piano et la boîte à musique ; les violoncelles chantent dessous ; des pas
for i,c in enumerate(SUITE): pas(25+i,c,.54,h=True)
air(pn,25,.56,tr=12,sus=False); air(pn,25,.46,sus=False); air(vc,25,.58,tr=-12,ens=2)
for b,d,p,a in AIR: boite(B(25,b),P(p)+24,.68+a)
for i,(a,h) in enumerate([(['A3','D4'],'F4'),(['B3','D4'],'G4'),(['C4','E4'],'A4'),(['A3','C4'],'F4'),(['B3','D4'],'G4'),(['A3','C4'],'A4'),(['G3','C4'],'G4'),(['A3','C4'],'E4')]):
    g=.42+.012*i; nap(va,25+i,1,a,f(g-.08,g,g-.05),att=.3); nap(v2,25+i,1,h,f(g-.10,g,g-.06),att=.35); nap(cb,25+i,1,AC[SUITE[i]][0],f(g-.05,g+.02,g-.06),att=.2,ens=1)
for m in range(25,39):
    for b,v in((0,.56),(2,.44)): q=v+.006*(m-25); t=S.t(B(m,b))+rng.normal(0,.007); y=ss.sosfilt(ss.butter(1,900+4200*q**2,fs=SR,output='sos'),tronc(110. if b==0 else 111.5,rng)); tb.add(t,y.astype('f4'),10**(-34*(1-q)/20),.05); tb.ev.append((t,.3,45.,q))
# ═══ cinq (33-40) : tous, deux fois plus large
G=.68; LG=[(0,4,'D5',G),(4,2,'A5',G+.04),(6,6,'G5',f(G,G+.03,G-.04)),(12,4,'E5',G),(16,2,'F5',G+.01),(18,5,'C5',f(G-.02,G-.05,G-.2,.2))]
for b,d,p,g in LG:
    e=f(g-.05,g,g-.03) if np.isscalar(g) else g; dn=lambda k_:[(x,max(.08,y-k_)) for x,y in e]; r=.3 if b<18 else 1.4
    v1.note(B(33,b),d+.08,p,e,att=.09,rel=r,ens=3); v2.note(B(33,b),d+.08,p,dn(.06),tr=-12,att=.09,rel=r,ens=2); vc.note(B(33,b),d+.08,p,dn(.08),tr=-24,att=.11,rel=r,ens=2); hn.note(B(33,b),d+.04,p,dn(.12),tr=-12,att=.09,rel=r); pn.note(B(33,b),d+.4,[P(p),P(p)-12],max(v for _,v in e)-.14,jit=.014,rel=.8)
L5=[('Dm',['A3','D4'],['F4','A4']),('F',['A3','C4'],['F4','A4']),('G',['B3','D4'],['F4','G4']),('G',['B3','D4'],['D4','G4']),('Am',['C4','E4'],['E4','A4']),('F',['A3','C4'],['F4','A4']),('C',['G3','C4'],['E4','G4']),('C',['G3','C4'],['E4','G4'])]
for i,(c,a,o) in enumerate(L5):
    g=[.58,.60,.62,.62,.62,.64,.56,.40][i]; e=f(g-.05,g,g-.04) if i<7 else f(g,g-.1,.1); r=.6 if i<7 else 1.6
    if i<7: pas(33+i,c,.56-.02*(i==6),h=True)
    nap(va,33+i,1 if i<7 else .7,a,e,att=.2,rel=r); nap(vo,33+i,1 if i<7 else .7,o,e,att=.3,rel=r); nap(vb,33+i,1 if i<7 else .7,[P(AC[c][0])+12]+[P(a[0])],e,att=.3,rel=r); nap(cb,33+i,1 if i<7 else .7,AC[c][0],e,att=.2,rel=r,ens=1)
for b,d,p,g in((0,1,'A4',.5),(1,1,'D5',.5),(2,1,'C5',.5),(3,2,'A4',.5),(5,1,'C5',.5),(6,1,'B4',.5),(7,1,'D5',.52),(8,1,'B4',.48),(9,3,'G4',.48),(12,1,'C5',.52),(13,1,'E5',.54),(14,1,'C5',.5),(15,3,'A4',.5)): rc.note(B(33,b),d*.98,p,f(g-.05,g,g-.05),att=.05,rel=.2)
for b,p in((0,'A6'),(4,'A6'),(6,'G6'),(12,'E6'),(16,'F6'),(18,'C6')): boite(B(33,b),p,.60)
# ═══ la note : la clarinette, comme au début ; les autres autour
fin=S.t(NB)
def vient(trk,s,d,p,g,att,rel=2.5,ens=2,**k): trk.play(fin+s,d,P(p),f(g*.4,g,g*.95,g*.5),att=att,rel=rel,ens=ens,**k)
cl.play(fin,9.5,P('D4'),f(.46,.58,.56,.48,.18),att=.07,rel=1.6,vib=7,vdel=1.4)
bp.play(fin+.02,2.5,P('D2'),.50,rel=.8); hp.play(fin+1.8,8,P('D3'),.42,rel=1.5); hp.play(fin+2.5,8,P('A3'),.38,rel=1.5); hp.play(fin+3.2,8,P('F#4'),.36,rel=1.5)
vient(vc,2.2,8.5,'D3',.36,1.4); vient(vc,3.,7.8,'A3',.34,1.4); vient(vb,4.,6.5,'A3',.42,1.2,ens=1); vient(vo,4.8,5.6,'F#4',.42,1.3,ens=1); vient(v2,5.5,11.,'D4',.34,2.2,3.5)
lm.play(fin+6.6,7,P('D5'),.42,rel=2.); pn.play(fin+8.2,10.,P('D4'),.46,rel=2.); t=fin+9.4; mb.add(t,sy.mbox(880.,1.,rng).astype('f4'),10**(-34*(1-.58)/20),-.2); mb.ev.append((t,1.,81.,.58))
if __name__=='__main__':
    print('la note a',round(S.t(NB),3),'corps',S.body)
    render(S,hall=ir(4.2,.026,seed=191,bright=.8),room=ir(.55,.004,seed=182,bright=.7,early=1.6,er_span=.035,build=.004),target=-18.5,comp_kw=dict(thr=-24,ratio=1.35,att=.09,rel=.7),width=.95,wetg=.60,table=3)
