from engine import *
import synth as sy
# Le puits (exploration, 3:46). Si mineur -> ré lydien. Unité = croche à 153/min, mesures de 6 croches (2,353 s), tempo fixe : temps fort toutes les 2,3529 s
B=6; NB=96
S=Song('8_puits',[(0,153)],NB*B,tail=9,seed=808)
rng=np.random.default_rng(8)
f=lambda *a:[(i/(len(a)-1),v) for i,v in enumerate(a)]
hp=S.track('ostinato','harp',gain=9,pan=-.12,width=1.7,hall=.75,lp=3000,eq=[(160,6,.8),(400,-9,.8),(800,-8,.7)])
up=S.track('ost_bois','upright',gain=2,pan=.15,width=1.5,hall=.6,lp=1500,eq=[(150,3,.8),(450,-8,.7)])
ac=S.track('accent','vibes',gain=2,pan=.2,width=1.,hall=.8,lp=5000)
pn=S.track('piano_haut','piano',gain=9,pan=.12,width=1.,hall=1.5,dry=.75,lp=9000)
pb=S.track('piano_bas','piano',gain=9,pan=-.05,width=.7,hall=.6,lp=900)
bd=S.track('coups','bdrum',gain=15,hall=.8,lp=500)
tm=S.track('timbale','timp',gain=11,pan=.05,hall=.7,lp=900)
sb=S.track('sub',None,gain=-7,hall=0)
v1=S.track('violons1','violins',gain=-1,pan=-.6,width=1.6,hall=.9,lp=2700)
v2=S.track('violons2','violins',gain=-1,pan=.1,width=1.6,hall=.9,lp=2400)
va=S.track('altos','violas',gain=0,pan=.35,width=1.6,hall=.85,lp=2200)
vc=S.track('celli','celli',gain=1,pan=.5,width=1.5,hall=.75,lp=1700)
cb=S.track('basses','bass',gain=5,pan=.12,width=.7,hall=.45,lp=1200)
hn=S.track('cors','horn',gain=3,pan=-.3,width=1.2,hall=.85,lp=2200)
tb=S.track('trombones','trombone',gain=2,pan=.4,width=1.3,hall=.75,lp=1800)
oo=S.track('choeur','ooh',gain=-2,width=1.6,hall=1.,dry=.6,lp=2200)
aa=S.track('choeur_a','choir',gain=-2,width=1.7,hall=1.,dry=.5,lp=2000)
vt=S.track('frisson','vtrem',gain=-6,pan=-.3,width=1.5,hall=1.1,dry=.5,lp=1050)
at=S.track('frisson_a','atrem',gain=-6,pan=.3,width=1.4,hall=1.1,dry=.5,lp=1300)
bv=S.track('archet_vib','bowvib',gain=-4,pan=.3,width=1.3,hall=1.1,dry=.5,lp=2600)
sv=S.track('harmonique','violinsolo',gain=-9,pan=-.5,hall=1.2,dry=.4,lp=3300)
wd=S.track('air',None,gain=-9,hall=.4)
vF=S.track('celli_F','celli',gain=6,pan=.5,width=1.5,hall=.7,lp=650); aF=S.track('altos_F','violas',gain=-1,pan=-.4,width=1.6,hall=.75,lp=900,eq=[(650,-4,.8)]); hF=S.track('cors_F','horn',gain=5,pan=-.35,width=1.3,hall=.7,lp=800); tF=S.track('trb_F','trombone',gain=4,pan=.4,width=1.3,hall=.7,lp=650); cF=S.track('choeur_F','choir',gain=0,width=1.7,hall=.9,dry=.6,lp=900)
eF=S.track('braise','harp',gain=13,pan=.1,width=1.7,hall=.5,lp=3300,eq=[(180,4,.8),(600,-6,.7)])
def pad(tr,b0,d,n,dy,att=2.,rel=2.,ens=2): tr.note(b0*B,d*B,n,dy,att=att,rel=rel,ens=ens)
# --- ostinato : figure en zigzag de 12 croches (jamais la vague montante/descendante de la référence)
FIG=[['B2','F#3','D3','E3','F#3','C#3','D3','A3','E3','D3','F#3','E3'],['B2','F#3','D3','E3','F#3','C#3','E3','G3','D3','C#3','F#3','A2'],
     ['B2','G3','D3','E3','G3','C#3','D3','G3','E3','D3','F#3','E3'],['B2','F#3','C#3','E3','A3','D3','F#3','D3','E3','C#3','F#3','C#3']]
