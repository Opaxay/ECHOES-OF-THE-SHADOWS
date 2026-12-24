"""LA MÈRE, L'ENFANT, LES MOURANTS. Une seule langue, qui n'existe pas : la phrase retournée. À chacun son corps, son âge, sa gorge.
Règle apprise à l'analyse : dès qu'on ajoute trop de souffle, de rauque ou d'écho, l'oreille n'entend plus un humain. On choisit le bon passage réel, et on y touche peu."""
from base import *
from lib import _sm
MERE=dict(corps=.965,souffle=1.2,aspire=.4)
def _mere(y): return peak(peak(shelf(y,5200,-3),260,.8,2),2700,1.2,1.5)
def _larmes(cle,v,a,z,clair=5200):
    """de vraies larmes, ralenties jusqu'à la taille d'une gorge adulte, et retournées"""
    x=vitesse(hp(prend(cle),110)[::-1].copy(),v)[N(a):N(z)]; return rms(fade(lp(x,clair),.02,.09))

# ───── la mère ─────
def mother_voice(rng,k):
    """0 tendre  1 berceuse  2 inquiète  3 inquiète et pressée  4 suppliante  5 suppliante, à bout"""
    if k==0: y,f=dit(31,.14,1.90,[(0,208),(.35,233),(.8,220),(1.3,196),(1.8,175),(2.3,165)],2.2,rng,**MERE)
    elif k==1: y,f=dit(9,.74,2.10,[(0,196),(.3,208),(.62,262),(1.0,262),(1.25,233),(1.65,196),(1.9,208),(2.45,175)],2.2,rng,**MERE,tremble=(.007,5))
    elif k==2: y,f=dit(3,1.82,3.21,[(0,208),(.3,247),(.6,220),(.95,262),(1.25,349),(1.45,330)],1.45,rng,**MERE)
    elif k==3: a,_=dit(15,3.29,4.28,[(0,247),(.25,294),(.5,262),(.85,311)],.90,rng,**MERE); b,_=dit(16,.54,1.81,[(0,233),(.3,277),(.55,233),(.8,294),(1.05,370)],1.12,rng,**MERE); y=colle((0,a,1),(.99,b,1.05))
    elif k==4: y,f=dit(29,.14,2.39,[(0,294),(.3,370),(.6,349),(.85,277),(1.1,330),(1.45,392),(1.8,311),(2.3,220)],2.35,rng,**MERE,brise=.35,tremble=(.018,6.3)); y=rms(rauque(y,f,rng,.0003,.2,.3))
    else: y,f=dit(32,1.47,2.89,[(0,220),(.4,262),(.9,233),(1.4,196),(1.9,175),(2.3,156)],1.95,rng,corps=.965,souffle=1.5,aspire=.5,brise=.5,tremble=(.018,5.5)); y=rms(rauque(y,f,rng,.0004,.3,.35))
    return chez(echo_avant(fade(_mere(y),.02,.12),.42,.21),part=.05)
def mother_sob(rng,k):
    """0 sanglots hoquetés  1 un sanglot, puis la plainte  2 la plainte se casse  3 tout bas, les dents serrées"""
    y=[lambda:_larmes('larmes3',.62,2.38,4.42),lambda:_larmes('larmes2',.62,1.12,3.05),lambda:_larmes('larmes3',.60,5.05,6.95),lambda:_larmes('larmes4',.66,.05,1.75,3600)][k]()
    return chez(echo_avant(_mere(y),.22,.20),part=.05)
def _halete(cle,a,z,v=1.,clair=9000): return rms(fade(lp(vitesse(debruite(hp(prend(cle),160),6,1.2,.15)[::-1].copy(),v)[N(a):N(z)],clair),.012,.10))
def mother_breath(rng,k):
    """0 hoquet d'effroi, puis plus rien  1 elle souffle en tremblant  2 deux hoquets  3 elle retient, longtemps, puis lâche"""
    if k==0: y=_halete('souffle_f2',2.98,3.98); y*=env([(0,1),(.45,1),(.62,.35),(1.,.2)],1.)[:len(y)]
    elif k==1: y=_halete('halete1',2.58,4.00,.95); t=T(len(y)); y*=1-.38*(.5+.5*np.sin(2*np.pi*6.8*t+2*np.sin(3*t)))*np.clip(t/.3,0,1)
    elif k==2: y=_halete('souffle_f',9.50,10.75)
    else: y=_halete('soupir1',.02,1.02,.80)
    return chez(echo_avant(shelf(y,6500,-2),.10,.14),part=.04)
