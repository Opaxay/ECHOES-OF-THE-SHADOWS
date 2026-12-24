from engine import *
import synth as sy
# La poursuite (1:28,0). la phrygien, 4/4 à 120, doubles croches (8 par seconde), 44 mesures de 2,000 s exactement.
NB=44
S=Song('11_poursuite',[(0,120)],NB*4,tail=7,seed=1111)
rng=np.random.default_rng(11)
f=lambda *a:[(i/(len(a)-1),v) for i,v in enumerate(a)]
fq=lambda p:440*2**((P(p)-69)/12)
def larg(k): return lambda x:(lambda m:m+(x-m)*k)(x.mean(1,keepdims=True))
cs=S.track('celli_spic','cspic',gain=13,pan=.2,width=.9,hall=.35,lp=9000,eq=[(175,4,.8)])
bs=S.track('basses_spic','bspic',gain=11,pan=.05,width=.6,hall=.3,lp=5000,eq=[(140,3,.8)])
as_=S.track('altos_spic','aspic',gain=7,pan=-.25,width=1.1,hall=.45,lp=9000)
vs=S.track('violons_spic','vspic',gain=3,pan=-.5,width=1.3,hall=.6,lp=9000)
pb=S.track('piano_bas','piano',gain=8,pan=0,width=.7,hall=.35,lp=4000)
tk=S.track('ticks',None,gain=-27,hall=.5)
sb=S.track('sub',None,gain=4,hall=.05)
vc=S.track('celli','celli',gain=7,pan=.4,width=1.3,hall=.5,lp=1600)
cb=S.track('basses','bass',gain=5,pan=.1,width=.6,hall=.3,lp=1200)
tb=S.track('trombones','trombone',gain=6,pan=.35,width=1.2,hall=.6,lp=3000)
hn=S.track('cors','horn',gain=0,pan=-.35,width=1.2,hall=.7,lp=3200)
va=S.track('altos','violas',gain=-1,pan=-.3,width=1.4,hall=.7,lp=4000)
vt=S.track('trem','vtrem',gain=-3,pan=-.4,width=1.5,hall=.8,lp=7000)
at=S.track('trem_a','atrem',gain=-1,pan=.35,width=1.4,hall=.7,lp=5000)
tm=S.track('timbales','timp',gain=8,pan=.05,hall=.6,lp=2500)
tr=S.track('roulement','timproll',gain=3,hall=.6,lp=1600)
bd=S.track('gc','bdrum',gain=12,hall=.6,lp=900)
gs=S.track('frottis','gongscrape',gain=2,pan=-.4,width=1.4,hall=.9,lp=9000)
cy=S.track('cymbale','cymscrape',gain=0,pan=.4,width=1.4,hall=.9,lp=11000)
ec=S.track('crin',None,gain=-10,hall=.35)
_n=int(.07*SR); _t=np.arange(_n)/SR; _bp=ss.butter(2,[4200,13000],'bp',fs=SR,output='sos')
def crin(): return (ss.sosfilt(_bp,rng.standard_normal((_n,2)),axis=0)*(np.exp(-_t/.010)*np.clip(_t/.0008,0,1))[:,None]).astype('f4')
for q in(vt,at,va): q.fx=larg(1.4)
PAT=[[0,0,0,5,0,0,3,0,0,1,0,0,3,0,5,3],[0,0,0,7,0,0,5,0,0,3,0,0,1,0,3,0],[12,0,0,10,0,0,8,0,7,0,0,5,0,3,0,1],[0,1,0,0,3,0,0,0,5,0,0,8,0,7,5,3]]   # jamais « fondamentale x2 - quinte - fondamentale x2 - seconde », figure de la référence
ACC=[.16,-.04,.08,.10,-.05,.04,.10,.0,.13,-.04,.08,-.03,.09,-.04,.05,.02]
#   racine de chaque mesure en demi-tons au-dessus de la ; None = pas d'ostinato
ROOT=[None,None]+[0]*6+[0,0]+[0]*5+[-4,-4,-2,-2,3,3,1]+[0]*5+[0,-4,1]+[5,5,-4,-2,0]+[0]*4+[-4,1,-2,0,0]
assert len(ROOT)==NB,len(ROOT)
PSEQ=[0,0]+[0,1,0,3,0,1]+[2,3]+[0,1,2,0,1]+[3,0,1,3,2,0,1]+[0,3,2,0,1]+[0,1,3]+[2,0,3,1,2]+[0,1,0,3]+[0,3,1,2,0]
LV=[(2,.70),(3,.80),(8,.80),(10,.78),(11,.83),(15,.83),(16,.80),(22,.83),(23,.84),(28,.83),(31,.81),(35,.85),(39,.86),(40,.80),(44,.78)]
for b in range(NB):
    r=ROOT[b]
    if r is None: continue
    for i,st in enumerate(PAT[PSEQ[b]]):
        t=b*4+i/4; g=float(np.interp(b+i/16,*zip(*LV)))+ACC[i]*.45+(.085 if st else -.02)+rng.normal(0,.02); p=45+r+st; g=min(g,.99)
        cs.note(t,.24,p,g,jit=.004); as_.note(t,.22,p+12,g-.08,jit=.004)
        if st or i%4==0: bs.note(t,.3,p-12 if p-12>=28 else p,g-.02,jit=.003); pb.note(t,.22,p,g-.16,jit=.003,rel=.12)
        if (b>=10 and st==0 and i%2==0) or (b>=22 and i%2==0): vs.note(t,.2,p+24 if p+24<=84 else p+12,g-.16,jit=.005)
        ec.add(S.t(t)+rng.normal(0,.002),crin(),10**(-26*(1-g)/20)*(1.+.2*rng.normal())); tk.add(S.t(t),sy.tick(1700+rng.uniform(-250,250),rng),10**(-34*(1-g)/20),.5*np.sin(i*1.7))
