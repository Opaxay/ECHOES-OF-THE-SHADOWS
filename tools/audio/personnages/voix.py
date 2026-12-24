"""LA MÈRE, L'ENFANT, LES MOURANTS. Une seule langue, qui n'existe pas : la phrase retournée. À chacun son corps, son âge, sa gorge."""
from base import *
from lib import _sm
MERE=dict(corps=.965,souffle=1.5)
def _mere(y,g=1.): return peak(peak(shelf(y,5200,-4),260,.8,2.5),2700,1.2,1.5)*g

# ───── la mère ─────
def mother_voice(rng,k):
    """0 tendre  1 berceuse  2 inquiète  3 inquiète et pressée  4 suppliante  5 suppliante, à bout"""
    if k==0: y,f=dit(31,.14,1.90,[(0,208),(.35,233),(.8,220),(1.3,196),(1.8,175),(2.3,165)],2.25,rng,**MERE)
    elif k==1: y,f=dit(9,.74,2.10,[(0,196),(.3,208),(.62,262),(1.0,262),(1.25,233),(1.65,196),(1.9,208),(2.45,175)],2.5,rng,**{**MERE,'souffle':1.8},tremble=(.008,5))
    elif k==2: y,f=dit(3,1.82,3.21,[(0,208),(.3,247),(.6,220),(.95,262),(1.25,349),(1.45,330)],1.45,rng,**MERE)
    elif k==3: 
        a,_=dit(15,3.29,4.28,[(0,247),(.25,294),(.5,262),(.85,311)],.86,rng,**MERE); b,_=dit(16,.54,1.81,[(0,233),(.3,277),(.55,233),(.8,294),(1.05,370)],1.1,rng,**MERE); y=colle((0,a,1),(.98,b,1.05))
    elif k==4:
        y,f=dit(29,.14,2.39,[(0,294),(.3,370),(.6,349),(.85,277),(1.1,330),(1.45,392),(1.8,311),(2.3,220)],2.35,rng,**MERE,brise=.55,tremble=(.022,6.3)); y=rms(rauque(y,f,rng,.0005,.4,.4))
    else:
        y,f=dit(32,1.47,2.89,[(0,220),(.4,262),(.9,233),(1.4,196),(1.9,175),(2.3,156)],2.3,rng,corps=.965,souffle=3.2,brise=.8,tremble=(.02,5.5)); y=rms(rauque(y,f,rng,.0006,.55,.5))
    return chez(echo_avant(fade(_mere(y),.02,.12),.42))
def _pleur(rng,coups,i,a,z,corps=.965,souffle=2.2):
    """des sanglots : la même voyelle chassée par saccades, chaque coup plus bas que le précédent. coups [(t, durée, Hz haut, Hz bas, force)]"""
    b=np.zeros(N(coups[-1][0]+coups[-1][1]+.25))
    for n,(t,d,h,l,g) in enumerate(coups):
        dz=rng.uniform(-.03,.03); y,f=dit(i,a+dz,z+dz,[(0,h*.93),(.05,h),(d*.6,(h*l)**.5),(d,l)],d,rng,corps=corps,souffle=souffle,aspire=.9,brise=.45,tremble=(.03,7.5)); y=rauque(y,f,rng,.0006,.35,.5); e=env([(0,0),(.035,1),(d*.45,.7),(d,0)],d); y=rms(_mere(y))[:len(e)]*e[:len(y)]; b[N(t):N(t)+len(y)]+=y*g
        s=lp(hp(noise(.16,rng),700),3600)*np.exp(-T(N(.16))/.05); b[N(t+d*.8):N(t+d*.8)+len(s)]+=s*.028*g      # l'air part avec la voix
    return b
def mother_sob(rng,k):
    if k==0: p=_pleur(rng,[(0,.30,392,311,.8),(.36,.24,370,294,1),(.66,.22,349,262,.85),(.93,.38,330,196,.7)],3,1.95,2.45); y=colle((0,p,1),(1.42,inspire(rng,.44,saccades=8.5),.34))
    elif k==1: p=_pleur(rng,[(0,.62,440,262,1),(.78,.20,311,247,.6),(1.02,.18,294,233,.5)],31,4.95,5.60); y=colle((0,inspire(rng,.26),.30),(.30,p,1))
    elif k==2: p=_pleur(rng,[(0,.20,330,277,.6),(.25,.18,349,277,.75),(.48,.18,349,262,.85),(.70,.18,330,247,.7),(.95,.50,294,165,.65)],19,2.30,2.85,souffle=2.8); y=colle((0,inspire(rng,.40,saccades=9),.30),(.46,p,1))
    else: p=_pleur(rng,[(0,.95,262,175,.8)],20,.95,1.50,souffle=3.4); y=colle((0,p,1),(1.04,inspire(rng,.55,saccades=7),.30))       # presque sans voix
    return chez(echo_avant(fade(y,.01,.1),.20,.26))
