from engine import *
import synth as sy
# L'arche (2:25). La phrygien, 4/4 à 66, 40 mesures. Une marche sans personne : un tambour de bois, une pédale, et de loin en loin quelque chose qui passe.
NB=40
S=Song('14_arche',[(0,66)],NB*4,tail=9,seed=1414)
rng=np.random.default_rng(14)
f=lambda *a:[(i/(len(a)-1),v) for i,v in enumerate(a)]
def larg(k): return lambda x:(lambda m:m+(x-m)*k)(x.mean(1,keepdims=True))
tb=S.track('tambour',None,gain=-1.5,pan=0,hall=.75,room=.6)
bd=S.track('peau','bdmute',gain=-9,width=.6,hall=.5,room=.3,lp=500)
pz=S.track('pizz','bpizz',gain=5,pan=.1,width=.7,hall=.6,lp=1300)
pn=S.track('piano','piano',gain=4,pan=-.12,width=1.,hall=.9,lp=2600)
ph=S.track('piano_loin','piano',gain=6,pan=.25,width=1.2,hall=1.3,dry=.5,lp=4000)
cb=S.track('basses','bass',gain=0,pan=.05,width=.6,hall=.4,lp=800)
vc=S.track('celli','celli',gain=4,pan=.35,width=1.3,hall=.7,lp=1900)
va=S.track('altos','violas',gain=3,pan=-.3,width=1.4,hall=.8,lp=2100)
v1=S.track('violons','violins',gain=0,pan=-.45,width=1.6,hall=1.,lp=2300)
hm=S.track('cor_bouche','hornmute',gain=-1,pan=.4,width=1.,hall=1.1,dry=.6,lp=2200)
tr_=S.track('trombones','trombone',gain=-3,pan=-.2,width=1.2,hall=.9,dry=.8,lp=1500)
oo=S.track('choeur','ooh',gain=-3,width=1.7,hall=1.3,dry=.45,lp=1900)
sv=S.track('harmonique','violinsolo',gain=-6,pan=.45,width=1.4,hall=1.2,dry=.5,lp=4500)
bv=S.track('archet_vib','bowvib',gain=-5,pan=-.55,width=1.4,hall=1.2,dry=.5,lp=4000)
ai=S.track('air',None,gain=-10,hall=.3)
for q in(va,v1,oo): q.fx=larg(1.3)
B=lambda m,b=0.:m*4+b
# --- tambour de bois : un tronc creux, deux lèvres (la, mi), le souffle de la cavité, le poing
def tronc(f0,rng,dur=1.1):
    n=int(dur*SR); t=np.arange(n)/SR; x=np.zeros(n)
    for r,g,d in((1.,.85,.135),(1.497,.55,.11),(2.76,.42,.055),(3.9,.25,.036),(5.4,.20,.022),(8.9,.08,.010)):
        x+=g*np.sin(2*np.pi*f0*r*(1+rng.normal(0,.002))*(t+.0035*(1-np.exp(-t/.02)))+rng.uniform(0,.6))*np.exp(-t/d)
    x+=.2*np.sin(2*np.pi*f0*.5*t)*np.exp(-t/.09); w=rng.standard_normal(n)
    x+=ss.sosfilt(ss.butter(2,[260,1700],'bp',fs=SR,output='sos'),w)*np.exp(-t/.006)*1.3; x+=ss.sosfilt(ss.butter(2,[90,320],'bp',fs=SR,output='sos'),w)*np.exp(-t/.05)*.5
    return (x*np.clip(t/.0012,0,1)*np.clip((dur-t)/.2,0,1)).astype('f4')
