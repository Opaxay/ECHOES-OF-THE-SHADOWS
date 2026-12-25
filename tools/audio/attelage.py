"""L'ATTELAGE (épisode 6) : une masse de bronze plus haute que tout, et la foule qui la tire d'un pas.
Énorme et sourd : tout tient entre 40 et 900 Hz, rien ne claque. Les durées sont celles du jeu : les chaînes se tendent en 0,35 s, la masse glisse 1,7 s et s'arrête net, les pieds se posent à 0,59, 1,19 et 1,61 s de son départ.
Tout est calculé ici, sans aucune prise de son. Aucun partiel fort sur ré."""
from quartier import *

GLISSE=1.7
PANSE=np.array([51.9,82.4,110.,130.8,174.6,220.,277.2,349.2])       # la masse, frappée par en dessous : trop grande pour chanter
def panse(rng,t,dur,contact=.009,clair=.72): return corps(rng,PANSE,clair**np.arange(8),t*(PANSE/PANSE[0])**-.55,dur,contact,.010,split=2)
def maillon(rng,g=1.):
    """un maillon gros comme la tête, contre un autre : le fer est plein, la terre et la rouille l'étouffent"""
    x=vide(.36); f=rng.uniform(150,235); pose(x,E(corps(rng,f*np.array([1,1.62,2.41,3.37,4.6]),[1,.8,.5,.26,.12],np.array([.12,.10,.07,.05,.03])*rng.uniform(.7,1.3),.36,.0034,.03,split=7),.050),0); pose(x,E(masse(rng,f*.5,.03,.2,.3),.030),0); return lp(x,2100,1)*g

@son('chaines_tendues',3,cible=-23,plafond=-8,fin=.45)
def tendues(rng,k):
    # le mou s'en va de proche en proche, de plus en plus serré, puis tout est droit d'un coup, et le fer travaille sans bouger
    D=1.75; x=vide(D); n=[9,11,8][k]
    for i in range(n): u=(i+rng.uniform(0,.6))/n; pose(x,maillon(rng,.25+.55*u),.34*u**.75)
    pose(x,E(masse(rng,82,.060,.4,.3),.040),.345); pose(x,E(corps(rng,[92,131,187,262,391],[1,.9,.6,.4,.2],[.42,.36,.28,.2,.12],.9,.006,.012,split=3),.042),.345)
    d=1.15; e=env([(0,0),(.12,1),(.55,.55),(d,0)],d); pose(x,E(lp(plainte(rng,d,[(0,26),(.3,15),(d,6)],np.array([117,186,274,415])*[1,1.05,.96][k],20,.3),900)*e,.026),.36); pose(x,E(frotte(rng,.5,110,520,26,env([(0,0),(.34,1),(.5,0)],.5),-2.),.030),0)
    return hp(lp(piece(x,.14),2300,1),60,2)

@son('masse_glisse',3,cible=-19,plafond=-5,fin=.35)
def glisse(rng,k):
    # elle s'arrache de la terre, puis racle, d'autant plus fort qu'elle va vite ; elle ne ralentit pas avant de s'arrêter
    D=GLISSE+.5; x=vide(D); n=N(GLISSE); u=np.arange(n)/n; v=u*(4.4-3.6*u)/1.345; v=np.clip(v,0,None); lent=np.clip(.62+.55*rnd(GLISSE,7,rng),.12,None); grain_=np.clip(.5+.7*rnd(GLISSE,31,rng),0,None)
    pose(x,E(masse(rng,47,.13,.6,.25),.060),.004); pose(x,E(panse(rng,.55,1.2),.030),.004)
    pose(x,E(lp(noise(GLISSE,rng,-3.),120,2)*v**.8*lent,.085),0); pose(x,E(bp(noise(GLISSE,rng,-2.),95,330,1)*v*lent*(.45+.55*grain_),.070),0); pose(x,E(bp(noise(GLISSE,rng,-1.8),300,900,1)*v**1.5*grain_**1.6,.020),0)      # la terre sous le bord
    pose(x,E(lp(plainte(rng,GLISSE,[(0,7),(.5,13),(1.2,[21,18,24][k]),(GLISSE,17)],PANSE[[1,3,4,6]]*[1,.97,1.04][k],22,.26),700)*v**.7,.040),0)                                                                             # la panse en tremble
    return hp(lp(fade(x,.004,.30),1400,1),36,2)

