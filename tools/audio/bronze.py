"""LE BRONZE (épisode 3) : la petite cloche qu'on met, l'heure, les braises, le fer qu'on tord, les lampes froides, et l'air des trois lieux.
Tout est calculé ici, sans aucune prise de son. Sous la petite cloche le moteur coupe l'aigu : ce qui compte tient donc entre 80 et 1500 Hz.
Aucun partiel fort sur ré, nulle part."""
from quartier import *
from fonds import large

MI3=164.81

# ═════════ LA PETITE CLOCHE SUR LA TÊTE ═════════
# à notre taille : la, do, mi, puis des partiels de bronze. La tête et le cuir l'étouffent
TETE=np.array([220.,261.6,329.6,443.,528.,748.,988.,1340.])
def tete(rng,t,g=1.,contact=.0022,clair=.8): return corps(rng,TETE,np.array([1,.7,.8,.6,.4,.3,.18,.1])*clair**np.arange(8),t*(TETE/220)**-.7,max(.4,t*1.3),contact,.006,split=3)*g
def ferme(rng,d,a,b,q=.8,pente=-1.5):
    """l'air entre le bronze et l'oreille : sa couleur glisse de a à b pendant que l'ouverture change"""
    return svf(noise(d,rng,pente),env([(0,a),(d,b)],d),q,'lp')
@son('helm_on',3,cible=-21,fin=.35)
def mettre(rng,k):
    # joué quand le bord passe devant les yeux : le dehors se referme, puis le bronze trouve sa place sur le cuir
    x=vide(1.5); d=[.20,.17,.23][k]; pose(x,E(ferme(rng,d,2600,300)*env([(0,.2),(d*.35,1),(d,.25)],d),.050),0); pose(x,E(etoffe(rng,.30,env([(0,.5),(.12,1),(.3,0)],.3),140,900,12,.5),.026),.02)
    t=d+.01; pose(x,E(masse(rng,84,.045,.3,.35),.075),t); pose(x,E(tete(rng,[.34,.30,.38][k]),.060),t); pose(x,E(cuir(rng,.22,(260,430,690)),.020),t+.03)
    # l'air enfermé répond une fois, très bas : la pression sur les tympans
    n=.9; pose(x,E(sum(g*svf(noise(n,rng,-2),f,14,'bp') for f,g in ((110,1.),(165,.6),(220,.35)))*env([(0,0),(.05,1),(.3,.45),(n,0)],n),.022),t-.02); return lp(x,2600,1)
@son('helm_off',3,cible=-23,fin=.4)
def oter(rng,k):
    # le bord quitte le col : le bronze sonne enfin un peu, l'air entre d'un coup, puis on le garde contre soi
    x=vide(1.4); d=[.24,.20,.27][k]; pose(x,E(cuir(rng,.16,(280,460,720)),.022),0); pose(x,E(tete(rng,.62,1.,.0016,.95),.040),.05)
    pose(x,E(ferme(rng,d,320,3600)*env([(0,.1),(d*.75,1),(d,0)],d),.050),.02); pose(x,E(etoffe(rng,.34,env([(0,0),(.12,1),(.34,0)],.34),160,1500,12,.6),.026),.12)
    pose(x,E(tete(rng,.13,1.,.004,.6),.026),.46); pose(x,E(masse(rng,120,.02,.12,.3),.018),.46); return x
# ═════════ LA FORGE ═════════
# Le marteau d'un géant sur une barre ardente, l'enclume dessous, le billot, la dalle. 1 à 3 : un coup franc, qui rebondit. 4 et 5 : le dernier de la série, plus grave et plus long, il ne rebondit pas ; c'est lui qui annonce le silence.
# Sous la petite cloche l'aigu est coupé : le chant de l'enclume a donc aussi un bas
@son('forge',5,cible=-19,plafond=-3.5,fin=.4)
def forge(rng,k):
    lourd=k>2; v=rng.uniform(.985,1.015)*(.75 if lourd else 1.); x=vide(3.2 if lourd else 1.9); r=2.1 if lourd else 1.
    f=np.array([415.,692.,1046.,1568.,2217.,3136.,4435.])*v; pose(x,E(corps(rng,f,np.array([.9,1.,.75,.5,.34,.2,.1])*(.8 if lourd else 1.)**np.arange(7),np.array([1.15,.95,.7,.46,.3,.2,.12])*r,3. if lourd else 1.7,.0005,.006,split=2),.050),.004)
    pose(x,E(masse(rng,58 if lourd else 78,.05 if lourd else .032,.5 if lourd else .3,.5),.105 if lourd else .070),.004)      # la dalle
    pose(x,E(corps(rng,np.array([186.,268.,377.])*v,[1,.7,.4],np.array([.16,.12,.09])*r,.5,.001),.045),.004)                    # le billot
    pose(x,E(souffle(rng,.05,1400,6000,.0004,.004,-1.),.030),.003); pose(x,grain(rng,.5,26*np.exp(-T(N(.5))/.12),(1800,4200),(.001,.004),.006,.03),.02) # la calamine saute
    if not lourd:  # il rebondit, une fois, tout petit
        for t,g in ((.105,.30),(.185,.12)): pose(x,E(corps(rng,f[:4]*1.01,[.8,1,.6,.3],[.5,.4,.25,.14],.7,.0006),.050)*g,t+rng.uniform(-.008,.008))
    return x
