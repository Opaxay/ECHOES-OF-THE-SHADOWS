from engine import *
import synth as sy
# mi dorien, 10/8 (3+3+2+2) ; unité = croche ; 5 noires par mesure ; un motif et son ombre (inversion en miroir)
B=5; NB=19
S=Song('3_theatre_d_ombres',[(0,88),(10,90),(50,92),(75,92),(90,86),(95,80)],NB*B,tail=6,seed=33,rub=.012)
hp=S.track('harpe','harp',gain=4,pan=-.28,width=1.2,hall=.55,lp=8000,eq=[(300,-1.5,.8)])
h2=S.track('harpe2','harp',gain=6,pan=.4,width=1.2,hall=.7,lp=6500)
pb=S.track('pianobas','piano',gain=2,pan=.05,hall=.55,lp=2600)
bp=S.track('contrebasse','bpizz',gain=4,pan=.15,width=.7,hall=.45,lp=2500)
cl=S.track('clarinette','clarinet',gain=-3.5,pan=-.18,hall=.75,lp=5500)
bs=S.track('basson','bassoon',gain=-4,pan=.25,hall=.75,lp=4500)
fl=S.track('flute','flute',gain=-4,pan=-.35,hall=.85,lp=6000)
ap=S.track('pizz_altos','apizz',gain=6,pan=.5,width=1.3,hall=.65,lp=6000)
vp=S.track('pizz_violons','vpizz',gain=5.5,pan=-.55,width=1.3,hall=.7,lp=7000)
gl=S.track('glock','glock',gain=4,pan=.6,width=1.3,hall=.9,lp=8000)
va=S.track('altos','violas',gain=-1,pan=.3,width=1.5,hall=.8,lp=4500)
vc=S.track('celli','celli',gain=-1.5,pan=.15,width=1.4,hall=.7,lp=3500)
v1=S.track('violons','violins',gain=-3,pan=-.35,width=1.6,hall=.9,lp=5500)
bd=S.track('gc','bdmute',gain=6,pan=0,hall=.6,lp=500)
cs=S.track('cellosolo','cellosolo',gain=0,pan=.12,hall=.8,lp=5000)
E8=.5
ACC=[.10,-.03,.0,.07,-.03,.0,.05,-.02,.05,-.02]
# accords : 5 hauteurs (grave, médium, aigu, sommet, couleur)
C={'Em9':['E3','B3','F#4','G4','E4'],'A7':['C#3','A3','E4','G4','E4'],'C#11':['C3','G3','E4','F#4','B3'],'Bm':['B2','F#3','D4','F#4','B3'],'B7':['B2','F#3','D#4','A4','B3'],
   'Am9':['A2','E3','B3','C4','G3'],'D/F#':['F#2','D3','A3','E4','F#3'],'Gmaj':['G2','D3','B3','F#4','G3'],'Bsus':['B2','F#3','B3','E4','A3'],'E5':['E3','B3','F#4','B3','E4']}
PAT=[0,1,2,3,2,1,4,1,2,1]     # 3+3+2+2
PAT2=[0,1,2,3,2,1,4,2,3,1]
def ost(bar,ch,g=.5,tr=hp,pat=PAT,skip=(),up=0,**k):
    c=C[ch]
    for i,q in enumerate(pat):
        if i in skip: continue
        tr.note(bar*B+i*E8,1.6,P(c[q])+up,g+ACC[i]+tr.rng.normal(0,.022),jit=.008,rel=.8,**k)