COUPS=[(0,.80),(1,.70),(2,.74),(4,.76),(5,.66),(6,.70),(8,.70),(9,.62),(12,.60)]
def cellule(k,g=0.,ombre=0.):
    for i,(b,v) in enumerate(COUPS):
        q=v+g; t=S.t(k*16+b)+rng.normal(0,.007); a=10**(-34*(1-q)/20); l=ss.butter(1,900+5200*q**2,fs=SR,output='sos'); x=ss.sosfilt(l,tronc((110.,111.5,109.2)[i%3] if b<12 else 103.8,rng))
        tb.add(max(0.,t),x.astype('f4'),a,rng.uniform(-.08,.08)); tb.ev.append((t,.3,45.,q)); bd.play(max(.003,t),1.,60,q-.06)
def nap(trk,b,d,n,dy,att=.5,rel=1.2,ens=2,**k): trk.note(b,d,n,dy,att=att,rel=rel,ens=ens,**k)
for k in range(10): cellule(k,(0,.02,.02,.03,.0,.02,.05,.06,.0,-.06)[k])
# --- pédale de la : quatre longues respirations, avec des trous
for m,d,g in((0,7.5,.40),(8,7.6,.46),(16,7.6,.42),(24,6.8,.50),(33,5,.36)): nap(cb,B(m),d*4,'A1',f(.12,g,g-.04,g,.10),att=1.8,rel=1.8,ens=1)
# I (mes. 1-8) : le tambour ; un écho grave répond au coup seul
sv.note(B(1),B(3),'E6',f(.04,.34,.36,.04),att=2.,rel=2.5); sv.note(B(5),B(2.6),'F6',f(.04,.34,.04),att=2.,rel=2.5)
for m,n,g in((3,['A1','E2'],.52),(7,['A1','F2'],.54)): pn.note(B(m,.02),7,n,g,strum=.03,rel=1.5)
for b in(16,20,24,28): pz.note(b,3,'A1',.52 if b<28 else .46,rel=.8)
bv.note(B(5,2),5,'C5',f(.10,.42,.10),att=1.,rel=2.)
# II (mes. 9-16) : le thème, une note par mesure, sur le pas
TH=['D4','A4','G4','E4','F4','C4']; HA=[('A1',['D3','A3'],['F4']),('A1',['C3','A3'],['E4']),('A1',['Bb2','G3'],['D4']),('A1',['C3','G3'],['E4']),('A1',['Bb2','F3'],['D4']),('A1',['C3','F3'],['A3'])]
def theme(m0,trks,g0=.60,tenue=9):
    for i,p in enumerate(TH):
        d=4 if i<5 else tenue; g=g0+(.02,.08,.05,.0,.02,.0)[i]; e=f(g-.10,g,g-.05) if i<5 else f(g-.05,g,g-.14,.10)
        for t,o,z in trks: t.note(B(m0+i),d+.1,p,[(q,v+z) for q,v in e],tr=o,att=.16,rel=.45 if i<5 else 2.4,ens=2)
theme(8,((va,0,-.06),(hm,0,-.06),(vc,-12,-.18)),.60)
for i,(x,a,h) in enumerate(HA):
    b=B(8+i); g=.44+.03*(i in(1,2)); d=4 if i<5 else 8
    g-=.06; vc.note(b,d+.1,a,f(g-.08,g,g-.08) if i<5 else f(g,g-.06,.08),att=.35,rel=.6 if i<5 else 2.,ens=2); 
    for q in((0,) if i>4 else (0,2) if i%2==0 else (0,)): pz.note(b+q,2,'A1' if q==0 else 'E2',.54-.06*(q>0),rel=.6)
pn.note(B(11,.02),6,['A1','E2'],.50,strum=.03,rel=1.4); pn.note(B(15,.02),7,['A1','C2'],.46,strum=.03,rel=1.6)
# III (mes. 17-24) : une voix haute descend la rue, degré par degré
L=[(0,4,'E5',.52),(4,3,'F5',.58),(7,1,'E5',.52),(8,4,'C5',.54),(12,3.6,'Bb4',.52),(16,4,'A4',.52),(20,3,'C5',.56),(23,1,'Bb4',.52),(24,4,'G4',.52),(28,3.4,'A4',f(.44,.50,.14))]
for b,d,p,g in L:
    e=f(g-.12,g,g-.06) if not isinstance(g,list) else g; v1.note(B(16)+b,d+.12,p,e,att=.25,rel=.7,ens=2); bv.note(B(16)+b,d,p,[(q,v-.10) for q,v in e],att=.5,rel=1.2)
