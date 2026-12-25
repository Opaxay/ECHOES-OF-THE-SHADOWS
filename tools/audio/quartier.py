"""LES RUES (épisode 2) : linge, cordes, volets, girouette, et les trois lieux qui vont avec.
Tout est calculé ici, sans aucune prise de son. Même main que le reste : un poids, une matière, un frottement, un reste.
Le monde est vieux et sec, et les sons vont par dizaines : rien de brillant au-dessus de 4 kHz, des attaques franches mais jamais dures."""
from effets import *
from lieux import source, nappe, E_
from fonds import fond, houle, loin, replie
from signatures import crowd

# ═════════ VAISSELLE, CLOCHE, POING ═════════
@son('spoon',4,cible=-27,fin=.1)
def cuillere(rng,k):
    # étain contre terre cuite, un peu de soupe au fond : tin. Toujours le même bol, sinon trois coups ne font plus un geste
    x=vide(.62); v=[1,.86,.94,.78][k]; g=np.random.default_rng(71)
    pose(x,E(corps(g,1312*np.array([1,1.43,1.92,2.55,3.4]),np.array([1,.55,.42,.22,.1])*v**np.arange(5),[.20,.13,.10,.07,.05],.55,.0011,.004,split=9),.060),.004)       # le bol
    pose(x,E(corps(g,np.array([436,705]),[1,.5],[.07,.05],.3,.002,.01),.036),.004)                                                                                        # sa panse, et la soupe qui l'étouffe
    pose(x,E(corps(rng,[3150,4420],[1,.5],[.045,.03],.12,.0006,.02,split=20),.012*v),.004); pose(x,E(souffle(rng,.04,700,3200,.0008,.005),.016),.003)
    if k in (1,3): pose(x,E(frotte(rng,.11,900,3200,70),.007),.075)                                                                                                       # le bout racle le bord en repartant
    return hp(piece(x,.12),330,2)      # rien de grave : c'est petit

FELE=271.4      # presque un do dièse, plus bas d'un petit demi-quart : faux dans toutes les musiques du jeu
@son('bell_cracked',2,cible=-20,fin=.7)
def cloche_felee(rng,k):
    # la fêlure dédouble chaque partiel (la note se bat contre elle-même), mange la queue du son, et ses deux lèvres se touchent en vibrant
    D=3.4; x=vide(D); g=np.random.default_rng(404); f=[1.,.8][k]; r=np.array([.5,1,1.17,1.21,1.52,1.96,2.07,2.63,3.05,3.9,4.7,5.9]); a=np.array([.5,1,.62,.5,.42,.8,.55,.5,.4,.3,.18,.09])*f**np.linspace(0,1.5,12); t6=np.array([2.6,2.3,1.9,1.7,1.2,1.4,1.1,.9,.7,.5,.35,.2])
    y=strike(FELE*r,a,t6,D,g,split=3.4,contact=.0016,width=0,imb=.2).mean(1)*np.sqrt(2); pose(x,E(y,.10),.004)
    t=T(N(D)); q=np.clip(np.sin(2*np.pi*FELE*.5*t),0,1)**7*np.exp(-t/.34); pose(x,E(bp(noise(D,g,-1),650,2600,1)*q,.030*f),.006)                                       # le grésillement des deux bords
    pose(x,E(corps(rng,[150,232,388],[1,.8,.5],[.10,.08,.06],.4,.0026),.050),.004); pose(x,E(souffle(rng,.08,300,1900,.0012,.012),.018),.004)                              # un choc mat : elle ne sonne plus vraiment
    pose(x,E(y[:N(1.2)]*np.exp(-T(N(1.2))/.3),.016),[.47,.41][k]); return piece(x,.2)                                                                                     # le battant retombe

@son('knock_loud',4,cible=-21,fin=.15)
def poing(rng,k):
    # la même porte que l'enfant (mêmes creux), mais c'est un homme : la chair amortit, le panneau entier recule, le loquet saute
    x=vide(1.1); v=[1,.93,1.05,.88][k]; f=[156,151,159,154][k]
    pose(x,E(corps(rng,[62,96,131],[.45,1,.75],[.26,.22,.16],.9,.0055),.070*v),.004); pose(x,E(masse(rng,72,.040,.3,.6),.036*v),.004); pose(x,E(bois(rng,f,.11,.0026,.7,.7),.110),.004); pose(x,E(corps(rng,[330,520,810],[1,.7,.4],[.05,.04,.03],.3,.002),.045),.004); pose(x,E(lp(souffle(rng,.12,140,1300,.003,.018,-2),1400),.046),.003)
    pose(x,E(corps(rng,[1180,1840,2410],[1,.6,.3],[.06,.05,.03],.25,.001,split=12),.010),.034); pose(x,E(bois(rng,f*1.9,.05,.002,.3,.4),.016),rng.uniform(.085,.12)); return hp(piece(x,.13),62,2)