SEQ=['Em9','A7','C#11','Bm']; DEV=['Am9','D/F#','Gmaj','B7']
prog=['Em9','Em9']+SEQ+SEQ+DEV+SEQ+['E5']
bass={'Em9':'E2','A7':'C#2','C#11':'C2','Bm':'B1','Am9':'A1','D/F#':'F#1','Gmaj':'G1','B7':'B1','E5':'E2','Bsus':'B1'}
for b,c in enumerate(prog):
    lvl=np.interp(b,[0,2,6,10,13,14,17,18],[.44,.50,.52,.56,.62,.54,.48,.42])
    if b==0: ost(b,c,lvl,skip=(1,2,4,5,7,9))       # la harpe s'invente
    elif b==1: ost(b,c,lvl,skip=(4,9))
    elif b==13: ost(b,c,lvl,PAT2 and hp,PAT2,skip=(8,9))
    elif b==18: ost(b,c,lvl,skip=(2,4,5,7,8,9))
    else: ost(b,c,lvl,pat=PAT if b%2==0 else PAT2)
    if 10<=b<14 or 14<=b<17:   # 2e harpe : ombre de la première, décalée d'une croche et à l'octave
        for i in (2,5,7,9): h2.note(b*B+i*E8,1.4,P(C[c][[3,2,4,1][(i//2)%4]])+12,.36+h2.rng.normal(0,.02),jit=.008,rel=.7)
    # basse : temps 1 (et 7e croche)
    if b>=2 and b!=18:
        bp.note(b*B,2.2,bass[c] if P(bass[c])>=28 else P(bass[c])+12,.56,rel=.5); 
        if b>=6: bp.note(b*B+3,1.4,P(bass[c])+(7 if c not in('A7','D/F#') else 12),.42,rel=.4)
    if b in(0,2,4,6,8,10,12,14,16,18): pb.note(b*B,4.6,[P(bass[c])],.42 if b<18 else .34,rel=1.2)
    if b>=6 and b<17:
        for i in((3,8) if b<10 else (3,6,8)): (ap if i!=6 else vp).note(b*B+i*E8,.6,P(C[c][3])+(12 if i==6 else 0),.40+ap.rng.normal(0,.03),jit=.008)
# le motif (question) et son ombre (miroir : mêmes intervalles à l'envers)
Q=[(0,1.5,'B4',.56),(1.5,1.5,'E5',.66),(3,1,'F#5',.64),(4,1,'G5',.70),(5,3.6,'E5',[(0,.62),(.25,.68),(1,.22)])]
R=[(0,1.5,'G4',.60),(1.5,1.5,'D4',.62),(3,1,'C4',.62),(4,1,'B3',.64),(5,3.6,'D4',[(0,.62),(.25,.66),(1,.22)])]
def mel(t,bar,m,g=0,up=0,**k): 
    k.setdefault('vib',7); t.legato([(b,d,p,(dy+g if np.isscalar(dy) else [(x,y+g) for x,y in dy])) for b,d,p,dy in m],bar*B,tr=up,ov=.05,port=.12,**k)
mel(cl,2,Q); mel(bs,4,R,vib=5)
mel(cl,6,Q,.04); mel(gl,6,[]); 
for b,d,p,dy in Q[:4]: gl.note(6*B+b,2.5,P(p)+12,.44)
mel(bs,8,R,.05); mel(cl,8,[(0,1.5,'G5',.46),(1.5,1.5,'D5',.48),(3,1,'C5',.48),(4,1,'B4',.5),(5,3.4,'D5',[(0,.48),(.3,.5),(1,.2)])])
# réponse : question plus haute, ombre plus basse
Q2=[(0,1.5,'E5',.64),(1.5,1.5,'A5',.74),(3,1,'B5',.70),(4,1,'C6',.76),(5,4.,'A5',[(0,.72),(.25,.76),(1,.40)])]
R2=[(0,1.5,'B5',.72),(1.5,1.5,'F#5',.72),(3,1,'E5',.68),(4,1,'D5',.70),(5,4.2,'D#5',[(0,.70),(.4,.74),(1,.2)])]
mel(fl,10,Q2,-.05,vib=0); mel(cl,10,Q2,-.08); mel(cs,12,R2,-.02,-12,vib=15); mel(cl,12,R2,-.06)
# contre-mélodie violoncelle, mouvement contraire
cs.legato([(0,2.5,'C4',.44),(2.5,2.5,'B3',.46),(5,2.5,'A3',.46),(7.5,2.3,'F#3',[(0,.46),(1,.3)])],10*B,vib=12)
# reprise : le motif ET son ombre en même temps, qui s'écartent comme un éventail
mel(cl,14,Q,.02); mel(fl,14,Q,-.10,vib=0); RC=R[:4]+[(5,3.6,'C#4',[(0,.62),(.25,.66),(1,.22)])]; mel(bs,14,RC,.04); mel(cs,14,RC,-.08,vib=12)
R3=[(0,1.5,'G4',.58),(1.5,1.5,'D4',.58),(3,1,'C4',.56),(4,1,'B3',.56),(5,3.2,'D4',[(0,.52),(.25,.54),(1,.12)])]
Q3=[(0,1.5,'G4',.40),(1.5,1.5,'B4',.44),(3,1,'C5',.42),(4,1,'D5',.44),(5,3.4,'F#5',[(0,.46),(.25,.48),(1,.10)])]
mel(bs,16,R3,-.02); mel(cl,16,Q3)
for b,p in [(0,'B4'),(1.5,'E5'),(3,'F#5'),(4,'G5')]: vp.note(14*B+b,.8,P(p),.46)
gl.note(18*B,4,'E6',.36); gl.note(18*B+1.5,4,'B6',.28); hp.note(18*B+3,4,'E5',.32,rel=1.5)
# nappes très discrètes : une voix bouge à la fois
f=lambda *a:[(i/(len(a)-1),v) for i,v in enumerate(a)]
PAD={'Em9':('E3','B3','G4'),'A7':('E3','A3','G4'),'C#11':('E3','G3','F#4'),'Bm':('D3','F#3','F#4'),'Am9':('E3','C4','G4'),'D/F#':('D3','A3','F#4'),'Gmaj':('D3','B3','F#4'),'B7':('D#3','A3','F#4')}
for b in range(4,18):
    c=prog[b]; g=np.interp(b,[4,6,10,13,14,17],[.24,.34,.44,.60,.42,.24]); a,m,h=PAD[c]; sh=f(g*.85,g,g*.9)
    vc.note(b*B,B+.2,a,sh,att=.3,rel=.7,ens=2); va.note(b*B,B+.2,m,sh,att=.3,rel=.7,ens=2)
    if 9<b<15: v1.note(b*B,B+.2,h,sh,att=.35,rel=.8,ens=2)
v1.note(13*B,B,'B5',f(.30,.5,.62),att=.8,rel=.35,ens=2)
for b in (2,6,10,12,14): bd.play(S.t(b*B),2,60,.5)
render(S,hall=ir(3.4,.02,seed=13,bright=1.),target=-16,comp_kw=dict(thr=-24,ratio=1.6,att=.06,rel=.4),table=5,width=.85,post=lambda x:shelf(bell_eq(x,300,-1,.7),6500,1.5),ride=[(0,2.5),(8,2.5),(12,.5),(80,.5),(90,2.5)])
