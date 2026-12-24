from engine import *
import synth as sy
S=Song('1_le_puits',[(0,54),(16,54),(36,58),(40,54),(52,50),(56,48)],54,tail=7,seed=11,rub=.05)
rng=np.random.default_rng(4)
cs=S.track('cellosolo','cellosolo',gain=5,pan=-.06,hall=.85,room=.35,lp=5200,eq=[(300,-1.5,.8),(2200,1,1)])
far=S.track('echopuits','cellosolo',gain=1,pan=.45,hall=1.2,room=.8,dry=.12,hp=250,lp=2200)
bv=S.track('vibarchet','bowvib',gain=-7,pan=.5,width=1.5,hall=1.1,dry=.4)
pn=S.track('pianoloin','piano',gain=4,pan=-.4,hall=1.2,room=.3,dry=.25,lp=3200)
cb=S.track('basse','bass',gain=0,pan=.1,width=.8,hall=.5,lp=900)
vc=S.track('celli','celli',gain=-1,pan=.35,width=1.4,hall=.9,lp=3500)
va=S.track('altos','violas',gain=-1,pan=.2,width=1.5,hall=1.,lp=4000)
v1=S.track('violons','violins',gain=-2,pan=-.35,width=1.6,hall=1.2,dry=.6,lp=6000)
ch=S.track('choeur','ooh',gain=-6,width=1.6,hall=1.3,dry=.3,lp=1800)
bl=S.track('cloche','tubbell',gain=1.5,pan=-.15,width=1.2,hall=1.1,room=.3,dry=.45,lp=3000)
gg=S.track('gong','gong',gain=-5,hall=1.,dry=.4,lp=900)
dr=S.track('gouttes',None,gain=-9,hall=.75,room=1.0,dry=.7)
wn=S.track('air',None,gain=-31,hall=.4)
# souffle du puits
w=sy.wind(S.body+3,110,620,8); w*=np.clip(np.arange(len(w))/SR/3,0,1)[:,None]*np.clip((len(w)/SR-np.arange(len(w))/SR)/5,0,1)[:,None]; wn.add(0,w)
# gouttes : deux fuites régulières (périodes incommensurables) + hasard
def dd(t,m,a,pan): 
    if t<S.body-.2: dr.add(t,sy.drop(440*2**((m-69)/12),a,rng,big=rng.random()<.25),1,pan)
t=2.6
while t<S.body: dd(t+rng.normal(0,.03),P('A5')+rng.choice([0,0,0,5]),.55*rng.uniform(.6,1),-.55); t+=3.74
t=5.1
while t<S.body: dd(t+rng.normal(0,.05),P('E6')+rng.choice([0,0,-2,1]),.34*rng.uniform(.5,1),.6); t+=5.33
for _ in range(9): dd(rng.uniform(4,S.body-3),P(rng.choice(['D6','A6','F6','C6'])),.2*rng.uniform(.5,1),rng.uniform(-.8,.8))
for q in(.0,.16): dd(S.t(7.6)+q,P('D6')+q*20,.3,.2)
# la cloche donne LA note que la mélodie cherchera sans jamais la trouver : ré
bl.note(0,12,'D4',.66,cents=-1200,jit=0,rel=3); bl.note(0,12,'D4',.50,jit=0,rel=3); gg.note(0,12,60,.30,jit=0,rel=3)
# bourdon
cb.note(3,13.5,'D2',[(0,.05),(.4,.46),(.8,.42),(1,.30)],att=2.5,rel=2.); cb.note(16,12.3,'D2',[(0,.30),(.4,.50),(1,.46)],att=.8,rel=1.)
# 1er appel : deux notes. 2e : quatre. 3e : la phrase.
sw=lambda a,b,c:[(0,a),(.35,b),(1,c)]
cs.legato([(0,1.6,'D3',sw(.40,.58,.52)),(1.6,4.2,'A3',[(0,.50),(.3,.68),(.7,.48),(1,.22)])],6,vib=15)
cs.legato([(0,1.5,'D3',sw(.44,.58,.54)),(1.5,1.5,'A3',sw(.54,.70,.60)),(3,1.1,'G3',.56),(4.1,3.4,'E3',[(0,.50),(.3,.60),(.7,.42),(1,.18)])],14,vib=15)
# échos tombés d'en haut
bv.note(10.2,3.5,'D5',.42,rel=2); bv.note(11.6,4,'A5',.46,rel=2.5)
pn.note(19.7,3,'A5',.44); pn.note(20.7,2,'G5',.38); pn.note(21.6,4,'E5',.36)
far.legato([(10.0,1.4,'D4',.45),(11.4,2.4,'A4',[(0,.5),(1,.2)])],0,vib=12)
# phrase entière
cs.legato([(0,1.5,'D3',sw(.50,.64,.60)),(1.5,1.5,'A3',sw(.62,.78,.68)),(3,1,'G3',.62),(4,1.5,'E3',sw(.58,.68,.60)),(5.5,.5,'F3',.58),(6,2,'C3',[(0,.56),(.4,.64),(1,.46)]),
           (8,1.5,'F3',sw(.58,.72,.66)),(9.5,1.5,'C4',sw(.70,.88,.78)),(11,1,'Bb3',.72),(12,1.5,'G3',sw(.66,.76,.68)),(13.5,.5,'A3',.66),(14,2.6,'E3',[(0,.62),(.4,.70),(1,.34)])],24,vib=18)