for i,(a,h) in enumerate(((['C3','E3'],'A3'),(['C3','F3'],'A3'),(['C3','G3'],'E4'),(['D3','G3'],'F4'),(['C3','F3'],'E4'),(['C3','E3'],'G3'),(['Bb2','E3'],'G3'),(['C3','E3'],'A3'))):
    g=.42; vc.note(B(16+i),4.1,a,f(g-.10,g,g-.08),att=.5,rel=.8,ens=2); va.note(B(16+i),4.1,h,f(g-.14,g-.04,g-.12),att=.6,rel=.9,ens=2)
for m,n,g in((19,['A1','D2'],.48),(23,['A1','E2'],.50)): pn.note(B(m,.02),6,n,g,strum=.03,rel=1.5)
for b,p in((16,'A1'),(18,'F1'),(20,'F1'),(22,'G1')): pz.note(B(b),3,p if P(p)>=28 else P(p)+12,.50,rel=.8)
# IV (mes. 25-32) : la marche pleine, le pas dans les cordes graves ; puis tout s'en va d'un coup
theme(24,((tr_,-12,0.),(vc,-12,-.13),(va,0,-.12),(v1,12,-.24)),.66,7)
G4=[(['A2','D3'],['F4','A4']),(['A2','E3'],['C4','E4']),(['Bb2','D3'],['F4','G4']),(['C3','E3'],['G4','B4']),(['Bb2','F3'],['A4','D5']),(['A2','F3'],['A4','E5'])]
for i,(lo,h) in enumerate(G4):
    b=B(24+i); g=.52+.03*(i in(1,2,4)); d=4 if i<5 else 7; oo.note(b,d+.1,h,f(g-.12,g,g-.06) if i<5 else f(g,g-.08,.08),att=.5,rel=.8 if i<5 else 2.2)
for k in(6,7):
    for i,(b,v) in enumerate(COUPS):
        if k==7 and b>8: break
        lo=G4[min(5,(k-6)*4+int(b//4))][0]; pz.note(k*16+b,.9,P(lo[0])-12 if P(lo[0])-12>=28 else P(lo[0]),v-.10,jit=.008,rel=.4); vc.note(k*16+b,.42,lo,v-.24,jit=.008,att=.03,rel=.25,ens=2)
pn.note(B(27,.02),5,['A1','E2'],.56,strum=.03,rel=1.4)
# V (mes. 33-40) : la rue vide ; un piano, loin, essaie et s'arrête
sv.note(B(32),B(4),'E6',f(.04,.36,.34,.04),att=2.5,rel=2.5)
pn.note(B(31,.02),9,['A1','E2'],.54,strum=.04,rel=2.); pn.note(B(35,.02),8,['A1','F2'],.48,strum=.03,rel=1.6)
for m,b,p,g in((36,0,'D5',.50),(37,0,'A5',.52),(38,0,'G5',.48),(39,0,'E5',.42)): ph.note(B(m,b),5,p,g,jit=.02,rel=1.6)
ai.add(0,sy.souffle_boucle(S.body,-52.,seed=143,f1=900,f2=2600))
room=ir(1.1,.012,seed=141,bright=.6,early=2.,er_span=.09,build=.006)
if __name__=='__main__':
    render(S,hall=ir(5.2,.034,seed=142,bright=.85),room=room,target=-18,comp_kw=dict(thr=-20,ratio=1.4,att=.03,rel=.4),width=1.,table=16)
