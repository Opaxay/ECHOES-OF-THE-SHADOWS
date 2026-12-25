from engine import *
import synth as sy
# grenier (vers 2:32). Une ronde lente qui boite : sept croches, un pas long, un pas plus court. Ré dorien, le la au milieu.
# De temps en temps une vague de voix se lève à gauche, passe, et se recouche à droite. L'unité est la croche ; une mesure en compte sept.
BARS=82; NB=BARS*7
S=Song('24_grenier',[(0,222),(8*7,226),(24*7,226),(34*7,218),(42*7,228),(60*7,230),(68*7,220),(78*7,214),(NB,222)],NB,tail=8,seed=2424)
rng=np.random.default_rng(24)
f=lambda *a:[(i/(len(a)-1),v) for i,v in enumerate(a)]
def larg(k): return lambda x:(lambda m:m+(x-m)*k)(x.mean(1,keepdims=True))
hp=S.track('harpe','harp',gain=6,pan=-.24,width=1.1,hall=.6,lp=2300)
pc=S.track('pizz_celli','cpizz',gain=7,pan=.16,width=.9,hall=.55,lp=1100)
bp=S.track('pizz_basse','bpizz',gain=7,pan=.04,width=.6,hall=.5,lp=900)
cl=S.track('clarinette','clarinet',gain=4,pan=-.1,width=.7,hall=.7,lp=2000)
rc=S.track('flute_bois','recorder',gain=5,pan=.26,width=.7,hall=.8,lp=2500)
pn=S.track('piano','upright',gain=7,pan=.1,width=.8,hall=.6,room=.2,lp=1700)
hn=S.track('cor','hornmute',gain=2.5,pan=.34,width=1.,hall=1.,dry=.65,lp=1500)
vc=S.track('celli','celli',gain=1.5,pan=.28,width=1.3,hall=.75,lp=1600)
va=S.track('altos','violas',gain=.5,pan=.08,width=1.4,hall=.8,lp=1900)
v1=S.track('violons','violins',gain=-.5,pan=-.32,width=1.5,hall=.9,lp=2200)
cb=S.track('basses','bass',gain=1.5,pan=.06,width=.8,hall=.5,lp=600)
vh=S.track('vague_hautes','ooh',gain=3,pan=0,width=.8,hall=1.,dry=.7,lp=1100,eq=[(300,2,1.),(1100,-4,.9)])
vb=S.track('vague_basses','choir',gain=3,pan=0,width=.8,hall=1.,dry=.7,lp=700,eq=[(270,3,1.),(900,-6,.9)])
for q in(v1,va): q.fx=larg(1.25)
B=lambda m,b=0.:(m-1)*7+b
# accords : basse, quinte (ou plus proche), deux notes du milieu
C={'Dm':('D2','A2',['F3','A3']),'F':('F2','C3',['F3','A3']),'C':('C2','G2',['E3','G3']),'G':('G2','D3',['G3','B3']),'Am':('A1','E2',['E3','A3']),'Am7':('A1','G2',['E3','C4']),'Em':('E2','B2',['E3','G3'])}
P1=['Dm','F','C','Dm','F','Am','Dm','Dm']; P2=['Dm','Dm','G','Dm','C','Em','Am','Am7']; TH_=['Dm','C','F','Am7','Am','F','C','Am']
def pas(m,c,g,court=True,harpe=0.):
    """un pas long, un pas court. Pincé, jamais frappé"""
    x,y,mid=C[c]; lo=lambda p,k:p if P(p)>=k else P(p)+12
    bp.note(B(m),3.4,lo(x,28),g,jit=.012,rel=.7); pc.note(B(m),3.2,P(x)+12,g-.08,jit=.012,rel=.6)
    if court: pc.note(B(m,4),2.4,lo(y,36),g-.09,jit=.012,rel=.6)
    if harpe:
        for i,p in((0,lo(x,36)),(1,mid[0]),(2,mid[1]),(3,P(mid[0])+12),(4,lo(y,36)),(5,mid[1]),(6,mid[0])): hp.note(B(m,i),2.2 if i in(0,4) else 1.5,p,harpe+(.05 if i in(0,4) else -.04)+rng.normal(0,.015),jit=.012,rel=.9)
