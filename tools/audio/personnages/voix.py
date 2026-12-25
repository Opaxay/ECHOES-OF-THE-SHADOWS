"""LA MÈRE, L'ENFANT, LES MOURANTS. Une seule langue, qui n'existe pas : la phrase retournée. À chacun son corps, son âge, sa gorge.
Règle apprise à l'analyse : dès qu'on ajoute trop de souffle, de rauque ou d'écho, l'oreille n'entend plus un humain. On choisit le bon passage réel, et on y touche peu."""
from base import *
from lib import _sm
MERE=dict(corps=.965,souffle=1.2,aspire=.4)
def _mere(y): return peak(peak(shelf(y,5200,-3),260,.8,2),2700,1.2,1.5)
def _larmes(cle,v,a,z,clair=5200,dos=True):
    """de vraies larmes, ralenties jusqu'à la taille d'une gorge adulte, et presque toujours retournées"""
    x=vitesse(hp(prend(cle),110),v); x=(x[::-1].copy() if dos else x)[N(a):N(z)]; return rms(fade(lp(x,clair),.02,.09))

# ───── la mère ─────
def mother_voice(rng,k):
    """0 tendre  1 berceuse  2 inquiète  3 inquiète et pressée  4 suppliante  5 suppliante, à bout"""
    if k==0: y,_=dit(29,.14,2.10,[(0,208),(.35,233),(.8,220),(1.3,196),(1.8,175),(2.2,165)],2.1,rng,**MERE)
    elif k==1: y,_=dit(1,2.45,4.45,[(0,196),(.27,208),(.56,262),(.9,262),(1.12,233),(1.48,196),(1.7,208),(2.2,175)],2.2,rng,**MERE,tremble=(.007,5))
    elif k==2: y,_=dit(27,3.48,4.95,[(0,208),(.3,247),(.6,220),(.95,262),(1.25,349),(1.45,330)],1.45,rng,**MERE)
    elif k==3: a,_=dit(15,3.29,4.28,[(0,247),(.25,294),(.5,262),(.85,311)],.90,rng,**MERE); b,_=dit(16,.54,1.81,[(0,233),(.3,277),(.55,233),(.8,294),(1.05,370)],1.12,rng,**MERE); y=colle((0,a,1),(.99,b,1.05))
    elif k==4: y,f=dit(18,2.94,4.82,[(0,277),(.3,349),(.6,330),(.85,262),(1.1,311),(1.4,370),(1.7,294),(2.0,208)],2.0,rng,**MERE,brise=.3,tremble=(.018,6.3)); y=rms(rauque(y,f,rng,.0003,.2,.25))
    else: y,f=dit(31,.14,1.90,[(0,242),(.34,288),(.77,256),(1.2,216),(1.6,192),(1.95,165)],1.95,rng,corps=.965,souffle=1.3,aspire=.4,brise=.4,tremble=(.018,5.5)); y=rms(rauque(y,f,rng,.0003,.25,.3))
    return chez(echo_avant(fade(_mere(y),.02,.12),.42,.21),part=.05)
def mother_sob(rng,k):
    """0 sanglots hoquetés  1 un sanglot, puis la plainte  2 la plainte se casse  3 tout bas, les dents serrées"""
    y=[lambda:_larmes('larmes3',.62,2.38,4.42),lambda:_larmes('larmes3',.66,.0,1.95,dos=False),lambda:_larmes('larmes3',.60,5.05,6.95),lambda:_larmes('larmes4',.66,.05,1.75,3600)][k]()
    return chez(echo_avant(_mere(y),.22,.20),part=.05)
def _halete(cle,a,z,v=1.,clair=9000,dos=True):
    """un vrai souffle, à peine touché : trop nettoyé, il devient du vent"""
    x=vitesse(hp(prend(cle),160),v); x=x[::-1].copy() if dos else x; return rms(fade(lp(x[N(a):N(z)],clair),.012,.10))
