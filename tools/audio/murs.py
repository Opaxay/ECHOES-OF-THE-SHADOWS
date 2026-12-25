"""LES MURS (épisode 7) : la nuit, l'autre face de tout. Aucune musique dans le lieu : chaque son est nu, donc doux d'abord.
Rien n'a de hauteur tenue, sinon la note du jeu, qui sonne dessous."""
from quartier import *
from fonds import fond

HUM='sound-effects-pack/Owlish Media Sound Effects/Human/'; MW='100-cc0-metal-and-wood-sfx/100-CC0-wood-metal-SFX/'; TOILE='202-more-sound-effects/MoreSounds/Cloth/Cloth_0{}.wav'

for i in (1,2):
    @fond(f'fond_murs#{i}',stereo=True,cible=-27)
    def fond_murs(rng):
        # d'un côté des façades, qui renvoient un peu d'air ; de l'autre, rien. La nuit ne bouge presque pas
        D=42.; n=noise(D,rng,-2.6,ch=2); loin_=normal(lp(hp(n,60),240,1)*np.stack([houle(D,13,rng,.45),houle(D,13,rng,.45)],1)); mur=svf(noise(D,rng,-1.9),430*2**(.18*rnd(D,.25,rng)),.9,'bp')*houle(D,9,rng,.2); mur=normal(pan(mur,-.25))
        rue=svf(noise(D,rng,-1.6),900*2**(.22*rnd(D,.4,rng)),1.2,'bp')*np.clip(houle(D,14,rng,-.5,1.),0,1); return replie(rev(loin_*.050+mur*.020+normal(pan(rue,.35))*.007,'nef',.25,.9,wlp=1200),4.)

@son('rails_loin',4,cible=-30,plafond=-16,fin=1.2)
def rails(rng,k):
    # à des lieues : un poids sur du fer, deux essieux qui passent un joint, puis l'air le reprend. On n'est pas sûr
    D=4.4; x=vide(D); e=env([(0,0),(1.5,1),(2.6,.85),(D,0)],D); x+=normal(bp(noise(D,rng,-2.2),70,260,1)*(.7+.3*rnd(D,5,rng)))*e*.05
    x+=normal(resbank(noise(D,rng,-1.4)*np.clip(.4+.6*rnd(D,9,rng),0,None),np.array([171.,268,407]),[.5,.4,.3],[1,.7,.35]))*e**1.6*.018; t=[.95,1.2,.8,1.35][k]; p=[1.15,1.3,1.22,1.08][k]
    while t<3.4:
        for q,g in ((0,1.),(.17,.75)): y=bois(rng,rng.uniform(120,132),.07,.006,.4,.6); pose(x,E(lp(y,520,2),.030*g*e[N(t)]),t+q)
        t+=p*rng.uniform(.97,1.03)
    return lp(lp(rev(x,'nef',.8,.35,wlp=650).mean(1)*1.4,620,1),900,1)

def volet(rng,u):
    """un volet qu'on repousse, à distance u (0 près .. 1 loin) : le crochet, puis le bois contre la pierre"""
    x=vide(.9); t=rng.uniform(.10,.22); c=prise(MW+f'wood_close_0{rng.integers(1,3)}.ogg',0,None,140,2600,rng.uniform(.75,1.05),None,.002,.1) if rng.random()<.5 else prise(MW+f'wood_hit_0{rng.integers(1,10)}.ogg',0,None,140,2600,rng.uniform(.7,1.),None,.002,.1)
    if u<.6: pose(x,E(lp(plainte(rng,t,[(0,16),(t,34)],np.array([251,403,640])*rng.uniform(.9,1.15),14,.3),1800),.012),0)
    pose(x,E(c,.050),t); pose(x,battant(rng,rng.uniform(150,215),.34,2.),t); return lp(x,2900*(1-u)**1.2+560,1)
@son('mille_volets',2,cible=-20,plafond=-5,integre=True,stereo=True,fin=.9)
def mille(rng,k):
    # quelques-uns, puis toute la ville. À l'image la part ouverte vaut (t/d)^1,6 ; à l'oreille on part de plus loin, pour que les premiers soient vraiment seuls. Le plus dense est à la fin, et ça s'arrête. Personne ne crie : du bois, partout
    d=[5.6,7.5][k]; n=[250,140][k]; b=buf(d+1.6); jeu=[(u,volet(rng,u)) for u in np.linspace(0,1,34)]
    for i in range(n):
        s=(i+.5)/n; t=d*s**(1/2.3)+rng.normal(0,.04 if k==0 else .11); u,y=jeu[int(rng.integers(0,34))]; large_=.12+.85*s; p=float(np.clip(.28*(1-s)+rng.uniform(-1,1)*large_,-.95,.95)); g=rng.uniform(.35,1.)*(1-.55*u)*(.34+.66*s**1.5)
        put(b,pan(y,p)*g,float(np.clip(t-.16,0,d-.1)))
    return hp(rev(b,'nef',.32,.85,wlp=1900),75,1)

@son('grille_claque',2,cible=-22,plafond=-6,fin=.4)
def claque_fer(rng,k):
    # deux battants de fer mince : le premier trouve l'autre, le loquet retombe dans sa gâche, un frisson dans les barreaux
    x=vide(1.7); f=[455,430][k]; pose(x,E(lp(metal(rng,f,.34,.0009,1.2,.86),4200,1),.050),.003); pose(x,E(masse(rng,118,.03,.2,.4),.030),.003); pose(x,E(lp(metal(rng,f*1.13,.26,.0010,1.,.82),3600,1),.034),[.052,.066][k])
    pose(x,E(corps(rng,[910,1430,2240],[1,.7,.4],[.05,.04,.03],.3,.0008,split=9),.026),[.19,.23][k]); pose(x,E(prise(MW+'metal_sheet_02.ogg',0,.5,500,3200,.7,None,.004,.2),.010),.01); return rev(x,'crypte',.16,.95,wlp=2200).mean(1)

