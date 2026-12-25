from engine import *
import synth as sy
# Écran titre (2:27,7). Ré mineur, 4/4 à 78 (croche 0,3846 s), tempo fixe : premier temps toutes les 3,0769 s. 48 mesures.
NB=48
S=Song('7_menu',[(0,78)],NB*4,tail=9,seed=707)
rng=np.random.default_rng(7)
f=lambda *a:[(i/(len(a)-1),v) for i,v in enumerate(a)]
hp=S.track('arpege','harp',gain=17,pan=-.12,width=.75,hall=.36,lp=12000,eq=[(330,3,.9),(760,-9,.7)]); hp.fx=lambda x:shelf(x,6000,11)
pn=S.track('arpege_p','piano',gain=12,pan=.12,width=.8,hall=.36,lp=11000,eq=[(330,2,.9),(800,-8,.7)]); pn.fx=lambda x:shelf(x,5000,8)
mb=S.track('lamelles',None,gain=-22,pan=.1,hall=.5)
p8=S.track('piano_8va','piano',gain=17,pan=.2,width=1.,hall=1.2,dry=.7,lp=11000)
v1=S.track('violons1','violins',gain=0,pan=-.8,width=1.9,hall=1.1,lp=2000)
v2=S.track('violons2','violins',gain=0,pan=.8,width=1.9,hall=1.1,lp=2200)
va=S.track('altos','violas',gain=4,pan=-.55,width=1.8,hall=1.,lp=2200)
vc=S.track('celli','celli',gain=0,pan=.6,width=1.6,hall=.8,lp=2200)
cb=S.track('basses','bass',gain=1,pan=0,width=.6,hall=.4,lp=1100)
sb=S.track('sub',None,gain=-11,hall=0)
oo=S.track('choeur','ooh',gain=1,width=2.2,hall=1.2,dry=.7,lp=2600)
aa=S.track('choeur_a','choir',gain=0,width=2.,hall=1.2,dry=.6,lp=2600)
vt=S.track('brillance','vtrem',gain=-4,pan=-.5,width=1.8,hall=1.,dry=.7,lp=12000)
bv=S.track('archet_vib','bowvib',gain=0,pan=.5,width=1.5,hall=1.,dry=.7,lp=12000)
sv=S.track('harmonique','violinsolo',gain=-7,pan=-.6,width=1.4,hall=1.2,dry=.5,lp=4000)
wd=S.track('souffle',None,gain=2,hall=.2)
ec=S.track('ongle',None,gain=-9,hall=.5); bx=S.track('caisse',None,gain=-9,hall=.35)
def larg(k): return lambda x:(lambda m:m+(x-m)*k)(x.mean(1,keepdims=True))
for q in(v1,v2,va,oo,aa,vt,bv,sv): q.fx=larg(1.45)
_n=int(.09*SR); _t=np.arange(_n)/SR; _bp=ss.butter(2,[5200,14500],'bp',fs=SR,output='sos')
def ongle():
    a=ss.sosfilt(_bp,rng.standard_normal((_n,2)),axis=0); return (a*(np.exp(-_t/.011)*np.clip(_t/.0006,0,1))[:,None]).astype('f4')
def caisse(f0,d=.13):
    n=int(.7*SR); t=np.arange(n)/SR; return (np.sin(2*np.pi*f0*(1+.05*np.exp(-t/.02))*t)*np.exp(-t/d)*np.clip(t/.004,0,1)).astype('f4')
# --- arpège : cellule de 8 croches en sauts (la référence descend par 4 ; ici jamais plus de deux notes descendantes de suite)
FIG=[['D4','A4','F4','G4','E4','C5','F4','A4'],['D4','G4','E4','A4','F4','C5','G4','A4'],['D4','A4','E4','F4','D5','A4','G4','C5'],['C4','A4','F4','G4','E4','A4','F4','C5'],
     ['D4','A4','F4','Bb4','G4','D5','F4','A4'],['C4','G4','E4','A4','G4','C5','E4','G4'],['Bb3','A4','F4','G4','D4','C5','F4','A4'],['C4','A4','F4','C5','G4','A4','E4','F4']]
