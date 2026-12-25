from engine import *
import synth as sy
# valse, fa majeur ; un souvenir entendu à travers un mur ; le mur s'ouvre, puis se referme
NB=30
S=Song('5_echo_du_passe',[(0,90),(44,92),(56,88),(66,92),(72,88),(78,80),(83,62),(87,48),(90,44)],NB*3,tail=6,seed=55,rub=.0)
# rubato de valse : 2e temps légèrement anticipé
rng=np.random.default_rng(5)
bx=S.track('boite',None,gain=-15,hall=.7,room=.5)
up=S.track('piano_droit','upright',gain=5.5,pan=-.25,width=1.1,hall=.7,room=.4,lp=4500,eq=[(400,1.5,.8)])
vs=S.track('violonsolo','violinsolo',gain=1,pan=-.15,hall=.9,lp=6000,eq=[(2800,-2,1)])
v1=S.track('violons','violins',gain=-1,pan=-.4,width=1.5,hall=.8,lp=6000)
va=S.track('altos','violas',gain=-2,pan=.25,width=1.4,hall=.8,lp=5000)
vc=S.track('celli','celli',gain=-1,pan=.4,width=1.3,hall=.7,lp=4000)
cs=S.track('cellosolo','cellosolo',gain=0,pan=.25,hall=.8,lp=4800)
cb=S.track('basse','bpizz',gain=4,pan=.15,width=.8,hall=.6,lp=1500)
hp=S.track('harpe','harp',gain=2,pan=.45,width=1.2,hall=.8,lp=7000)
ch=S.track('choeur','ooh',gain=-8,width=1.5,hall=1.1,dry=.4,lp=2400)
gr=S.track('mecanisme',None,gain=-47,hall=.4,room=.5)
f=lambda *a:[(i/(len(a)-1),v) for i,v in enumerate(a)]
def box(b,p,v,pan=.12):
    m=P(p); t=S.t(b)+rng.normal(0,.007); bx.add(max(0.002,t),sy.mbox(440*2**((m-69)/12)*2**(rng.normal(0,2.5)/1200),10**(-26*(1-v)/20),rng),1,pan+rng.uniform(-.08,.08)); bx.ev.append((t,1.5,m,v))
# ---- mélodie : LE THÈME (1-5-4-2-3-7) en majeur et à trois temps
A=[(0,2,'F5',.72),(2,1,'C6',.78),(3,2,'Bb5',.74),(5,1,'G5',.66),(6,2,'A5',.72),(8,1,'E5',.64),(9,3,'E5',.0),
   (12,2,'A5',.72),(14,1,'E6',.80),(15,2,'D6',.76),(17,1,'Bb5',.68),(18,2,'C6',.72),(20,1,'G5',.64),(21,3,'G5',0)]
A2=[(0,1.5,'F5',.74),(1.5,.5,'G5',.58),(2,1,'C6',.80),(3,1.5,'Bb5',.76),(4.5,.5,'A5',.58),(5,1,'G5',.68),(6,1,'A5',.74),(7,.5,'G5',.56),(7.5,.5,'F5',.56),(8,1,'E5',.66),(10,1,'C#5',.46),(11,1,'E5',.48),
    (12,2,'A5',.74),(14,1,'E6',.84),(15,2,'Db6',.80),(17,1,'Bb5',.70),(18,1,'C6',.72),(19,1,'A5',.66),(20,1,'F5',.62),(21,2,'G5',.66),(23,1,'E5',.60)]
# accords (basse, [2e et 3e temps])
X=[('F2',['A3','C4','F4']),('Bb2',['Bb3','D4','G4']),('A2',['A3','C4','F4']),('C#3',['A3','E4','G4']),('D3',['A3','C4','F4']),('G2',['Bb3','D4','F4']),('C3',['A3','C4','F4']),('C2',['Bb3','C4','E4'])]
Y=X[:5]+[('Bb1',['Bb3','Db4','G4']),('C2',['A3','C4','F4']),('C2',['Bb3','C4','E4'])]
Z=[('D2',['A3','D4','F4']),('E2',['G3','C4','E4']),('F2',['A3','C4','F4']),('A2',['A3','C4','Eb4']),('Bb1',['A3','C4','F4']),('G1',['Bb3','D4','F4']),('A1',['A3','D4','E4']),('A1',['A3','C#4','G4'])]
def waltz(bar,c,g=.5,t2=True):
    b=bar*3; bs,ch3=c; up.note(b,2.7,bs,g+.06,jit=.014,rel=.7)
    if P(bs)>=36: up.note(b,2.6,P(bs)+12,g-.16,jit=.014,rel=.7)
    up.note(b+.97,.75,ch3,g-.13+rng.normal(0,.02),strum=.012,jit=.010,rel=.35)
    if t2: up.note(b+2.0,.70,ch3[:2] if rng.random()<.3 else ch3,g-.18+rng.normal(0,.02),strum=.012,jit=.010,rel=.30)
