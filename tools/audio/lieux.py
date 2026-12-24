"""SONS DES LIEUX. SOURCES : ce que fait sans arrêt un élément du décor (fichiers longs, relus par tranches fondues). ÉVÈNEMENTS : ce qui lui arrive de temps en temps.
Placement, niveaux et rythme : src/audio/places.ts. Prises de son réelles d'abord, souvent ralenties : tout ici est grand, vieux et lourd."""
from fonds import *
from effets import SONS, son, E, anse, CAN
from prises import prise
MW='100-cc0-metal-and-wood-sfx/100-CC0-wood-metal-SFX/'; VAGUE='water-waves/wave_0{}_cc0-11505__transitking__wavesound.flac'; TREUIL='chain-winch-sounds/winch/winch - Marker #{}.wav'; MARE='swamp-environment-audio/swamp_sounds/bubbling_{}.ogg'
def tisse(rng,D,cle,a=0.,b=None,grain_=(1.8,3.8),vit=(.9,1.06),bas=None,haut=None):
    """nappe sans fin tirée d'une prise courte : tranches au hasard, vitesses voisines, longs fondus"""
    s=prise(cle,a,b,bas,haut); x=np.zeros(N(D+8+grain_[1]/vit[0])); t=0.
    while t<D+1:
        v=rng.uniform(*vit); L=min(rng.uniform(*grain_),len(s)/SR*.92); i=rng.integers(0,max(1,len(s)-N(L))); y=s[i:i+N(L)]; y=sg.resample_poly(y,1000,int(1000*v)); d=len(y); w=np.sin(np.pi*np.arange(d)/d)**1.0; x[N(t):N(t)+d]+=y*w; t+=d/SR*.5
    return x[N(1):N(1)+N(D)]
def coups(cle,n,ecart=.18,**r):
    """instants des n attaques les plus nettes d'une prise"""
    x=prise(cle,**r); w=N(.005); e=np.sqrt(np.convolve(x**2,np.ones(w)/w,'same'))[::w]; d=np.maximum(0,e[2:]-e[:-2]); T_=[]
    for i in np.argsort(-d):
        t=i*w/SR
        if all(abs(t-u)>ecart for u in T_): T_.append(t)
        if len(T_)==n: break
    return sorted(max(0,t-.006) for t in T_)
def nappe(x,D): return replie(st(x[:N(D)]),2.5)
def source(id,n=1,**r):
    def f(fn):
        for k in range(n): FONDS[id if n==1 else f'{id}#{k+1}']=((lambda rng,k=k:fn(rng,k)),{'cible':-24,'q':5,**r})
        return fn
    return f

# ═════════ PUITS
@source('margelle')
def margelle(rng,k):
    # tout en haut, le vent souffle en travers du goulot, comme sur une bouteille de cent mètres
    D=28.; m=houle(D,7,rng,.1); v=tisse(rng,D,'5-179496-A-16',vit=(.5,.62),bas=170,haut=2600)+.6*tisse(rng,D,'wind/wind/wind/Wind.ogg',.5,6,vit=(.55,.75),bas=200,haut=2000)
    g=svf(noise(D,rng,-2),117*2**(.03*rnd(D,.6,rng)),34,'bp')*m**1.6; return nappe(loin(E_(v,.1)*m**1.3+E_(g,.05),'puits',1900,.8).mean(1),D)
@source('eau_noire')
def eau_noire(rng,k):
    # le trou d'eau : profond, presque immobile. Il avale plus qu'il ne coule
    D=26.; e=houle(D,4.5,rng,.2); v=E_(tisse(rng,D,'sea-and-river-wave-sounds/VistulaShort_0.mp3',vit=(.36,.46),bas=60,haut=520),.09)*e
    r=resbank(noise(D,rng,-2)*e,np.array([87.,131,196]),[.8,.6,.4],[1,.7,.4]); q=bulles(rng,D,1.6*e,(110,420),.16,.6,(.1,.5)); return nappe(v+E_(r,.05)+E_(q,.045),D)
@source('clapot')
def clapot(rng,k):
    D=26.; x=vide(D+3); t=.2
    while t<D: w=rng.integers(1,5); y=prise(VAGUE.format(w),0,None,170,3600,rng.uniform(.62,.95),i=.15,o=.5); pose(x,y,t,rng.uniform(.35,1.)); t+=rng.uniform(.9,2.6)
    return nappe(E_(x[:N(D)],.08)+E_(bulles(rng,D,2.4,(520,1700),.08,.35,(.1,.5)),.022),D)