def mother_breath(rng,k):
    """0 hoquet d'effroi  1 elle souffle en tremblant  2 deux hoquets  3 elle lâche ce qu'elle retenait"""
    if k==0: y=_halete('souffle_f2',.02,.95,dos=False)
    elif k==1: y=_halete('halete1',.80,2.15,.95); t=T(len(y)); y*=1-.30*(.5+.5*np.sin(2*np.pi*6.8*t+2*np.sin(3*t)))*np.clip(t/.3,0,1)
    elif k==2: y=_halete('souffle_f',9.0,10.2,dos=False)
    else: y=_halete('soupir1',.0,1.1,.86,dos=False)
    am=lp(y[:N(.12)][::-1],3000); am=fade(am,.06,.003)*np.linspace(0,1,len(am))**2*.12; return chez(np.r_[am,shelf(y,6500,-2)],part=.03)
def mother_scream(rng,k):
    """Pas un cri aigu de cinéma : un vrai hurlement, ralenti et retourné, trop grave et trop long, avec tous ses pleurs dessous. Il finit sans air."""
    o=lambda c,v,a,z,lo=130: rms(fade(vitesse(hp(prend(c),lo)[::-1].copy(),v)[N(a):N(z)],.03,.2)); cri=lambda: rms(vitesse(prend('cri',.55,1.75),.8))
    if k==0: y=colle((0,o('larmes2',.72,1.1,3.2),1),(.25,o('strident',.55,0,3),.8),(.30,o('larmes1',.72,2.4,4.1),.45))
    else: y=colle((0,o('larmes2',.66,1.1,2.1)*np.linspace(.08,1,N(1.))**1.5,.4),(.70,o('larmes2',.72,1.6,3.7),.8),(.90,o('strident',.52,0,3),1),(.95,o('larmes1',.72,2.4,4.3),.5))
    p=np.abs(y).max(); y=np.tanh(y/p*1.7)*p*.75; n=len(y); y=shelf(y,7000,-3)
    y=colle((0,fade(y,.01,.25),1),(n/SR-.10,_halete('souffle_f2',.02,.62),.16)); return chez(echo_avant(y,.10,.12,clair=3000),'nef',.04,3500)

# ───── l'enfant ─────
PETIT=dict(corps=1.30,souffle=1.1,aspire=.3)
def _derriere(y,k=1.):
    """une porte de bois entre lui et nous : le haut s'arrête, le panneau résonne"""
    return shelf(peak(y,430,2.,2*k),3800,-7*k)
def child_call(rng,k):
    """deux notes, la seconde plus basse : l'appel que tous les enfants connaissent.  0 il appelle  1 il demande  2 il a peur  3 il n'appelle presque plus"""
    if k==0: y,_=dit(11,1.26,2.20,[(0,440),(.22,494),(.42,494),(.50,392),(.80,392),(1.0,349)],.98,rng,**PETIT)
    elif k==1: y,_=dit(2,.21,.92,[(0,415),(.3,440),(.5,392),(.75,466),(1.0,554)],.98,rng,**PETIT)
    elif k==2: a,_=dit(19,2.27,3.04,[(0,440),(.25,523),(.6,392)],.62,rng,**PETIT); b,_=dit(13,.34,1.15,[(0,440),(.2,494),(.4,370),(.75,330)],.72,rng,**PETIT,tremble=(.015,7)); y=colle((0,a,1),(.70,b,.85))
    else: y,_=dit(17,2.96,4.08,[(0,349),(.3,392),(.55,330),(1.0,294)],1.05,rng,corps=1.28,souffle=1.2,aspire=.4)
    return chez(_derriere(echo_avant(fade(y,.02,.12),.16,.11)),part=.035)
