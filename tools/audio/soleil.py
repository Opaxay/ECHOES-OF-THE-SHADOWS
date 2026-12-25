"""LE PLEIN SOLEIL (épisode 6) : il perd ses couleurs, se défait en cendre claire, revient à l'ombre.
Ni flamme, ni grésillement, ni cri : rien ne brûle. C'est sec et clair, comme du sel qui glisse sur une feuille, et ça s'amincit au lieu de grossir. Aucune hauteur tenue : la route garde sa musique.
Pas de souffle de bouche non plus : il ne respire pas, une nappe qui enfle puis retombe passerait pour un soupir."""
from quartier import *

SEL='adding-salt/adding_salt_01.ogg'
def sel(rng,d,e,vit=1.,haut=6500):
    """de vrais grains de sel, pris à des endroits différents de la prise et cousus sans répétition"""
    n=N(d); x=np.zeros(n+N(.3)); t=0.
    while t<d: L=rng.uniform(.35,.7); a=rng.uniform(.1,2.9-L*vit); q=prise(SEL,a,a+L*vit,900,haut,vit*rng.uniform(.95,1.06),None,.06,.09); i=N(t); q=q[:len(x)-i]; x[i:i+len(q)]+=q; t+=L-.09
    return normal(x[:n])*e
def poussiere(rng,d,e,dens,f=(1500,5200)):
    """grains légers et séparés : ce qui part de lui"""
    return grain(rng,d,dens*e,f,(.0008,.0035),.05,.22,2)
def seche(rng,d,e,a=1500,b=4300):
    """l'air sans eau : un filet clair, haché très fin, jamais un sifflement"""
    m=np.clip(.45+.65*rnd(d,75,rng),.05,None)*(.75+.25*rnd(d,5,rng)); return normal(bp(noise(d,rng,-1.6),a,b,1)*m)*e

# en boucle tant qu'il est au soleil ; le moteur la presse et la monte avec le danger. Prises courtes, enchaînées : la première seconde compte, elle doit être là tout de suite
@son('sun_pale',5,cible=-27,integre=True,plafond=-13,debut=.012,fin=.012)
def palit(rng,k):
    D=6.2; m=houle(D,1.7,rng,.62); u=np.ones(N(D)); x=vide(D+.05)
    pose(x,seche(rng,D,m,1300+120*k,3500)*.55,0); pose(x,sel(rng,D,m**1.4,.78,4600)*.50,0); pose(x,normal(frotte(rng,D,500,1500,42,u))*m*.20,0); pose(x,E(poussiere(rng,D,m,34,(1300,4200)),.7),0); return lp(x[:N(D)],5200,1)

@son('sun_fade',3,cible=-25,plafond=-9,fin=.5)
def defait(rng,k):
    # 0-.9 s il part par grains, de plus en plus clairs et rares ; ensuite tout est blanc : quelques derniers grains, puis rien
    D=2.5; x=vide(D); e=env([(0,.35),(.10,1),(.55,.75),(1.0,.30),(1.6,.07),(D,0)],D); f=env([(0,1500),(.9,3300),(1.7,4600),(D,5200)],D)
    n=noise(D,rng,-1.); m=np.clip(.35+.85*rnd(D,110,rng),0,None)**1.4; pose(x,normal(svf(n,f,1.1,'bp')*m)*e*.55,.003); pose(x,sel(rng,D,e**1.2,[.92,1.,.86][k],7000)*.55,.003)
    # le dessous s'en va le premier : c'est ce qui le rend léger
    pose(x,E(frotte(rng,.5,260,900,55,env([(0,.6),(.08,1),(.5,0)],.5)),.60),.003); pose(x,E(poussiere(rng,D,env([(0,1),(.7,.8),(1.3,.25),(2.0,.08),(D,.0)],D),120,(1900,5600)),.8),.003); return lp(x,6200,2)