ORD=[0,1,0,2,0,1,3,2,0,1,2,3,0,1,2]
ACC=[.12,.05,-.03,0,.07,-.05,.05,.09,-.03,-.03,.05,-.04]
def ost(b0,nb,g0,g1,o0=0):
    for i in range(nb*6):
        k=(b0*0+i)//12; F=FIG[ORD[(k+o0)%len(ORD)]]; g=g0+(g1-g0)*i/(nb*6); p=F[i%12]
        hp.note(b0*B+i,2.6,p,g+ACC[i%12]+rng.normal(0,.018),jit=.006,rel=.5)
        up.note(b0*B+i,1.7,p,g-.10+ACC[i%12]+rng.normal(0,.018),jit=.006,rel=.35)
ost(1,30,.61,.70)
for b in range(1,31):
    if b%2: ac.note(b*B,5.5,'F#4',.52,jit=.008,rel=1.2)
    elif b%4==0: ac.note(b*B+3,5,'B4',.44,jit=.008,rel=1.2)
    else: ac.note(b*B+4,5,'E5',.36,jit=.008,rel=1.2)
bv.note(2*B,14*B,'F#4',f(.05,.34,.36,.34,.40),att=3,rel=3); sv.note(1*B,15*B,'F#5',f(.05,.30,.34,.36,.40),att=4,rel=3)
bv.note(1.5*B,16*B,'B3',f(.05,.3,.34,.36,.36),att=4,rel=3)
# --- notes hautes, seules dans la réverbe
H=[(7,3,9,'B5',.62),(8,2,9,'F#6',.70),(10,0,9,'E6',.60),(11,4,8,'C#6',.52),(13,3,3,'D6',.62),(14,0,8,'A6',.72),(15,2,8,'G6',.62),(16,4,7,'F#6',.56),
   (18,3,1.2,'B5',.56),(18,4,1.2,'D6',.60),(18,5,3,'F#6',.68),(19,2,4,'E6',.60),(20,0,2,'C#6',.56),(20,2,9,'D6',.58),(22,3,9,'A5',.50),(24,0,8,'F#6',.60),(25,3,2,'G6',.62),(25,5,2,'E6',.56),(26,1,2,'F#6',.60),(26,3,9,'B5',.54),(28,3,2,'C#6',.5),(28,5,9,'A5',.46),
   (33,0,10,'F#6',.42),(37,3,10,'E6',.38),(41,0,10,'C#6',.36)]
for b,q,d,p,g in H: pn.note(b*B+q,d,p,g,jit=.012,rel=1.6); pn.note(b*B+q,d,P(p)-12,g-.22,jit=.012,rel=1.6)
# --- coups graves espacés
def hit(b,q,p,g,sub=1.):
    t=S.t(b*B+q); bd.play(t,2.6,60,g,rel=1.); tm.play(t+.004,2.4,P(p) if P(p)>=40 else P(p)+12,g-.06,rel=.8); pb.note(b*B+q,8,[P(p),P(p)+12],g-.08,strum=0,rel=1.2,jit=0); sb.add(t,sy.heart(1.,95,ktof(p),.55,1.),.55*g*sub)
ktof=lambda p:440*2**((P(p)-69)/12)
for b,q,p,g in((3,0,'B1',.62),(5,3,'E2',.52),(8,0,'B1',.64),(12,3,'A1',.56),(13,0,'B1',.62),(16,0,'B1',.60),(18,0,'E2',.68),(20,3,'F#2',.56),(21,3,'B1',.68),(24,0,'G1',.66),(26,3,'A1',.56),(27,0,'B1',.68),(30,0,'E1',.72)): hit(b,q,p,g)
# --- cordes qui respirent (vagues de 6 mesures)
def wave(b,d,n1,n2,pk,low=None,ens=2):
    """deux couleurs dans une même respiration"""
    for tr,x in((va,n1[0]),(v2,n1[1]),(v1,n1[2])): tr.note(b*B,(d*.52)*B,x,f(pk-.34,pk-.08,pk),att=1.6,rel=1.,ens=ens)
    for tr,x in((va,n2[0]),(v2,n2[1]),(v1,n2[2])): tr.note((b+d*.5)*B,(d*.42)*B,x,f(pk,pk-.06,pk-.36),att=.8,rel=2.2,ens=ens)
    oo.note(b*B,d*.9*B,n1[1],f(pk-.45,pk-.1,pk-.1,pk-.45),att=2.,rel=2.)
