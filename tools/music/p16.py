from engine import *
import synth as sy
# La fonderie (3:23). La mineur que le majeur réchauffe, 4/4 à 52, 44 mesures. Un choeur bouche fermée, au grave, qui enfle et retombe à chaque mesure comme un soufflet.
NB=44
S=Song('16_fonderie',[(0,52)],NB*4,tail=11,seed=1616,rub=.008)
rng=np.random.default_rng(16)
f=lambda *a:[(i/(len(a)-1),v) for i,v in enumerate(a)]
def larg(k): return lambda x:(lambda m:m+(x-m)*k)(x.mean(1,keepdims=True))
# bouche fermée : tout est sous 700 Hz, une bosse vers 270 (la résonance du nez), un creux vers 900
NEZ=[(270,4,1.),(900,-7,.9)]
vb=S.track('choeur_basses','choir',gain=5,pan=.12,width=1.5,hall=.9,lp=620,eq=NEZ)
vt=S.track('choeur_tenors','choir',gain=4,pan=-.22,width=1.6,hall=.95,lp=760,eq=NEZ)
vo=S.track('choeur_altos','ooh',gain=3,pan=.28,width=1.6,hall=1.,lp=900,eq=[(300,3,1.),(1000,-5,.9)])
vs=S.track('choeur_hauts','ooh',gain=3,pan=-.1,width=1.7,hall=1.05,lp=1100,eq=[(300,2,1.),(1200,-4,.9)])
cb=S.track('basses','bass',gain=2,pan=.05,width=.7,hall=.45,lp=700)
vc=S.track('celli','celli',gain=2,pan=.3,width=1.3,hall=.7,lp=1300)
va=S.track('altos','violas',gain=0,pan=-.3,width=1.4,hall=.8,lp=1500)
hm=S.track('cor_bouche','hornmute',gain=2,pan=.2,width=1.,hall=1.,dry=.75,lp=1400)
hn=S.track('cor','horn',gain=0,pan=-.25,width=1.1,hall=1.,dry=.7,lp=1300)
bs=S.track('basson','bassoon',gain=-3,pan=.15,width=.8,hall=.8,lp=1300)
gg=S.track('gong','gong',gain=-1,pan=-.1,width=1.2,hall=.7,lp=600)
br=S.track('braises','bdroll',gain=-2,width=1.4,hall=.5,lp=240)
for q in(vt,vo,vs,va): q.fx=larg(1.3)
B=lambda m,b=0.:(m-1)*4+b
def souf(g): return f(g-.13,g-.01,g,g-.06,g-.15)          # le soufflet : une mesure, une poussée
def voix(trk,m,p,g,d=1,**k): trk.note(B(m),d*4+.25,p,souf(g) if d==1 else f(g-.13,g,g-.03,g-.10,g-.34),att=.55,rel=.95 if d==1 else 2.4,jit=.02,ens=2,**k)
# --- choral 1 et choral 2 : basse, ténor, alto, haut
C1=[('A2','E3','C4','E4'),('A2','F3','C4','E4'),('G2','E3','C4','G4'),('G2','E3','B3','G4'),('F2','C3','A3','A4'),('E2','C3','G3','G4'),('A2','E3','B3','E4'),('A2','E3','C#4','E4')]
C2=[('C3','G3','E4','G4'),('B2','G3','E4','G4'),('A2','A3','E4','C5'),('G2','B3','E4','B4'),('F2','A3','C4','A4'),('E2','G3','C4','G4'),('F2','A3','C4','F4'),('G2','G3','C4','E4'),('A2','A3','C4','E4'),('A2','A3','C#4','E4')]
def choral(m0,L,g0,arc,cordes=0.,fin=1):
    for i,(b,t,a,s) in enumerate(L):
        g=g0+arc*np.sin(np.pi*(i+.5)/len(L)); u=fin if i==len(L)-1 else 1
        voix(vb,m0+i,P(b) if P(b)>=39 else P(b)+12,g,u); voix(vt,m0+i,t,g-.02,u); voix(vo,m0+i,a,g-.03,u); voix(vs,m0+i,s,g+.03,u)
        cb.note(B(m0+i),4*u+.2,P(b)-12 if P(b)>=42 else P(b),[(q,z-.08) for q,z in souf(g)],att=.5,rel=.9 if u==1 else 2.,jit=.02)
        if cordes: vc.note(B(m0+i),4*u+.2,[b,t],[(q,z+cordes-.08) for q,z in souf(g)],att=.6,rel=.9 if u==1 else 2.,ens=2,jit=.02); va.note(B(m0+i),4*u+.2,a,[(q,z+cordes-.10) for q,z in souf(g)],att=.6,rel=.9 if u==1 else 2.,ens=2,jit=.02)