@son('sun_wake',3,cible=-25,plafond=-10,fin=.35)
def revient(rng,k):
    # l'ombre est fraîche et basse : la cendre retombe d'un coup sur l'étoffe, puis le manteau pèse à nouveau
    D=1.7; x=vide(D); d=.42; pose(x,sel(rng,d,env([(0,.0),(.10,1),(d,0)],d),.62,3800)*.030,0); t=.10+.02*k
    pose(x,E(masse(rng,[88,96,82][k],.05,.35,.35),.060),t); pose(x,E(etoffe(rng,.55,env([(0,.3),(.07,1),(.55,0)],.55),140,1300,10,.6),.050),t); pose(x,E(lp(souffle(rng,.3,90,620,.012,.06,-2.5),700),.050),t)
    pose(x,E(etoffe(rng,.7,env([(0,0),(.3,1),(.7,0)],.7),160,1700,8,.6),.030),.72); pose(x,E(poussiere(rng,.5,env([(0,1),(.5,0)],.5),40,(900,2600)),.008),.80); return lp(x,4200,1)

# ═════════ LA PLAINE ═════════ herbe et tissu, sans une seule hauteur
TOILE='202-more-sound-effects/MoreSounds/Cloth/Cloth_0{}.wav'
@son('chiffon',3,cible=-27,plafond=-11,fin=.2)
def bout_de_toile(rng,k):
    # un carré de toile légère, tenu par un coin : le vent le gonfle, il claque sans force, il retombe
    x=vide(.95); t=[.13,.17,.10][k]; pose(x,E(etoffe(rng,t+.06,env([(0,0),(t,1),(t+.06,0)],t+.06),380,2200,14,.6),.016),0); c=prise(TOILE.format([1,4,6][k]),.05,.5,240,3400,[1.15,1.3,1.22][k],None,.004,.2)
    pose(x,E(c,.034),t); pose(x,E(lp(souffle(rng,.09,220,1500,.004,.020,-1.6),1700),.036),t); pose(x,E(lp(souffle(rng,.08,260,1700,.004,.016,-1.6),1900),.015),t+[.11,.09,.13][k]); pose(x,E(etoffe(rng,.45,env([(0,.7),(.12,.4),(.45,0)],.45),340,2000,17,.6),.013),t+.03); return lp(x,4200,1)
@son('foule_ombres',1,cible=-29,plafond=-14,stereo=True,fin=1.1)
def lieues(rng,k):
    # il n'y a pas de premier : ça a déjà commencé quand on l'entend. L'herbe se couche au loin, passe sur toute la largeur, s'en va derrière la hauteur
    D=6.; u=T(N(D)); e=env([(0,0),(.7,.16),(2.7,1),(3.5,.92),(4.7,.34),(D,0)],D); f=env([(0,520),(2.8,1500),(3.6,1350),(D,480)],D); x=np.zeros((N(D),2))
    n=noise(D,rng,-1.7,ch=2); x+=normal(svf(n,f,.7,'bp')*np.stack([.62+.38*rnd(D,2.6,rng),.62+.38*rnd(D,2.6,rng)],1))*e[:,None]*.60
    n=noise(D,rng,-1.,ch=2); h=bp(n,1500,3600,1)*np.stack([np.clip(.4+.6*rnd(D,23,rng),.04,None) for _ in(0,1)],1); x+=normal(h)*(e**1.8)[:,None]*.16      # les tiges
    b=noise(D,rng,-2.8,ch=2); x+=normal(lp(hp(b,70),260))*(e**1.2)[:,None]*.34      # le nombre
    for i in range(110):
        t=float(np.clip(rng.normal(2.95,1.05),.2,4.9)); v=rng.uniform(.5,.85); a=rng.uniform(0,.5); y=prise(TOILE.format(rng.integers(1,8)),a,a+rng.uniform(.4,.8),180,rng.uniform(900,2100),v,None,.12,.25)
        put(x,pan(normal(y)*e[N(t)]*rng.uniform(.03,.12),float(np.clip((t-2.95)*.35+rng.normal(0,.5),-.95,.95))),t)
    return rev(x,'nef',.18,1.,wlp=1500)