wave(16.5,6,(['B3','F#4'],['D5','F#4'],['B4','F#5']),(['B3','E4'],['D5','G4'],['B4','G5']),.62)
wave(23,6.5,(['D4','A4'],['F#5','A4'],['D5','A5']),(['C#4','F#4'],['E5','A4'],['C#5','F#5']),.68)
# C (mes. 30-43) : deux grandes vagues sur pédale, l'ostinato s'est tu
for b,d,n,g in((30,7,['E2','B2'],.62),(36.8,7,['B1','F#2'],.58)): cb.note(b*B,d*B,n[0] if P(n[0])>=30 else P(n[0])+12,f(g-.1,g,g,g-.12),att=1.,rel=1.5); vc.note(b*B,d*B,n[1],f(g-.1,g,g,g-.12),att=1.,rel=1.5,ens=2); cb.note(b*B,d*B,n[1],f(g-.25,g-.15,g-.15,g-.3),att=1.,rel=1.5)
wave(30,5.6,(['B3','G4'],['D5','B4'],['G5','B5']),(['B3','F#4'],['C#5','B4'],['F#5','B5']),.74)
vc.note(30*B,6*B,'E3',f(.3,.56,.58,.3),att=1.5,rel=1.5,ens=2); vc.note(36.6*B,6.2*B,'D3',f(.3,.54,.56,.3),att=1.5,rel=1.5,ens=2)
wave(36.6,6.2,(['D4','F#4'],['B4','F#5'],['B5','D5']),(['C#4','E4'],['A4','E5'],['A5','C#5']),.70)
# l'ostinato revient en sourdine, à l'octave du vide
ost(39,4,.34,.62,3)
cb.note(42*B,1.05*B,'F#1' if P('F#1')>=30 else 'F#2',f(.3,.7),att=1.5,rel=.2)
# --- D (mes. 43-57) : la poussée. groupes de 3 mesures (2+1), respiration entre chaque
D=[(43,1.95,'E1',['E2','B2'],['G3','D4'],['F#4','B4'],.80),(45,.86,'F#1',['F#2','C#3'],['A3','E4'],['F#4','A4'],.76),
   (46,1.95,'G1',['G2','D3'],['B3','F#4'],['D5','B4'],.86),(48,.86,'F#1',['F#2','D3'],['A3','D4'],['F#4','D5'],.80),
   (49,1.95,'C#2',['C#3','G3'],['B3','E4'],['G4','B4'],.86),(51,.86,'F#1',['F#2','C#3'],['B3','E4'],['F#4','B4'],.82),
   (52,2.0,'A1',['A2','E3'],['D4','F#4'],['A4','D5'],.96),(54,1.45,'B1',['B2','F#3'],['D4','F#4'],['A4','D5'],.88),(55.45,1.6,'C#2',['C#3','G#3'],['B3','E4'],['G#4','B4'],.72)]
for b,d,x,c,a,v,g in D:
    e=f(g-.10,g,g-.04) if d>1.2 else f(g-.04,g-.02,g-.12)
    if b>55: e=f(g,g-.1,g-.42)
    cb.note(b*B,d*B,P(x) if P(x)>=30 else P(x)+12,e,att=.12,rel=.5,ens=2); vc.note(b*B,d*B,c,e,att=.14,rel=.5,ens=2); va.note(b*B,d*B,a,e,att=.16,rel=.5,ens=2); v2.note(b*B,d*B,v,e,att=.16,rel=.5,ens=2)
    tb.note(b*B,d*B,c,[(q,z-.09) for q,z in e],att=.12,rel=.35); aa.note(b*B,d*B,a+v[:1],[(q,z-.16) for q,z in e],att=.3,rel=.6)
    if b<55: pb.note(b*B,d*B,[P(x),P(x)+12],g-.12,strum=0,rel=.6)
