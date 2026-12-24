from engine import *
import synth as sy
# Le lavoir (2:11,5). do# phrygien, coup grave toutes les 3,2877 s (4/4 à 73), 40 mesures. Lignes intérieures sans mesure apparente.
NB=40
S=Song('9_lavoir',[(0,73)],NB*4,tail=9,seed=909)
rng=np.random.default_rng(9)
f=lambda *a:[(i/(len(a)-1),v) for i,v in enumerate(a)]
fq=lambda p:440*2**((P(p)-69)/12)
def larg(k): return lambda x:(lambda m:m+(x-m)*k)(x.mean(1,keepdims=True))
sb=S.track('sub',None,gain=-3,hall=.12)
bd=S.track('coups','bdrum',gain=11,hall=.7,lp=700)
tm=S.track('timbale','timp',gain=9,hall=.7,lp=1800)
pb=S.track('piano_bas','piano',gain=7,pan=.05,width=.8,hall=.8,lp=900)
gg=S.track('gong','gong',gain=-9,pan=.1,width=1.2,hall=.9,lp=1500)
cl=S.track('claquement',None,gain=-20,hall=1.2)
cb=S.track('basses','bass',gain=8,pan=0,width=.8,hall=.4,lp=700)
vc=S.track('celli','celli',gain=5,pan=.5,width=1.6,hall=.6,lp=800,eq=[(360,-6,.8)])
va=S.track('altos','violas',gain=-1,pan=-.45,width=1.4,hall=.8,lp=1500,eq=[(400,-4,.8),(700,-4,.8)])
bv=S.track('archet_vib','bowvib',gain=-5,pan=.45,width=1.3,hall=1.1,dry=.5,lp=3000)
wn=S.track('verre','wine',gain=-3,pan=-.4,width=1.4,hall=1.2,dry=.5,lp=6000)
cn=S.track('clarinette','clarinet',gain=2,pan=-.25,hall=1.1,dry=.6,lp=2600)
hm=S.track('cor_sourdine','hornmute',gain=1,pan=.3,hall=1.1,dry=.6,lp=2200)
sv=S.track('harmonique','violinsolo',gain=2,pan=-.3,width=1.3,hall=1.2,dry=.5,lp=5000)
fl=S.track('flute','flute',gain=0,pan=.2,width=1.2,hall=1.2,dry=.5,lp=2800)
v1=S.track('violons','violins',gain=-3,pan=-.5,width=1.5,hall=1.,lp=2600)
oo=S.track('choeur','ooh',gain=1,width=1.7,hall=1.2,dry=.4,lp=1900)
vt=S.track('frisson','vtrem',gain=-3,pan=.4,width=1.5,hall=1.1,dry=.5,lp=3300)
gs=S.track('frottis','gongscrape',gain=5,pan=-.5,width=1.4,hall=1.,lp=9000)
cs=S.track('frottis_cym','cymscrape',gain=2,pan=.5,width=1.4,hall=1.,lp=11000)
dr=S.track('gouttes',None,gain=-12,hall=1.6)
gr=S.track('grain',None,gain=-6,hall=0)
for q in(va,v1,bv,wn,oo,vt): q.fx=larg(1.5)
# --- le coup : une masse d'eau qui tombe. Rebond irrégulier (jamais le double battement régulier de la référence)
VEL=[.74,.86,.92,.84,.88,.92,.86,.80,.92,.86,.88,.84,.92,.88,.84,.90,.86,.92,.84,.88,.92,.86,.90,.94,.88,.92,.86,.90,.94,.88,.92,.86,.88,.90,.84,.78,.70]
REB={1:2.5,3:3.25,4:1.75,6:2.75,9:3.5,10:2.5,12:1.5,14:3.25,17:2.5,19:3.5,20:1.75,22:2.75,25:3.25,26:2.25,29:3.5,31:2.5,33:1.75,35:3.0}
def coup(b,g,p='C#2'):
    t=S.t(b); a=10**(-34*(1-g)/20); sb.add(t,sy.heart(1.,132,fq(p),.62,1.4),a*.8); sb.add(t,sy.heart(1.,60,fq(p)/2,.55,1.),a*.62); bd.play(t,2.8,60,g-.06,rel=1.); tm.play(t+.003,2.8,P(p)+12 if P(p)<40 else P(p),g-.02,rel=1.); pb.note(b,5,[P(p),P(p)+7],g-.16,strum=0,jit=0,rel=1.2)
