from engine import *
import synth as sy
from conte import *
# salle : un petit orchestre de fosse, dans un vieux théâtre de bois, joue une chanson à trois temps. Mi dorien. Quatre couplets, chacun en phrases de huit mesures.
# Les phrases sont rangées bout à bout, chacune suivie de sa résonance (QUEUE) : le jeu les enchaîne lui-même et change de couplet à la fin d'une phrase (Track.phrases).
# La chanson part du motif de `theatre` (si mi fa# sol mi) ; le deuxième air est celui du jeu, un ton plus haut, et il s'arrête toujours à sa sixième note.
AVANT,QUEUE=.08,1.8
#      couplet, durée de la phrase
PH=[(0,11.),(0,11.),(0,11.),(0,11.),(0,11.), (1,13.),(1,13.),(1,13.),(1,13.), (2,10.4),(2,10.4),(2,10.4),(2,10.4),(2,10.4), (3,13.5),(3,13.5), (0,5.5),(1,6.5),(2,5.2)]
MOITIE={16,17,18}      # quatre mesures d'accompagnement seul : le jeu les glisse avant chaque phrase quand le couplet tourne depuis longtemps
AT=[0.]
for _,l in PH: AT.append(round(AT[-1]+l+QUEUE,3))
S=Song('21_salle',[(0,60)],AT[-1],tail=.5,seed=2121)          # un temps = une seconde : chaque phrase a son propre souple
rng=np.random.default_rng(21)
f=lambda *a:[(i/(len(a)-1),v) for i,v in enumerate(a)]
def larg(k): return lambda x:(lambda m:m+(x-m)*k)(x.mean(1,keepdims=True))
_g=np.linspace(0,24,24*32+1)
def horloge(k,rit=.10):
    if k in MOITIE: v=1+.035*np.sin(2*np.pi*_g[:385]/12-1.2)-rit*.5*np.clip((_g[:385]-9.5)/2.5,0,1)**1.5; t=np.concatenate([[0],np.cumsum(1/v)[:-1]]); return t/t[-1]*PH[k][1]
    v=1+.035*np.sin(2*np.pi*_g/12-1.2)-rit*np.clip((_g-20.5)/3.5,0,1)**1.5; t=np.concatenate([[0],np.cumsum(1/v)[:-1]]); t/=t[-1]; return t*PH[k][1]
class Ph:
    """une phrase : note(piste, temps, durée, hauteur, nuance) en noires"""
    def __init__(s,k,rit=.10): s.k=k; s.c=horloge(k,rit); s.a=AT[k]+AVANT; s.m=12 if k in MOITIE else 24
    def t(s,b): return s.a+(float(np.interp(b,_g[:len(s.c)],s.c)) if b<=s.m else PH[s.k][1]+(b-s.m)*PH[s.k][1]/s.m)
    def n(s,trk,b,d,p,g,**k):
        a=s.t(b); jit=k.pop('jit',.012); a+=float(np.clip(rng.normal(0,jit),-.03,.03)); trk.note(a,max(.06,s.t(b+d)-a),p,g,jit=0,**k)