M=[(43,1.5,'B4',.78),(44.5,.5,'A4',.72),(45,.9,'C#5',.80),(46,1,'D5',.84),(47,1,'F#5',.92),(48,.5,'E5',.84),(48.5,.42,'D5',.80),(49,1.95,'E5',f(.84,.92,.88)),(51,.5,'C#5',.82),(51.5,.45,'F#4',.76),(52,1.5,'F#5',f(.92,1.,.98)),(53.5,.5,'E5',.92),(54,1,'D5',.90),(55,.45,'C#5',.82),(55.45,1.7,'B4',f(.76,.66,.30))]
sh=lambda dy:f(dy-.05,dy+.03,dy-.03) if np.isscalar(dy) else dy
for b,d,p,dy in M:
    v1.note(b*B,d*B+.1,p,sh(dy),att=.10,rel=.45,ens=2); hn.note(b*B,d*B+.05,p,[(q,z-.08) for q,z in sh(dy)],tr=-12,att=.08,rel=.35,ens=2); v1.note(b*B,d*B+.1,p,[(q,z-.12) for q,z in sh(dy)],tr=12,att=.12,rel=.5,ens=2)
for b,q,p,g in((43,0,'E1',.95),(46,0,'G1',.84),(49,0,'C#2',.82),(52,0,'A1',.92),(54,0,'B1',.80)): hit(b,q,p,g,1.2)
# --- E (mes. 57-72) : le vide. frisson presque immobile
for b,d,n,g in((55.5,6,['C#5','F#5'],.42),(61,6,['B4','E5'],.40),(66.5,6.5,['C#5','G#5'],.38)): vt.note(b*B,d*B,n,f(.05,g,g,.08),att=2.5,rel=2.5)
for b,d,n,g in((56,7,['F#4','B4'],.46),(62.5,5.5,['E4','B4'],.44),(67.5,5.5,['F#4','A4'],.42)): at.note(b*B,d*B,n,f(.05,g,g,.08),att=2.5,rel=2.5)
bv.note(57*B,8*B,'F#4',f(.1,.42,.40,.1),att=2,rel=3); bv.note(64*B,8*B,'E4',f(.1,.40,.42,.1),att=2,rel=3); sv.note(58*B,13*B,'C#6',f(.05,.30,.32,.3,.05),att=3,rel=3); vc.note(57*B,7.5*B,'F#3',f(.40,.38,.34,.10),att=.5,rel=2.,ens=2); vc.note(64*B,8*B,'E3',f(.08,.36,.36,.10),att=2.5,rel=2.,ens=2)
for b,q,p,g in((60,2,'E6',.34),(63,5,'B5',.32),(67,1,'G#5',.32),(70,3,'C#6',.30)): pn.note(b*B+q,11,p,g,rel=2.)
wd.add(S.t(54*B),sy.wind(48,250,1400,seed=81,rate=.07)*np.concatenate([np.linspace(0,1,SR*8),np.ones(SR*32),np.linspace(1,0,SR*8)])[:,None],.10)
# --- F (mes. 72-94) : la grande chaleur grave, ré lydien sur pédale de ré ; voix qui se relaient
cb.note(72*B,11.2*B,'D2',f(.50,.72,.74,.74),att=.5,rel=1.); cb.note(83*B,11.1*B,'D2',f(.74,.76,.80,.74),att=.8,rel=1.6); vc.note(72*B,11.2*B,'D2',f(.44,.62,.64,.64),att=.6,rel=1.,ens=2); vc.note(83*B,11.*B,'D2',f(.64,.66,.70,.62),att=.8,rel=1.6,ens=2)
R=[('A2',vc),('F#3',vc),('A3',va),('B3',va),('C#4',va),('E4',v2),('E3',vc),('B2',vc),('F#4',v2),('G#3',va),('D4',va)]
vo=[[(72,2.5,'A2'),(74.5,3,'B2'),(77.5,2,'A2'),(79.5,3.5,'E3'),(83,2,'B2'),(85,3,'A2'),(88,3,'B2'),(91,3,'A2')],
    [(72.3,3,'F#3'),(75.3,2.2,'E3'),(77.5,3,'F#3'),(80.5,2,'G#3'),(82.5,3.5,'F#3'),(86,2,'E3'),(88,2.5,'G#3'),(90.5,3.4,'F#3')],
    [(73,2,'A3'),(75,2.5,'B3'),(77.5,1.5,'C#4'),(79,3,'B3'),(82,2.5,'A3'),(84.5,2,'B3'),(86.5,3,'C#4'),(89.5,2,'B3'),(91.5,2.4,'A3')],
    [(74,2.5,'E4'),(76.5,2,'D4'),(79,2.5,'E4'),(81.5,3,'F#4'),(85,2,'E4'),(87,2.5,'D4'),(89.5,2,'F#4'),(91.5,2.3,'E4')]]