# Le fa puis le la : jamais le ré, que tout le thème du jeu attend. Le la est aussi la note tenue sous le jeu entier : c'est vers elle qu'il appelle.
PA,PA_=349.23,440.
# tôt dans le jeu, on doit reconnaître les deux hauteurs, pas y lire un mot
FLOU=(1.6,.7,.3,9)
def _deux(rng,d1,creux,d2,B=(5.94,6.065),souffle=1.,clair=9000,fort=1.,retombe=3.,sur=.12,flou=(0,0,0,0),**k):
    """Ses deux notes : deux syllabes ouvertes d'une phrase retournée, dont les lèvres se referment avant et entre. Durées des syllabes et du creux ; rend la voix et l'instant où les lèvres se rouvrent.
    Les hauteurs glissent comme en parlant et ne se posent qu'au milieu : chantées droit, l'oreille entend un jouet."""
    m=.03; A=(.62,.79); l=lambda v: v[1]-v[0]+2*m; x=np.r_[retourne(26,A[0]-m,A[1]+m),retourne(26,B[0]-m,B[1]+m)]; t1=m+d1; t2=t1+creux; L=t2+d2
    # chaque note est un arc : elle monte vers sa hauteur, y passe, la quitte ; et la voix d'un enfant n'est jamais tout à fait sûre
    arc=lambda h,t0,d,bas,fin,haut: [(t0+u*d,h*2**((q+rng.normal(0,sur))/12)) for u,q in ((0,-bas),(.22,-.5+haut),(.40,.1+haut),(.58,.05+haut),(.78,-.35*fin),(1,-fin))]
    y,_=intonation(x,[(0,PA*.8)]+arc(PA,m*.7,d1+.01,4,2.5,.55)+arc(PA_,t2-.02,d2+.03,4,retombe,.05)+[(L+m,PA_*2**(-(retombe+.5)/12))],[(0,0),(m,m),(l(A)-m,t1),(l(A)+m,t2),(l(A)+l(B)-m,L),(l(A)+l(B),L+m)],PETIT['corps'],souffle,rng=rng,micro=0,**k)
    n=len(y); t=T(n); y=rms(y); e=np.sqrt(_sm(y*y,.02))+1e-3; y=y*(e/e.max())**-.25; y=rms(lp(peak(shelf(peak(peak(y,1350,1.3,-9),480,1,3),2000,5),2800,1,4),clair));      # une seule harmonique portait tout : un sifflet
    # flou : (attaque molle, bouche à moitié fermée, souffle dessus, voyelle arrondie en dB). Le mot se perd, les deux hauteurs et le rythme restent
    mou,mi,air,rond=flou; o=.045+.07*mou; ferme=t1-.015-.02*mou; w=np.interp(t,[m*.5,min(m+o,ferme-.005),ferme,t1+.02,t2-.012,t2+min(o,.6*d2),L,L+m],[0,1,1,0,0,1,1,.6]); clos=lp(y,420)*np.interp(t,[0,m,t1,t1+.05,t2-.012,t2+.01],[0,.5,.5,.04+.2*mou,.04+.2*mou,.5]); y=lp(y,1000)*mi+y*(1-mi)
    if rond: y=peak(peak(y,1050,.9,-rond),520,1,4)
    if air: h=rms(lp(bouche(noise(n/SR+.01,rng)[:n],y),5200)); y=y*(1-.3*air)+h*air*np.interp(t,[0,.03,L-.05,L+m],[0,1,1,0])*.6
    y=(y*w+clos*(1-w))*np.interp(t,[0,t1,t2,L],[.8,.8,fort,fort])
    if not mou:
        for a in (m-.006,t2-.010): p=rms(bp(noise(.012,rng),250,1500))*np.hanning(N(.012)); y[N(a):N(a)+len(p)]+=p*.08      # l'air qui décolle les lèvres
    return fade(y,.010,.05),t2-.01