pn=S.track('piano','upright',gain=8,pan=-.16,width=.8,hall=.35,room=.5,lp=3000,hp=45)
bp=S.track('pizz_basse','bpizz',gain=8,pan=.12,width=.6,hall=.4,room=.4,lp=1200)
ap=S.track('pizz_altos','apizz',gain=7,pan=.36,width=1.,hall=.5,room=.4,lp=2600)
vp=S.track('pizz_violons','vpizz',gain=6,pan=-.44,width=1.,hall=.5,room=.4,lp=2800)
bs=S.track('basson','bassoon',gain=5,pan=.26,width=.7,hall=.5,room=.4,lp=2300)
rc=S.track('flute_bois','recorder',gain=6,pan=-.22,width=.7,hall=.55,room=.35,lp=3200)
cl=S.track('clarinette','clarinet',gain=4,pan=-.05,width=.7,hall=.55,room=.35,lp=2600)
hp=S.track('harpe','harp',gain=6,pan=.42,width=1.,hall=.55,room=.2,lp=3600)
lm=S.track('lamelles','vibes',gain=6,pan=.1,width=.9,hall=.8,lp=2600)
mb=S.track('boite',None,gain=-13.5,hall=.6,room=.3,lp=5000)
vc=S.track('celli','celli',gain=2,pan=.32,width=1.2,hall=.6,room=.2,lp=2000)
va=S.track('altos','violas',gain=.5,pan=.16,width=1.3,hall=.65,room=.2,lp=2200)
v1=S.track('violons','violins',gain=0,pan=-.34,width=1.4,hall=.75,room=.2,lp=2600)
hn=S.track('cor','hornmute',gain=1,pan=.24,width=.9,hall=.8,dry=.7,lp=1800)
vb=S.track('choeur','choir',gain=1,pan=.05,width=1.4,hall=.8,dry=.8,lp=750,eq=[(270,3,1.),(900,-6,.9)])
for q in(v1,va): q.fx=larg(1.25)
ACC=lambda b:(.05 if b%3==0 else -.01)+(.02 if b%6==0 else 0)
def chante(q,trk,L,g,tr=0,vib=6,arc=(0,.05,.04,-.02),**k):
    """un souffle par demi-phrase ; les notes voisines ne se chevauchent pas"""
    kk=dict(att=.075,vib=vib); kk.update(k); sus=inst(trk.ins)['kind']=='sus'
    for i,(b,d,p) in enumerate(L):
        a=g+float(np.interp(b,[0,6,14,24],arc))+(.02 if b%3==0 else -.02); fin=i+1==len(L) or L[i+1][0]-(b+d)>.3 or d>=3
        if sus: q.n(trk,b,d+(0 if fin else .05),p,f(a-.06,a,a-.05) if d<2.5 else f(a-.05,a,a-.06,a-.22),tr=tr,rel=.5 if fin else .16,**kk)
        else: q.n(trk,b,d+(1.2 if fin else .25),p,a,tr=tr,rel=.7 if fin else .35)
def boite(q,b,p,g,tr=12):
    m=P(p)+tr; t=q.t(b)+rng.normal(0,.007); mb.add(max(0,t),sy.mbox(440*2**((m-69)/12),1.,rng).astype('f4'),10**(-34*(1-g)/20),rng.uniform(-.3,.05)); mb.ev.append((t,1.,m,g))
def valse(q,C,g,bar=range(8),basse=(('bp',0.),),haut=(('ap',0.),),un=2.1,court=.6,temps=(1,2)):
    """un, deux, trois : la basse, puis deux notes légères, la deuxième un peu en avance comme dans les bals"""
    T=dict(bp=bp,pn=pn,ap=ap,vp=vp,hp=hp,vc=vc)
    for m in bar:
        x,c=C[m]; b=m*3
        for n,z in basse:
            if n=='vc': q.n(vc,b,2.7,P(x)+12,f(g+z-.06,g+z,g+z-.10),att=.12,rel=.4,ens=2)
            else: q.n(T[n],b,un,x if P(x)>=(28 if n=='bp' else 25) else P(x)+12,g+z+(.03 if m%2==0 else 0),rel=.5)
        for i in temps:
            for n,z in haut: q.n(T[n],b+i-(.07 if i==1 else 0),court,c,g+z-.04-.03*(i==2)+rng.normal(0,.012),rel=.3,**(dict(strum=.0) if n!='hp' else {}))
def tapis(q,trk,C,g,h=lambda c:c[:2],bars=((0,2),(2,2),(4,2),(6,2)),ens=2,att=.45,rel=.7,tr=0):
    for m,n in bars:
        for i in range(n):
            if i and h(C[m+i][1])==h(C[m][1]): continue
            j=i
            while j+1<n and h(C[m+j+1][1])==h(C[m+i][1]): j+=1
            q.n(trk,(m+i)*3,(j-i+1)*3-.15,h(C[m+i][1]),f(g-.10,g,g,g-.12),att=att,rel=rel,ens=ens,tr=tr)