def vague(m,c,g,sens=1,duree=3.8,b=0.):
    """des gens qui se lèvent au passage de quelque chose, l'un après l'autre, et se recouchent"""
    _,y,mid=C[c]; t0=S.t(B(m,b)); k=8; H=[P(mid[0]),P(mid[1]),P(mid[0])+12,P(mid[1])]
    for i in range(k):
        pa=sens*(-.9+1.8*i/(k-1)); a=t0+duree*i/(k-1)+rng.uniform(-.06,.06); e=g-.10*abs(2*i/(k-1)-1)
        vb.play(max(0,a),1.9,P(y)+12 if P(y)<48 else P(y),f(.04,e,e-.05,.04),att=.5,rel=.9,ens=1,pan=pa); q=H[i%4]; vh.play(max(0,a+.12),1.7,q+12 if q<53 else q,f(.04,e-.06,e-.10,.04),att=.45,rel=.9,ens=1,pan=pa)
def chante(trk,m0,L,g,tr=0,vib=5,att=.10,arc=(0,.05,.04,-.03),n=56.,**k):
    for i,(b,d,p) in enumerate(L):
        a=g+float(np.interp(b,[0,n*.3,n*.65,n],arc))+(.02 if b%7==0 else -.02); fin=i+1==len(L) or L[i+1][0]-(b+d)>.6 or d>=7
        if inst(trk.ins)['kind']=='sus': trk.note(B(m0,b),d+(-.3 if fin else .10),p,f(a-.07,a,a-.05) if d<=4 else f(a-.07,a,a-.05,a-.22),tr=tr,jit=.012,att=att,vib=vib,rel=.6 if fin else .16,**k)
        else: trk.note(B(m0,b),d+(2 if fin else .4),p,a,tr=tr,jit=.014,rel=.9 if fin else .5)
R1=[(0,4,'A4'),(4,3,'D5'),(7,4,'C5'),(11,3,'A4'),(14,7,'G4'),(21,6.5,'A4'),(28,4,'F4'),(32,3,'G4'),(35,4,'A4'),(39,3,'C5'),(42,11,'D5')]
R2=[(0,4,'A4'),(4,3,'D5'),(7,4,'F5'),(11,3,'E5'),(14,4,'D5'),(18,3,'B4'),(21,6.5,'A4'),(28,4,'G4'),(32,3,'A4'),(35,4,'B4'),(39,3,'G4'),(42,11,'A4')]
AIR=[(0,4,'D4'),(4,3,'A4'),(7,4,'G4'),(11,3,'E4'),(14,7,'F4'),(21,10,'C4')]; APRES=[(35,4,'A4'),(39,3,'C5'),(42,4,'G4'),(46,3,'E4'),(49,6.5,'A4')]
def tapis(trk,m0,L,g,h,att=.5,rel=.9,ens=2,tr=0,**k):
    i=0
    while i<len(L):
        j=i
        while j+1<len(L) and h(C[L[j+1]])==h(C[L[i]]): j+=1
        trk.note(B(m0+i),(j-i+1)*7-.4,h(C[L[i]]),f(g-.12,g,g,g-.12),jit=.012,att=att,rel=rel,ens=ens,tr=tr,**k); i=j+1