@son('craie',3,cible=-35,plafond=-14,fin=.15)
def craie(rng,k):
    # un bout de craie touché du doigt : il roule d'un ou deux tours sur la pierre, laisse un peu de lui
    x=vide(.95); t=.02; dt=[.075,.095,.062][k]
    for j in range([6,4,7][k]): g=(1-j/8)**1.3*rng.uniform(.75,1); pose(x,E(corps(rng,np.array([1650,2480,3300])*rng.uniform(.93,1.07),[1,.55,.25],[.016,.011,.008],.08,.0009,split=20),.020*g),t); pose(x,E(tick(rng,(900,2000),(.002,.005),2),.012*g),t); t+=dt*(1+.16*j)*rng.uniform(.85,1.15)
    pose(x,E(frotte(rng,.34,1100,3000,55,env([(0,0),(.08,1),(.34,0)],.34),-1.6),.007),max(0,t-.22)); return lp(x,4200,1)

@son('ombres_plongent',2,cible=-22,plafond=-8,stereo=True,fin=.45)
def plongent(rng,k):
    # une étoffe grande comme la ville : prise 1 elle tombe d'un coup, prise 2 elle revient. Ni note, ni choc
    D=1.25; b=buf(D); a,z=[(430,130),(140,400)][k]; e=env([(0,0),(.13,1),(.38,.7),(.62,.18),(D,0)],D) if k==0 else env([(0,0),(.34,1),(.52,.6),(.75,.14),(D,0)],D); f=env([(0,a),(.5,z),(D,z)],D)
    n=noise(D,rng,-2.2,ch=2); b+=normal(svf(n,f,.75,'bp')*(.8+.2*rnd(D,14,rng))[:,None])*e[:,None]*.11; b+=normal(lp(hp(noise(D,rng,-2.8,ch=2),52),150))*(e**1.2)[:,None]*.075
    for p in (-.75,-.2,.3,.8): c=prise(TOILE.format(rng.integers(1,4)),0,1.,130,1100,rng.uniform(.55,.7),None,.08,.3); c=normal(c)[:N(D-.05)]; put(b,pan(c*e[:len(c)]*.020,p),.02)
    return lp(b,1700,1)

@son('mains_prises',1,cible=-24,plafond=-9,fin=.15)
def paumes(rng,k):
    # deux paumes, la peau, puis les doigts qui serrent et la manche qui suit
    x=vide(.75); m=prise(HUM+'solo-clap.wav',.52,.68,130,1500,.62,None,.004,.09); pose(x,E(m,.050),.012); pose(x,E(masse(rng,128,.028,.16,.3),.030),.012); pose(x,E(lp(souffle(rng,.10,160,1100,.004,.022,-2),1200),.030),.012)
    pose(x,E(lp(cuir(rng,.22,(310,520,800)),1500),.010),.10); pose(x,E(frotte(rng,.26,300,1300,34,env([(0,0),(.07,1),(.26,0)],.26),-1.8),.014),.08); pose(x,E(etoffe(rng,.42,env([(0,.6),(.12,1),(.42,0)],.42),170,1500,10,.6),.022),.05); return lp(x,2600,1)

@son('door_push',3,cible=-22,plafond=-7,fin=.2)
def pese(rng,k):
    # de l'autre côté du bois : l'épaule et les paumes arrivent sans frapper, les planches plient et se plaignent, le loquet frémit dans sa gâche, un pied nu cherche la pierre. De plus en plus faible
    g=[1.,.68,.40][k]; D=[.98,.92,.84][k]; x=vide(D+.12); a=[.11,.13,.16][k]; e=env([(0,0),(a,1),(D*.6,.62),(D,0)],D)
    pose(x,E(masse(rng,[62,66,70][k],.12,.6,.12)*np.minimum(T(N(.6))/a,1),.080*g),0); pose(x,E(normal(bp(noise(D,rng,-2.3),75,330,1)*(.8+.3*rnd(D,9,rng)))*e,.055*g),0)      # le poids, sans choc
    pose(x,E(plainte(rng,D*.8,[(0,9),(.16,[31,26,20][k]),(D*.5,15),(D*.8,7)],(118,203,331,520),9,.4),.060*g**.8),.04); pose(x,E(cuir(rng,.2,(240,390,640)),.018*g),.13+.05*k)     # les planches
    for t,h in ((a+.02,1.),(a+.075,.6),(a+.15,.4),(a+.26,.2))[:4-k]: pose(x,E(lp(corps(rng,[610,985,1520],[1,.6,.3],[.05,.04,.03],.16,.0022,split=11),1900),.013*g*h),t+rng.uniform(0,.02))      # le loquet, à peine
    pose(x,E(frotte(rng,.34,240,1200,30,env([(0,0),(.09,1),(.34,0)],.34),-2.),.020*g),[.40,.46,.38][k]); pose(x,E(etoffe(rng,.5,env([(0,.3),(.12,1),(.5,0)],.5),130,900,8,.6),.018*g),.02); return lp(hp(x,48,2),1700,1)