# ═════ un : le grand et le petit. Un basson en bas, une flûte de bois au-dessus, et ils marchent du même pas
q=Ph(0); valse(q,CA1,.50,haut=(('ap',0.),('pn',-.10))); chante(q,bs,A1,.62,tr=-12,vib=5)
q=Ph(1); valse(q,CA2,.50,haut=(('ap',0.),('pn',-.10))); chante(q,rc,A2,.58)
for b,d,p in((0,3,'E3'),(3,3,'D3'),(6,3,'C3'),(9,3,'B2'),(12,3,'A2'),(15,3,'C3'),(18,3,'G2'),(21,2.5,'A2')): q.n(bs,b,d-.1,p,f(.42,.48,.40),att=.1,rel=.25,vib=4)
q=Ph(2); valse(q,CB,.48,haut=(('ap',0.),)); chante(q,cl,AIR,.60); chante(q,cl,SUITE,.57); tapis(q,va,CB,.40)
for m in(0,2,4,6): q.n(lm,m*3,5,CB[m][1][-1],.42,tr=12,rel=1.)
q=Ph(3); valse(q,CA1,.52,haut=(('ap',0.),('pn',-.08))); chante(q,rc,A1,.58); chante(q,bs,A1,.56,tr=-12,vib=4); tapis(q,vc,CA1,.40,h=lambda c:c[:2])
q=Ph(4,.16); valse(q,CC,.50,haut=(('ap',0.),)); 
for b,d,p in((6,1.9,'G4'),(8,1,'A4'),(9,2.8,'B4')): q.n(cl,b,d,p,f(.50,.57,.49,.38),att=.09,rel=.4,vib=5)
for b,d,p in((15,1.9,'E4'),(17,1,'D4'),(18,4,'B3')): q.n(bs,b,d,p,f(.50,.57,.48,.34),att=.09,rel=.5,vib=4)
# ═════ deux : on attend. Plus lent, presque vide ; une note claire revient, toujours la même, comme une petite lampe
def lampe(q,g=.46,bars=(0,2,4,6),p='B5'):
    for m in bars: q.n(lm,m*3+1.5,4,p,g+rng.normal(0,.012),rel=1.2)
def bercer(q,C,g,bars=range(8),plein=True):
    for m in bars:
        x,c=C[m]; r=P(x)+12 if P(x)<33 else P(x)
        for i,(b,p) in enumerate(((0,r),(1,c[0]),(2,c[1]))): 
            if plein or i!=2 or m%2: q.n(hp,m*3+b,2.6 if i==0 else 1.8,p,g+(.04 if i==0 else -.05),rel=1.,jit=.018)