def mother_breath(rng,k):
    """0 hoquet d'effroi  1 expiration qui tremble  2 hoquet, puis la voix échappe  3 elle retient, longtemps, puis lâche"""
    ex=lambda cle,a,z,d,tr: (lambda x: rms(x*env([(0,0),(.05,1),(d*.5,.6),(d,0)],d)[:len(x)]*(1-tr*(.5+.5*np.sin(2*np.pi*7.2*T(len(x))+2*np.sin(3*T(len(x))))))))(vitesse(debruite(hp(prend(cle,a,z),200),8),(z-a)/d*1.001)[:N(d)])
    if k==0: y=colle((0,inspire(rng,.34),1.),(.62,ex('souffle_f2',.95,1.35,.55,.7),.38))
    elif k==1: y=colle((0,ex('souffle_f2',1.75,2.15,1.05,.8),.8),(1.12,inspire(rng,.42,saccades=8),.5))
    elif k==2: v,_=dit(20,.95,1.50,[(0,330),(.1,349),(.5,208)],.5,rng,corps=.965,souffle=4,brise=.7,tremble=(.03,8)); y=colle((0,inspire(rng,.28,a=2.55,z=2.95),1.),(.40,fade(_mere(v),.03,.2),.42),(.42,ex('souffle_f2',3.45,3.95,.6,.6),.35))
    else: y=colle((0,inspire(rng,.62,saccades=5.5),.8),(1.02,ex('souffle_f2',.95,1.35,.85,.6),.8))
    return chez(shelf(y,6000,-3),part=.05)
def mother_scream(rng,k):
    """Pas un cri aigu : une voix qui monte, se déchire, et finit sans air."""
    def tenue(cle,a,z,hau,d,corps,sub,br,lo=150,hi=1500): x=hp(prend(cle,a,z),120); y,f=intonation(x,hau,[(0,0),(len(x)/SR,d)],corps,1.15,.8,rng,lo,hi,brise=br,tremble=(.018,6.8)); return rms(rauque(y,f,rng,.0009,sub,.55))
    if k==0:
        D=1.75; h=[(0,277),(.14,466),(.35,587),(.8,622),(1.05,587),(1.10,740),(1.22,554),(1.5,415),(1.75,262)]
        v=tenue('colere',.62,1.02,h,D,.94,.55,.35)+.55*tenue('cri',.70,1.24,[(t,f*1.003) for t,f in h],D,.90,.65,.5)+.45*tenue('colere',.63,1.0,[(t,f*.5) for t,f in h],D,.90,.6,.2,150,900); e=env([(0,0),(.07,.7),(.3,1),(1.0,1),(1.45,.55),(1.75,0)],D)
    else:   # d'abord rien ne sort
        D=2.1; h=[(0,196),(.22,233),(.5,440),(.8,523),(1.2,494),(1.34,659),(1.42,466),(1.8,294),(2.1,175)]
        v=tenue('colere',.60,1.03,h,D,.92,.7,.6)+.5*tenue('cri',.72,1.26,h,D,.88,.7,.6)+.6*tenue('colere',.62,1.0,[(t,f*.5) for t,f in h],D,.88,.7,.3,150,900); e=env([(0,0),(.12,.16),(.30,.30),(.55,1),(1.25,.95),(1.6,.5),(2.1,0)],D)
    n=min(len(v),len(e)); v=v[:n]*e[:n]; m=np.abs(v).max(); v=np.tanh(v/m*2.6)*m*.6; v=peak(peak(shelf(v,5500,-3),1250,.7,4),320,.9,3)      # la gorge sature, pas le micro
    air=rms(lp(hp(noise(.7,rng),500),3000)*env([(0,0),(.12,1),(.7,0)],.7)); y=colle((0,rms(v),1),(D-.42,air,.16),(D+.30,inspire(rng,.42,saccades=7),.17)); return chez(echo_avant(y,.16,.30,clair=3000),'nef',.10,3500)

