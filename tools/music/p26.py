from engine import *
import synth as sy
# porte : tout monte, rien n'arrive. Ré mineur, mais le ré n'y est jamais : ni dans la basse, ni dans un accord, ni dans une mélodie. La basse reste sur le la, celui qui tient sous tout le jeu.
# Phrases de quatre mesures, chacune suivie de sa résonance : le jeu les enchaîne (Track.phrases). On peut couper n'importe où.
# Couplet 0 : l'élan, plein dès la première seconde. Couplet 1 : le même air, patient ; il peut tourner longtemps.
AVANT,QUEUE=.08,3.6
PH=[(0,8.)]*4+[(1,12.)]*5
AT=[0.]
for _,l in PH: AT.append(round(AT[-1]+l+QUEUE,3))
S=Song('26_porte',[(0,60)],AT[-1],tail=.5,seed=2626)
rng=np.random.default_rng(26)
f=lambda *a:[(i/(len(a)-1),v) for i,v in enumerate(a)]
def larg(k): return lambda x:(lambda m:m+(x-m)*k)(x.mean(1,keepdims=True))
class Ph:
    """une phrase de seize noires, droite : elle avance sans presser ni attendre"""
    def __init__(s,k): s.k=k; s.a=AT[k]+AVANT; s.q=PH[k][1]/16
    def n(s,trk,b,d,p,g,**k):
        jit=k.pop('jit',.01); trk.note(s.a+b*s.q+float(np.clip(rng.normal(0,jit),-.03,.03)),max(.06,d*s.q),p,g,jit=0,**k)
hp=S.track('harpe','harp',gain=6,pan=-.26,width=1.1,hall=.55,lp=3000)
h2=S.track('harpe2','harp',gain=5,pan=.4,width=1.1,hall=.65,lp=2600)
pc=S.track('pizz_celli','cpizz',gain=6.5,pan=.18,width=.9,hall=.5,lp=1200)
pn=S.track('piano','upright',gain=6,pan=-.1,width=.8,hall=.5,room=0,lp=1900)
rc=S.track('flute_bois','recorder',gain=5.5,pan=.22,width=.7,hall=.7,lp=2900)
cl=S.track('clarinette','clarinet',gain=3.5,pan=-.14,width=.7,hall=.65,lp=2200)
vc=S.track('celli','celli',gain=1.5,pan=.3,width=1.3,hall=.65,lp=1800)
va=S.track('altos','violas',gain=.5,pan=.1,width=1.4,hall=.7,lp=2100)
v2=S.track('violons2','violins',gain=-1,pan=-.2,width=1.4,hall=.8,lp=2300)
v1=S.track('violons1','violins',gain=0,pan=-.46,width=1.5,hall=.85,lp=2600)
cb=S.track('basses','bass',gain=1.5,pan=.05,width=.7,hall=.45,lp=700)
sc=S.track('archets_celli','cspic',gain=5,pan=.28,width=1.2,hall=.5,lp=1900)
sa=S.track('archets_altos','aspic',gain=4,pan=.06,width=1.2,hall=.55,lp=2200)
sv=S.track('archets_violons','vspic',gain=3,pan=-.36,width=1.3,hall=.6,lp=2500)
hn=S.track('cor','horn',gain=1.5,pan=.32,width=1.,hall=1.,dry=.65,lp=1800)
vo=S.track('choeur','ooh',gain=2,pan=-.05,width=1.6,hall=1.,dry=.7,lp=1150,eq=[(300,2,1.),(1100,-3,.9)])
vb=S.track('choeur_basses','choir',gain=2,pan=.12,width=1.5,hall=.95,dry=.7,lp=700,eq=[(270,3,1.),(900,-6,.9)])
for q in(v1,v2,va,vo): q.fx=larg(1.25)
# l'air de l'élan : un pas, un petit pas, un bond ; chaque fois une marche plus haut ; et il reste sur le do
M1=[(0,1.5,'E4'),(1.5,.5,'F4'),(2,2,'A4'),(4,1.5,'G4'),(5.5,.5,'A4'),(6,2,'C5'),(8,1.5,'Bb4'),(9.5,.5,'C5'),(10,2,'E5'),(12,3.6,'C5')]
M2=[(0,1.5,'F4'),(1.5,.5,'G4'),(2,2,'C5'),(4,1.5,'A4'),(5.5,.5,'Bb4'),(6,2,'E5'),(8,1.5,'C5'),(9.5,.5,'E5'),(10,2,'F5'),(12,1.5,'E5'),(13.5,2.1,'G5')]
# accords par mesure, sans ré, sur la : la mi do / fa la do / sol sib mi / la do mi
K1=[['A3','C4','E4'],['A3','C4','F4'],['G3','Bb3','E4'],['A3','C4','F4']]; K2=[['A3','C4','F4'],['A3','C4','E4'],['Bb3','C4','F4'],['G3','C4','E4']]
def chante(q,trk,L,g,tr=0,vib=5,att=.09,arc=(0,.03,.07,.02),**k):
    for i,(b,d,p) in enumerate(L):
        a=g+float(np.interp(b,[0,6,11,16],arc))-(.03 if d<1 else 0); long=d>=2; fin=i+1==len(L)
        if inst(trk.ins)['kind']=='sus': q.n(trk,b,d+(0 if fin else .06),p,f(a-.06,a,a-.04) if not fin else f(a-.05,a,a-.07,a-.22),tr=tr,att=att,vib=vib,rel=.7 if fin else (.3 if long else .15),**k)
        else: q.n(trk,b,d+(1.5 if long else .3),p,a,tr=tr,rel=.8 if long else .35)