#        intro nu                         houle            retour                                         thème grave                          fondu
ORD=[None,None]+[0,1,0,2,0,1,3,2]+[0,2,4,6,4,6]+[0,1,0,2,0,3,1,2,0,1,4,2]+[0,2,7,3,4,6,5,1,3,7,5,3]+[3,7,3,7,3,7,3,None]  # après le do de la basse, plus aucun ré jusqu'à la fin
assert len(ORD)==NB
LV=[(2,.58),(10,.62),(13,.66),(16,.62),(18,.60),(28,.64),(30,.68),(39,.70),(40.5,.58),(42,.32),(44,.08),(46,-.14),(47.5,-.26)]
ACC=[.09,0,-.05,.02,.04,.05,-.05,-.01]
fq=lambda p:440*2**((P(p)-69)/12)
for b in range(NB):
    if ORD[b] is None: continue
    for i,p in enumerate(FIG[ORD[b]]):
        if b==46 and i>4: break
        t=b*4+i/2; g=float(np.interp(b+i/8,*zip(*LV)))+ACC[i]+rng.normal(0,.015)
        hp.note(t,2.4,p,g,jit=.004,rel=.6); pn.note(t,1.3,p,g-.10,jit=.004,rel=.45)
        k=10**(-34*(1-g)/20); ec.add(S.t(t)-.001,ongle(),k*(1+.25*rng.normal())); bx.add(S.t(t),caisse(146.8 if i%4==0 else 174.6 if i%2 else 130.8),k*(1. if i%4==0 else .45)); mb.add(S.t(t),sy.mbox(fq(p)*2,1.,rng),k*(.8 if i in(0,5) else .42),.25*np.sin(i*2.1))
        if 18<=b<41 and i in(1,3,6) and (b*3+i*2)%5<3: p8.note(t+.25,3,P(p)+12,g-.16,jit=.006,rel=.8)
# --- nappe d'ouverture, très large et haute
def nap(b,d,n,dy,att=1.6,rel=2.2):
    lo,m,h,hh=n
    va.note(b*4,d*4,lo,[(q,z-.06) for q,z in dy],att=att,rel=rel,ens=2); v2.note(b*4,d*4,m,dy,att=att,rel=rel,ens=2); v1.note(b*4,d*4,h,dy,att=att,rel=rel,ens=2); oo.note(b*4,d*4,h,[(q,z-.08) for q,z in dy],att=att,rel=rel); aa.note(b*4,d*4,m,[(q,z-.12) for q,z in dy],att=att,rel=rel)
    if hh: sv.note(b*4,d*4,hh,dy,att=att,rel=rel,ens=2)
nap(.0,2.6,(['C4','A4'],['C5','F5'],['A5'],'E6'),f(.52,.80,.76,.40),att=1.0)
cb.note(.2*4,3*4,'A1',f(.1,.36,.2),att=1.5,rel=2.)
nap(2.6,6.8,(['F4','A4'],['C5'],['A5'],None),f(.18,.30,.28,.10),att=2.,rel=3.)
vc.note(6*4,4*4,'D3',f(.05,.38,.42),att=3,rel=2,ens=2)
# --- houle (mes. 10-17) : sib maj9 / sol m9 / fa add9 / mi m7b5 ; ligne haute en valeurs longues
nap(9.4,2.4,(['F4','A4'],['C5','E5'],['A4','F5'],None),f(.24,.50,.60),att=2.2,rel=1.2); cb.note(9*4,2.9*4,'D2',f(.2,.58,.62),att=2,rel=1.)
H=[(11.8,1.7,'Bb1',['Bb2','F3'],(['D4','A4'],['F5','C5'],['A5'],None),.76),(13.4,1.2,'G1',['G2','D3'],(['Bb3','F4'],['D5','A4'],['G5'],None),.84),(14.5,1.2,'F1',['F2','C3'],(['A3','G4'],['C5','E5'],['A5'],None),.86),(15.6,1.5,'G1',['G2','D3'],(['Bb3','F4'],['D5','A4'],['F5'],None),.80)]
for b,d,x,c,n,g in H:
    e=f(g-.12,g,g-.06); nap(b,d,n,e,att=.7,rel=1.3); vc.note(b*4,d*4,c,[(q,z-.1) for q,z in e],att=.6,rel=1.,ens=2); cb.note(b*4,d*4,P(x) if P(x)>=30 else P(x)+12,[(q,z-.14) for q,z in e],att=.5,rel=1.)