@source('suintement')
def suintement(rng,k):
    # la paroi pleure : filets minces, gouttes serrées
    D=26.; f=tisse(rng,D,'dripping-water-loop/atmosbasement.mp3_.flac',vit=(.85,1.1),grain_=(2.5,5),bas=650,haut=7000); g=tisse(rng,D,'2-124564-A-15',3.,5.,vit=(.8,1.1),bas=700,haut=6000)
    return nappe(E_(f,.05)+E_(g,.05)*houle(D,5,rng,.3)+E_(bulles(rng,D,5,(900,2600),.06,.3),.03),D)
# ═════════ LAVOIR
@source('water#2',cible=-22)
def eau_reelle(rng,k):
    D=30.; e=houle(D,4,rng,.4); v=tisse(rng,D,'sea-and-river-wave-sounds/VistulaShort_0.mp3',vit=(.55,.75),bas=80,haut=2600); g=tisse(rng,D,'rain-gutter-loop/rain-gutter-loop_0.mp3',vit=(.6,.8),bas=120,haut=2200); return nappe(E_(v,.09)*e+E_(g,.04)*(1.3-e)+E_(lp(bulles(rng,D,18*e,(260,1300),.07,.35,(.05,.35)),2600),.04),D)
@source('grille')
def grille(rng,k):
    # l'eau se déchire sur les barreaux de fer
    D=26.; v=tisse(rng,D,'rain-gutter-loop/rain-gutter-loop_0.mp3',vit=(.78,.95),bas=160,haut=5200); r=resbank(v,np.array([310.,523,884,1390]),[.12,.1,.08,.05],[1,.8,.7,.4]); return nappe(E_(v,.08)+E_(r,.05)+E_(bulles(rng,D,30,(380,1500),.08,.4),.04)*houle(D,3,rng,.4),D)
@source('gue')
def gue(rng,k):
    # trois pierres rondes : l'eau se partage et se referme derrière
    D=26.; v=tisse(rng,D,'4-204618-A-11',.3,2.8,vit=(.7,.95),bas=200,haut=4200); w=tisse(rng,D,'waterflow-sound/waterflow.mp3',vit=(.5,.65),bas=250,haut=3200); return nappe(E_(v,.08)*houle(D,3,rng,.45)+E_(w,.03)+E_(bulles(rng,D,44,(320,1900),.09,.45),.07)*houle(D,2.4,rng,.4),D)
@source('bassin')
def bassin(rng,k):
    # l'eau du bassin cogne mollement la pierre, une fois, puis attend
    D=28.; x=vide(D+4); t=.4
    while t<D: pose(x,prise(VAGUE.format(rng.integers(1,5)),0,1.4,110,1700,rng.uniform(.45,.62),i=.06,o=.8),t,rng.uniform(.4,1.)); pose(x,bulle(rng,rng.uniform(240,520),rng.uniform(.2,.5)),t+rng.uniform(.2,1.2),rng.uniform(.02,.12)); t+=rng.uniform(1.6,4.2)
    return nappe(rev(E_(x[:N(D)],.09),'salle',.3,.9,wlp=2200).mean(1),D)
@source('escalier')
def escalier(rng,k):
    # l'air du dehors descend les marches
    D=26.; m=houle(D,7,rng,.2); v=tisse(rng,D,'3-117504-A-16',vit=(.6,.8),bas=110,haut=2400); return nappe(E_(v,.09)*m+E_(tisse(rng,D,'mild-wind-background-noise/wind background noise 2.wav',0,40,vit=(.8,1.),bas=60,haut=500),.04),D)
@source('galerie')
def galerie(rng,k):
    # le puits, derrière : une colonne d'air, et une goutte si loin qu'elle n'a plus d'attaque
    D=28.; x=noise(D,rng,-3); b=sum(g*svf(x,f*2**(.04*rnd(D,.4,rng)),14,'bp')*houle(D,p,rng,.3) for f,g,p in ((62,1.,8),(104,.7,6),(187,.3,9))); g=tisse(rng,D,'3-166326-A-15',vit=(.55,.7),bas=300,haut=2200); return nappe(E_(b,.09)+loin(E_(g,.025),'puits',1200,.9).mean(1),D)