def mother_scream(rng,k):
    """Pas un cri aigu de cinéma : un vrai hurlement, ralenti et retourné, trop grave et trop long, avec tous ses pleurs dessous. Il finit sans air."""
    o=lambda c,v,a,z,lo=130: rms(fade(vitesse(hp(prend(c),lo)[::-1].copy(),v)[N(a):N(z)],.03,.2)); cri=lambda: rms(vitesse(prend('cri',.55,1.75),.8))
    if k==0: y=colle((0,o('strident',.62,0,3),1),(.15,o('larmes1',.72,3.,4.8),.62),(.95,o('larmes2',.72,2.05,3.2),.42),(.05,cri(),.28))
    else: y=colle((0,o('larmes1',.66,3.05,3.75)*np.linspace(.2,1,N(.7))**2,.45),(.55,o('strident',.52,0,3),1),(.70,o('larmes1',.72,2.4,4.6),.62),(1.75,o('larmes2',.68,2.2,3.3),.45),(.62,cri(),.3))
    p=np.abs(y).max(); y=np.tanh(y/p*1.7)*p*.75; n=len(y); y=shelf(y,7000,-3)
    y=colle((0,fade(y,.01,.25),1),(n/SR-.10,_halete('souffle_f2',2.98,3.55),.16)); return chez(echo_avant(y,.12,.18,clair=3000),'nef',.05,3500)

# ───── l'enfant ─────
PETIT=dict(corps=1.30,souffle=1.1,aspire=.3)
def _derriere(y,k=1.):
    """une porte de bois entre lui et nous : le haut s'arrête, le panneau résonne"""
    return shelf(peak(y,430,2.,2*k),3800,-7*k)
def child_call(rng,k):
    """deux notes, la seconde plus basse : l'appel que tous les enfants connaissent.  0 il appelle  1 il demande  2 il a peur  3 il n'appelle presque plus"""
    if k==0: y,_=dit(11,1.26,2.20,[(0,440),(.22,494),(.42,494),(.50,392),(.80,392),(1.0,349)],.98,rng,**PETIT)
    elif k==1: y,_=dit(2,.21,.92,[(0,415),(.2,466),(.36,466),(.46,392),(.7,440),(1.0,554)],.95,rng,**PETIT)
    elif k==2: a,_=dit(19,2.27,3.04,[(0,440),(.25,523),(.6,392)],.62,rng,**PETIT); b,_=dit(13,.34,1.15,[(0,440),(.2,494),(.4,370),(.75,330)],.72,rng,**PETIT,tremble=(.015,7)); y=colle((0,a,1),(.70,b,.85))
    else: y,_=dit(29,.19,.82,[(0,370),(.25,415),(.5,349),(.85,311)],.85,rng,corps=1.28,souffle=1.3,aspire=.4,tremble=(.015,6))
    return chez(_derriere(echo_avant(fade(y,.02,.12),.16,.11)),part=.035)
def child_laugh(rng,k):
    """0 et 1 retournés : le rire est aspiré au lieu d'être lancé  2 et 3 à l'endroit, précédés de leur écho : il est tout près"""
    x=debruite(hp(prend('rire_fille'),230),5,1.1,.2); r=vitesse(x[::-1].copy(),[.85,.95,1,1][k]) if k<2 else vitesse(x,[1,1,.90,.94][k]); a,z=[(3.42,4.92),(3.00,4.05),(.40,1.62),(1.02,1.86)][k]; y=rms(fade(r[N(a):N(z)],.01,.07)); e=env([(0,1),(1,.62)],1); y*=np.interp(np.linspace(0,1,len(y)),np.linspace(0,1,len(e)),e)
    y=rms(shelf(y,7500,-3)); y=np.r_[y,np.zeros(N(.24))]; s=_halete('souffle_f2',3.02,3.26,1.12); y[-len(s):]+=s*.14*(k!=1)      # il reprend son souffle
    return chez(echo_avant(y,.22,.20),part=.05)