@son('ping',6,cible=-27,stereo=True,fin=.25)
def rebond(rng,k):
    # l'onde touche la pierre et revient : une poignée de grains très doux qui s'écartent et s'éloignent
    D=.95; b=buf(D); n=26; q=rng.uniform(.88,1.14)
    for i in range(n):
        u=i/(n-1); t=.004+.52*u**1.5+rng.uniform(0,.012); f=(1250*(1-u)+330*u)*q*rng.uniform(.8,1.25); d=.010+.030*u
        y=E(bp(noise(.16,rng,-1),f*.62,f*1.6,1)*coup(N(.16),.0012+.004*u,d),.05)+E(PIERRE(rng,.5,5),.028*(1-u)); put(b,pan(lp(y,2300-1500*u,1),float(np.clip((-1)**i*(.25+.65*u)*rng.uniform(.6,1),-.9,.9))),t,.86**i+.05)
    return rev(b,'crypte',.25,.9,wlp=1100)
@fond('coquille',stereo=True,cible=-30)
def coquille(rng):
    # la mer dans un coquillage : l'air pris sous le bronze. Rien qui ressemble à une respiration, trop lent et sans rythme
    D=34.; n=noise(D,rng,-2.4,ch=2); b=sum(svf(n,f*2**(.05*rnd(D,.25,rng)),q,'bp')*(a*houle(D,p,rng,.55))[:,None] for f,a,q,p in ((112,.9,7,13),(221,1.,9,17),(331,.5,10,11),(522,.16,9,19)))
    return replie(b/np.sqrt((b**2).mean())*.06+normal(lp(noise(D,rng,-3,ch=2),110))*.022,4.)

# ═════════ L'HEURE ═════════
@son('hour',4,cible=-17,stereo=True,fin=.5,plafond=-3)
def heure(rng,k):
    # mi, tierce mineure, quinte, octave. Un marteau garni de cuir : ni claquant ni brillant. Elle couvre tout une seconde sept dixièmes, puis une main gantée se pose dessus
    D=3.6; g=np.random.default_rng(1206); v=[1,.9,1.06,.95][k]; r=np.array([.5,1,1.2,1.498,2.0,2.4,2.99,4.01,5.3,6.7]); a=np.array([.40,1.,.50,.55,.92,.42,.46,.30,.15,.07])*v**np.linspace(0,2,10); t6=np.array([8,8,7,6.5,6,4.4,4,2.7,1.5,.9])
    y=strike(MI3*r,a,t6,D,g,split=.11,contact=.0036,width=.35,imb=.4); t=T(N(D)); main=1.68+[0,.02,-.02,.01][k]
    e=np.where(t<main,1.,np.maximum(.045,np.exp(-(t-main)/.075)))*np.where(t>main+.4,np.exp(-(t-main-.4)/.5),1); b=buf(D); put(b,y*e[:,None]*(.105/np.abs(y).max()*3),.004)
    put(b,E(masse(rng,55,.06,.5,.3),.060),.004); put(b,E(lp(souffle(rng,.14,120,900,.004,.022,-2),900),.030),.003); put(b,E(etoffe(rng,.3,env([(0,0),(.05,1),(.3,0)],.3),110,520,9,.5),.009),main-.04)
    return shelf(rev(b,'nef',.10,.97,wlp=1100),1600,-4)