def boxbar(bar,c,v=.42,full=True):
    ns=c[1]; b=bar*3
    for i,(o,k) in enumerate([(1,1),(1.5,2),(2,1)] if full else [(1,1),(2,2)]): box(b+o,P(ns[k])+(12 if P(ns[k])<64 else 0),v-.04*i,.35)
# la boîte s'est tue sur la sensible : l'entrée de la boucle reste sur la dominante, la tonique n'arrive pas
waltz(0,('C2',X[7][1]),.44); waltz(1,('C3',X[7][1]),.42)
for i in range(8):
    waltz(2+i,X[i],.50); boxbar(2+i,X[i],.40,i%2==1)
for b,d,p,v in A: 
    if v: box(6+b,p,v)
for i in range(8): waltz(10+i,Y[i],.52+.01*i); boxbar(10+i,Y[i],.44)
for b,d,p,v in A2: box(30+b,p,v)
for b,d,p,v in A2: 
    if d>=1 and v>.7: box(30+b,P(p)+12,v-.26,-.1)
# les cordes affleurent derrière le mur dès la 2e phrase
for i,(a,m) in enumerate([('F3','C4'),('G3','D4'),('F3','C4'),('G3','E4'),('F3','C4'),('F3','Db4'),('F3','C4'),('E3','Bb3')]):
    g=.30+.035*i; vc.note((10+i)*3,3.2,a,f(g-.05,g,g),att=.3,rel=.6,ens=2); va.note((10+i)*3,3.2,m,f(g-.05,g,g),att=.3,rel=.6,ens=2)
# ---- le mur s'ouvre : le thème d'aujourd'hui (ré mineur) sous celui d'hier
b0=18*3
TH=[(0,2,'D5',.62),(2,1,'A5',.74),(3,2,'G5',.72),(5,1,'E5',.64),(6,2,'F5',.68),(8,1,'C5',.62),(9,3,'C5',f(.60,.72,.62)),
    (12,2,'F5',.72),(14,1,'C6',.84),(15,2,'Bb5',.80),(17,1,'G5',.72),(18,2,'A5',.74),(20,1,'E5',.66),(21,3.1,'E5',f(.64,.66,.22))]
TL=[x for x in TH if not(x[2] in('C5',) and x[0]==8) and not(x[0]==20)]; TL=[(8,4,'C5',f(.62,.74,.62)) if x[0]==9 else ((20,4.1,'E5',f(.66,.68,.2)) if x[0]==21 else x) for x in TL]
vs.legato([(b,d,p,(dy if not np.isscalar(dy) else f(dy-.05,dy+.05,dy-.02))) for b,d,p,dy in TL],b0,vib=0,ov=.09,port=.45,rel=.9)
for b,d,p,dy in TL[4 if len(TL)>8 else 0:]:
    if b>=12: v1.note(b0+b,d+.12,p,(f(dy-.05,dy+.07,dy-.02) if np.isscalar(dy) else dy),att=.09,rel=.35,ens=3)