# ═════════ LE LINGE ═════════
def claque(rng,g=1.,f=1.):
    """une toile qui se tend d'un coup : l'air chassé, puis le fil"""
    x=vide(.5); pose(x,E(lp(souffle(rng,.3,60,520*f,.004,.045,-3),620*f),.10),.002); pose(x,E(souffle(rng,.12,260*f,2100*f,.0016,.014,-1.5),.062),.004); pose(x,E(masse(rng,74*f,.03,.2,.6),.040),.003); return x*g
def pli(rng,d,e,hi=1700,g=.05): return E(etoffe(rng,d,e,120,hi,10,.9),g)
@son('sheet_on',3,cible=-21,fin=.3)
def tendre(rng,k):
    # on le jette : il prend l'air, retombe, se tend. La corde plie et revient
    x=vide(2.1); d=[.62,.54,.70][k]; pose(x,pli(rng,d,env([(0,.6),(d*.55,1),(d,.25)],d),2100,.070),0); pose(x,E(souffle(rng,.08,170,1300,.002,.018,-2),.040),.002); w=noise(d,rng,-2.2); pose(x,E(svf(w,env([(0,170),(d*.6,560),(d,240)],d),1.,'bp')*env([(0,0),(d*.6,1),(d,.1)],d),.055),.02)
    t=d*.92; pose(x,claque(rng,.95,rng.uniform(.85,1.05)),t); pose(x,claque(rng,.34,1.2),t+rng.uniform(.17,.24)); pose(x,E(plainte(rng,.5,[(0,30),(.2,62),(.5,18)],(215,344,560),12),.017),t+.05)
    pose(x,pli(rng,.75,env([(0,.8),(.25,.4),(.75,0)],.75),1200,.030),t+.12); return piece(x,.10)
@son('sheet_off',3,cible=-22,fin=.25)
def decrocher(rng,k):
    # il glisse le long de la corde, tombe dans les bras, se plie
    x=vide(1.7); d=[.46,.38,.54][k]; pose(x,E(frotte(rng,d,260,2300,38,env([(0,.5),(d*.75,1),(d,0)],d),-1.6),.040),0); pose(x,E(souffle(rng,.08,170,1300,.002,.018,-2),.036),.002); pose(x,pli(rng,d+.1,env([(0,.5),(d*.7,1),(d+.1,.2)],d+.1),1500,.055),0)
    pose(x,claque(rng,.42,.8),d); pose(x,E(plainte(rng,.3,[(0,40),(.3,16)],(260,415),11),.010),d*.5)
    for i,t in enumerate((d+.16,d+.47)): pose(x,pli(rng,.4,env([(0,.3),(.12,1),(.4,0)],.4),1300,.050-.016*i),t)
    return piece(x,.10)
@son('drap_claque',5,cible=-25,fin=.3)
def drap_claque(rng,k):
    # une bourrasque prend un grand drap par en dessous
    x=vide(1.8); d=rng.uniform(.4,.7); pose(x,pli(rng,d,env([(0,0),(d*.8,1),(d,.3)],d),900,.040),0); n=[1,2,3,1,2][k]; t=d*.9
    for i in range(n): pose(x,claque(rng,.7*.62**i,rng.uniform(.6,.85)),t); t+=rng.uniform(.13,.24)
    pose(x,pli(rng,.7,env([(0,1),(.7,0)],.7),700,.026),t-.05); return lp(piece(x,.12),2600)

# ═════════ CORDES, BOIS, FER ═════════
def chanvre(rng,d,taux,g=.03,f=(190,312,505)):
    """chanvre sec : des fibres qui cèdent une à une, plus sourd qu'une charnière"""
    return E(lp(plainte(rng,d,taux,f,8,.5),1500),g)