# ═════════ MAISON
@source('courant')
def courant(rng,k):
    # la porte ne touche pas le seuil : une lame d'air y siffle
    D=28.; m=houle(D,5,rng,.08); v=tisse(rng,D,'5-179496-B-16',vit=(1.1,1.35),bas=380,haut=5200); w=tisse(rng,D,'5-117773-A-16',vit=(.8,1.),bas=90,haut=600); return nappe(E_(v,.07)*m**1.5+E_(w,.06)*m+E_(svf(noise(D,rng,-1),1500*2**(.12*rnd(D,.7,rng)),22,'bp'),.02)*np.clip(m-.5,0,1),D)
@source('conduit')
def conduit(rng,k):
    # la cheminée morte : un tuyau d'orgue bouché de suie
    D=28.; m=houle(D,6,rng,.15); x=noise(D,rng,-2.5); r=sum(g*svf(x,f*2**(.02*rnd(D,.5,rng)),q,'bp') for f,g,q in ((98,1.,20),(197,.55,22),(296,.3,24),(392,.12,24))); v=tisse(rng,D,'storm-arwen-2022/storm_arwen_2022.flac',5,50,vit=(.7,.9),bas=90,haut=800,grain_=(3,6)); return nappe(E_(r,.08)*m**1.3+E_(v,.05)*m,D)
@source('fenetre')
def fenetre(rng,k):
    # le vent appuie sur les volets et cherche la fente
    D=28.; m=houle(D,5.5,rng,.1); v=tisse(rng,D,'windy-ambient-noise/windy_ambiance_0.ogg',0,30,vit=(.75,.95),bas=130,haut=1500,grain_=(3,6)); b=grain(rng,D,1.8*m**2+.01,(300,1100),(.006,.02),.05,.2); return nappe(E_(v,.08)*m+lp(b,1500)*.25,D)
@source('cave')
def cave(rng,k):
    D=26.; x=noise(D,rng,-3.5); b=sum(g*svf(x,f,10,'bp')*houle(D,p,rng,.3) for f,g,p in ((58,1.,7),(83,.7,9),(134,.35,6))); return nappe(E_(b,.09)+E_(bp(noise(D,rng,-2),180,900,1),.012)*houle(D,8,rng,.2),D)
# ═════════ DEHORS
@source('arbre')
def arbre(rng,k):
    # l'arbre mort n'a plus de feuilles : des rubans, et de petites lanternes de verre
    D=30.; m=houle(D,5,rng,.15); w=E_(tisse(rng,D,'5-117773-A-16',vit=(.9,1.2),bas=160,haut=1500),.045)*m; r=E_(etoffe(rng,D,m**1.5,420,3600,15,.8),.045); x=vide(D+4); t=.5
    while t<D:                                                               # les verres se touchent quand le vent se lève
        if rng.random()<m[min(N(t),N(D)-1)]: a=rng.uniform(0,13); pose(x,prise('baoding-balls/Baoding.wav',a,a+rng.uniform(.5,1.4),700,7500,rng.uniform(.6,.85),i=.004,o=.35),t,rng.uniform(.3,1.))
        t+=rng.uniform(.5,2.2)
    return nappe(w+r+E_(x[:N(D)],.018),D)
@source('corde_linge')
def corde_linge(rng,k):
    D=26.; m=houle(D,3.6,rng,.1); x=vide(D+2); t=.3
    while t<D: d=rng.uniform(.3,.7); pose(x,E(etoffe(rng,d,env([(0,.2),(d*.3,1),(d,0)],d),130,rng.uniform(900,2000),14),.1),t,m[min(N(t),N(D)-1)]); t+=rng.uniform(.3,1.6)
    return nappe(E_(x[:N(D)],.07)+E_(tisse(rng,D,'5-117773-A-16',vit=(.7,.9),bas=110,haut=700),.03)*m,D)
@source('breche')
def breche(rng,k):
    # un trou dans un mur : le vent y prend une note, jamais la même
    D=28.; m=houle(D,6,rng,.1); v=tisse(rng,D,'wind1/wind1.wav',0,55,vit=(.45,.6),bas=140,haut=1800,grain_=(3,6)); s=svf(noise(D,rng,-1.5),365*2**(.25*rnd(D,.35,rng)),20,'bp')*np.clip(m-.3,0,1)**1.4; return nappe(E_(v,.08)*m+E_(s,.04),D)