for i,(bs,c3) in enumerate(Z):
    g=[.50,.54,.58,.62,.68,.66,.58,.46][i]; b=b0+i*3
    vc.note(b,3.15,[P(bs)+12 if P(bs)<38 else P(bs),c3[0]],f(g-.05,g,g-.03),att=.12,rel=.5,ens=2); va.note(b,3.15,c3[1:],f(g-.05,g,g-.03),att=.14,rel=.55,ens=2)
    cb.note(b,2.2,P(bs) if P(bs)>=28 else P(bs)+12,g,rel=.5); waltz(18+i,Z[i],.50 if i<7 else .4)
    for k,q in enumerate([0,1,2,3,2,1]): 
        n=[P(c3[0])-12 if P(c3[0])>57 else P(c3[0]),P(c3[1]),P(c3[2]),P(c3[1])+12][q]; hp.note(b+k*.5,1.3,n,g-.06+(.06 if k==0 else 0)+hp.rng.normal(0,.02),rel=.8)
    if 3<=i<=6: ch.note(b,3.2,[P(c3[2]),P(c3[1])+12],f(g-.1,g+.05,g),att=.4,rel=.9)
cs.legato([(0,3,'F4',f(.5,.6,.55)),(3,2,'E4',.55),(5,1,'G4',.56),(6,3,'A4',f(.55,.64,.58)),(9,2,'G4',.56),(11,1,'F4',.58),(12,2,'Bb3',.62),(14,1,'F4',.62),(15,3,'G4',f(.6,.68,.6)),(18,3,'D4',.56),(21,3,'C#4',f(.52,.5,.2))],b0,vib=16)
for b,p,v in [(0,'F5',.50),(2,'C6',.52),(9,'F5',.46),(9.5,'A5',.44),(10,'C6',.48),(11,'Eb6',.50),(12,'A5',.52),(14,'E6',.56),(15,'D6',.52),(17,'F6',.50),(21.5,'A5',.44),(22,'C#6',.46),(23,'G5',.42)]: box(b0+b,p,v+.06)
# ---- il se referme ; la boîte se dévide, s'arrête sur la sensible
b1=26*3
for b,p,v in [(0,'F5',.70),(2,'C6',.74),(3,'Bb5',.70),(5,'G5',.62),(6,'A5',.66),(8,'E5',.58),(10.0,'E5',.44)]: box(b1+b,p,v)
boxbar(26,X[0],.40,False); boxbar(27,X[1],.36,False); box(b1+7,'C5',.34,.35)
waltz(26,X[0],.40); waltz(27,X[1],.36,False); up.note(b1+6,5,['A2','C4','F4'],.30,strum=.05,rel=1.5)
# mécanisme : petits rouages
t=.1
while t<S.t(b1+10): gr.add(t,sy.tick(rng.uniform(2600,3600),rng),rng.uniform(.5,1),.1); t+=S.t(0.25)-S.t(0)+rng.normal(0,.004)
def bus(x):
    from scipy.ndimage import map_coordinates
    n=len(x); t=np.arange(n)/SR; w=np.interp(t,[S.t(b) for b in (0,6,30,50,56,64,72,77,81,90)],[.02,.05,.10,.22,.62,1.,.92,.30,.06,.02])
    lo=ss.sosfiltfilt(ss.butter(2,1150,'lp',fs=SR,output='sos'),x,axis=0); lo=bell_eq(lo,520,3.,1.); m=lo.mean(1,keepdims=True); lo=m+(lo-m)*.55; lo*=10**(2.2/20)
    k=.5-.5*np.cos(np.pi*np.clip(w,0,1)); y=lo*(1-k)[:,None]+x*k[:,None]
    d=(1-.7*k)*(.0011*np.sin(2*np.pi*.55*t+1)+.00009*np.sin(2*np.pi*5.1*t)+.0007*np.sin(2*np.pi*.23*t))*SR+140; j=np.arange(n)-d; i=np.clip(np.floor(j).astype(int),1,n-3); fr=(j-np.floor(j))[:,None]
    y0,y1,y2,y3=y[i-1],y[i],y[i+1],y[i+2]; c1=.5*(y2-y0);c2=y0-2.5*y1+2*y2-.5*y3;c3=.5*(y3-y0)+1.5*(y1-y2); return (((c3*fr+c2)*fr+c1)*fr+y1).astype('f4')
room=ir(.9,.006,seed=41,bright=.7,early=1.8,er_span=.05,build=.004)
render(S,hall=ir(4.0,.03,seed=19,bright=.9),room=room,bus=bus,target=-16,table=6,comp_kw=dict(thr=-25,ratio=1.8,att=.08,rel=.5),width=.85,post=lambda x:shelf(bell_eq(x,300,-1,.7),7000,1))