# ───── l'enfant ─────
PETIT=dict(corps=1.235,souffle=1.5)
def _derriere(y,k=1.):
    """une porte de bois entre lui et nous : le haut s'arrête, le panneau résonne"""
    return lp(peak(peak(y,430,2.2,4*k),980,2.5,2*k),5200-3100*k,2)
def child_call(rng,k):
    """deux notes, la seconde plus basse : l'appel que tous les enfants connaissent"""
    if k==0: y,_=dit(17,.69,1.45,[(0,440),(.22,494),(.42,494),(.50,392),(.80,392),(1.0,349)],.98,rng,**PETIT)
    elif k==1: y,_=dit(21,.93,1.56,[(0,415),(.2,466),(.36,466),(.46,392),(.7,440),(1.1,587)],1.1,rng,**PETIT,tremble=(.012,6))
    elif k==2: a,_=dit(14,.14,.72,[(0,466),(.2,523),(.55,392)],.55,rng,**PETIT,brise=.4,tremble=(.02,7)); b,_=dit(14,4.70,5.18,[(0,440),(.15,494),(.35,370),(.6,311)],.62,rng,**PETIT,brise=.5,tremble=(.03,7)); y=colle((0,a,1),(.68,b,.85))
    else: y,f=dit(11,.63,1.16,[(0,349),(.25,392),(.5,330),(.85,277),(1.1,247)],1.1,rng,corps=1.235,souffle=3.4,brise=.8,tremble=(.03,6)); y=rauque(y,f,rng,.0004,.3,.4)      # il n'appelle presque plus
    return chez(_derriere(echo_avant(fade(y,.02,.12),.30,.32),.8),part=.08)
def _eclats(x,seuil=.10,mini=.035):
    """découpe un rire en éclats [(début, fin)]"""
    e=_sm(np.abs(x),.012); e/=e.max(); m=sg.find_peaks(e,height=seuil,distance=N(.075),prominence=.06)[0]; c=[0]+[a+int(np.argmin(e[a:b])) for a,b in zip(m[:-1],m[1:])]+[len(x)]; return [(a,b) for a,b in zip(c[:-1],c[1:]) if b-a>N(mini)]
def child_laugh(rng,k):
    """chaque éclat est retourné sur place : le rire garde son élan, mais il est aspiré au lieu d'être lancé"""
    x=debruite(hp(prend('rire_fille'),260),6); x=x[N([.10,.98,2.28,2.93][k]):N([1.12,1.92,2.98,3.74][k])]; b=np.zeros(len(x)+N(.2))
    for n,(a,z) in enumerate(_eclats(x)): s=x[a:z]; r=.72*fade(s[::-1].copy(),.006,.010)+.45*fade(s.copy(),.004,.012); b[a:a+len(r)]+=r
    b=vitesse(b,[.93,.90,.96,.92][k]); y=rms(shelf(b,7000,-4)); y=y+.16*rms(aspiration(y,rng)); 
    if k in (1,3): y=colle((0,y,1),(len(y)/SR-.16,inspire(rng,.24,a=.95,z=1.25,clair=8000),.26))      # il reprend son souffle
    return chez(echo_avant(fade(y,.004,.1),.22,.30))
def child_cough(rng,k):
    """Un seul coup par prise : le geste en enchaîne trois. Petite poitrine, bronches pleines, l'air qui siffle au retour."""
    cle,a,z,v=[('toux1',.20,.70,1.20),('toux3',.17,.72,1.30),('toux1',.78,1.24,1.24),('toux2',1.55,2.02,1.26)][k]; x=vitesse(debruite(hp(prend(cle,a,z),110),5),v); i=max(0,int(np.argmax(np.abs(x)>np.abs(x).max()*.12))-N(.012)); x=fade(rms(x[i:]),.002,.08); n=len(x); e=_sm(np.abs(x),.02); e/=e.max()
    glaire=np.zeros(n)          # le mucus : des bulles qui claquent dans la voix
    for _ in range(int(n/SR*70)):
        p=rng.integers(0,max(1,n-N(.03))); f=rng.uniform(280,1100); L=N(rng.uniform(.006,.020)); q=T(L); glaire[p:p+L]+=np.sin(2*np.pi*(f*q+rng.uniform(4000,16000)*q*q))*np.hanning(L)*e[p]*rng.uniform(.3,1)
    y=x*(1+.5*np.clip(lp(rng.standard_normal(n),55)*14,-1,1)*e)+rms(glaire)*[.42,.62,.35,.5][k]
    d=[.34,.42,.28,.46][k]; t=T(N(d)); sif=sum(g*np.sin(2*np.pi*np.cumsum(f*(1+.05*np.sin(2*np.pi*6*t+f))+60*t/d)/SR) for f,g in ((870,1),(1310,.55),(2240,.3)))*(t/d)**1.4*np.clip((d-t)/.03,0,1); ins=inspire(rng,d,a=2.55,z=2.95,saccades=[0,9,0,7][k])
    env_=_sm(np.abs(x),.05); env_/=env_.max(); amorce=fade(lp(x[:N(.16)][::-1],2600),.05,.004); y=np.r_[amorce*.20*np.linspace(0,1,len(amorce))**2,y]      # l'écho d'avant, très court : la toux tombe sur le geste
    return chez(colle((0,y,1),(len(y)/SR-.03,rms(cale(ins,len(t))+.22*rms(sif)),[.17,.22,.14,.24][k])),part=.05)