# --- grave continu (55 Hz) par marées, comme une présence qui se rapproche
def maree(b0,b1,g,p='A1'):
    d=S.t(b1*4)-S.t(b0*4); n=int(d*SR); t=np.arange(n)/SR; e=np.interp(t/d,[0,.06,.5,.92,1],[0,.85,1,.9,0]); x=np.tanh(1.7*np.sin(2*np.pi*fq(p)*t+.8*np.sin(2*np.pi*.31*t)))*(1+.18*np.sin(2*np.pi*4*t)); sb.add(S.t(b0*4),(x*e).astype('f4'),g)
for a in((2.3,8,.30),(10.4,15.4,.34),(22.5,27.6,.36),(28.6,30.4,.24),(35,39.2,.36)): maree(*a)
maree(15.6,22.4,.07,'F1'); maree(30.6,35,.08,'D2'); maree(39.4,43.6,.10,'F1')
# --- lignes tenues : appels brefs, demi-tons
def lig(L,tr,off=0,oc=0,**k):
    for b,d,p,g in L: tr.note(b*4,d*4,P(p)+oc,f(g-.18,g-.02,g,g-.12),att=.12,rel=.5,**k)
A=[(3.5,1.5,'E4',.66),(5,.5,'F4',.66),(5.5,2.2,'C4',.64)]; C=[(10.5,2.,'Bb4',.76),(12.5,.75,'A4',.74),(13.25,1.75,'F4',.76)]
D=[(16,1.5,'C5',.76),(17.5,.5,'A4',.74),(18,2,'D5',.80),(20,1,'G4',.78),(21,1.5,'Bb4',.82)]
F_=[(23,2.5,'E5',.84),(25.5,.5,'C5',.80),(26,1.6,'F5',.86),(28,1,'E5',.82),(29,1.4,'Bb4',.82)]
G=[(31,1.5,'F5',.84),(32.5,.5,'D5',.82),(33,1,'A5',.88),(34,1,'G5',.86)]; H=[(35,1.5,'E5',.90),(36.5,.5,'Bb5',.90),(37,2.1,'A5',.92)]; K=[(39.5,1,'C5',.84),(40.5,1,'F5',.86),(41.5,.75,'D5',.82),(42.25,1.4,'E5',.80)]
for L in(A,C,D): lig(L,va,ens=2); lig(L,at)
for L in(C,D): lig(L,hn,oc=-12)
for L in(F_,G,H,K): lig(L,vt); lig(L,va,oc=-12,ens=2); lig(L,hn,oc=-12,ens=2); lig(L,at,oc=-12)
# basse chantante quand la marée se retire
for b,d,p,g in((8,1,'A2',.72),(9,.75,'C3',.74),(9.75,.65,'Bb2',.76),(15.5,1.4,'F2',.82),(17,1.,'E3',.80),(18,1.4,'G2',.82),(19.5,.5,'D3',.8),(20,1.5,'C3',.84),(21.5,.9,'Bb2',.86),(30.5,1.4,'D3',.84),(32,1,'F3',.82),(33,.95,'F2',.86),(34,.95,'G2',.88),(39.4,1.5,'F2',.88),(41,.9,'Bb2',.86),(42,1.6,'E2',.84)):
    e=f(g-.2,g,g-.06); vc.note(b*4,d*4,p,e,att=.08,rel=.35,ens=2); cb.note(b*4,d*4,P(p)-12 if P(p)>=42 else P(p),e,att=.08,rel=.35); tb.note(b*4,d*4,p,[(q,z-.08) for q,z in e],att=.07,rel=.3)