# ═════════ SECONDES PRISES DES FONDS ═════════ même lieu, autre moment, avec du vrai air dedans : le moteur passe de l'une à l'autre
def second(id,cle,g,larg=13.,**r):
    fn,q=FONDS[id]
    def f(rng): x=fn(rng); y=large(tisse(rng,len(x)/SR,cle,grain_=(4,8),**r),larg); return x*.8+y*(np.sqrt((x**2).mean()/(y**2).mean())*g)*houle(len(x)/SR,9,rng,.25)[:len(x),None]
    FONDS[id+'#2']=(f,q)
second('fond_puits','loopable-dungeon-ambience/dungeon_ambient_1_0.ogg',.45,a=0,b=6.8,vit=(.5,.6),bas=45,haut=700)
second('fond_lavoir','sea-and-river-wave-sounds/VistulaShort_0.mp3',.5,vit=(.4,.5),bas=70,haut=600)
second('fond_maison','storm-arwen-2022/storm_arwen_2022.flac',.7,a=5,b=80,vit=(.7,.9),bas=50,haut=420)
second('fond_dehors','storm-arwen-2022/storm_arwen_2022.flac',.6,a=60,b=160,vit=(.6,.8),bas=45,haut=900)
# ═════════ LANTERNE EN MOUVEMENT
@source('flamme_vent',cible=-22)
def flamme_vent(rng,k):
    # la flamme couchée par la marche : elle claque comme un petit drapeau
    D=16.; x=mkflame(1.5,1.7,1.2,2,15)(D,rng).mean(1); return nappe(E_(x,.08)+E_(svf(noise(D,rng,-2),210,1.2,'bp')*np.clip(rnd(D,13,rng),0,None)**1.5,.05),D)

# ═════════ CLARTÉ ═════════ à bas niveau l'oreille n'entend presque plus le grave : on penche chaque nappe vers le médium, là où un lieu se reconnaît (dB par octave)
def clair(x,pente):
    X=np.fft.rfft(x,axis=0); f=np.maximum(np.fft.rfftfreq(len(x),1/SR),1.); g=10**(pente*np.log2(np.clip(f,60,3500)/300)/20)*np.minimum(1,(f/50)**2); return np.fft.irfft(X*(g[:,None] if x.ndim==2 else g),len(x),axis=0)
for id,pente in {'fond_puits':1.6,'fond_lavoir':1.6,'fond_maison':2.2,'fond_dehors':1.8,'margelle':2,'eau_noire':2,'clapot':1,'water#2':1.5,'grille':1,'gue':1.5,'bassin':2,'escalier':2,'galerie':2,'courant':1,'conduit':2,'fenetre':2.6,'cave':2,'breche':1.5}.items():
    for k in (id,id+'#2'):
        if k in FONDS: FONDS[k]=((lambda rng,fn=FONDS[k][0],pente=pente:clair(fn(rng),pente)),FONDS[k][1])
# ═════════ ÉVÈNEMENTS ═════════ PUITS
@son('chainon',5,cible=-25,fin=.3)
def chainon(rng,k):
    # quelques maillons travaillent sous leur propre poids, puis plus rien
    a,b=[(0.,.42),(.78,1.3),(1.25,1.75),(2.05,2.6),(.3,.95)][k]; x=vide(1.9); pose(x,E(prise(TREUIL.format([8,9,8,8,9][k]),a,b,130,4200,rng.uniform(.5,.64),i=.002,o=.12),.08),.003); pose(x,E(corps(rng,[212,347,561,890],[1,.8,.6,.3],[.7,.5,.4,.25],1.4,.002),.022),.01); return piece(x,.2)
@son('poulie',3,cible=-26,fin=.6)
def poulie(rng,k):
    # très haut : la poutre et la poulie, sans personne au bout de la corde
    a,b=[(.08,.8),(1.68,2.2),(3.,4.05)][k]; x=vide(3.6); pose(x,E(prise('5-191497-A-33',a,b,150,2600,rng.uniform(.6,.72),i=.05,o=.2),.08),.02); return loin(x,'puits',1500,.9).mean(1)+x*.12