# ───── ceux qui meurent ─────
def _homme(rng,cle,a,z,hau,d,**k): x=fade(debruite(hp(prend(cle),70),8)[::-1][N(a):N(z)],.03,.05); y,f=intonation(x,hau,[(0,0),(len(x)/SR,d)],rng=rng,lo=70,hi=300,**k); return y,f
CORPS=[(.84,87,3.0),(.88,104,2.4),(.93,139,3.2),(.99,175,2.6),(.80,73,2.2),(1.02,196,3.6),(.90,117,4.0)]      # gorge, hauteur, souffle
PHRASES=[(1,2.45,4.59),(5,5.45,8.10),(7,2.23,4.16),(13,.29,2.58),(18,2.94,4.82),(19,1.75,4.40),(21,3.62,5.65),(23,4.51,6.60),(27,3.48,5.82),(29,.14,2.39),(30,3.65,5.90),(31,2.17,4.14),(12,3.96,5.29),(17,2.96,5.17),(22,4.61,5.93)]
def _sec(rng,b,d,n):
    for _ in range(n): t=rng.uniform(.3,d-.3); s=tick(rng,(1300,4200),(.001,.004),3); j=N(t); b[j:j+len(s)]+=s[:len(b)-j]*.010      # lèvres sèches
    return b
def dying_murmur(rng,k):
    """cinq ou six bouches qui n'ont plus d'eau. Aucune ne parle à une autre."""
    D=[3.4,3.8,3.2,4.0,3.5,3.0][k]; b=np.zeros(N(D+.8)); n=[6,5,6,6,4,5][k]; qui=rng.permutation(7)[:n]; quoi=rng.permutation(len(PHRASES))[:n]
    for j,(q,p) in enumerate(zip(qui,quoi)):
        c,h,s=CORPS[q]; i,a,z=PHRASES[p]; d=(z-a)*rng.uniform(1.15,1.4); g=[1,.8,.6,.5,.4,.35][j]; t=rng.uniform(0,max(.05,D-d-.1))*(j>0); h*=rng.uniform(.95,1.05); hau=[(u,h*2**(rng.normal(0,1.0)/12-.18*u/d)) for u in np.linspace(0,d,6)]
        y,f=dit(i,a,z,hau,d,rng,corps=c*rng.uniform(.98,1.02),souffle=s,brise=.6,aspire=.7); y=rauque(y,f,rng,.0005,.5,.5); y=fade(rms(lp(y,[4200,3200,2600,2200,1900,1700][j])),.12,.3); y=y[:len(b)-N(t)]; b[N(t):N(t)+len(y)]+=y*g
    if k in (1,4): s=rms(debruite(hp(prend('gorgee',.95,1.42),90),6)); b[N(D*.62):N(D*.62)+len(s)]+=lp(s,2500)*.30      # une gorge avale à vide
    b=_sec(rng,b,D,9); return chez(b[:N(D)]*env([(0,0),(.45,1),(D-.9,1),(D,0)],D),'crypte',.12,2600)