@son('masse_arrete',3,cible=-20,plafond=-5,fin=.8)
def arrete(rng,k):
    # tout ce poids s'assoit. Pas de coup : la terre le prend. Le bronze en garde un reste très bas, un peu de terre retombe, les chaînes se couchent
    D=2.9; x=vide(D); pose(x,E(masse(rng,[43,45,41][k],.15,.9,.35),.070),.004); pose(x,E(masse(rng,86,.06,.4,.3),.050),.006); pose(x,E(lp(souffle(rng,.5,80,560,.010,.085,-2.2),620),.055),.002)
    pose(x,E(panse(rng,2.6,2.8,.012,.80),.066),.008); pose(x,E(lp(PIERRE(rng,.4,8),800),.032),.012); pose(x,lp(grain(rng,1.1,34*np.exp(-T(N(1.1))/.32),(260,1100),(.003,.010),.05,.16),1200),.10)
    for i in range([5,4,6][k]): pose(x,maillon(rng,.16*(1-i/9)),.20+.11*i+rng.uniform(0,.06))
    return hp(lp(piece(x,.12),1500,1),34,2)

@son('masse_retenue',2,cible=-20,plafond=-6,fin=.6)
def retenue(rng,k):
    # elle vient d'un doigt, trouve le fer, et n'ira pas plus loin. Tout tire, rien ne bouge, puis on relâche
    D=2.5; x=vide(D); d=1.7; e=env([(0,.2),(.35,1),(1.1,.8),(d,0)],d); pose(x,E(masse(rng,58,.09,.5,.3),.070),.004); pose(x,E(corps(rng,[103,164,246,371,523],[1,.9,.6,.35,.18],[.6,.5,.36,.24,.14],1.3,.006,.010,split=4),.052),.006)
    pose(x,E(lp(plainte(rng,d,[(0,9),(.5,24),(1.2,[31,27][k]),(d,8)],np.array([98,155,233,349])*[1,.95][k],24,.24),850)*e,.050),.05); pose(x,E(lp(noise(d,rng,-3.),110,2)*e*(.7+.3*rnd(d,11,rng)),.050),.04)
    pose(x,E(panse(rng,.9,1.,.012,.6),.018),d-.05); return hp(lp(piece(x,.16),1500,1),38,2)

@son('foule_pas',4,cible=-25,plafond=-9,fin=.35)
def pas_foule(rng,k):
    # trente dos penchés : le même pas pour tous, à un souffle près. Des semelles larges dans la terre sèche, l'étoffe et les sangles ; au loin, tous les autres
    D=GLISSE+.65; x=vide(D); f=[.59,1.19,1.61]
    for j,t in enumerate(f):
        for i in range(15): p=rng.uniform(.25,1.)**1.6; q=rng.uniform(.82,1.2); s=t+rng.uniform(-.015,.125); pose(x,(E(masse(rng,74*q,.034,.2,.3),.050)+E(lp(bp(noise(.2,rng,-2.),90*q,620*q,1)*coup(N(.2),.007,.034),760),.040))*p*[.8,1.,.75][j],s)
        pose(x,E(lp(noise(.5,rng,-3.),170,2)*env([(0,0),(.09,1),(.5,0)],.5),.050*[.8,1.,.7][j]),t); pose(x,E(frotte(rng,.30,170,800,34,env([(0,0),(.12,1),(.30,0)],.30),-1.8),.013),t-.20)
    pose(x,E(etoffe(rng,GLISSE,env([(0,.3),(.5,1),(1.3,.8),(GLISSE,.1)],GLISSE),110,620,5,.6),.014),0); pose(x,E(cuir(rng,.45,(170,280,430)),.012),[.12,.30,.2,.42][k]); return hp(lp(x,1300,1),44,2)

@son('foule_souffle',2,cible=-22,plafond=-8,fin=.6)
def souffle_foule(rng,k):
    # ils se redressent et lâchent l'air, tous, à un souffle près. De l'air dans des poitrines larges et sous du bronze : aucune voix ; puis les sangles retombent
    D=3.; x=vide(D)
    for i in range(18):
        d=rng.uniform(1.1,1.9); t=.05+abs(rng.normal(0,.16)); f=rng.uniform(.82,1.2); a=rng.uniform(.10,.24); e=env([(0,0),(a,1),(d*.45,.42),(d,0)],d); n=noise(d,rng,-1.9)
        pose(x,E((svf(n,env([(0,250*f),(a,430*f),(d,205*f)],d),1.7,'bp')+.55*svf(n,env([(0,620*f),(a,960*f),(d,520*f)],d),2.2,'bp'))*e,.05)*rng.uniform(.3,1.),t)
    pose(x,E(lp(noise(1.6,rng,-3.),150,2)*env([(0,0),(.22,1),(1.6,0)],1.6),.075),.08); pose(x,E(etoffe(rng,1.1,env([(0,.2),(.25,1),(1.1,0)],1.1),120,700,7,.7),.022),.10)
    for i in range([4,5][k]): pose(x,E(cuir(rng,.22,(150,250,400)),.018)*rng.uniform(.5,1.),.75+.21*i+rng.uniform(0,.12))
    return hp(lp(piece(x,.14),1700,1),52,2)