@son('cuve',4,cible=-27,fin=.25)
def cuve(rng,k): x=vide(1.1); pose(x,E(prise('3-166324-A-15',[.38,2.15,4.1,.38][k],[.95,2.75,4.7,.95][k],100,4200,[.92,.8,1.05,.7][k],i=.002,o=.2),.08),.002); return piece(x,.15)
@son('vase',4,cible=-27,fin=.2)
def vase(rng,k):
    # la vase rend une bulle
    x=vide(1.); pose(x,bulle(rng,rng.uniform(130,240),rng.uniform(.3,.7),.09),.004,.5); pose(x,E(prise(f'10-slimewater-monsterwater/slime_-_starninjas/slime.{[2,5,7,9][k]}.ogg',0,.7,90,1500,rng.uniform(.6,.8),i=.01,o=.25),.05),.02); return lp(x,1700)
@son('balancier',2,cible=-29,fin=.5)
def balancier(rng,k):
    # une horloge sans aiguilles : un seul coup, comme si elle essayait
    t=coups('4-198965-A-38',6,.2,bas=200)[[1,3][k]]; x=vide(1.4); pose(x,E(prise('4-198965-A-38',t,t+.28,120,2400,.52,i=.002,o=.12),.07),.003); pose(x,E(bois(rng,118,.2,.003,.8,1.4),.05),.004); return piece(x,.25)
# ═════════ LAVOIR
@son('linge_lourd',5,cible=-25,fin=.25)
def linge_lourd(rng,k):
    # un drap plein d'eau se balance et se plaque contre lui-même
    x=vide(1.7); d=rng.uniform(.3,.5); pose(x,E(etoffe(rng,d,env([(0,.1),(d*.8,1),(d,0)],d),90,800,7),.04),0); t=d*.8; pose(x,E(prise(f'12-wet-towel-hittingfallingpunching-floor-sounds/wet_towel_on_floor/wet_towel_on_floor/wet_towel_on_floor-{[1,4,7,9,11][k]:02d}.flac',0,None,70,[1300,900,1600,1100,1400][k],rng.uniform(.52,.68),i=.02,o=.2),.075),t)
    pose(x,E(etoffe(rng,.5,None,90,700,6),.022),t+.15)
    for _ in range(rng.integers(1,4)): pose(x,bulle(rng,rng.uniform(700,1500),.3),t+rng.uniform(.3,.8),rng.uniform(.01,.03))
    return x
@son('linge_goutte',6,cible=-28,fin=.15)
def linge_goutte(rng,k):
    cle,t=[('4-212604-C-15',1.48),('4-212604-C-15',2.4),('4-212604-C-15',3.48),('3-156907-A-15',.36),('3-156907-A-15',1.36),('3-156907-A-15',2.2)][k]; x=vide(.6); pose(x,E(prise(cle,t,t+.4,320,6500,rng.uniform(.8,1.1),i=.002,o=.15),.07),.002); return piece(x,.12)
@son('roue_bois',4,cible=-26,fin=.3)
def roue_bois(rng,k):
    cle,a,b=[('2-91912-B-33',.38,1.),('2-91912-B-33',2.3,3.5),('2-91912-A-33',.02,.9),('2-91912-A-33',3.4,4.1)][k]; x=vide(2.4); pose(x,E(prise(cle,a,b,140,3000,rng.uniform(.6,.75),i=.03,o=.2),.08),.004); return piece(x,.15)
@son('bonde',4,cible=-27,fin=.3)
def bonde(rng,k):
    # le trou d'évacuation avale un peu d'air
    y=prise(MARE.format(k+1),0,1.1,90,1600,rng.uniform(.6,.8),i=.03,o=.4); x=vide(2.); pose(x,E(y,.07),.01); pose(x,E(resbank(y,np.array([168.,251,402]),[.25,.2,.12],[1,.7,.4]),.05),.01); return piece(x,.2)