q=Ph(5,.12); bercer(q,CA1,.50); lampe(q); chante(q,cl,A1,.58,tr=-12,vib=4,att=.1); tapis(q,vc,CA1,.38,h=lambda c:c[:1],tr=-12)
q=Ph(6,.12); bercer(q,CA2,.50); lampe(q); chante(q,v1,A2,.54,tr=-12+0,vib=0,att=.14,ens=2); tapis(q,vc,CA2,.40,h=lambda c:c[:1],tr=-12)
q=Ph(7,.14); lampe(q,.44); chante(q,pn,AIR,.56); chante(q,pn,SUITE,.52)
for m,(x,c) in enumerate(CB): q.n(pn,m*3,2.9,P(x)+12 if P(x)<33 else x,.40,rel=.8)
tapis(q,vb,CB,.42,h=lambda c:c[:2],ens=2,att=.8,rel=1.)
q=Ph(8,.18); bercer(q,CC,.46,plein=False); lampe(q,.44); tapis(q,vb,CC,.42,h=lambda c:c[:2],ens=2,att=.8,rel=1.)
for b,d,p in((13,1.8,'C5'),(15,2.8,'B4'),(19,3.6,'A4')): q.n(cl,b,d,p,f(.36,.46,.40,.26),tr=-12,att=.12,rel=.5,vib=4)
# ═════ trois : de très loin, de plus en plus près. Une boîte à musique, puis une flûte, puis tout le monde
q=Ph(9); valse(q,CA1,.40,basse=(('pn',-.02),),haut=(('vp',0.),),court=.5)
for b,d,p in A1: boite(q,b,p,.70+ACC(b))
q=Ph(10); valse(q,CA2,.46,haut=(('vp',-.02),('ap',0.))); chante(q,rc,A2,.60)
for b,p in((7.5,'B4'),(10.5,'G4'),(19.5,'D5')): boite(q,b,p,.56)
q=Ph(11); valse(q,CB,.50,haut=(('ap',0.),('pn',-.06))); chante(q,cl,AIR,.62); chante(q,cl,SUITE,.60); chante(q,bs,AIR,.54,tr=-12,vib=4); chante(q,bs,SUITE,.52,tr=-12,vib=4); tapis(q,va,CB,.44)
q=Ph(12,.06); valse(q,CA1,.54,basse=(('bp',0.),('vc',-.06)),haut=(('ap',0.),('pn',-.06),('hp',-.08))); chante(q,v1,A1,.62,vib=0,att=.10,ens=3); chante(q,rc,A1,.54); tapis(q,va,CA1,.50); tapis(q,hn,CA1,.44,h=lambda c:c[1:2],ens=1)
q=Ph(13,.14); valse(q,CA2,.52,basse=(('bp',0.),('vc',-.07)),haut=(('ap',0.),('pn',-.08))); chante(q,v1,A2,.60,vib=0,att=.10,ens=3,arc=(0,.04,0,-.12)); chante(q,cl,A2,.52,tr=-12); tapis(q,va,CA2,.46); tapis(q,hn,CA2,.42,h=lambda c:c[1:2],ens=1)
# ═════ quatre : le piano tout seul. Il joue la chanson, puis l'air, et il s'arrête avant la fin
def seul(q,L,C,g,bars):
    chante(q,pn,L,g,arc=(0,.03,.02,-.04))
    for m in bars: x,c=C[m]; r=P(x)+12 if P(x)<33 else P(x); q.n(pn,m*3,2.9,r,g-.16,rel=.8); q.n(pn,m*3+1,1.8,c[0],g-.22,rel=.6)
q=Ph(14,.16); seul(q,A1,CA1,.65,range(8))
q=Ph(15,0.); seul(q,AIR[:5],CB,.64,(0,1,2)); q.n(pn,9.1,6.5,'D4',.59,rel=1.6); q.n(pn,9.1,6.5,'G2',.46,rel=1.6)
# ═════ et quand on reste longtemps : l'accompagnement seul, plus maigre, quatre mesures qui ramènent au mi
q=Ph(16); valse(q,CA1[:3]+CA1[7:],.58,bar=range(4),temps=(1,))
q=Ph(17); V=[CC[0],CC[2],CC[4],CC[6]]; bercer(q,V,.52,bars=range(4),plein=False); lampe(q,.45,bars=(0,2))
q=Ph(18); valse(q,[CC[0],CC[2],CC[4],CC[6]],.56,bar=range(4),basse=(('pn',-.02),),haut=(('vp',-.02),),court=.5,temps=(1,))
if __name__=='__main__':
    def bords(x):
        # chaque résonance s'éteint tout à fait avant la phrase suivante
        n=int(.4*SR); w=(.5+.5*np.cos(np.linspace(0,np.pi,n)))[:,None].astype('f4')
        for k in range(1,len(PH)):
            i=int(AT[k]*SR); x[i-n:i]*=w; m=int(.012*SR); x[i:i+m]*=np.linspace(0,1,m)[:,None].astype('f4')
        return x
    render(S,hall=ir(2.1,.014,seed=211,bright=.8,early=1.2),room=ir(.7,.004,seed=212,bright=.8,length=.9),target=-19,comp_kw=dict(thr=-24,ratio=1.35,att=.08,rel=.5),width=.95,table=4,wetg=.75,post=bords)
    print('phrases: ['+', '.join(f'{{ part: {c}, at: {a:g}, len: {l:g}'+(', later: true' if k in MOITIE else '')+' }' for k,((c,l),a) in enumerate(zip(PH,AT)))+']')