@son('rope',3,cible=-23,fin=.15)
def corde(rng,k):
    # elle file dans la main et sur son crochet, puis se bloque
    x=vide(1.35); d=[.72,.60,.84][k]; e=env([(0,.7),(d*.35,1),(d*.85,.7),(d,0)],d); pose(x,E(souffle(rng,.06,300,1800,.0015,.012),.032),.003); pose(x,E(frotte(rng,d,320,2700,95,e,-1.4),.050),0); pose(x,E(hp(lp(noise(d,rng,-3),260),110)*e,.018),0)
    pose(x,chanvre(rng,d,[(0,24),(d*.6,70),(d,34)],.018),.02); pose(x,E(bois(rng,205,.07,.0025,.4,.5),.050),d); pose(x,chanvre(rng,.34,[(0,46),(.34,12)],.022),d+.03); return piece(x,.10)
@son('corde_tendue',4,cible=-26,fin=.2)
def corde_tendue(rng,k):
    d=rng.uniform(.45,.95); x=vide(d+.3); a=rng.uniform(10,20); pose(x,chanvre(rng,d,[(0,a),(d*.45,a*rng.uniform(1.8,3)),(d,a*.7)],.05,np.array([170,287,452])*rng.uniform(.85,1.2)),0); return piece(x,.2)
def battant(rng,f=165.,g=1.,mou=1.):
    """un volet plein contre la pierre"""
    x=vide(.8); pose(x,E(bois(rng,f,.10,.0024*mou,.6,1.),.105),.003); pose(x,E(masse(rng,f*.52,.03,.2,.5),.034),.003); pose(x,E(souffle(rng,.1,220,1900/mou,.0018,.014,-1.5),.036),.003); pose(x,E(PIERRE(rng,.6,6),.018),.003); return x*g
@son('shutters',2,cible=-22,stereo=True,fin=.8,plafond=-3)
def volets_en_chaine(rng,k):
    # toute la rue se ferme, de proche en proche : le premier ici, le dernier très loin
    D=5.2; b=buf(D); n=[11,9][k]; t=.004; c=[1,-1][k]
    for i in range(n):
        u=i/(n-1); p=c*(-.15+.85*u*(1 if i%3 else -.6)); y=battant(rng,rng.uniform(138,196),1.*(1-.80*u**.6),1+1.2*u); y=lp(y,3200*(1-u)**1.3+620,1)
        put(b,rev(pan(np.r_[y,np.zeros(N(.9))],float(np.clip(p,-.8,.8))),'crypte',.10+.5*u,1-.55*u),t)
        if i%3==1: put(b,pan(battant(rng,rng.uniform(150,210),.30*(1-.7*u),2.),float(np.clip(-p,-.8,.8))),t+rng.uniform(.05,.09))
        t+=(.42-.20*np.sin(np.pi*u))*rng.uniform(.72,1.25)
    return hp(b,85,2)
@son('shutter_open',3,cible=-23,fin=.25)
def volet_qui_s_ouvre(rng,k):
    # quelqu'un pousse, prudemment : le crochet, les gonds, puis le bois qui touche le mur
    x=vide(2.1); d=[.85,.70,1.05][k]; pose(x,E(corps(rng,[590,1010,1560],[1,.7,.4],[.08,.06,.05],.3,.0011,split=12),.026),.004); pose(x,E(bois(rng,300,.045,.0018,.3),.030),.012)
    a=[13,20,9][k]; pose(x,E(lp(plainte(rng,d,[(0,a),(d*.5,a*2.7),(d,a*1.2)],np.array([233,377,590])*[1,1.12,.9][k],15,.3),2000),.034),.12); pose(x,battant(rng,[172,186,160][k],.40,2.2),.12+d); pose(x,battant(rng,[180,190,166][k],.11,2.6),.12+d+.15); return piece(x,.12)