mi=lambda c:c[2]; ba=lambda c:c[0]
# ═ 1-8 : les pas. Une vague
for m,c in zip(range(1,9),['Dm','Dm','Am','Am','Dm','F','C','Am']): pas(m,c,.50 if m>2 else .46,court=m!=8)
vague(3,'Am',.50); vague(7,'C',.54)
# ═ 9-24 : la ronde. Une clarinette dans le grave
for i,c in enumerate(P1): pas(9+i,c,.50,harpe=.40)
for i,c in enumerate(P2): pas(17+i,c,.50,harpe=.42)
chante(cl,9,R1,.58); chante(cl,17,R2,.60); vague(15,'Dm',.50); vague(23,'Am',.54,-1)
tapis(va,17,P2,.42,mi)
# ═ 25-32 : l'air, au cor bouché, très loin ; il lui manque sa fin
for i,c in enumerate(TH_): pas(25+i,c,.48,court=i not in(3,7))
chante(hn,25,AIR,.60,vib=3,att=.14); chante(vc,25,AIR,.50,tr=-12,ens=2,vib=0,att=.16); chante(hn,25,APRES,.54,vib=3,att=.14); vague(28,'Am7',.54); tapis(cb,25,TH_,.46,ba)
# ═ 33-41 : la lampe passe dans les rangées : des vagues, l'une derrière l'autre, d'un bord à l'autre
for i,c in enumerate(['F','F','C','C','Dm','Dm','Am','Am','Am7']): pas(33+i,c,.46,court=i%2==0)
for m,c,g,s in((33,'F',.58,1),(35,'C',.60,-1),(37,'Dm',.62,1),(39,'Am',.58,-1)): vague(m,c,g,s,3.4)
for b,p in((B(34,4),'C5'),(B(36,4),'B4'),(B(38,4),'A4'),(B(40,4),'G4')): pn.note(b,4,p,.44,jit=.015,rel=1.)
# ═ 42-57 : la ronde, tout le monde
for i,c in enumerate(P1): pas(42+i,c,.54,harpe=.44)
for i,c in enumerate(P2): pas(50+i,c,.54,harpe=.46)
chante(v1,42,R1,.60,ens=3,vib=0,att=.13); chante(cl,42,R1,.52,tr=-12); chante(v1,50,R2,.62,ens=3,vib=0,att=.13); chante(rc,50,R2,.52)
tapis(va,42,P1,.50,mi); tapis(va,50,P2,.52,mi); tapis(vc,42,P1,.50,ba,tr=12); tapis(vc,50,P2,.52,ba,tr=12); tapis(cb,42,P1,.48,ba); tapis(cb,50,P2,.50,ba); vague(48,'Dm',.56); vague(56,'Am',.60,-1)
# ═ 58-66 : l'air, large, aux violons
for i,c in enumerate(TH_+['Am']): pas(58+i,c,.50,court=i not in(3,7,8))
chante(v1,58,AIR,.62,ens=3,vib=0,att=.15); chante(va,58,AIR,.54,ens=2,vib=0,att=.15); chante(cl,58,APRES,.54); tapis(vc,58,TH_,.48,mi,ens=2); tapis(cb,58,TH_,.48,ba); vague(61,'Am7',.58); vague(65,'Am',.50,-1)
# ═ 67-82 : il ne reste que les pas, et un piano qui se rappelle la ronde ; ils s'éloignent
for i,c in enumerate(P1): pas(67+i,c,.51,court=i%4!=3)
chante(pn,67,R1,.60); vague(73,'Dm',.52)
for i,c in enumerate(['F','C','Am','Am','F','C','Am','Am7']): pas(75+i,c,.50-.006*i,court=i in(0,2,4))
vague(77,'Am',.52,-1); vague(80,'C',.46)
for b,p in((B(76,0),'E4'),(B(78,0),'G4'),(B(80,4),'E4')): pn.note(b,5,p,.52,jit=.015,rel=1.1)
if __name__=='__main__':
    render(S,hall=ir(4.2,.026,seed=241,bright=.62),target=-20,comp_kw=dict(thr=-25,ratio=1.35,att=.1,rel=.7),width=1.,table=28,wetg=.68)