def ailes(q,K,g,trk=None,oct=0,bars=range(4),plein=True):
    """la harpe : chaque temps repart un peu plus haut que le précédent"""
    t=trk or hp
    for m in bars:
        c=[P(x) for x in K[m]]; E=c+[c[0]+12,c[1]+12,c[2]+12]
        for i in range(4):
            for j,z in enumerate((0,1,2) if plein else (0,2)): q.n(t,m*4+i+(j/3 if plein else j*.25),1.4,E[min(5,(i+z)%6 if i<3 else 3+z)]+oct,g+.04*(j==0)-.03*(j==2)+.012*i+rng.normal(0,.012),rel=.8)
def coeur(q,g,trk=None):
    """le pas : il avance, il n'appuie jamais"""
    for i in range(16): q.n(trk or pc,i,.9,'A2' if i%2==0 else ('E3' if i%4==1 else 'C3'),g+(.03 if i%4==0 else -.03)+rng.normal(0,.01),rel=.45)
def monte(q,L,g,trk,pas=2.,oct=0,**k):
    """une gamme qui grimpe, sur trois octaves à la fois : celle du haut s'efface quand celle du bas arrive, on n'en voit jamais le bout"""
    n=len(L)
    for i,p in enumerate(L):
        u=(i+.5)/n
        for o,(t,e) in enumerate(zip(trk,(np.sin(np.pi*min(1,.15+.5*u)),.55+.45*np.sin(np.pi*(.25+.5*u)),np.cos(np.pi/2*min(1,.25+.75*u))))): q.n(t,i*pas,pas+.05,P(p)+12*(o-1)+oct,f(g-.05-.22*(1-e),g-.22*(1-e),g-.04-.22*(1-e)),att=.3,rel=.45,ens=2,**k)
def pedale(q,g): q.n(cb,0,15.8,'A1',f(g-.08,g,g,g-.10),att=.6,rel=.9); q.n(vc,0,15.8,'A2',f(g-.10,g-.02,g-.02,g-.12),att=.6,rel=.9,ens=2)
def tapis(q,trk,K,g,ens=2,h=lambda c:c,att=.35,rel=.6,tr=0):
    for m in range(4): q.n(trk,m*4,3.95,h(K[m]),f(g-.07,g,g-.05),att=att,rel=rel,ens=ens,tr=tr)
# ═════ l'élan
GA=['E','F','G','A','Bb','C']
def course(q,g,debut=0,n=32):
    """des croches d'archet qui grimpent sans fin : quand un pupitre arrive trop haut, un autre est déjà reparti d'en bas"""
    G=[P(x+str(o)) for o in range(2,7) for x in GA]; G=sorted(G); a=G.index(P('A2'))+debut
    for i in range(n):
        for t,o,c in((sc,0,.0),(sa,5,.33),(sv,10,.66)):
            u=((i/16)+c)%1; m=G[a+o+int(u*12)]; e=np.sin(np.pi*min(1,.08+.95*u))**.6; t.note(q.a+i*.5*q.q+rng.normal(0,.006),.5*q.q*.8,m,g-.22*(1-e)+(.05 if i%4==0 else -.02),jit=0,rel=.18)
def appui(q,g):
    """le premier temps, net : la basse, la harpe, pas de tambour"""
    q.n(hp,0,3,['A1','A2','E3','A3','C4','E4'],g,strum=0.,rel=1.); q.n(h2,.04,3,['C5','E5','A5'],g-.08,rel=1.); q.n(pc,0,1,['A1','A2'],g,rel=.5)