@son('beam',2,cible=-21,fin=.5,plafond=-3)
def poutre(rng,k):
    # elle dort depuis longtemps dans ses fers : elle s'arrache, racle, bascule, et la rue entière l'entend tomber
    x=vide(3.6); d=1.25; pose(x,E(lp(grince(rng,d,[(0,7),(.45,16),(.8,38),(d,20)],(92,158,251,410)),1500),.070),0); pose(x,E(frotte(rng,d,140,1300,30,env([(0,.1),(.5,.8),(1.1,1),(d,0)],d),-2),.050),0); pose(x,E(corps(rng,[205,338,540,860],[1,.8,.5,.3],[.22,.18,.13,.09],.6,.0016,split=9),.040),d-.05)
    t=d+.24
    for g,dt in ((1,0),(.46,.31),(.20,.52)): pose(x,E(bois(rng,rng.uniform(84,98),.26,.0042,1.2,1.2),.150*g),t+dt); pose(x,E(masse(rng,58,.07,.4,.5),.070*g),t+dt); pose(x,E(PIERRE(rng,.8,12),.050*g),t+dt); pose(x,E(souffle(rng,.2,120,1300,.003,.03,-2),.060*g),t+dt)
    pose(x,grain(rng,1.,50*np.exp(-T(N(1.))/.2),(700,2800),(.002,.008),.022,.12),t+.02); return hp(piece(x,.14),52,2)
@son('vane',5,cible=-26,fin=.25)
def girouette(rng,k):
    # fer rouillé sur son pivot : une plainte basse, puis elle dépasse et revient
    d=[.75,.5,.95,.6,.82][k]; x=vide(d+.8); f=np.array([372,604,985])*[1,1.09,.93,1.16,.97][k]; a=[17,26,13,30,20][k]
    pose(x,E(lp(plainte(rng,d,[(0,a),(d*.4,a*2.3),(d,a*.8)],f,24,.2),2300),.05),0)
    if k!=1: pose(x,E(lp(plainte(rng,.36,[(0,a*1.7),(.36,a*.7)],f*.94,24,.22),2000),.022),d+.12)
    pose(x,E(corps(rng,[262,430,715],[1,.6,.4],[.20,.15,.1],.5,.0018,split=6),.013),d); return piece(x,.2)

# ═════════ SOUS LE PIED, DANS L'AIR ═════════
@son('pebbles',6,cible=-24,fin=.12)
def cailloux(rng,k):
    # des centaines de pierres jetées là : elles roulent l'une sur l'autre
    x=vide(.75); t=.004
    for i in range([3,4,2,5,3,4][k]): pose(x,E(PIERRE(rng,rng.uniform(.7,1.3),7),.075*.74**i*rng.uniform(.7,1.1)),t); t+=rng.uniform(.028,.12)
    pose(x,E(souffle(rng,.12,180,1500,.002,.02,-1.5),.036),.004); pose(x,E(frotte(rng,.2,420,2200,48),.016),.02); pose(x,grain(rng,.6,120*np.exp(-T(N(.6))/.15),(800,3000),(.002,.008),.034,.14),.02); return x
@son('blow_out',2,cible=-23,fin=.25)
def souffler(rng,k):
    # quelqu'un se penche et souffle : l'air entre deux lèvres, la flamme qui se couche, puis la mèche
    x=vide(1.5); d=[.40,.52][k]; e=env([(0,0),(.05,.8),(d*.45,1),(d,0)],d); n=noise(d,rng,-1); pose(x,E((svf(n,env([(0,900),(d*.4,1500),(d,700)],d),1.1,'bp')+.35*svf(n,2900,1.4,'bp'))*e*(1+.15*rnd(d,24,rng)),.055),.0)
    f=.34; pose(x,E(lp(noise(f,rng,-3),420)*np.clip(np.sin(2*np.pi*np.cumsum(env([(0,17),(f,34)],f))/SR)*.6+.5,0,1)*env([(0,.6),(.12,1),(f,0)],f),.060),.05)
    h=.8; pose(x,E(bp(noise(h,rng,-.5),1300,4600,1)*env([(0,0),(.04,1),(.25,.35),(h,0)],h)*np.clip(.6+.5*rnd(h,17,rng),0,None),.012),.05+f*.8); return piece(x,.14)
@son('gasp',2,cible=-22,stereo=True,fin=.35)
def souffle_coupe(rng,k):
    # vingt poitrines qui se remplissent presque ensemble, et rien ne ressort
    D=1.7; b=buf(D)
    for i in range(22):
        d=rng.uniform(.30,.52); t=.02+abs(rng.normal(0,.075)); q=rng.uniform(1,5); y=lp(inhale(rng,d,1.,rng.choice([.94,1.08,1.2,1.34])),5200/q**.7,1); y=y/np.abs(y).max()
        put(b,pan(y,rng.uniform(-.85,.85)),t+[0,.03][k]*rng.random(),.10/q**.8)
        if i%7==0: w=speak('h.05 @.09',[(0,rng.uniform(150,260)),(.14,rng.uniform(170,300))],rng,[(0,.1),(.08,1),(.14,.2)],scale=1.1,breath=.8,whisper=.55,oq=.75,tilt=1200); put(b,pan(lp(w/np.abs(w).max(),1700),rng.uniform(-.7,.7)),t+d*.6,.020)
    return rev(lp(b,4200),'crypte',.35,.8,wlp=2600)