@son('bronze_loin',3,cible=-28,fin=1.4)
def bronze_loin(rng,k):
    # une dizaine de cloches pendues dans l'alcôve : il suffit qu'un son passe pour que l'une d'elles réponde
    d=4.6; p=[174.6,155.6,207.7][k]; r=np.array([.5,1,1.19,1.5,2.,2.66,3.01]); x=vide(d)
    for q,g in ((1.,1.),(1.122,.5),(.944,.4)): pose(x,corps(rng,p*q*r,np.array([.5,1,.7,.3,.6,.3,.25]),[3.4,3.,2.4,1.6,1.3,.8,.6],d,.012,.004,split=1.4),.02,.10*g)
    x*=np.minimum(T(len(x))/.35,1)**.8; return loin(x,'nef',1900,.6).mean(1)+x*.5
@son('clapot_pierre',4,cible=-26,fin=.25)
def clapot_pierre(rng,k):
    x=vide(1.5); pose(x,E(prise(VAGUE.format(k+1),.2,1.1,130,2600,rng.uniform(.7,.9),i=.02,o=.4),.07),.003); pose(x,E(bulles(rng,.9,34*np.exp(-T(N(.9))/.2),(300,1200),.1,.5),.035),.05); return piece(x,.12)
# ═════════ MAISON
@son('poutre',6,cible=-25,fin=.3)
def poutre(rng,k):
    # la charpente porte encore, et le fait savoir
    cle,a,b=[('2-123712-A-33',0,.42),('2-123712-A-33',3.58,3.92),('2-123712-A-33',4.45,4.82),('3-103401-A-33',3.62,4.3),('3-103401-A-33',2.,2.5),('3-94355-A-33',.3,1.2)][k]; x=vide(2.2); pose(x,E(prise(cle,a,b,110,2400,rng.uniform(.5,.66),i=.004,o=.25),.07),.004)
    pose(x,E(bois(rng,rng.uniform(72,98),.24,.005,.9,1.4),.05),rng.uniform(.0,.25)); return piece(x,.18)
@son('volet',4,cible=-26,fin=.2)
def volet(rng,k):
    # il bat à peine contre son cadre : un coup, parfois son rebond
    x=vide(1.3); t=.004; f=rng.uniform(118,150); g=1.
    for q in range([1,2,2,3][k]): pose(x,E(bois(rng,f*rng.uniform(.97,1.05),.09,.004,.5,.9),.07*g),t); pose(x,E(lp(souffle(rng,.09,90,900,.004,.018,-2),1000),.05*g),t); t+=rng.uniform(.16,.3); g*=.5
    pose(x,E(prise('3-103401-A-33',.98,1.2,300,2600,.7,i=.02,o=.08),.010),.3); return piece(x,.15)
@son('vrillette',4,cible=-33,fin=.08)
def vrillette(rng,k):
    # l'horloge de la mort : un insecte dans la poutre, une volée de tics pressés et réguliers
    x=vide(1.6); n=[7,9,6,8][k]; p=rng.uniform(.105,.135); f=rng.uniform(1300,1900)
    for q in range(n): pose(x,corps(rng,[f,f*1.62,f*2.4],[1,.5,.25],[.018,.012,.008],.06,.0004,.01),.004+q*p*rng.uniform(.98,1.02),.05*(.7+.3*np.sin(np.pi*(q+1)/(n+1))))
    return piece(lp(x,4200),.1)
@son('vaisselle',4,cible=-31,fin=.2)
def vaisselle(rng,k):
    # une assiette touche sa voisine
    T_=coups('scorchers-foley-sounds/stiring_cup_long.wav',12,.2,bas=1500); t=T_[[1,4,7,10][k]]; x=vide(.8); pose(x,E(prise('scorchers-foley-sounds/stiring_cup_long.wav',t,t+.2,900,6500,rng.uniform(.6,.78),i=.001,o=.1),.05),.002); pose(x,E(terre(rng,rng.uniform(1300,1800),.12,.0008,.4),.03),.003); return piece(x,.15)
@son('suie',4,cible=-29,fin=.3)
def suie(rng,k):
    # un peu de suie se détache dans le conduit et tombe sur les cendres
    d=1.5; x=vide(d+.4); e=env([(0,1),(.4,.5),(d,0)],d); pose(x,E(grain(rng,d,60*e,(500,2400),(.001,.005),.03,.12),.04),.0); pose(x,E(lp(noise(d,rng,-2.5),900)*e*np.clip(rnd(d,14,rng),0,None),.03),0); t=rng.uniform(.3,.6); pose(x,E(lp(souffle(rng,.25,60,500,.008,.05,-3),500),.05),t); return lp(x,2800)