# ═════════ LA PORTE, LE FER ═════════
BAT=np.array([61.7,98.,123.5,164.8,196.,247.,329.6,392.,523.3])
@son('bronze_push',3,cible=-18,fin=.7,plafond=-3)
def pousser(rng,k):
    # un battant plus lourd que nous : l'épaule, le gond qui cède, l'élan qui meurt. La troisième fois il va au bout et touche la pierre
    x=vide(3.4); d=[.95,1.05,1.35][k]; pose(x,E(masse(rng,96,.030,.2,.3),.030),.004); pose(x,E(frotte(rng,.14,220,1200,40),.018),.0)
    c=[(0,5),(d*.3,14),(d*.7,22),(d,6)]; pose(x,E(lp(plainte(rng,d,c,BAT[[1,3,5,6]]*[1.,1.04,.97][k],26,.24),1300),.065),.05); pose(x,E(lp(noise(d,rng,-3),150)*env([(0,0),(d*.4,1),(d,0)],d),.045),.05)
    t=d+.02
    if k<2: pose(x,E(corps(rng,BAT,[.8,1,.7,.7,.5,.4,.3,.2,.1],[.9,.8,.7,.6,.5,.4,.3,.2,.15],1.4,.006,.008),.032),t)
    else: pose(x,E(corps(rng,BAT,[1,1,.8,.8,.6,.5,.4,.25,.15],[2.,1.8,1.5,1.3,1.,.8,.6,.4,.3],2.,.0045,.008),.095),t); pose(x,E(masse(rng,52,.09,.5,.4),.075),t); pose(x,E(PIERRE(rng,.8,10),.030),t); pose(x,grain(rng,.8,30*np.exp(-T(N(.8))/.2),(600,2200),(.002,.007),.014,.07),t+.03)
    return hp(piece(x,.16),45,2)
@son('iron_bend',3,cible=-19,fin=.6,plafond=-3)
def tordre(rng,k):
    # deux gants énormes, très doucement. 1 et 2 : le fer résiste et ne bouge pas. 3 : il geint de plus en plus bas, cède à six dixièmes, plie encore une seconde, et ne revient pas
    d=[.80,1.05,1.75][k]; x=vide(d+1.4); f=np.array([113,187,301,466,702])*[1.04,1,.97][k]; e=env([(0,.1),(d*.7,1),(d,0)],d) if k<2 else env([(0,.1),(.55,1),(.62,.55),(1.2,.8),(d,0)],d); m=np.clip(.35+.8*rnd(d,2.6,rng),.08,None)*e
    pose(x,E(cuir(rng,.4,(210,340,520)),.022),0); pose(x,E(lp(plainte(rng,d,[(0,11),(d*.6,40),(d,30)] if k<2 else [(0,14),(.55,52),(.75,24),(d,9)],f,30,.2),1900)*m,.060 if k<2 else .075),.02)
    pose(x,E(svf(noise(d,rng,-2),env([(0,230),(d,215)] if k<2 else [(0,240),(.55,210),(d,118)],d)*2**(.10*rnd(d,3,rng)),16,'bp')*m,.036 if k<2 else .052),.02)
    for t,g in (((d-.02,.22),) if k<2 else ((.60,1.),(d,.34))): pose(x,E(corps(rng,f*[1,1.01,.99,1.02,1],[1,.9,.7,.4,.2],[.5,.42,.3,.2,.12],.9,.0024,.012,split=5),.060*g),t); pose(x,E(masse(rng,74,.05,.3,.4),.050*g),t)
    return hp(lp(piece(x,.2),3000),55,2)

# ═════════ LES BRAISES ═════════
@source('coals',cible=-25)
def braises(rng,k):
    # elles ne brûlent plus : elles rougeoient. Un souffle rond, des craquements rares et mats, parfois un charbon qui s'affaisse
    D=30.; m=houle(D,5.5,rng,.45); n=noise(D,rng,-3); l=normal(svf(n,235*2**(.35*rnd(D,.7,rng)),1.,'bp')*m)*.060+normal(svf(n,620*2**(.4*rnd(D,1.2,rng)),1.3,'bp')*m**2)*.012; c=grain(rng,D+.1,1.7*np.interp(np.arange(N(D+.1)),np.arange(N(D)),m)**2,(480,2300),(.002,.009),.030,.16)[:N(D)]
    x=l+c; t=rng.uniform(2,5)
    while t<D-1: pose(x,E(PIERRE(rng,.4,7),.020),t); pose(x,grain(rng,.35,40*np.exp(-T(N(.35))/.1),(500,1700),(.002,.007),.016,.06),t); t+=rng.uniform(5,11)
    return nappe(lp(x,3200),D)
@source('four',cible=-24)
def four(rng,k):
    # la gueule du four, presque éteint : une grande poitrine de brique qui tire encore
    D=30.; m=houle(D,6.5,rng,.35); n=noise(D,rng,-3); g=sum(a*svf(n,f*2**(.05*rnd(D,.5,rng)),q,'bp') for f,a,q in ((55,1.,6),(98,.8,7),(165,.45,8),(262,.22,8)))*m
    return nappe(normal(g)*.07+normal(svf(n,420*2**(.6*rnd(D,1.,rng)),1.,'bp')*m**1.6)*.022+grain(rng,D,.8,(400,1500),(.003,.010),.018,.08),D)
