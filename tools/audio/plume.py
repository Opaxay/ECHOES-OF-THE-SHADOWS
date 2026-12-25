"""LA PLUME ET LA PAGE (épisode 5) : une plume d'oiseau sur un gros papier chiffon, tout près de l'oreille.
Le geste vient de vraies prises (crayon sur papier, pages tournées, feuille déchirée : tout CC0, voir prises.py) ; le bec fendu, l'encre et la table sont calculés.
Rien ne dépasse 6,5 kHz : on entend des dizaines de traits de suite, aucun ne doit piquer."""
from quartier import *

PA='sound-effects-pack/Owlish Media Sound Effects/Paper/'; LIVRE='book-flip-sounds/BookFlip_SFX/BookFlip'
def suivi(x,d=.012): k=N(d); return np.sqrt(np.maximum(sg.fftconvolve(x**2,np.hanning(k)/np.hanning(k).sum(),'same'),0))
def net(x,p=.7):
    """creuse le fond de la prise entre les gestes, sans porte qui claque"""
    e=suivi(x,.03); return x*(e/(e.max()+1e-9))**p
def bec(rng,e,sec=1.):
    """la fente du bec qui broute le papier : bruit haché par le grain, plus aigu quand la main va vite"""
    d=len(e)/SR; v=e/(e.max()+1e-9); m=np.clip(.35+.9*rnd(d,rng.uniform(150,230),rng),0,None)**1.6; n=noise(d,rng,-.6)
    m,n=(np.resize(q,len(e)) for q in(m,n)); f=rng.uniform(.88,1.14); return (svf(n,(1900+1500*v)*f,1.5,'bp')+.5*svf(n,(3300+900*v)*f,2.2,'bp')*sec)*m*v**1.2

# ═════════ LES TRAITS ═════════ (début, durée) dans la prise : douze gestes différents, du plus bref au plus long
TRAITS=[(5.16,.24),(8.44,.18),(15.21,.22),(24.35,.20), (7.22,.47),(12.83,.45),(16.16,.56),(20.52,.50),(28.29,.51), (5.45,1.40),(11.89,.86),(4.51,.62)]
@son('plume_trait',12,cible=-30,plafond=-15,fin=.03)
def trait(rng,k):
    a,d=TRAITS[k]; vit=rng.uniform(1.02,1.12)
    if k>=10: vit=[.66,.56][k-10]                 # les longs : la même main, plus lente
    r=net(prise(PA+'pencil-scratch-1.wav',a-.01,a+d+.02,750,6000,vit,None,.006,.02)); e=suivi(r); x=vide(len(r)/SR+.06)
    pose(x,E(r,.050),.004); pose(x,E(bec(rng,e),.040),.004); pose(x,E(svf(noise(len(e)/SR,rng,-1.5)[:len(e)],rng.uniform(330,470),2.5,'bp')*(e[:len(e)]/e.max()),.012),.004)
    pose(x,E(tick(rng,(900,2400),(.002,.005),3),.018),.002); return lp(x,6500,2)

@son('plume_gratte',6,cible=-29,plafond=-15,fin=.05)
def gratte(rng,k):
    # la main appuie : deux ou trois allers-retours, le bec s'ouvre et accroche la fibre
    x=vide(.85); t=.004
    for i in range(3 if k%2 else 4):
        d=rng.uniform(.10,.16); e=env([(0,.1),(d*.45,1),(d,.08)],d)*rng.uniform(.75,1); pose(x,E(bec(rng,e,1.3)*(1.15 if i%2 else .9),.055*rng.uniform(.8,1)),t)
        pose(x,E(frotte(rng,d,420,1500,95,e),.026),t); a,D=TRAITS[int(rng.integers(0,4))]; q=net(prise(PA+'pencil-scratch-1.wav',a,a+min(D,d+.04),700,5200,1.,None,.005,.02)); pose(x,E(q,.030),t); t+=d+rng.uniform(-.015,.02)
    return lp(x,6200,2)

# ═════════ L'ENCRE ═════════
@son('plume_trempe',4,cible=-31,plafond=-15,fin=.08)
def trempe(rng,k):
    # le bec entre dans l'encre sans éclabousser, puis s'essuie au bord du verre
    x=vide(.75); f=[610,540,700,580][k]; pose(x,bulle(rng,f,.18,.022),.012,.055); pose(x,E(lp(souffle(rng,.05,400,2400,.003,.012,-2),2600),.012),.006)
    t=.20+rng.uniform(0,.07); v=corps(rng,np.array([2150,3420,4980])*rng.uniform(.94,1.06),[1,.45,.2],[.05,.035,.02],.25,.0009,split=6); pose(x,E(v,.020),t)
    if k%2: pose(x,E(v,.009),t+.085)
    d=.09; pose(x,E(bec(rng,env([(0,.2),(.04,1),(d,0)],d),.6),.012),t+.01); return lp(x,5600,2)