def child_cough(rng,k):
    """Un seul coup par prise : le geste en enchaîne trois. Petite poitrine, bronches pleines, l'air qui siffle au retour."""
    cle,a,z,v=[('toux1',.24,.74,1.24),('toux3',.20,.74,1.32),('toux1',1.22,1.80,1.22),('toux2',1.60,2.05,1.28)][k]; x=vitesse(debruite(hp(prend(cle,a,z),110),5,1.1,.2),v); i=max(0,int(np.argmax(np.abs(x)>np.abs(x).max()*.15))-N(.010)); x=fade(rms(x[i:]),.002,.08); n=len(x); e=_sm(np.abs(x),.02); e/=e.max()
    glaire=np.zeros(n)          # le mucus : des bulles qui claquent dans la voix
    for _ in range(int(n/SR*60)): L=N(rng.uniform(.006,.020)); p=rng.integers(0,max(1,n-L)); f=rng.uniform(280,1100); q=T(L); glaire[p:p+L]+=np.sin(2*np.pi*(f*q+rng.uniform(4000,16000)*q*q))*np.hanning(L)*e[p]*rng.uniform(.3,1)
    y=x+rms(glaire)*[.16,.28,.14,.24][k]; am=lp(x[:N(.12)][::-1],2600); am=fade(am,.05,.004)*np.linspace(0,1,len(am))**2*.14; y=np.r_[am,y]      # l'écho d'avant, très court : la toux tombe sur le geste
    d=[.34,.42,.30,.46][k]; t=T(N(d)); s=sum(g*np.sin(2*np.pi*np.cumsum(f*(1+.05*np.sin(2*np.pi*6*t+f))+60*t/d)/SR) for f,g in ((870,1),(1310,.55),(2240,.3)))*(t/d)**1.4*np.clip((d-t)/.03,0,1); ins=cale(_halete('souffle_f2',3.0,3.0+d,1.15),len(t))
    return chez(colle((0,y,1),(len(y)/SR-.02,ins+.16*rms(s),[.10,.14,.08,.15][k])),part=.04)

# ───── ceux qui meurent ─────
HOMMES=[('psalmodie5',.05,3.9),('psalmodie6',.2,4.3),('psalmodie3',.1,3.6),('psalmodie1',.1,3.2),('psalmodie2',.1,3.2),('psalmodie4',.1,3.2)]
FEMMES=[(1,2.45,4.59),(5,5.45,8.10),(13,.29,2.58),(18,2.94,4.82),(21,3.62,5.65),(23,4.51,6.60),(27,3.48,5.82),(30,3.65,5.90),(31,2.17,4.14),(12,3.96,5.29)]
def _homme(rng,cle,a,z,hau,d,**k):
    x=debruite(hp(prend(cle),65),8,1.2,.12)[::-1]; x=fade(x[N(a):min(N(z),len(x))].copy(),.03,.05); y,f=intonation(x,hau,[(0,0),(len(x)/SR,d)],rng=rng,lo=70,hi=300,**k); return rms(y),f
def dying_murmur(rng,k):
    """quatre à six bouches qui n'ont plus d'eau. Aucune ne parle à une autre."""
    D=[3.4,3.8,3.2,4.0,3.5,3.0][k]; b=np.zeros(N(D+.8)); n=[5,4,6,5,3,4][k]; h_=rng.permutation(len(HOMMES)); f_=rng.permutation(len(FEMMES))
    for j in range(n):
        g=[1,.62,.42,.32,.26,.2][j]
        if j%2==(k%2): cle,a,z=HOMMES[h_[j]]; h=rng.uniform(84,112); d=min(D-.1,3.0*rng.uniform(.95,1.2)); a+=rng.uniform(0,.5); y,f=_homme(rng,cle,a,min(a+d/1.12,z),[(u,h*2**(rng.normal(0,1.2)/12-.2*u/d)) for u in np.linspace(0,d,7)],d,corps=rng.uniform(.94,1.04),souffle=1.15,brise=.15)
        else: i,a,z=FEMMES[f_[j]]; h=rng.uniform(150,200); d=min(D-.1,(z-a)*rng.uniform(1.1,1.3)); y,f=dit(i,a,z,[(u,h*2**(rng.normal(0,1.2)/12-.2*u/d)) for u in np.linspace(0,d,7)],d,rng,corps=rng.uniform(.92,1.0),souffle=1.3,brise=.2,aspire=.5)
        y=rms(lp(rauque(y,f,rng,.0003,.18,.25),[5200,4200,3400,2800,2400,2100][j])); t=0 if j==0 else rng.uniform(0,max(.05,D-len(y)/SR)); y=fade(y,.12,.3)[:len(b)-N(t)]; b[N(t):N(t)+len(y)]+=y*g
    if k in (1,4): s=rms(debruite(hp(prend('gorgee',.95,1.42),90),6)); b[N(D*.62):N(D*.62)+len(s)]+=lp(s,2500)*.22      # une gorge avale à vide
    for _ in range(8): t=rng.uniform(.3,D-.3); s=tick(rng,(1300,4200),(.001,.004),3); b[N(t):N(t)+len(s)]+=s*.010      # lèvres sèches
    return chez(b[:N(D)]*env([(0,0),(.4,1),(D-.8,1),(D,0)],D),'crypte',.06,2600)