nap(17,2.2,(['A3','E4'],['C5','A4'],['E5'],None),f(.66,.44,.10),att=.8,rel=2.5)
L=[(12,1.5,'E5',.78),(13.5,.5,'D5',.76),(14,1,'G5',.86),(15,.75,'C5',.80),(15.75,1.6,'F5',f(.80,.74,.40))]
for b,d,p,dy in L:
    e=f(dy-.06,dy,dy-.04) if np.isscalar(dy) else dy; v1.note(b*4,d*4+.1,p,e,att=.18,rel=.7,ens=3,gain=2,pan=-.3); v2.note(b*4,d*4+.1,p,e,tr=12,att=.25,rel=.9,ens=2,gain=-5,pan=.3)
# --- retour (mes. 18-29) : pédale de ré, un voile
for b,d,p,g in((18,4.2,'D2',.52),(22,4.2,'D2',.54),(26,3,'D2',.50)): cb.note(b*4,d*4,p,f(g-.2,g,g,g-.14),att=1.5,rel=1.5)
nap(20,4.5,(['A3','F4'],['E5'],['C5'],None),f(.06,.34,.34,.06),att=3,rel=3); nap(24.5,4.5,(['A3','E4'],['F5'],['C5'],None),f(.06,.36,.38,.10),att=3,rel=3)
# --- le thème du jeu, ralenti, enfoui dans les basses (mes. 29-41) : ré la sol mi fa do … et le ré manquant n'arrive pas
TH=[(29,2.4,'D2',['F4','A4'],['C5','E5'],['A5','F6'],.62),(31.5,1.4,'A2',['E4','A4'],['C5','G5'],['A5','E6'],.70),(33,1.4,'G2',['D4','Bb4'],['F5','D5'],['Bb5','D6'],.74),(34.5,2.2,'E2',['G4','Bb4'],['D5','C5'],['G5','E6'],.74),(36.8,1.1,'F2',['F4','C5'],['E5','G5'],['A5','C6'],.74),(38,3.,'C2',['E4','G4'],['C5','E5'],['G5','D6'],.72)]
for b,d,x,a,m,h,g in TH:
    g-=.02
    e=f(g-.16,g,g-.10) if x!='C2' else f(g-.14,g,g-.2,g-.5); cb.note(b*4,d*4,x,e,att=.35,rel=.9); vc.note(b*4,d*4,x,[(q,z+.03) for q,z in e],tr=12,att=.35,rel=.9,ens=2); vc.note(b*4,d*4,x,[(q,z-.05) for q,z in e],att=.35,rel=.9,ens=2)
    vt.note(b*4,d*4,h,[(q,z) for q,z in e],att=.6,rel=1.4,ens=2); bv.note(b*4,d*4,h[0],[(q,z-.08) for q,z in e],att=.6,rel=1.4); va.note(b*4,d*4,a,[(q,z-.18) for q,z in e],att=.6,rel=1.3,ens=2); v1.note(b*4,d*4,m,[(q,z-.18) for q,z in e],att=.6,rel=1.3,ens=2)
    sv.note(b*4,d*4,h[1],[(q,z-.05) for q,z in e],att=.8,rel=1.4,ens=2)
def low(b,p,g):
    t=S.t(b*4); sb.add(t,sy.heart(1.,80,fq(p),.6,1.),.6*g)
for b,p,g in((2,'A1',.4),(10,'D1',.6),(11.8,'Bb1',.8),(18,'D1',.5),(29,'D1',.7),(33,'G1',.6),(38,'C2',.6)): low(b,p,g)
nap(41,2.6,(['F4','A4'],['C5'],['E5'],None),f(.30,.24,.05),att=.8,rel=2.5)
# --- souffle de bande, large, constant ; il suit le niveau
n=int((S.body+4)*SR); nz=np.stack([np.random.default_rng(71).standard_normal(n),np.random.default_rng(72).standard_normal(n)],1); nz=.75*nz+.25*nz[:,::-1]; nz=ss.sosfilt(ss.butter(1,3500,'hp',fs=SR,output='sos'),nz,axis=0); nz=ss.sosfilt(ss.butter(3,15500,fs=SR,output='sos'),nz,axis=0)
ev=np.interp(np.arange(n)/SR/S.t(4),[0,1,2,10,14,17,29,33,40,43,46,48],[.5,1,.8,.9,1.7,.9,.9,1.3,1.2,.5,.2,.15]); wd.add(0,(nz*ev[:,None]).astype("f4"),.0020)
if __name__=='__main__':
    render(S,hall=ir(4.6,.02,seed=77,bright=1.15),target=-15.5,comp_kw=dict(thr=-20,ratio=1.4,att=.1,rel=.6),width=1.15,post=lambda x:shelf(x,6000,1.),table=16)