# I (mes. 1-4) : les braises
def braises(m,g): br.play(max(.01,S.t(B(m))),8.4,60,g,rel=1.5)
for m,g in((1,.44),(3,.50)): braises(m,g)
cb.note(0,16.3,'A1',f(.26,.50,.46,.54,.30),att=1.6,rel=1.6); voix(vb,1,'A2',.54,2); voix(vb,3,'A2',.56,2); voix(vt,2,'E3',.52,2); voix(vt,4,'E3',.50)
# II (mes. 5-12)
choral(5,C1,.52,.05)
# III (mes. 13-20) : le thème au fond, une note par mesure ; une mesure tenue, puis sa place vide
def theme(m0,trks,g0):
    for i,p in enumerate(('D3','A3','G3','E3','F3','C3')):
        g=g0+(.0,.06,.05,.02,.03,.02)[i]
        for t,o,z in trks: t.note(B(m0+i),(4.1 if i<5 else 9.5),p,[(q,v+z) for q,v in (f(g-.10,g,g-.02,g-.08) if i<5 else f(g-.08,g,g-.08,g-.36))],tr=o,att=.35,rel=.55 if i<5 else 2.6,jit=.012,ens=2)
theme(13,((vc,0,.0),(cb,-12,-.06),(hm,0,-.04),(bs,0,-.10)),.62)
for i,(t,a,s) in enumerate((('F3','A3','E4'),('E3','C4','E4'),('E3','C4','G4'),('G3','B3','E4'),('F3','A3','C4'),('E3','A3','C4'))):
    u=1 if i<5 else 2; voix(vt,13+i,t,.46,u); voix(vo,13+i,a,.45,u); voix(vs,13+i,s,.47,u)
gg.play(S.t(B(13)),13,60-3,.40,rel=2); gg.play(S.t(B(33)),13,60-3,.46,rel=2)
# IV (mes. 21-22) : braises
for m,g in((20,.46),(42,.46)): braises(m,g)
cb.note(B(20,2),9.6,'A1',f(.20,.46,.48,.30),att=1.8,rel=1.6); voix(vb,21,'A2',.54,2); voix(vt,22,'E3',.52)
# V (mes. 23-32) : le même feu, plus haut
choral(23,C2,.50,.08,.04)
for m,p,g in((25,'A3',.50),(26,'B3',.52),(27,'A3',.52),(28,'G3',.50),(29,'A3',.48),(30,'G3',.46)): hn.note(B(m),4.15,p,souf(g),att=.5,rel=.8,jit=.02,ens=2)
for m,b,d,p,g in((24,2,2.1,'F3',.40),(27,2,2.1,'G3',.42),(29,2,2.1,'G3',.40)): vt.note(B(m,b),d,p,f(g-.08,g,g-.12),att=.4,rel=.6,jit=.02)
# VI (mes. 33-40) : le thème dans les voix, bouches closes ; il reste ouvert
theme(33,((vs,12,.03),(va,12,-.08),(hm,12,-.12),(vt,0,-.06)),.60)
for i,(b,t,a) in enumerate((('G2','F3','B3'),('F2','C3','C4'),('C3','E3','C4'),('A2','E3','C4'),('A2','C3','A3'),('F2','C3','G3'))):
    u=1 if i<5 else 2; g=.50+.03*(i in(1,2)); voix(vb,33+i,P(b) if P(b)>=39 else P(b)+12,g,u); voix(vo,33+i,a,g-.04,u); vc.note(B(33+i),4*u+.2,[b,t],f(g-.16,g-.03,g-.12) if u==1 else f(g-.08,g-.06,.10),att=.6,rel=.9 if u==1 else 2.4,ens=2,jit=.02); cb.note(B(33+i),4*u+.2,P(b)-12 if P(b)>=42 else P(b),f(g-.20,g-.06,g-.14) if u==1 else f(g-.12,g-.10,.08),att=.6,rel=.9 if u==1 else 2.4)
# VII (mes. 41-44) : ce qui reste chaud
cb.note(B(41),16.,'A1',f(.16,.46,.44,.30),att=1.8,rel=2.); voix(vb,41,'A2',.54,2); voix(vt,42,'E3',.50,2); voix(vb,43,'A2',.53,2)
if __name__=='__main__':
    render(S,hall=ir(5.6,.032,seed=161,bright=.7),target=-17,comp_kw=dict(thr=-22,ratio=1.5,att=.15,rel=.8),width=1.05,post=lambda x:bell_eq(x,210,-1.5,.8),table=16)