# ═════════ ÉVÈNEMENTS DES LIEUX ═════════
@son('tuile',4,cible=-26,fin=.12)
def tuile(rng,k):
    # la terre cuite se refroidit sans fin, ou une tuile glisse d'un doigt
    x=vide(.8); f=rng.uniform(420,640); pose(x,E(terre(rng,f,.09,.0014,.4),.06),.004)
    if k%2: d=.28; pose(x,E(frotte(rng,d,280,1700,34),.022),.05); pose(x,E(terre(rng,f*.9,.08,.0018,.35),.045),.05+d)
    return lp(piece(x,.18),2800)
@son('coque',4,cible=-24,fin=.3)
def coque(rng,k):
    # une barque au sec : grande caisse vide, chaque joint travaille
    d=rng.uniform(.35,.8); x=vide(d+.9); f=np.array([88,141,226,365])*rng.uniform(.9,1.12); pose(x,E(lp(plainte(rng,d,[(0,rng.uniform(6,12)),(d*.6,rng.uniform(20,38)),(d,9)],f,15,.35),1200),.06),0)
    if k!=2: pose(x,E(corps(rng,[74,118,187,290],[1,.8,.5,.25],[.30,.24,.18,.12],.8,.005),.055),d*.95)
    return piece(x,.25)
@source('drap_vent',2,cible=-24)
def drap_vent(rng,k):
    # un grand drap qui respire sur sa corde : de lentes poussées sourdes, un coin qui bat de temps en temps
    D=28.; m=houle(D,4.4,rng,.08); x=vide(D+3); t=.2
    while t<D:
        d=rng.uniform(.6,1.4); a=m[min(N(t),N(D)-1)]; pose(x,E(etoffe(rng,d,env([(0,0),(d*rng.uniform(.3,.5),1),(d,0)],d),70,rng.uniform(480,1000),7,.5),.1),t,.25+.75*a)
        if a>.72 and rng.random()<.35: pose(x,claque(rng,.45*a,rng.uniform(.6,.8)),t+d*.6)
        t+=rng.uniform(.5,1.5)
    return nappe(E_(lp(x[:N(D)],1600),.08)+E_(svf(noise(D,rng,-3),210*2**(.4*rnd(D,.7,rng)),1.2,'bp')*m,.034),D)
@source('faitage',cible=-25)
def faitage(rng,k):
    # le vent passe sur les tuiles creuses comme sur des goulots, trop bas pour siffler
    D=28.; m=houle(D,6.5,rng,.1); n=noise(D,rng,-2); g=sum(a*svf(n,f*2**(.05*rnd(D,.5,rng)),q,'bp')*houle(D,p,rng,.1) for f,a,q,p in ((220,1.,16,7),(330,.5,18,9),(440,.25,20,6)))
    return nappe(E_(svf(n,420*2**(.6*rnd(D,.5,rng)+.4*(m-.5)),1.1,'bp')*m**1.3,.08)+E_(g,.045)*m,D)
@source('canal_sec',cible=-25)
def canal_sec(rng,k):
    # une longue auge de pierre sans eau : l'air y descend et y tourne
    D=28.; m=houle(D,7.5,rng,.2); n=noise(D,rng,-3); b=sum(a*svf(n,f*2**(.03*rnd(D,.4,rng)),q,'bp')*houle(D,p,rng,.25) for f,a,q,p in ((82.4,1.,13,8),(110,.9,15,6),(165,.5,16,9),(247,.2,18,7)))
    return nappe(E_(b,.09)*m+loin(E_(bp(n,250,1100,1)*m**1.5,.03),'crypte',1400,.6).mean(1),D)
@source('sous_arche',cible=-25)
def sous_arche(rng,k):
    # la rue entière tire son air par là
    D=28.; m=houle(D,6,rng,.12); n=noise(D,rng,-2.5); v=svf(n,300*2**(.55*rnd(D,.45,rng)+.5*(m-.5)),1.3,'bp')*m**1.4; r=sum(a*svf(n,f*2**(.02*rnd(D,.4,rng)),18,'bp') for f,a in ((110,1.),(165,.55),(220,.4)))*m
    return nappe(rev(st(E_(v,.08)+E_(r,.05)),'salle',.35,.8,wlp=1700).mean(1),D)