def dying_terror(rng,k):
    """tous retiennent leur souffle au même instant, puis la plainte monte et tremble"""
    D=[2.5,2.8,2.3][k]; b=np.zeros(N(D+.5)); m=[('psalmodie5',.3,1.5,98),('psalmodie6',1.2,2.4,117),('psalmodie3',.6,1.8,131)]
    for j in range(4): s=inspire(rng,rng.uniform(.26,.36),['souffle_f2','souffle_h','souffle_f2','halete1'][j],*[(.25,.62),(.35,.95),(2.55,2.95),(.6,1.0)][j]); t=rng.uniform(0,.05); b[N(t):N(t)+len(s)]+=s*[.8,.7,.6,.5][j]
    for j,(cle,a,z,h) in enumerate(m): h*=2**(k*1.5/12); d=D-.62+rng.uniform(-.1,.1); y,f=_homme(rng,cle,a,z,[(0,h),(.25,h*1.26),(.7,h*1.5),(d*.7,h*1.42),(d,h*.9)],d,corps=[.92,.98,1.0][j],souffle=1.6,brise=.5,tremble=(.045,7+j*.6),tenu=False); y=fade(rms(rauque(y,f,rng,.0007,.5,.5)),.05,.45); t=.36+.05*j; b[N(t):N(t)+len(y)]+=y[:len(b)-N(t)]*[.9,.8,.65][j]
    for j,(i,a,z,h) in enumerate([(31,4.95,5.60,277),(20,.95,1.50,330),(3,1.95,2.45,233)]): h*=2**((k-1)/12); d=D-.75; y,f=dit(i,a,z,[(0,h),(.3,h*1.33),(.8,h*1.5),(d*.7,h*1.4),(d,h)],d,rng,corps=[.98,1.02,.92][j],souffle=2.4,brise=.6,tremble=(.05,6.6+j*.7)); y=fade(rms(rauque(y,f,rng,.0006,.45,.5)),.06,.5); t=.40+.07*j; b[N(t):N(t)+len(y)]+=y[:len(b)-N(t)]*[.6,.5,.55][j]
    return chez(lp(b,5200)[:N(D+.2)],'crypte',.14,3000)
def dying_relief(rng,k):
    """ils boivent, puis tout se relâche : des soupirs qui descendent, un reste de voix heureuse"""
    D=[3.0,3.3,2.7][k]; b=np.zeros(N(D+.6)); s=rms(debruite(hp(prend('gorgee',.95,1.42),90),6)); b[:len(s)]+=lp(s,3000)*.42
    if k==1: b[N(.42):N(.42)+len(s)]+=lp(vitesse(s,1.12),3000)[:len(s)]*0+cale(lp(vitesse(s,1.12),3000),len(s))*.30
    for j,(cle,a,z,v,g) in enumerate([('soupir1',.08,.85,.80,.85),('soupir2',.10,.80,.70,.7),('gorge6',.0,.8,.72,.55),('soupir1',.08,.85,.62,.5)]): y=fade(rms(lp(vitesse(debruite(hp(prend(cle,a,z),90),6),v*rng.uniform(.95,1.05)),3800)),.03,.3); t=.48+.30*j+rng.uniform(0,.1)+(k==1)*.35; b[N(t):N(t)+len(y)]+=y[:len(b)-N(t)]*g
    for j in range(3): c,h,_=CORPS[[0,3,2][j]]; i,a,z=[(27,4.38,5.30),(30,4.83,5.38),(1,2.71,3.25)][j]; d=rng.uniform(1.3,1.7); y,f=dit(i,a,z,[(0,h*1.2),(.3,h*1.26),(d*.6,h),(d,h*.84)],d,rng,corps=c,souffle=2.8,brise=.3,aspire=.4); y=fade(rms(lp(y,2600)),.2,.5); t=.75+.33*j+(k==1)*.3; b[N(t):N(t)+len(y)]+=y[:len(b)-N(t)]*[.5,.42,.38][j]
    return chez(b[:N(D+.3)]*env([(0,1),(D-.7,1),(D+.3,0)],D+.3),'crypte',.13,2800)

SONS={'mother_voice':(mother_voice,6,dict(cible=-19,fin=.25)),'mother_sob':(mother_sob,4,dict(cible=-21,fin=.2)),'mother_breath':(mother_breath,4,dict(cible=-24,fin=.15)),'mother_scream':(mother_scream,2,dict(cible=-13.5,fin=.3)),
 'child_call':(child_call,4,dict(cible=-21,fin=.2)),'child_laugh':(child_laugh,4,dict(cible=-20,fin=.15)),'child_cough':(child_cough,4,dict(cible=-20,fin=.1)),
 'dying_murmur':(dying_murmur,6,dict(cible=-23,fin=.6,debut=.12)),'dying_terror':(dying_terror,3,dict(cible=-17,fin=.4)),'dying_relief':(dying_relief,3,dict(cible=-20.5,fin=.5))}
