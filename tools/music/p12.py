from engine import *
import synth as sy
# Les toits (2:21). Ré dorien, 3/4 à 92, 72 mesures. Une danse qui se fige au milieu du pas : temps 1, temps 2, et le troisième ne vient pas ; toutes les quatre mesures, plus rien que l'air.
NB=72
S=Song('12_toits',[(0,92)],NB*3,tail=9,seed=1212)
rng=np.random.default_rng(12)
f=lambda *a:[(i/(len(a)-1),v) for i,v in enumerate(a)]
def larg(k): return lambda x:(lambda m:m+(x-m)*k)(x.mean(1,keepdims=True))
bp=S.track('pizz_basse','bpizz',gain=8.5,pan=.1,width=.7,hall=.45,lp=1500)
ap=S.track('pizz_altos','apizz',gain=6.5,pan=-.3,width=1.2,hall=.55,lp=3300)
hp=S.track('harpe','harp',gain=8.5,pan=.35,width=1.1,hall=.6,lp=7000)
rc=S.track('flute_bois','recorder',gain=1,pan=-.12,width=.8,hall=1.,dry=.8,lp=3300)
fl=S.track('flute','flute',gain=.5,pan=.18,width=.9,hall=1.1,dry=.7,lp=3300)
cl=S.track('clarinette','clarinet',gain=1,pan=-.15,width=.8,hall=.9,lp=3000)
v1=S.track('violons1','violins',gain=2,pan=-.6,width=1.7,hall=1.,lp=2500)
v2=S.track('violons2','violins',gain=0,pan=.5,width=1.7,hall=1.,lp=2300)
va=S.track('altos','violas',gain=2,pan=-.25,width=1.5,hall=.8,lp=2300)
vc=S.track('celli','celli',gain=3,pan=.35,width=1.3,hall=.7,lp=2100)
cb=S.track('basses','bass',gain=0,pan=.1,width=.6,hall=.4,lp=900)
hn=S.track('cor','horn',gain=2,pan=.3,width=1.2,hall=1.1,dry=.7,lp=2300)
sv=S.track('harmonique','violinsolo',gain=-6,pan=-.5,width=1.4,hall=1.2,dry=.5,lp=4500)
vt=S.track('rafales','vtrem',gain=-6,pan=.4,width=1.8,hall=1.1,dry=.6,lp=4500)
oo=S.track('choeur','ooh',gain=-5,width=1.8,hall=1.2,dry=.5,lp=2400)
wd=S.track('vent',None,gain=-15,hall=.5)
for q in(v1,v2,va,oo,vt): q.fx=larg(1.35)
B=lambda m,b=0.:m*3+b
# --- le vent : bouffées accordées (la, mi), jamais un fond continu
def bouffee(T,a,seed,hi=.6):
    n=int(T*SR); r=np.random.default_rng(seed); t=np.arange(n)/SR/T; y=np.zeros((n,2)); e=np.sin(np.pi*np.clip(t,0,1)**.8)**2
    for c in range(2):
        w=r.standard_normal(n); br=ss.sosfilt(ss.butter(2,[220,1100],'bp',fs=SR,output='sos'),w)*.35
        for f0,g in((440,.9),(880,1.),(1318.5,hi)):
            b_,a_=ss.iirpeak(f0*2**(r.normal(0,.03)),9,fs=SR); br+=ss.lfilter(b_,a_,w)*g*np.interp(t,np.linspace(0,1,7),r.uniform(.25,1,7))*4
        y[:,c]=br*e
    return (a*y).astype('f4')