@source('moule_vide',cible=-26)
def moule_vide(rng,k):
    # un trou de vingt mètres : l'air y tourne sans rien toucher
    D=30.; n=noise(D,rng,-3); return nappe(normal(sum(a*svf(n,f*2**(.02*rnd(D,.3,rng)),q,'bp')*houle(D,p,rng,.3) for f,a,q,p in ((55,1.,16,12),(82.4,.7,17,9),(110,.55,18,14),(165,.28,18,10),(330,.05,20,8))))*.08,D)
@son('braise_tombe',4,cible=-26,fin=.25)
def braise_tombe(rng,k):
    x=vide(1.); t=.004
    for i in range([2,3,1,2][k]): pose(x,E(PIERRE(rng,.45,8),.05*.7**i),t); pose(x,E(masse(rng,130,.018,.1,.4),.014),t); t+=rng.uniform(.07,.2)
    pose(x,grain(rng,.6,70*np.exp(-T(N(.6))/.14),(600,2400),(.002,.008),.022,.09),.02); return lp(piece(x,.18),2600)
@son('bronze_froid',4,cible=-26,fin=.6)
def bronze_froid(rng,k):
    # de grandes pièces qui refroidissent depuis toujours : un choc sourd dans la masse, sans personne
    x=vide(2.2); f=np.array([98.,130.8,164.8,220.,262.,392.])*[1,1.19,.84,1][k]; pose(x,E(corps(rng,f,[1,.8,.7,.4,.3,.15],[1.3,1.1,.9,.7,.5,.3],1.9,.005,.006),.05),.004); pose(x,E(PIERRE(rng,.4,5),.012),.004); return lp(rev(st(x),'nef',.35,.8,wlp=900).mean(1),1500)

# ═════════ MILLE PETITES LAMPES ═════════
def eteignoir(rng,g=1.,t=.10,f=None):
    """un petit cône de bronze qui touche son verre : sec, minuscule"""
    f=f or np.exp(rng.uniform(np.log(980),np.log(1900))); return corps(rng,f*np.array([1,1.51,2.27,3.1]),[1,.5,.25,.1],np.array([t,t*.7,t*.5,t*.3]),.35,.0009,.01,split=14)*g
@son('lamp_tick',8,cible=-29,stereo=True,fin=.3)
def lampes_froides(rng,k):
    # 1 à 6 : une lampe, parfois sa voisine. 7 et 8 : le mur entier, une vague qui part d'ici et finit très haut
    if k<6:
        b=buf(.7); put(b,pan(E(eteignoir(rng,1.,rng.uniform(.07,.14)),.045),rng.uniform(-.3,.3)),.004); put(b,E(PIERRE(rng,.3,4),.008),.004)
        if k%3==1: put(b,pan(E(eteignoir(rng,1.,.06),.020),rng.uniform(-.6,.6)),rng.uniform(.07,.15))
        return rev(lp(b,3400,1),'crypte',.3,.9,wlp=2200)
    D=5.6; b=buf(D); n=340; s=[1,-1][k-6]
    for i in range(n):
        u=(i+rng.random())/n; t=.02+3.6*u**.72; e=np.sin(np.pi*min(1,u*1.05))**.7; put(b,pan(E(eteignoir(rng,1.,rng.uniform(.05,.12)),.03),float(np.clip(s*(-.7+1.5*u)+rng.normal(0,.3),-.95,.95))),t,e*rng.uniform(.15,1)**2*(1-.55*u))
    return rev(lp(b,3000,1),'nef',.35,.8,wlp=2000)
@source('mur_lampes',cible=-30)
def mur_lampes(rng,k):
    # l'air passe entre des milliers de petits bronzes et n'en réveille presque aucun
    D=30.; m=houle(D,7,rng,.1); n=noise(D,rng,-2); s=sum(svf(n,f*2**(.01*rnd(D,.4,rng)),45,'bp')*houle(D,p,rng,-.2)*a for f,a,p in ((784,1.,6),(1047,.8,8),(1319,.6,5),(1568,.35,7),(1976,.25,9))); x=normal(s*m)*.020+normal(svf(n,360*2**(.5*rnd(D,.5,rng)),1.1,'bp')*m)*.030; t=rng.uniform(1,3)
    while t<D-.5: pose(x,E(eteignoir(rng,1.,.06),.02),t,rng.uniform(.1,.5)); t+=rng.exponential(2.2)+.3
    return nappe(rev(st(lp(x,2800)),'crypte',.4,.7,wlp=1800).mean(1),D)