def child_two(rng,k):
    """Il n'appelle qu'une personne comme ça, et toujours sur les mêmes deux notes.  0-1 joyeux, il bondit  2-3 derrière la porte, il espère  4-5 tout bas, après une toux  6-7 dehors, plus rien entre lui et nous"""
    if k<2: y=shelf(_deux(rng,*[(.14,.05,.21),(.13,.06,.26)][k],fort=1.15,flou=FLOU)[0],2500,3); return chez(_derriere(echo_avant(y,.09,.05),.2),part=.03)
    if k<4: y=_deux(rng,*[(.15,.09,.24),(.17,.12,.28)][k-2],souffle=[1.,1.05][k-2],retombe=2,flou=FLOU)[0]; return chez(_derriere(echo_avant(y,.12,.05)),part=.03)
    if k<6: s=lp(_halete('souffle_f2',.05,.30,1.15),4200); y=_deux(rng,*[(.16,.12,.24),(.18,.14,.27)][k-4],souffle=[1.05,1.1][k-4],clair=3400,fort=[.9,.75][k-4],brise=[.08,.18][k-4],flou=FLOU)[0]; return chez(_derriere(colle((0,s,.20),(.26,y,1)),.5),part=.03)
    # ni bois, ni écho, ni lieu : la voix nue. En 6 la première note tremble et la seconde éclate ; en 7 il est déjà tout entier dans la joie, et il rit.
    if k==6:
        g=(.16,.10,.42); a,c=_deux(rng,*g,souffle=1.1,clair=5200,brise=.18,tremble=(.018,6.4)); b,_=_deux(rng,*g,retombe=2.5,tremble=(.010,5.6)); b=shelf(peak(b,3000,.9,3),2200,2); w=np.clip((T(len(b))-c+.03)/.03,0,1); cri=rms(a)*(1-w)*.42+rms(b)*w
        air=_halete('souffle_f2',.02,.38,1.12); air*=1-.35*(.5+.5*np.sin(2*np.pi*7*T(len(air)))); y=colle((0,air,.16),(.42,rms(cri),1))
    else: y=rms(shelf(_deux(rng,.14,.06,.34,fort=1.2)[0],2500,2)); rire=vitesse(debruite(hp(prend('rire_fille'),230),5,1.1,.2),1.)[N(1.02):N(1.55)]; y=colle((0,y,1),(len(y)/SR+.03,fade(rms(rire),.02,.16),.45))
    return fade(peak(y,240,.8,2),.01,.12)
def child_laugh(rng,k):
    """0 et 1 retournés : le rire est aspiré au lieu d'être lancé  2 et 3 à l'endroit, précédés de leur écho : il est tout près"""
    x=debruite(hp(prend('rire_fille'),230),5,1.1,.2); r=vitesse(x[::-1].copy(),[.85,.95,1,1][k]) if k<2 else vitesse(x,[1,1,.90,.94][k]); a,z=[(3.42,4.92),(3.00,4.05),(.40,1.62),(1.02,1.86)][k]; y=rms(fade(r[N(a):N(z)],.01,.07)); e=env([(0,1),(1,.62)],1); y*=np.interp(np.linspace(0,1,len(y)),np.linspace(0,1,len(e)),e)
    y=rms(shelf(y,7500,-3)); y=np.r_[y,np.zeros(N(.24))]; s=_halete('souffle_f2',.05,.30,1.12); y[-len(s):]+=s*.14*(k!=1)      # il reprend son souffle
    return chez(echo_avant(y,.22,.20),part=.05)