for m,T,a,s in((0,9,1.,1),(4.5,8,.6,2),(9,6,.45,3),(17,6,.5,4),(21,9,.8,5),(28,9,.7,6),(35,10,1.,7),(39,9,.9,8),(43,8,.7,9),(49,6,.45,10),(58,9,.8,11),(62,10,1.,12),(66.5,9,.9,13)): wd.add(S.t(B(m)),bouffee(T,a,s),.12,rng.uniform(-.35,.35))
# --- la danse : 1 et 2 ; `fige` : la mesure n'a que son premier temps
CH=dict(Dm=('D2',['F3','A3','E4']),C=('C2',['E3','G3','D4']),CM=('C2',['E3','B3','E4']),GB=('B1',['G3','B3','D4']),Am=('A1',['E3','G3','C4']),FM=('F2',['A3','C4','E4']),G=('G1',['F3','B3','D4']),As=('A1',['E3','A3','B3']),Em=('E2',['G3','B3','D4']),FA=('A1',['F3','C4','E4']))
def pas(m,c,g=.6,fige=False,trois=False):
    x,n=CH[c]; b=B(m); lo=P(x) if P(x)>=28 else P(x)+12
    bp.note(b,2.4,lo,g+.06,jit=.012,rel=.6); hp.note(b,3,P(x)+12,g-.04,jit=.012,rel=1.)
    if fige: return
    ap.note(b+1,.6,n[:2],g-.07,jit=.012,strum=.02,rel=.3); hp.note(b+1.01,1.6,n[1:],g-.10,jit=.012,strum=.03,rel=.8)
    if trois: hp.note(b+2,1.,P(n[0])+12,g-.20,jit=.014,rel=.6)
def phrase(m0,cs,g=.6,figes=(3,7),trois=(1,5)):
    for i,c in enumerate(cs): pas(m0+i,c,g-.02*(i%4),i in figes,i in trois)
D1=['Dm','C','CM','GB','Am','FM','G','As']; D2=['Dm','C','Em','GB','Am','FM','Em','As']
# --- l'air de danse, seize mesures : deux fois il s'arrête en l'air
A1=[(0,1.5,'A4',.58),(1.5,.5,'B4',.50),(2,1,'C5',.60),(3,2,'E5',.68),(5,1,'D5',.58),(6,1.5,'C5',.60),(7.5,.5,'B4',.52),(8,1,'G4',.54),(9,2.7,'B4',f(.56,.62,.30)),
    (12,1.5,'C5',.60),(13.5,.5,'B4',.52),(14,1,'A4',.56),(15,2,'E4',.56),(17,1,'G4',.56),(18,1.5,'F4',.56),(19.5,.5,'G4',.52),(20,1,'B4',.58),(21,2.8,'A4',f(.56,.60,.26))]
A2=[(0,1.5,'A4',.60),(1.5,.5,'B4',.52),(2,1,'C5',.62),(3,1.5,'E5',.70),(4.5,.5,'F5',.60),(5,1,'E5',.62),(6,1.5,'G5',.72),(7.5,.5,'E5',.58),(8,1,'C5',.58),(9,2.7,'B4',f(.60,.64,.30)),
    (12,1.5,'C5',.62),(13.5,.5,'E5',.60),(14,1,'A5',.72),(15,2,'G5',.70),(17,1,'E5',.60),(18,1.5,'B4',.58),(19.5,.5,'C5',.54),(20,1,'G4',.56),(21,2.8,'E5',f(.60,.62,.24))]
def air(L,m0,trk,off=0.,tr=0,**k):
    for b,d,p,g in L: trk.note(B(m0)+b,d*(.96 if d<1.6 else 1),p,[(q,z+off) for q,z in g] if isinstance(g,list) else f(g-.05+off,g+off,g-.06+off),tr=tr,att=.05,rel=.22 if d<2.5 else .9,**k)