@son('plume_goutte',3,cible=-28,plafond=-12,fin=.08)
def tache(rng,k):
    # une goutte d'encre épaisse sur la feuille : un mat, pas un plic
    x=vide(.4); f=[172,205,150][k]; pose(x,E(masse(rng,f,.020,.12,.5),.050),.004); pose(x,E(lp(souffle(rng,.04,300,2200,.0008,.006,-1.5),2400),.034),.003); pose(x,bulle(rng,f*3.1,.10,.012),.008,.030)
    for _ in range(2): pose(x,E(tick(rng,(1200,2600),(.002,.004),2),.006),.02+rng.uniform(0,.05))
    return x
@son('plume_tombe',2,cible=-29,plafond=-14,fin=.12)
def tombe(rng,k):
    # presque rien : la hampe touche, rebondit, roule un peu ; les barbes frottent en dernier
    x=vide(.95); t=.004
    for g,dt in ((1,.13),(.5,.075),(.28,.05),(.16,0)): pose(x,E(corps(rng,np.array([740,1390,2280])*rng.uniform(.93,1.08),[1,.5,.25],[.028,.02,.012],.15,.0014,split=10),.036*g),t); pose(x,E(masse(rng,190,.012,.08,.3),.020*g),t); t+=dt*rng.uniform(.9,1.15)
    d=.38; pose(x,E(etoffe(rng,d,env([(0,0),(.08,1),(d,0)],d),900,3400,14,.5),.010),t); return lp(x,5200,2)

# ═════════ LA PAGE ═════════
def fibres(rng,d,e,serre=1.):
    """la feuille cède fibre après fibre : un crépitement qui accélère, avec le papier qui vibre dessous"""
    x=grain(rng,d,e*420*serre,(900,3800),(.0008,.0040),.045,.30,2); n=noise(d,rng,-1.2); m=np.clip(.3+.9*rnd(d,120,rng),0,None)**1.5
    return E(x,.05)+E((bp(n,700,4200,1)+.8*svf(n,rng.uniform(430,560),2.2,'bp'))*m*e,.045)
@son('page_dechire',3,cible=-24,fin=.10)
def dechire(rng,k):
    # 1 : elle résiste ; 2 : elle reprend ; 3 : elle vient tout entière, et la feuille libre retombe dans l'air
    d=[.30,.34,.86][k]; x=vide(d+[.12,.12,.55][k]); e=env([[(0,.35),(.05,1),(.18,.5),(d,.0)],[(0,.6),(.10,.7),(.24,1),(d,.0)],[(0,.5),(.2,.7),(.62,1),(.80,.8),(d,0)]][k],d); pose(x,fibres(rng,d,e,[.8,1,1.25][k]),.004)
    for i in range([1,1,3][k]): r=net(prise('various-paper-sound-effects/paper_ripped_-_1.mp3',.03,.44,260,5600,[.80,.72,.66+.05*i][k],None,.01,.10),.5); r=r[:N(d)]; pose(x,E(fade(r,.01,.08),.050*[1,1,.75+.12*i][k]),.004+.22*i)
    if k==2: v=prise(LIVRE+'1.wav',.12,.88,180,3600,.80,None,.05,.25); pose(x,E(v,.030),d-.16)
    return lp(x,6200,2)
PAGES=[('1',.10,.89,.84),('6',.28,.85,.74),('10',.06,.83,.80),('8',.10,1.25,.96),('5',.10,.95,.78)]
@son('page_tourne',5,cible=-27,plafond=-12,fin=.18)
def tourne(rng,k):
    # un grand feuillet lourd : la vraie page, ralentie, et le bas du papier qui bat une fois quand il se couche
    f,a,b,v=PAGES[k]; r=net(prise(f'{LIVRE}{f}.wav',a,b,110,4800,v,None,.02,.10),.45); d=len(r)/SR; x=vide(d+.35); pose(x,E(r,.060),.002)
    pose(x,E(papier(rng,d,env([(0,0),(d*.2,.5),(d*.6,1),(d,0)],d),.75,.5),.014),0); pose(x,E(lp(souffle(rng,.16,110,900,.006,.03,-2),1000),.026),d*.86); return lp(x,5600,2)
@son('livre_leve',2,cible=-26,plafond=-12,fin=.2)
def leve(rng,k):
    # le registre quitte la table : le cuir du dos plie, le bloc de pages glisse d'un cran
    x=vide(1.3); pose(x,E(cuir(rng,.42,(240,410,690)),.030),.01); d=.62; pose(x,E(etoffe(rng,d,env([(0,0),(.12,1),(d,0)],d),130,1100,9,.7),.026),.02)
    r=net(prise(LIVRE+'13.wav',.60,.96,120,3600,.72,None,.03,.12),.4); pose(x,E(r,.034),.30+.05*k); pose(x,E(masse(rng,92,.03,.25,.3),.030),.012); pose(x,E(masse(rng,118,.02,.2,.3),.018),.52+.06*k); return lp(x,4600,2)