def lvl(b): return float(np.interp(b,[72,75,83,90,93.5,95],[.66,.74,.76,.82,.80,.55]))
for i,L in enumerate(vo):
    for b,d,p in L:
        g=lvl(b)-(.05 if i==3 else 0); tr=(vF,vF,aF,aF)[i]; tr.note(b*B,(d+.25)*B,p,f(g-.22,g,g-.02,g-.25),att=.9,rel=1.4,ens=2)
        (hF if i in(1,2) else tF if i==0 else aF).note(b*B,(d+.1)*B,p,f(g-.34,g-.14,g-.16,g-.36),att=1.1,rel=1.2); 
        cF.note(b*B,(d+.2)*B,P(p) if P(p)>=41 else P(p)+12,f(g-.4,g-.16,g-.2,g-.45),att=1.4,rel=1.6)
# braise : notes graves de harpe et de piano, irrégulières, dans la masse
t=72.5*B; seqn=['D3','A3','F#3','B2','E3','A2','C#4','F#3','B2','E3','G#3','D3','A3','B2','F#3']; i=0
while t<93.4*B:
    g=lvl(t/B)-.04+rng.normal(0,.04); eF.note(t,5,seqn[(i*4+i//7)%15],g,jit=.02,rel=1.2); up.note(t,4,seqn[(i*4+i//7)%15],g-.1,jit=.02,rel=1.); i+=1; t+=rng.choice([.5,1,1,1,1.5,2])
for b,g in((72,.72),(79.5,.50),(86,.56)): hit(b,0,'D2',g,.8)
n_=int(S.t(23.5*B)*SR); tt=np.arange(n_)/SR; e_=np.interp(tt/S.t(B),[0,2,8,14,20,22,23.5],[0,.7,.8,1.,1.,.9,0])*(1+.25*np.sin(2*np.pi*tt/7.1)); sb.add(S.t(72*B),np.tanh(1.2*np.sin(2*np.pi*36.708*tt+.6*np.sin(2*np.pi*.11*tt)))*e_,.10)
for b,p in((30,'E1'),(37,'B1')): n2=int(S.t(6.8*B)*SR); t2=np.arange(n2)/SR; sb.add(S.t(b*B),np.sin(2*np.pi*ktof(p)*t2)*np.sin(np.pi*t2/t2[-1])**.7,.08)
sv.note(80*B,14*B,'C#6',f(.04,.26,.36,.05),att=4,rel=3); v1.note(84*B,10*B,['A4','E5'],f(.05,.44,.52,.10),att=4,rel=2.5,ens=2)
for b,q,p,g in((94,2,'E6',.42),(95,1,'C#6',.36)): pn.note(b*B+q,9,p,g,rel=2.)
_w=sy.wind(S.body+3,300,1600,seed=82,rate=.05); _k=np.sin(np.linspace(0,np.pi/2,3*SR))[:,None]; _w[:3*SR]*=_k; _w[-3*SR:]*=_k[::-1]; wd.add(0,_w,.035)
gr=S.track('grain',None,gain=-10,hall=0); _g=sy.souffle_boucle(S.body,-48.,seed=83,f1=1500,f2=3500); _e=np.interp(np.arange(len(_g))/SR/S.t(B),[0,43,46,56,58,71,74,93,96],[1,1,2.,2.,.15,.15,1.3,1.3,1]); gr.add(0,_g*_e[:,None].astype('f4'))
if __name__=='__main__':
    render(S,hall=ir(5.2,.03,seed=88,bright=.9),target=-15.5,comp_kw=dict(thr=-20,ratio=1.4,att=.1,rel=.6),width=1.02,post=lambda x:bell_eq(x,330,-1.,.7),table=24)