@source('ruelle',cible=-24)
def ruelle(rng,k):
    # l'air qui descend les marches, porte après porte
    D=28.; m=houle(D,5.5,rng,.1); n=noise(D,rng,-2.2); return nappe(E_(svf(n,480*2**(.7*rnd(D,.6,rng)+.4*(m-.5)),1.2,'bp')*m**1.4,.08)+E_(lp(n,170)*m,.04)+E_(svf(n,880*2**(.15*rnd(D,.5,rng)),14,'bp')*np.clip(m-.45,0,1),.014),D)

# ═════════ FONDS ═════════ deux moments par lieu : le moteur passe de l'un à l'autre
def rumeur(rng,D,g,noir=700,lieu='nef'):
    """la rue chuchote : la foule du jeu, ralentie, derrière des murs"""
    c=crowd(); k=len(c); n=N(D); v=rng.uniform(.62,.74); i=(np.arange(n)*v+rng.integers(k))%(k-1); j=(i+k/2)%(k-1); w=np.sin(np.pi*i/(k-1))**2
    c=np.stack([np.interp(i,np.arange(k),c[:k,q])*w+np.interp(j,np.arange(k),c[:k,1-q])*(1-w) for q in (0,1)],1); c=loin(bp(c,150,noir,1),lieu,noir*.9,1.)
    return c/np.sqrt((c**2).mean())*g*np.clip(houle(D,9,rng,-.25,1.),0,1)[:,None]
def ciel_ouvert(rng,D,f,larg=14.,p=8,pente=-2.5,oct=.6):
    """vent large, sans sifflement : une pression qui va et vient"""
    n=noise(D,rng,pente,ch=2); m=houle(D,p,rng,.25); return svf(n,f*2**(oct*rnd(D,.32,rng)+.5*(m-.5)),.9,'bp')*m[:,None]
def normal(x): return x/np.sqrt((x**2).mean())
for i in (1,2):
    @fond(f'fond_toits#{i}',stereo=True,cible=-24)
    def fond_toits(rng):
        # tout en haut : l'air vient de très loin et ne rencontre rien. En dessous, la ville, qui parle bas
        D=42.; h=normal(ciel_ouvert(rng,D,340,p=9)); b=normal(ciel_ouvert(rng,D,140,p=12,pente=-3)); a=normal(bp(noise(D,rng,-1,ch=2),1500,4200,1)*(houle(D,7,rng,.15)**1.5)[:,None]); return replie(h*.07+b*.045+a*.010+rumeur(rng,D,.020),4.)
    @fond(f'fond_cour#{i}',stereo=True,cible=-25)
    def fond_cour(rng):
        # entre quatre murs, l'air tourne sans sortir ; le vent, lui, passe par-dessus les toits
        D=42.; x=noise(D,rng,-3,ch=2); r=sum(svf(x,f*2**(.04*rnd(D,.4,rng)),9,'bp')*(a*houle(D,p,rng,.35))[:,None] for f,a,p in ((110,1.,9),(147,.5,7),(220,.35,11),(262,.2,8))); h=loin(ciel_ouvert(rng,D,420,p=8),'salle',1300,1.)
        return replie(normal(r)*.055+normal(h)*.060+normal(bp(x,300,1200,1))*.012+rumeur(rng,D,.017,900,'crypte'),4.)
    @fond(f'fond_arche#{i}',stereo=True,cible=-25)
    def fond_arche(rng):
        # une rue étroite qui monte : un filet d'air, du bois qui se tait. Presque personne
        D=42.; m=houle(D,8,rng,.2); n=noise(D,rng,-2.5,ch=2); v=svf(n,360*2**(.5*rnd(D,.4,rng)+.4*(m-.5)),1.1,'bp')*(m**1.3)[:,None]; b=svf(n,110*2**(.03*rnd(D,.3,rng)),8,'bp')*houle(D,10,rng,.3)[:,None]
        return replie(normal(loin(v,'crypte',1800,.6)+v*.5)*.065+normal(b)*.040+rumeur(rng,D,.009,620,'salle'),4.)