def fond(q,K,g):
    q.n(cb,0,15.8,'A1',f(g,g-.02,g,g-.06),att=.05,rel=.8); q.n(vc,0,15.8,'A2',f(g,g-.03,g,g-.08),att=.05,rel=.8,ens=2); tapis(q,va,K,g-.02,att=.06); tapis(q,vo,K,g-.04,h=lambda c:c[1:],att=.12); tapis(q,vb,K,g-.04,h=lambda c:c[:2],att=.12)
q=Ph(0); appui(q,.70); fond(q,K2,.58); course(q,.58); ailes(q,K2,.54); chante(q,v1,M2,.70,vib=0,att=.05,ens=3); chante(q,v2,M2,.62,vib=0,att=.05,ens=2); chante(q,hn,[(0,4,'C4'),(4,4,'E4'),(8,4,'F4'),(12,3.8,'G4')],.58,vib=0,att=.08)
q=Ph(1); fond(q,K1,.58); course(q,.58,1); ailes(q,K1,.54); ailes(q,K1,.46,h2,12); chante(q,v1,M1,.68,tr=12,vib=0,att=.06,ens=3); chante(q,v2,M1,.62,vib=0,att=.06,ens=2); chante(q,rc,M1,.54)
q=Ph(2); fond(q,K1,.56); course(q,.56); ailes(q,K1,.52); chante(q,hn,M1,.64,vib=3,att=.07); chante(q,cl,M1,.58); chante(q,v2,M1,.56,vib=0,att=.07,ens=2)
q=Ph(3); fond(q,K2,.58); course(q,.58,1); ailes(q,K2,.54); ailes(q,K2,.46,h2,12); chante(q,v1,M2,.70,vib=0,att=.05,ens=3); chante(q,va,M2,.60,vib=0,att=.06,ens=2); chante(q,hn,[(0,4,'C4'),(4,4,'E4'),(8,4,'F4'),(12,3.8,'G4')],.58,vib=0,att=.1)
# ═════ patient
q=Ph(4); pedale(q,.46); coeur(q,.44); ailes(q,K1,.42,plein=False); monte(q,['E3','F3','G3','A3','Bb3','C4','Bb3','C4'],.46,(vc,va,v2))
q=Ph(5); pedale(q,.46); coeur(q,.46); ailes(q,K1,.44,plein=False); chante(q,rc,M1,.57); tapis(q,va,K1,.40,h=lambda c:c[:2])
q=Ph(6); pedale(q,.46); coeur(q,.44); ailes(q,K2,.43,plein=False); monte(q,['F3','G3','A3','Bb3','C4','Bb3','C4','E4'],.46,(vc,va,v2)); 
for b,p in((3,'C5'),(7,'E5'),(11,'F5'),(14.5,'G5')): q.n(pn,b,3,p,.42,rel=1.)
q=Ph(7); pedale(q,.46); coeur(q,.46); ailes(q,K1,.44,plein=False); chante(q,cl,M1,.58); chante(q,v2,M1,.44,tr=12,vib=0,att=.18,ens=2); tapis(q,va,K1,.42,h=lambda c:c[:2])
q=Ph(8); pedale(q,.44); coeur(q,.42); 
for m,p in enumerate(('E5','F5','G5','C5')): q.n(pn,m*4+1,3.4,p,.46,rel=1.1); q.n(hp,m*4+1.5,3,P(p)-12,.40,rel=1.1); q.n(hp,m*4,3,K1[m][0],.40,rel=1.1)
tapis(q,vb,K1,.42,h=lambda c:c[:1],att=.7,rel=1.)
if __name__=='__main__':
    def bords(x):
        n=int(.5*SR); w=(.5+.5*np.cos(np.linspace(0,np.pi,n)))[:,None].astype('f4')
        for k in range(1,len(PH)):
            i=int(AT[k]*SR); x[i-n:i]*=w; m=int(.012*SR); x[i:i+m]*=np.linspace(0,1,m)[:,None].astype('f4')
        return x
    render(S,hall=ir(2.7,.018,seed=261,bright=.72),target=-19.5,comp_kw=dict(thr=-24,ratio=1.4,att=.08,rel=.5),width=.97,table=2.9,wetg=.68,post=bords,ride=[(0,-1),(AT[4]-.3,-1),(AT[4]-.05,0),(AT[-1],0)])
    print('phrases: ['+', '.join(f'{{ part: {c}, at: {a:g}, len: {l:g} }}' for (c,l),a in zip(PH,AT))+']')