def nap(trk,b,d,n,dy,att=.8,rel=1.4,ens=2,**k): trk.note(b,d,n,dy,att=att,rel=rel,ens=ens,**k)
# I (mes. 1-6) : l'air du toit ; deux pas essayés
nap(sv,B(0),B(5),'A5',f(.10,.46,.50,.44,.08),att=2.5,rel=2.5); nap(sv,B(1.5),B(4),'E6',f(.05,.38,.40,.05),att=2.5,rel=2.5)
nap(v2,B(0),B(6),['A4','E5'],f(.24,.40,.44,.34,.12),att=1.2,rel=2.); nap(cb,B(0),B(5.5),'A1',f(.26,.44,.40,.12),att=1.2,rel=1.6); nap(vc,B(0.5),B(5),['A2','E3'],f(.12,.40,.38,.10),att=2,rel=1.6)
pas(3,'As',.50,True); pas(4,'As',.54); pas(5,'As',.50,True)
# II (mes. 7-22) : l'air, deux fois
phrase(6,D1,.60); air(A1,6,rc,.06)
nap(va,B(6),B(3.9),['A3','E4'],f(.18,.32,.34,.18)); nap(va,B(10),B(3.9),['G3','C4'],f(.18,.34,.36,.14))
phrase(14,D2,.64); air(A2,14,fl,.04); air(A2[:10],14,rc,-.08,tr=0); air(A2[10:],14,cl,-.06,tr=-12)
for m,d,n,g in((14,2,['F3','A3'],.40),(16,2,['G3','B3'],.42),(18,1,['G3','C4'],.44),(19,1,['A3','C4'],.46),(20,2.3,['G3','B3'],.46)): nap(va,B(m),d*3+.1,n,f(g-.08,g,g-.06),att=.5,rel=.9)
for m,d,n,g in((14,1,'D3',.40),(15,1,'C3',.42),(16,1,'E3',.42),(17,1,'B2',.42),(18,1,'A2',.44),(19,1,'F2',.46),(20,1,'E2',.46),(21,1.4,'A2',.46)): nap(vc,B(m),d*3+.1,n,f(g-.08,g,g-.08),att=.35,rel=.8)
nap(vt,B(19.5),B(2.5),['E5','A5'],f(.04,.40,.52),att=1.5,rel=1.2)
# III (mes. 23-36) : tout s'ouvre ; le thème en valeurs longues (violoncelles, cor), la danse dessous
TH=[(0,6,'D3',.66),(6,6,'A3',.74),(12,3,'G3',.70),(15,6,'E3',.70),(21,3,'F3',.68),(24,12,'C3',None)]
for b,d,p,g in TH:
    g=g and g-.05; e=f(g-.08,g,g-.05) if g else f(.60,.64,.52,.16)
    vc.note(B(22)+b,d+.15,p,e,att=.2,rel=.6 if g else 1.6,ens=3); hn.note(B(22)+b,d+.1,p,[(q,z-.10) for q,z in e],tr=12,att=.14,rel=.5 if g else 1.6)
W=[(0,6,'D2',['A3','E4'],['F4','C5'],['A4','E5'],.62),(6,6,'F2',['C4','E4'],['G4','C5'],['A4','G5'],.70),(12,3,'C2',['G3','E4'],['G4','C5'],['E5','B5'],.70),(15,6,'A1',['G3','C4'],['E4','B4'],['G4','E5'],.66),(21,3,'G1',['F3','B3'],['A4','E5'],['F5','A5'],.68),(24,6,'A1',['F3','E4'],['A4','C5'],['E5','G5'],.68),(30,6,'A1',['E3','C4'],['G4','B4'],['E5'],.52)]
for b,d,x,a,m,h,g in W:
    e=f(g-.10,g,g-.05) if b<30 else f(g,g-.06,.14); b=B(22)+b; r=.8 if b<B(32) else 2.2
    nap(cb,b,d+.1,P(x) if P(x)>=30 else P(x)+12,[(q,z-.12) for q,z in e],att=.3,rel=r,ens=1); nap(va,b,d+.15,a,[(q,z-.17) for q,z in e],att=.4,rel=r); nap(v2,b,d+.15,m,[(q,z-.17) for q,z in e],att=.5,rel=r); nap(v1,b,d+.15,h,[(q,z-.21) for q,z in e],att=.5,rel=r); nap(oo,b,d+.1,m,[(q,z-.12) for q,z in e],att=.7,rel=r,ens=1)