# harmonie qui s'ouvre (la lumière là-haut)
f=lambda *a:[(i/(len(a)-1),v) for i,v in enumerate(a)]
vc.note(24,4.2,['D3'],f(.06,.30,.34),att=1.6,rel=.8,ens=2); va.note(24,4.2,['F3','A3'],f(.05,.28,.34),att=1.8,rel=.9,ens=2)
cb.note(28,4.2,'C2',f(.40,.48,.46),att=.4,rel=.7); vc.note(28,4.2,'G3',f(.32,.38,.36),att=.5,rel=.8,ens=2); va.note(28,2.2,['C4','E4'],f(.32,.38,.38),att=.5,rel=.8,ens=2); va.note(30,2.2,['C4','F4'],f(.34,.40,.40),att=.5,rel=.8,ens=2)
cb.note(32,4.2,'Bb1',f(.46,.56,.56),att=.4,rel=.7); vc.note(32,4.2,['Bb2','F3'],f(.38,.48,.50),att=.5,rel=.8,ens=2); va.note(32,4.2,['D4','A4'],f(.38,.50,.54),att=.5,rel=.8,ens=2)
cb.note(36,2.2,'G1',f(.54,.62),att=.4,rel=.6); vc.note(36,2.2,['G2','D3'],f(.50,.58),att=.4,rel=.7,ens=2); va.note(36,2.2,['Bb3','D4'],f(.52,.60),att=.4,rel=.7,ens=2)
cb.note(38,3.2,'A1',f(.62,.56,.24),att=.3,rel=1.); vc.note(38,3.2,['A2','E3'],f(.58,.54,.20),att=.4,rel=1.2,ens=2); va.note(38,1.1,'D4',.58,att=.3,rel=.5,ens=2); va.note(39,2.2,'C#4',f(.58,.48,.18),att=.3,rel=1.2,ens=2)
v1.note(31,5.2,'A5',f(.03,.30,.46),att=2.5,rel=.8,ens=2); v1.note(36,2.1,'Bb5',f(.44,.54),att=.4,rel=.7,ens=2); v1.note(38,4.4,'A5',f(.54,.52,.30,.05),att=.4,rel=2.,ens=2); v1.note(34,7.5,'E6',f(.02,.22,.40,.36,.05),att=3,rel=2.)
ch.note(32,4.2,['D5','F4'],f(.2,.6,.7),att=1.5,rel=1); ch.note(36,2.2,['D5','G4'],.7,att=.4,rel=.8); ch.note(38,3.2,['E5','A4'],f(.7,.6,.2),att=.4,rel=2)
# retrait : l'appel, incomplet, suspendu sur do
cs.legato([(0,1.5,'D3',sw(.44,.54,.50)),(1.5,1.5,'A3',sw(.52,.62,.54)),(3,1,'G3',.48),(4,1.5,'E3',.46),(5.5,.6,'F3',.44),(6.1,4.2,'C3',[(0,.42),(.3,.48),(.7,.32),(1,.08)])],42,vib=14,rel=1.2)
cb.note(42.5,4,'D2',f(.05,.32,.30),att=1.5,rel=1); cb.note(46.4,6,'C2',f(.28,.34,.04),att=.6,rel=2)
va.note(46.2,2,['A3','E4'],f(.05,.24,.22),att=1.,rel=.8,ens=2); va.note(48.1,4,['A3','F4'],f(.2,.24,.03),att=.8,rel=2,ens=2)
pn.note(49.6,4,'F5',.34); pn.note(50.4,4,'C5',.36); 
well=ir(1.9,.012,seed=21,bright=.8,early=2.2,er_span=.16,build=.01)
render(S,hall=ir(6.2,.035,seed=9,bright=.85),room=well,target=-16.5,comp_kw=dict(thr=-26,ratio=1.7,att=.1,rel=.6),width=.85,post=lambda x:shelf(bell_eq(x,260,-1.5,.7),7000,1.5),ride=[(0,0),(26,1.5),(34,-.5),(40,0),(43,2.5),(54,2.5)])