@son('papier_mobile',4,cible=-31,fin=.25)
def papier_mobile(rng,k):
    a=[0.,.35,.7,1.05][k]; x=vide(1.3); d=.9; pose(x,E(prise('scorchers-foley-sounds/paper_rustling.wav',a,a+.8,500,5200,.8,i=.12,o=.35),.035),0); pose(x,E(papier(rng,d,env([(0,0),(.35,1),(d,0)],d),.7,.4),.02),.05); return x
# ═════════ DEHORS
@son('planches',4,cible=-25,fin=.25)
def planches(rng,k):
    # la porte condamnée tremble sur ses clous
    x=vide(1.5); a=[0.,.25,0.,.3][k]; pose(x,E(prise(f'wood-wobbling-rattling/qubodup-wobble/qubodup-wobble/qubodup-wobble{1+k//2}.wav',a,a+.55,110,2600,rng.uniform(.62,.78),i=.004,o=.2),.07),.003); pose(x,E(etoffe(rng,.9,None,90,500,5),.02),0); return x
@son('lampions',5,cible=-29,fin=.4)
def lampions(rng,k):
    T_=coups('baoding-balls/Baoding.wav',14,.5,bas=600); x=vide(1.9); t=.003
    for q in range([1,2,1,3,2][k]): u=T_[(k*3+q*2)%14]; pose(x,E(prise('baoding-balls/Baoding.wav',u,u+.7,600,8000,rng.uniform(.62,.86),i=.001,o=.4),.05*.7**q),t); t+=rng.uniform(.12,.4)
    return x
@son('ruban',4,cible=-29,fin=.3)
def ruban(rng,k): a=[.2,0.,.35,.5][k]; x=vide(1.6); pose(x,E(prise(f'20-rustles-dry-leaves/qubodup-rustle/rustle/rustle0{[1,2,4,6][k]}.flac',a,a+.8,420,6000,rng.uniform(.8,1.),i=.1,o=.35),.04),0); pose(x,E(etoffe(rng,.9,None,350,3000,18),.025),.05); return x
@son('pierre_travaille',4,cible=-26,fin=.5)
def pierre_travaille(rng,k):
    # la façade se fend d'un cheveu
    x=vide(2.2); pose(x,E(PIERRE(rng,1.3,9),.06),.003); pose(x,E(masse(rng,64,.05,.4,.4),.05),.004); pose(x,E(prise(f'{MW}wood_cracking_0{k+1}.ogg',.004,None,250,3200,.42,i=.001),.028),.006); pose(x,grain(rng,1.6,env([(0,30),(.4,9),(1.6,0)],1.6),(700,3000),(.002,.007),.02,.08),.05); return piece(x,.25)
@son('au_loin',3,cible=-28,fin=1.2)
def au_loin(rng,k):
    # la ville, en contrebas : une masse de pierre qui se tasse, une porte immense, on ne saura pas
    d=4.4; x=vide(d); pose(x,E(masse(rng,[52,44,61][k],.22,1.2,.3),.08),.03); pose(x,E(resbank(noise(1.4,rng,-3)*coup(N(1.4),.05,.35),np.array([[71.,113,168],[58,97,151],[83,124,207]][k]),[.9,.7,.5],[1,.7,.4]),.05),.02); pose(x,E(lp(grain(rng,2.,env([(0,18),(2.,0)],2.),(300,1100),(.004,.012),.04,.2),700),.02),.3); return loin(x,'nef',620,1.).mean(1)
# ═════════ EAU SUR LES BOTTES
@son('pas_mouille',8,cible=-26,fin=.1)
def pas_mouille(rng,k):
    # la semelle rend l'eau qu'elle a bue : se pose par-dessus le pas
    t=coups('1-51147-A-25',8,.3,bas=300)[k]; x=vide(.45); pose(x,E(prise('1-51147-A-25',t,t+.26,350,6000,rng.uniform(.85,1.05),i=.002,o=.12),.05),.002); pose(x,E(prise(f'10-slimewater-monsterwater/slime_-_starninjas/slime.{k+1}.ogg',0,.24,300,3800,rng.uniform(1.,1.25),i=.004,o=.12),.03),.01); pose(x,E(bulles(rng,.25,60*np.exp(-T(N(.25))/.07),(700,2300),.09,.4),.022),.02); return x