for i,c in enumerate(['Dm','Dm','FM','FM','C','Am','Am','G','FA']): pas(22+i,c,.60,i in(3,8),i in(0,4,6))
nap(vt,B(26),B(3),['E5','B5'],f(.05,.46,.10),att=1.2,rel=1.2)
# IV (mes. 37-46) : la danse n'y arrive plus ; l'air, un pas, l'air, deux pas
nap(sv,B(34),B(8),'E6',f(.06,.44,.46,.40,.08),att=2.5,rel=2.5); nap(sv,B(39),B(7),'A5',f(.06,.44,.46,.08),att=2.,rel=2.5); nap(v2,B(35),B(6),['E5','B4'],f(.08,.38,.36,.08),att=2.,rel=2.); nap(v2,B(41),B(5),['C5','G4'],f(.08,.36,.36,.10),att=1.6,rel=1.8)
nap(cb,B(36),B(5),'C2',f(.14,.42,.38,.12),att=1.5,rel=1.5); nap(cb,B(41),B(5),'A1',f(.14,.42,.38,.12),att=1.2,rel=1.5)
pas(37,'CM',.52); pas(38,'CM',.46,True); pas(41,'Am',.54); pas(42,'FM',.52); pas(43,'FM',.44,True)
fl.note(B(38,1),4,'B4',f(.50,.60,.16),att=.2,rel=1.4); fl.note(B(40),1.4,'C5',.58,att=.08,rel=.3); fl.note(B(40,1.5),4,'G4',f(.56,.60,.16),att=.1,rel=1.4); rc.note(B(43,1),1.4,'E4',.50,att=.08,rel=.3); rc.note(B(43,2.5),4.5,'G4',f(.48,.54,.10),att=.1,rel=1.4)
# V (mes. 47-54) : l'air revient, grave, près du corps
phrase(46,D1,.58,(3,7),(1,)); air(A1,46,cl,.04,tr=0); air(A1[10:],46,rc,-.06)
for m,d,n,g in((46,2,['A3','C4'],.38),(48,1.9,['G3','B3'],.40),(50,2,['G3','C4'],.40),(52,1.9,['G3','B3'],.42)): nap(va,B(m),d*3,n,f(g-.1,g,g-.1),att=.5,rel=.9)
# VI (mes. 55-62) : la danse prend le thème ; elle se fige sur sa sixième note
T2=[(0,3,'D5',.60),(3,3,'A5',.66),(6,2,'G5',.63),(8,1,'E5',.58),(9,3,'F5',.60),(12,9,'C5',f(.60,.60,.48,.12))]
for b,d,p,g in T2:
    e=f(g-.08,g,g-.05) if not isinstance(g,list) else g; r=.35 if b<12 else 2.
    v1.note(B(54)+b,d+.12,p,e,att=.12,rel=r,ens=3); fl.note(B(54)+b,d,p,[(q,z-.12) for q,z in e],att=.06,rel=r); v2.note(B(54)+b,d+.12,p,[(q,z-.10) for q,z in e],tr=-12,att=.14,rel=r,ens=2)
for i,c in enumerate(['Dm','FM','C','G','FA']): pas(54+i,c,.64,i==4,i in(0,2))
for b,d,x,a,g in((0,3,'D3',['A3','F4'],.50),(3,3,'F2',['A3','E4'],.53),(6,3,'C3',['G3','E4'],.52),(9,3,'G2',['B3','A4'],.52),(12,8,'A2',['F3','E4'],.49)):
    e=f(g-.08,g,g-.06) if b<12 else f(g,g-.08,.12); r=.5 if b<12 else 2.; nap(vc,B(54)+b,d+.1,x,e,att=.2,rel=r); nap(va,B(54)+b,d+.1,a,[(q,z-.06) for q,z in e],att=.25,rel=r); nap(cb,B(54)+b,d+.1,P(x)-12 if P(x)>=42 else P(x),[(q,z-.14) for q,z in e],att=.3,rel=r,ens=1)
# VII (mes. 63-72) : le toit vide
nap(sv,B(61),B(8),'E6',f(.06,.44,.44,.06),att=2.5,rel=2.5); nap(v2,B(62),B(9.6),['E5','B4'],f(.06,.38,.38,.34,.24),att=2.,rel=3.); nap(cb,B(62.5),B(9.2),'A1',f(.10,.40,.38,.24),att=1.6,rel=2.2); nap(vc,B(63),B(7),['E3','A2'],f(.08,.36,.34,.08),att=1.6,rel=1.8)
pas(62,'Am',.50,True); pas(64,'Am',.50); pas(65,'As',.44,True); pas(68,'As',.42,True)
rc.note(B(66),1.4,'C5',.48,att=.08,rel=.3); rc.note(B(66,1.5),.5,'B4',.42,att=.05,rel=.2); rc.note(B(66,2),5,'E4',f(.44,.50,.10),att=.08,rel=1.5)
if __name__=='__main__':
    render(S,hall=ir(4.8,.026,seed=121,bright=1.),target=-16,comp_kw=dict(thr=-20,ratio=1.5,att=.1,rel=.6),width=1.05,table=12)