def child_cough(rng,k):
    """Un seul coup par prise : le geste en enchaîne trois. Petite poitrine, bronches pleines, l'air qui siffle au retour."""
    cle,a,z,v=[('toux3',.17,.62,1.24),('toux3',.80,1.30,1.32),('toux1',1.25,1.74,1.24),('toux2',2.96,3.42,1.30)][k]; x=vitesse(debruite(hp(prend(cle,a,z),110),5,1.1,.2),v); i=max(0,int(np.argmax(np.abs(x)>np.abs(x).max()*.15))-N(.010)); x=fade(rms(x[i:]),.002,.08); n=len(x); e=_sm(np.abs(x),.02); e/=e.max()
    glaire=np.zeros(n)          # le mucus : des bulles qui claquent dans la voix
    for _ in range(int(n/SR*60)): L=N(rng.uniform(.006,.020)); p=rng.integers(0,max(1,n-L)); f=rng.uniform(280,1100); q=T(L); glaire[p:p+L]+=np.sin(2*np.pi*(f*q+rng.uniform(4000,16000)*q*q))*np.hanning(L)*e[p]*rng.uniform(.3,1)
    y=x+rms(glaire)*[.16,.28,.14,.24][k]; am=lp(x[:N(.12)][::-1],2600); am=fade(am,.05,.004)*np.linspace(0,1,len(am))**2*.14; y=np.r_[am,y]      # l'écho d'avant, très court : la toux tombe sur le geste
    d=[.34,.42,.30,.46][k]; t=T(N(d)); s=sum(g*np.sin(2*np.pi*np.cumsum(f*(1+.05*np.sin(2*np.pi*6*t+f))+60*t/d)/SR) for f,g in ((870,1),(1310,.55),(2240,.3)))*(t/d)**1.4*np.clip((d-t)/.03,0,1); ins=cale(_halete('souffle_f2',.05,.05+d,1.15),len(t))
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
        if j%2==(k%2): cle,a,z=HOMMES[h_[j]]; h=rng.uniform(98,130); d=min(D-.1,3.0*rng.uniform(.95,1.2)); a+=rng.uniform(0,.5); y,f=_homme(rng,cle,a,min(a+d/1.12,z),[(u,h*2**(rng.normal(0,1.2)/12-.2*u/d)) for u in np.linspace(0,d,7)],d,corps=rng.uniform(.94,1.04),souffle=1.15,brise=.15)
        else: i,a,z=FEMMES[f_[j]]; h=rng.uniform(150,200); d=min(D-.1,(z-a)*rng.uniform(1.1,1.3)); y,f=dit(i,a,z,[(u,h*2**(rng.normal(0,1.2)/12-.2*u/d)) for u in np.linspace(0,d,7)],d,rng,corps=rng.uniform(.92,1.0),souffle=1.3,brise=.2,aspire=.5)
        y=rms(lp(rauque(y,f,rng,.0003,.18,.25),[5200,4200,3400,2800,2400,2100][j])); t=0 if j==0 else rng.uniform(0,max(.05,D-len(y)/SR)); y=fade(y,.12,.3)[:len(b)-N(t)]; b[N(t):N(t)+len(y)]+=y*g
    if k in (1,4): s=rms(debruite(hp(prend('gorgee',.95,1.42),90),6)); b[N(D*.62):N(D*.62)+len(s)]+=lp(s,2500)*.22      # une gorge avale à vide
    for _ in range(8): t=rng.uniform(.3,D-.3); s=tick(rng,(1300,4200),(.001,.004),3); b[N(t):N(t)+len(s)]+=s*.010      # lèvres sèches
    return chez(b[:N(D)]*env([(0,0),(.4,1),(D-.8,1),(D,0)],D),'crypte',.06,2600)
def dying_terror(rng,k):
    """tous retiennent leur souffle au même instant, puis la plainte monte et tremble"""
    D=[2.5,2.8,2.3][k]; b=np.zeros(N(D+.6)); o=lambda c,v,a,z: vitesse(hp(prend(c),90)[::-1].copy(),v)[N(a):N(z)]
    def pose(y,t,g,fi=.05,fo=.45): y=fade(rms(y),fi,fo)[:len(b)-N(t)]; b[N(t):N(t)+len(y)]+=y*g
    for j,(cle,a,z) in enumerate([('souffle_f2',.02,.50),('halete1',.80,1.25),('halete4',.02,.45),('souffle_h',.02,.55)]): pose(_halete(cle,a,z),.012*j,[.55,.45,.4,.4][j],.004,.06)
    d=D-.45; v2,a2,a3=[(.80,1.1,3.9),(.66,2.0,.6),(.72,1.1,.6)][k]; pose(lp(o('larmes2',v2,a2,a2+d),5200),.34,1); pose(lp(o('larmes3',.72,a3,a3+d-.15),4600),.49,.7)      # les femmes
    pose(o(['rale2','rale3','rale3'][k],1,0,d),.42,.40); pose(o('plaintes',.90,[9.,.0,11.6][k],[10.4,1.4,13.][k]),.75,.30)      # les hommes
    return chez(lp(b,6500)[:N(D+.2)],'crypte',.04,3000)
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
 'child_call':(child_call,4,dict(cible=-21,fin=.2)),'child_two':(child_two,8,dict(cible=(-19,-19,-20,-21,-26,-27,-16,-16),fin=.2)),'child_laugh':(child_laugh,4,dict(cible=-20,fin=.12)),'child_cough':(child_cough,4,dict(cible=-20,fin=.1)),
 'dying_murmur':(dying_murmur,6,dict(cible=-23,fin=.6,debut=.12)),'dying_terror':(dying_terror,3,dict(cible=-17,fin=.4)),'dying_relief':(dying_relief,3,dict(cible=-20.5,fin=.5))}