for i,g in enumerate(VEL):
    coup(i*4+.02,g)
    if g>.85: gg.play(S.t(i*4),3.5,60,g-.24,rel=1.5)
    n=int(.05*SR); c=ss.lfilter(*ss.butter(2,[1800,7000],'bp',fs=SR),rng.standard_normal(n))*np.exp(-np.arange(n)/SR/.004); cl.add(S.t(i*4+.02),c,10**(-34*(1-g)/20)*1.2,rng.uniform(-.3,.3))
    if i in REB: t=S.t(i*4+REB[i]); a=10**(-34*(.36)/20); sb.add(t,sy.heart(1.,88,fq('C#2')*.98,.4,1.),a*1.2); tm.play(t,2,P('C#3'),.60,rel=.8); bd.play(t,2,60,.66,rel=.8)
# --- bourdon : do#, sol#, et ré (seconde mineure) qui va et vient
for b,d,g in((0,11,.70),(10.7,10.5,.70),(21,10.4,.72),(31,8.6,.70)):
    e=f(g-.22,g,g,g-.16) if b else f(.40,g,g,g-.16)
    cb.note(b*4,d*4,'G#1' if P('G#1')>=30 else 'G#2',[(q,z-.14) for q,z in e],att=1.6,rel=1.8); cb.note(b*4,d*4,'C#2',e,att=1.6,rel=1.8); vc.note(b*4,d*4,'G#2',e,att=1.8,rel=2.,ens=2)
for b,d,p,g in((0,5,'F#2',.62),(6,5,'C#3',.60),(12,5,'F#2',.64),(18.5,4.5,'B2',.60),(24,5,'F#2',.64),(30,5,'C#3',.62),(35.5,3.8,'F#2',.52)): vc.note(b*4,d*4,p,f(g-.25,g,g-.03,g-.25),att=2.,rel=2.2,ens=2)
for b,d,p,g in((2,4,'D3',.52),(9,3.5,'D3',.54),(15.5,4,'E3',.52),(21.5,4,'D3',.56),(28.5,4.5,'D3',.56),(34.5,3.5,'E3',.46)): va.note(b*4,d*4,p,f(g-.28,g,g-.02,g-.28),att=2.2,rel=2.5,ens=2)
for b,d,p,g in((.3,6,'G#3',.52),(5.7,5,'A3',.50),(11,5,'G#3',.52),(17,4.5,'F#3',.5),(23,6,'G#3',.5),(30,4,'A3',.52),(34,4.5,'G#3',.46)): bv.note(b*4,d*4,p,f(.1,g,g-.03,.12),att=2.,rel=2.5)
# --- voix lointaines (clarinette, cor bouché, alto) : soupirs
def soupir(tr,L,dy,**k):
    for b,d,p in L: tr.note(b*4,d*4,p,f(dy-.16,dy,dy-.14),att=.35,rel=1.2,**k)