# --- charnières : coups espacés, roulements avant les retours
for b,g in((2.3,.80),(10.4,.86),(15.5,.74),(22.5,.90),(28.5,.72),(30.5,.80),(35,.94),(39.4,.86)): t=S.t(b*4); bd.play(t,3,60,g,rel=1.2); tm.play(t+.003,2.5,P('A2'),g-.04,rel=.8); sb.add(t,sy.heart(1.,120,55,.5,1.4),.35*g)
def roul(b0,b1,g0,g1):
    n=int((b1-b0)*20)
    for i in range(n): t=S.t((b0+(b1-b0)*i/n)*4); tr.play(t,.16,P('A2'),g0+(g1-g0)*(i/n)**1.4,rel=.12,jit=0)
roul(9.4,10.35,.25,.80); roul(21.4,22.45,.30,.86); roul(34,34.95,.35,.90); roul(42.6,43.9,.6,.2)
# --- entrée : quelque chose gratte la pierre, puis la vague grave arrive
gs.play(S.t(.2),4,60,.62,rel=1.5); cy.play(S.t(.6),3,60,.60,rel=1.); cy.play(S.t(4.6),2.5,60,.66,rel=1.); gs.play(S.t(22*4),3.,60,.55,rel=1.2); cy.play(S.t(34*4),3.,60,.6,rel=1.)
cb.note(0,9.5,'A1',f(.55,.60,.74),att=.8,rel=.4); vc.note(4,5.5,['A2','E3'],f(.1,.40,.74),att=1.2,rel=.4,ens=2); at.note(4,5.4,['A4','Bb4'],f(.05,.45,.72),att=1.5,rel=.3)
for i in range(8): cs.note(8+i/4,.24,45,.30+.05*i,jit=.004); as_.note(8+i/4,.22,57,.24+.05*i,jit=.004)
if __name__=='__main__':
    render(S,hall=ir(3.2,.015,seed=111,bright=1.1),target=-14.5,comp_kw=dict(thr=-13,ratio=1.6,att=.03,rel=.25),width=1.1,table=8)
    # seconde boucle sans l'entrée de 4 s : mesures 3 à 44 (84,000 s), queue repliée sur le début
    W=M+'wav/'; y,_=sf.read(W+'11_poursuite.wav'); a,b=int(4*SR),int(88*SR); s_=y[a:b].copy(); q=y[b:]; r_=int(.005*SR); s_[:r_]*=np.linspace(0,1,r_)[:,None]; s_[:len(q)]+=q; print('crête sans entrée',20*np.log10(np.abs(ss.resample_poly(s_[:SR*5],4,1,axis=0)).max())); sf.write(W+'11_poursuite_sans_entree_boucle.wav',s_,SR,subtype='PCM_24')