def dying_terror(rng,k):
    """tous retiennent leur souffle au même instant, puis la plainte monte et tremble"""
    D=[2.5,2.8,2.3][k]; b=np.zeros(N(D+.6)); o=lambda c,v,a,z: vitesse(hp(prend(c),90)[::-1].copy(),v)[N(a):N(z)]
    def pose(y,t,g,fi=.05,fo=.45): y=fade(rms(y),fi,fo)[:len(b)-N(t)]; b[N(t):N(t)+len(y)]+=y*g
    for j,(cle,a,z) in enumerate([('souffle_f2',2.98,3.45),('halete1',2.62,3.06),('halete4',.02,.45),('souffle_h',.02,.55)]): pose(_halete(cle,a,z),.012*j,[.55,.45,.4,.4][j],.004,.06)
    d=D-.45; pose(lp(o('larmes2',[.72,.66,.76][k],2.0,2.0+d),5200),.34,1); pose(lp(o('larmes3',[.72,.76,.66][k],[2.4,3.9,2.6][k],[2.4,3.9,2.6][k]+d-.2),4600),.50,.7)      # les femmes
    pose(o(['rale3','rale2','rale4'][k],1,0,d),.42,.65); pose(o(['rale2','rale4','rale3'][k],.92,.1,d),.62,.45); pose(o('plaintes',.90,[.0,9.,11.6][k],[1.4,10.4,13.][k]),.75,.40)      # les hommes
    return chez(lp(b,6500)[:N(D+.2)],'crypte',.07,3000)
def dying_relief(rng,k):
    """ils boivent, puis tout se relâche : des soupirs qui descendent, un reste de voix heureuse"""
    D=[3.0,3.3,2.7][k]; b=np.zeros(N(D+.6)); s=rms(debruite(hp(prend('gorgee',.95,1.42),90),6))
    def pose(y,t,g,fi=.03,fo=.3): y=fade(rms(y),fi,fo)[:len(b)-N(t)]; b[N(t):N(t)+len(y)]+=y*g
    pose(lp(s,3200),0,.36,.004,.05); w=.0
    if k==1: pose(lp(vitesse(s,1.12),3200),.42,.26,.004,.05); w=.35
    for j,(cle,a,z,v,g) in enumerate([('soupir1',.06,.95,.90,1),('soupir2',.08,.85,.78,.75),('gorge6',.0,.8,.80,.5),('soupir1',.06,.95,.68,.5)]): pose(lp(vitesse(hp(prend(cle,a,z),90),v*rng.uniform(.96,1.04)),[7000,4800,3600,3000][j]),.50+.32*j+rng.uniform(0,.08)+w,g)
    for j in range(2): c,h=[(.95,172),(1.,98)][j]; d=rng.uniform(1.3,1.7); y=dit(30,4.83,5.38,[(0,h*1.2),(.3,h*1.26),(d*.6,h),(d,h*.84)],d,rng,corps=c,souffle=1.4,aspire=.4)[0] if j==0 else _homme(rng,'psalmodie6',1.0,1.0+d*.8,[(0,h*1.2),(.3,h*1.26),(d*.6,h),(d,h*.84)],d,corps=1.,souffle=1.3)[0]; pose(lp(y,2600),.80+.35*j+w,[.34,.30][j],.2,.5)
    return chez(b[:N(D+.3)]*env([(0,1),(D-.7,1),(D+.3,0)],D+.3),'crypte',.08,2800)

SONS={'mother_voice':(mother_voice,6,dict(cible=-19,fin=.25)),'mother_sob':(mother_sob,4,dict(cible=-21,fin=.2)),'mother_breath':(mother_breath,4,dict(cible=-24,fin=.12)),'mother_scream':(mother_scream,2,dict(cible=-13.5,fin=.3)),
 'child_call':(child_call,4,dict(cible=-21,fin=.2)),'child_laugh':(child_laugh,4,dict(cible=-20,fin=.12)),'child_cough':(child_cough,4,dict(cible=-20,fin=.1)),
 'dying_murmur':(dying_murmur,6,dict(cible=-23,fin=.6,debut=.12)),'dying_terror':(dying_terror,3,dict(cible=-17,fin=.4)),'dying_relief':(dying_relief,3,dict(cible=-20.5,fin=.5))}