@son('eteignoir',5,cible=-28,fin=.2)
def un_eteignoir(rng,k):
    x=vide(.8); pose(x,E(eteignoir(rng,1.,.09),.04),.004)
    if k in (1,4): pose(x,E(eteignoir(rng,1.,.05),.014),rng.uniform(.06,.12))
    return lp(piece(x,.3),2600)

# ═════════ L'AIR DES LIEUX ═════════
@source('soupirail',cible=-26)
def soupirail(rng,k):
    # un trou à barreaux dans la voûte : un filet d'air froid descend, large et sans note
    D=30.; m=houle(D,7,rng,.2); n=noise(D,rng,-2.4); return nappe(loin(normal(svf(n,540*2**(.45*rnd(D,.5,rng)+.35*(m-.5)),1.,'bp')*m**1.3)*.05,'crypte',1500,.6).mean(1)+normal(svf(n,240*2**(.2*rnd(D,.4,rng)),2.,'bp')*m)*.045,D)
@son('poele_tic',4,cible=-27,fin=.25)
def poele(rng,k):
    # la fonte se rétracte : un tic mat, un plus petit
    x=vide(.8); f=rng.uniform(300,430); pose(x,E(corps(rng,f*np.array([1,1.62,2.4,3.3]),[1,.6,.3,.15],[.09,.06,.04,.03],.3,.0014,split=8),.05),.004)
    if k%2: pose(x,E(corps(rng,f*1.12*np.array([1,1.7,2.5]),[1,.5,.2],[.05,.04,.03],.2,.0016),.016),rng.uniform(.12,.3))
    return lp(piece(x,.2),2200)
for i in (1,2):
    @fond(f'fond_dortoir#{i}',stereo=True,cible=-26)
    def fond_dortoir(rng):
        # une nef pleine de laine et de sommeil : l'air ne bouge presque pas, la pierre porte. Les souffles, eux, viennent des dormeurs (le niveau les pose)
        D=42.; x=noise(D,rng,-3,ch=2); b=sum(svf(x,f*2**(.03*rnd(D,.3,rng)),q,'bp')*(a*houle(D,p,rng,.45))[:,None] for f,a,q,p in ((55,1.,8,13),(82.4,.7,9,10),(110,.5,10,15),(165,.2,11,9))); h=loin(ciel_ouvert(rng,D,380,p=11,pente=-2.8,oct=.35),'nef',900,1.)
        f=normal(resbank(noise(D,rng,-1.5)*np.clip(rnd(D,3,rng),0,None)**2,[131,196,262,393],[1.2,1.,.8,.5],[1,.8,.5,.25])*np.clip(houle(D,10,rng,-.9,1.),0,1))*.016      # du bronze qu'on effleure, si loin qu'on n'en est pas sûr
        return replie(normal(b)*.060+normal(h)*.030+large(lp(f,700),13),4.)
    @fond(f'fond_fonderie#{i}',stereo=True,cible=-25)
    def fond_fonderie(rng):
        # une halle chaude et endormie : l'air monte vers les lanterneaux, les braises tiennent le bas
        D=42.; x=noise(D,rng,-3,ch=2); m=houle(D,9,rng,.4); b=sum(svf(x,f*2**(.04*rnd(D,.35,rng)),q,'bp')*(a*houle(D,p,rng,.4))[:,None] for f,a,q,p in ((55,1.,7,11),(110,.6,8,9),(130.8,.25,9,13),(165,.3,9,8))); h=loin(ciel_ouvert(rng,D,300,p=10,pente=-3,oct=.45),'nef',1000,1.)
        return replie(normal(b)*.065+normal(h)*.040+normal(svf(x,520,.9,'bp')*(m**2)[:,None])*.008,4.)
    @fond(f'fond_lampes#{i}',stereo=True,cible=-28)
    def fond_lampes(rng):
        # presque rien : une pièce qui a cessé d'attendre. L'air y est haut et léger
        D=42.; x=noise(D,rng,-2.6,ch=2); b=sum(svf(x,f*2**(.03*rnd(D,.3,rng)),q,'bp')*(a*houle(D,p,rng,.4))[:,None] for f,a,q,p in ((110,1.,9,12),(165,.6,10,9),(262,.35,11,14),(392,.15,12,10))); h=loin(ciel_ouvert(rng,D,520,p=12,pente=-2.4,oct=.4),'salle',1300,1.)
        return replie(normal(b)*.045+normal(h)*.040,4.)