soupir(cn,[(4.6,.9,'E4'),(5.5,1.6,'D4')],.50); soupir(hm,[(7.7,.8,'A3'),(8.5,1.4,'B3')],.50)
soupir(cn,[(10.2,1.2,'F4'),(11.4,.5,'E4'),(11.9,1.6,'C#4')],.54); soupir(hm,[(13.3,1.8,'D4')],.52)
soupir(va,[(14.2,.8,'G#4'),(15,1.3,'F4'),(16.3,.6,'E4'),(16.9,1.7,'D4')],.60,ens=2); soupir(oo,[(14.2,2,'C#5'),(16.3,2.2,'B4')],.50)
soupir(cn,[(19.2,.6,'C#4'),(19.8,1.5,'G4')],.52); soupir(hm,[(21.3,1.2,'F#3'),(22.5,1.4,'E3')],.50)
soupir(v1,[(25.3,1.4,'E4'),(26.7,1.,'A4'),(27.7,1.8,'G#4')],.60,ens=2); soupir(va,[(25.3,2.4,'C#4'),(27.7,2.,'D4')],.60,ens=2); soupir(oo,[(26.5,3,'E5')],.46)
soupir(cn,[(29.4,.7,'B4'),(30.1,.6,'A4'),(30.7,1.6,'F4')],.52); soupir(va,[(32,1.4,'E4'),(33.4,1.8,'D4')],.54,ens=2); soupir(hm,[(35,2,'C#4')],.44)
# --- lueurs aiguës
def lueur(L,dy,ens=2):
    for b,d,p in L: sv.note(b*4,d*4,p,f(dy-.30,dy,dy-.10,dy-.35),att=.8,rel=2.,ens=ens); wn.note(b*4,d*4,p if P(p)<=90 else P(p)-12,f(dy-.35,dy-.05,dy-.3),att=1.,rel=2.)
lueur([(2.2,2.,'G#5'),(5.8,1.4,'F#5')],.44); lueur([(9.6,2.6,'D5'),(12.7,1.5,'G#5')],.54); lueur([(14.6,1.,'A5'),(15.6,2.4,'C#6')],.62)
lueur([(17.4,1.2,'E5'),(18.6,.8,'G#5'),(19.4,2.4,'D5')],.60); lueur([(28.2,1.2,'E5'),(29.4,1.4,'C#5')],.52)
for b,d,p,g in((22.2,.9,'G#5',.60),(23.1,1.6,'D6',.68),(24.7,.55,'C#6',.68),(25.25,1.8,'F6',.70)): lueur([(b,d,p)],g); fl.note(b*4,d*4,p,f(g-.2,g-.04,g-.24),att=.35,rel=1.2)
for b,d,p,g in((31,1.7,'A5',.54),(32.7,.8,'B5',.54),(33.5,2.6,'G#5',.50)): lueur([(b,d,p)],g); fl.note(b*4,d*4,p,f(g-.2,g-.06,g-.26),att=.35,rel=1.2)
vt.note(14*4,5*4,['C#5','G#5'],f(.05,.40,.38,.05),att=2.5,rel=2.5); vt.note(25*4,5*4,['D5','A5'],f(.05,.42,.4,.05),att=2.5,rel=2.5)
# --- frottements : linge, métal, pierre (mes. 6-9, rappel 13 et 19)
for b,g in((6.2,.60),(7.6,.66)): gs.play(S.t(b*4),4.5,60,g,rel=2.)
for b,g in((6.9,.60),(8.1,.66),(13.2,.50),(18.7,.50),(27.4,.46)): cs.play(S.t(b*4),3.,60,g,rel=1.5)
wh=sy.wind(S.t(4*4),2200,9000,seed=91,rate=.35); wh*=(np.sin(np.pi*np.linspace(0,1,len(wh)))**1.5)[:,None]; gr.add(S.t(5.6*4),wh,.11)
for b,fz,g in((3.3,1450,.5),(3.42,1900,.35),(12.6,1300,.5),(17.8,1700,.45),(18.05,1250,.35),(28.9,1500,.45),(36.6,1350,.5),(37.9,1650,.4),(38.05,1200,.3)): dr.add(S.t(b*4),sy.drop(fz,1.,rng),g,rng.uniform(-.7,.7))
_g=sy.souffle_boucle(S.body,-52.,seed=93,f1=1500,f2=3500); gr.add(0,_g)
if __name__=='__main__':
    render(S,hall=ir(5.6,.035,seed=99,bright=.85),target=-15.5,comp_kw=dict(thr=-18,ratio=1.5,att=.05,rel=.5),width=1.55,post=lambda x:bell_eq(x,380,-3.5,.7),table=16)
