"""GESTES DU HÉROS. Trois couches à chaque fois : le corps (étoffe, cuir), le contact (matière contre matière), la réponse du lieu (piece() ici, la réverbération dans le moteur).
Le contact arrive dans les dix premières millisecondes : la main et le son tombent ensemble. Jamais de souffle ni de voix : le héros n'en a pas."""
from effets import *
from effets import COR
from prises import prise
MW='100-cc0-metal-and-wood-sfx/100-CC0-wood-metal-SFX/'; CL='202-more-sound-effects/MoreSounds/Cloth/'
FROISSE=[(.72,1.55),(3.62,4.05),(4.05,4.62),(5.28,5.62),(6.62,7.05),(7.2,7.75)]    # passages utiles de la prise d'étoffe
def tissu(rng,k,d=.4,g=.04):
    """vraie étoffe par-dessus l'étoffe calculée : la première donne les accidents, la seconde la continuité"""
    a,b=FROISSE[k%6]; n=N(d); e=env([(0,.55),(d*rng.uniform(.18,.4),1),(d*.62,.38),(d,0)],d); x=prise('fabric-rustling/rustling.ogg',a,min(b,a+d*1.3),260,9000,rng.uniform(.86,1.05),i=.012,o=.09); y=np.zeros(n); m=min(n,len(x)); y[:m]=fade(x[:m],0,min(.1,m/SR/2))
    # les accidents ressortent, le bruit de fond de la prise s'enfonce ; l'étoffe s'éteint au lieu de s'arrêter
    w=np.sqrt(np.convolve(y**2,np.ones(N(.012))/N(.012),'same')); y=y*(w/(w.max()+1e-9))**.7*e; return E(y,g)+E(etoffe(rng,d,e*(.5+.5*np.clip(rnd(d,9,rng),0,1)),170,1900,10),g*.6)
def coup_mou(rng,k,g): c=[(1,.42,.75),(4,.12,.35),(5,.05,.3),(7,.08,.4)][k%4]; return E(prise(f'{CL}Cloth_{c[0]:02d}.wav',c[1],c[2],70,3000,rng.uniform(.9,1.15),i=.002,o=.08),g)
def anse_reelle(rng,k,g,vit=.62): return E(prise(f'{MW}keys_0{[1,4,5,7][k%4]}.ogg',[.105,.05,.13,.05][k%4],None,1300,7500,vit*rng.uniform(.94,1.06),i=.001,o=.05),g)

@son('lantern_raise',3,cible=-22,fin=.1)
def lever(rng,k):
    x=vide(.85); pose(x,anse(rng,1.4),.004); pose(x,anse_reelle(rng,k,.026),.006); pose(x,tissu(rng,k,.5,.034),.0)
    pose(x,E(plainte(rng,.2,[(0,40),(.2,110)],(900,1710,2600),12),.012),.05)                    # l'anse tourne dans ses oreilles
    pose(x,E(flamme(rng,.55,1.4,1.6,1,10)*env([(0,0),(.12,1),(.3,.6),(.55,0)],.55),.030),.08); pose(x,anse(rng,.5),rng.uniform(.27,.33)); return piece(x,.08)
@son('lantern_lower',3,cible=-23,fin=.1)
def baisser(rng,k):
    x=vide(.85); pose(x,anse(rng,.8),.003); pose(x,E(souffle(rng,.06,260,2200,.0012,.009,-1.5),.022),.002); pose(x,tissu(rng,k+3,.4,.030),0); pose(x,E(plainte(rng,.14,[(0,95),(.14,45)],(820,1560,2380),12),.010),.04)
    pose(x,anse_reelle(rng,k+1,.022),.19); pose(x,anse(rng,1.1),.195); pose(x,E(masse(rng,96,.02,.16,.3),.022),.19); pose(x,anse(rng,.4),rng.uniform(.29,.36)); return piece(x,.08)
@son('lantern_swing',6,cible=-25,fin=.1)
def balancer(rng,k):
    # l'anse tinte, le verre répond, puis un retour plus faible : un balancement, pas un choc
    x=vide(.95); T2=rng.uniform(.22,.38); q=rng.uniform(.85,1.18); pose(x,anse_reelle(rng,k,.022*rng.uniform(.5,1.2),.58*q),.003); pose(x,anse(rng,rng.uniform(.4,1.)),.004)
    pose(x,E(corps(rng,CAN[:4]*q,[1,.7,.4,.2],[.09,.08,.06,.05],.4,.0016,.03),.017*rng.uniform(.6,1.3)),.003); pose(x,tissu(rng,k,.3,.008),.01); pose(x,E(corps(rng,[2350,3710,5480],[1,.5,.3],[.09,.06,.04],.3,.0004,.05),.012),.03)
    if k%2: pose(x,E(plainte(rng,.24,[(0,30),(.12,75),(.24,35)],(760,1480,2290),14),.013),.02)
    pose(x,anse(rng,.35),T2); pose(x,E(corps(rng,[2350,3710,5480],[1,.5,.3],[.08,.05,.04],.3,.0005,.05),.006),T2+.02); return piece(x,.08)

@son('bag_open',3,cible=-23,fin=.1)
def ouvrir_sac(rng,k):
    x=vide(.85); pose(x,E(corps(rng,[980,1560,2330],[1,.6,.4],[.07,.05,.04],.3,.0009,split=10),.022),.004); pose(x,E(cuir(rng,.34,(330,590,940)),.050),.004); pose(x,tissu(rng,k,.55,.034),.06)
    pose(x,coup_mou(rng,k,.040),.24); pose(x,E(cuir(rng,.18,(420,760,1200)),.014),.36); return piece(x,.06)
@son('bag_close',3,cible=-23,fin=.1)
def fermer_sac(rng,k):
    x=vide(.75); pose(x,coup_mou(rng,k+1,.060),.003); pose(x,E(cuir(rng,.2,(300,540,860)),.035),.01); pose(x,tissu(rng,k+2,.42,.026),.02); pose(x,E(masse(rng,92,.025,.18,.3),.035),.004)
    pose(x,E(corps(rng,[1040,1660,2480],[1,.6,.4],[.06,.05,.04],.3,.0008,split=10),.026),rng.uniform(.2,.25)); return piece(x,.06)      # la boucle retombe
@son('journal_close',2,cible=-22,fin=.1)
def fermer_carnet(rng,k):
    # les pages claquent, la couverture suit, le cuir se tasse
    x=vide(.8); d=.11; t=.012; pose(x,E(papier(rng,d,env([(0,1),(.03,.8),(d,0)],d),.8,.8),.045),0); pose(x,E(masse(rng,94*[1,1.12][k],.032,.22,.4),.060),t); pose(x,E(souffle(rng,.14,130,1300,.002,.02,-2),.070),t)
    pose(x,E(cuir(rng,.24,(340,600,950)),.022),.05); pose(x,tissu(rng,k,.3,.014),.08); pose(x,E(souffle(rng,.1,200,1500,.003,.014,-2),.020),rng.uniform(.13,.19)); return x

@son('touch',6,cible=-26,fin=.1,coupe=True)
def toucher(rng,k):
    # la paume se pose, les doigts suivent, la manche frotte
    x=vide(.55); v=rng.uniform(.7,1.4); pose(x,E(souffle(rng,.08,150*v,1500*v,.0018,.010,-2),.055),.003); pose(x,E(masse(rng,rng.uniform(100,165),.014,.1,.3),.032*rng.uniform(.6,1.3)),.003); u=rng.uniform(.015,.04)
    for q in range(rng.integers(1,5)): pose(x,E(souffle(rng,.05,420,2600,.0012,.006,-1.5),.020*rng.uniform(.5,1)),u); u+=rng.uniform(.012,.03)
    pose(x,E(frotte(rng,rng.uniform(.1,.26),380*v,2300*v,45),.016*rng.uniform(.5,1.6)),.05); pose(x,tissu(rng,k,.3,.016),.02); return x
@son('grip',8,cible=-23,fin=.1,coupe=True)
def saisir(rng,k):
    # main gantée qui claque puis serre : le poids passe dedans
    x=vide(.7); v=rng.uniform(.75,1.3); pose(x,coup_mou(rng,k,.045*rng.uniform(.5,1.2)),.002); pose(x,E(souffle(rng,.09,220*v,2300*v,.0012,.011,-1.5),.060),.003); pose(x,E(masse(rng,rng.uniform(100,125),.022,.16,.4),.045),.003)
    pose(x,E(cuir(rng,rng.uniform(.15,.32),np.array([360,650,1050])*v),.030*rng.uniform(.4,1.4)),rng.uniform(.04,.1)); pose(x,tissu(rng,k+2,.34,.026),.08); return x
@son('kneel',3,cible=-22,fin=.1)
def genou(rng,k):
    x=vide(.95); pose(x,tissu(rng,k,.34,.030),0); pose(x,E(souffle(rng,.1,260,1500,.002,.014,-2),.030),.004); t=.17
    pose(x,E(masse(rng,82,.035,.24,.5),.070),t); pose(x,E(souffle(rng,.14,110,1200,.002,.02,-2),.060),t); pose(x,E(PIERRE(rng,.7,8),.018),t); pose(x,E(frotte(rng,.16,500,2600,70),.014),t+.03)
    pose(x,tissu(rng,k+3,.42,.036),t+.05); pose(x,E(cuir(rng,.2),.014),t+.16); return piece(x,.08)
@son('rise',3,cible=-24,fin=.1)
def relever(rng,k):
    x=vide(.85); pose(x,E(frotte(rng,.15,420,2700,70),.026),.0); pose(x,E(PIERRE(rng,.6,8),.018),.004); pose(x,tissu(rng,k+1,.5,.042),.02); pose(x,E(cuir(rng,.24,(300,560,900)),.016),.12)
    pose(x,E(PIERRE(rng,.7,8),.026),rng.uniform(.34,.4)); pose(x,E(masse(rng,100,.018,.15,.4),.026),.37); return piece(x,.08)
@son('land',3,cible=-18,fin=.12)
def retomber(rng,k):
    # deux bottes, presque ensemble, puis tout ce qu'on porte
    x=vide(1.1); g=rng.uniform(.022,.040)
    for t,f in ((.003,1.),(.003+g,.75)): pose(x,E(masse(rng,72,.05,.32,.7),.10*f),t); pose(x,E(PIERRE(rng,.9),.075*f),t); pose(x,E(souffle(rng,.13,180,2400,.001,.016),.060*f),t)
    pose(x,coup_mou(rng,k,.050),.02); pose(x,tissu(rng,k+2,.5,.045),.05); pose(x,anse_reelle(rng,k,.026),.07); pose(x,anse(rng,1.),.075); pose(x,E(cuir(rng,.25),.018),.12)
    pose(x,grain(rng,.6,50*np.exp(-T(N(.6))/.16),(900,3400),(.0015,.006),.02,.08),.03); return piece(x,.1)

@son('item_refuse',3,cible=-23,fin=.08)
def refuser(rng,k):
    # l'objet bouge d'un rien, résiste, retombe à sa place ; la main se retire. Une phrase qui descend, sans aucune note.
    x=vide(.8); d=rng.uniform(.09,.13); pose(x,E(souffle(rng,.07,240,1800,.0015,.009,-1.5),.040),.003); pose(x,E(frotte(rng,d,260,1700,42,env([(0,.7),(d*.8,1),(d,0)],d)),.050),.012)
    pose(x,E(bois(rng,rng.uniform(150,185),.05,.003,.3,.5),.060),d+.02); pose(x,E(masse(rng,86,.03,.2,.4),.055),d+.02); pose(x,E(bois(rng,rng.uniform(140,165),.04,.0035,.3,.4),.026),d+.02+rng.uniform(.07,.1))
    pose(x,tissu(rng,k+1,.32,.030),d+.13); return piece(x,.06)

def lache(rng,m,k):
    """l'objet échappe : plus fort que posé, et il lui faut un moment pour s'arrêter"""
    x=vide(1.9); w=lambda f:E(masse(rng,f,.04,.28,.8),.07)
    if m=='cuir':                                                # la balle : trois rebonds, puis elle roule
        t=.003; g=1.
        h=rng.uniform(.85,1.18)
        for q in range(3+k): pose(x,E(corps(rng,np.array([205,318,470,760])*h,[1,.7,.35,.15],[.05,.04,.03,.02],.3,.0025),.085*g),t); pose(x,E(souffle(rng,.06,250,2000,.001,.008,-1.5),.05*g),t); pose(x,w(96)*g,t); t+=[.27,.21,.33][k%3]*.72**q*rng.uniform(.95,1.05); g*=.56
        pose(x,E(frotte(rng,.4,170,900,26,env([(0,.8),(.4,0)],.4)),.012),t)
    if m=='bois':
        f=rng.uniform(270,350); t=.003; g=1.; pose(x,w(92),t)
        for q in range(4): pose(x,E(bois(rng,f*rng.uniform(.88,1.25),.09,.0012,.5,.3),.095*g),t); pose(x,E(PIERRE(rng),.035*g),t); t+=rng.uniform(.07,.17)*.9**q; g*=rng.uniform(.45,.7)
        pose(x,E(prise(f'{MW}wood_cracking_0{1+k%4}.ogg',.004,None,500,6000,.7,i=.001),.020),.004)
    if m=='metal':
        f=rng.uniform(290,340); pose(x,w(104),.003); pose(x,E(metal(rng,f,.8,.0007,1.7,.95),.095),.003); pose(x,E(PIERRE(rng),.045),.003); t=.13; g=.5
        for q in range(4): pose(x,E(metal(rng,f*rng.uniform(1.,1.12),.35,.0009,.9,.9),.09*g),t); t+=rng.uniform(.09,.15)*.85**q; g*=.6
        pose(x,E(frotte(rng,.55,500,2400,24,env([(0,.2),(.15,1),(.55,0)],.55)),.009),.33); pose(x,E(prise('metal-interactions/metal_interactions/metal_interactions/metal_interaction2.wav',.005,None,300,7000,.8,i=.001),.035),.004)
    if m=='terre':
        f=[395,452,424][k%3]*rng.uniform(.97,1.03); pose(x,w(96),.003); pose(x,E(terre(rng,f,.14,.0009),.100),.003); pose(x,E(PIERRE(rng),.045),.003); pose(x,E(souffle(rng,.07,700,4500,.0006,.007),.040),.003); t=[.10,.06,.16][k%3]; g=[.45,.7,.35][k%3]
        for q in range([5,3,7][k%3]): pose(x,E(terre(rng,f*rng.uniform(.96,1.06),.09,.0014),.10*g),t); t+=rng.uniform(.085,.125)*.8**q; g*=.68           # il tourne sur son pied, de plus en plus vite
        pose(x,grain(rng,.5,26*np.exp(-T(N(.5))/.12),(1600,4800),(.002,.008),.02,.07),.02)
    if m=='tissu': pose(x,coup_mou(rng,k,.085),.002); pose(x,E(lp(souffle(rng,.2,60,650,.004,.035,-3),800),.080),.003); pose(x,w(74),.003,.8); pose(x,tissu(rng,k,.75,.045),.02)
    return piece(x,.08)
for m in COR:
    @son(f'item_drop_{m}',3,cible={'cuir':-23,'bois':-23,'metal':-19.5,'terre':-24.5,'tissu':-20}[m],fin=.12,coupe=True)
    def _drop(rng,k,m=m): return lache(rng,m,k)

# ═════════ LA SURFACE ═════════ seconde couche légère, jouée par le moteur sous un objet posé, une lanterne, un genou. La pierre n'en a pas besoin : les sons y sont déjà posés.
@son('sur_bois',3,cible=-21,fin=.1)
def sur_bois(rng,k):
    x=vide(.7); f=[104,121,93][k]; pose(x,E(bois(rng,f*1.6,.12,.0022,.6,1.3),.09),.002); pose(x,E(bois(rng,f*2.3,.07,.002,.4,.6),.04),.006); pose(x,E(prise('wood-wobbling-rattling/qubodup-wobble/qubodup-wobble/qubodup-wobble1.wav',[.0,.4,.8][k],[.4,.8,1.2][k],180,3500,.8),.012),.03); return x
@son('sur_tissu',3,cible=-23,fin=.1)
def sur_tissu(rng,k): x=vide(.6); pose(x,coup_mou(rng,k,.08),.002); pose(x,E(lp(souffle(rng,.2,60,600,.005,.03,-3),700),.07),.003); pose(x,tissu(rng,k+2,.34,.03),.02); return x
@son('sur_terre',3,cible=-22,fin=.1)
def sur_terre(rng,k):
    x=vide(.7); pose(x,E(prise(f'25-cc0-mud-sfx/25-CC0-mud-sfx/mud_{[3,8,15][k]:02d}.ogg',0,None,90,3800,.85,o=.08),.075),.0); pose(x,E(lp(souffle(rng,.18,70,700,.004,.03,-3),900),.06),.003); pose(x,grain(rng,.4,34*np.exp(-T(N(.4))/.1),(500,2100),(.002,.007),.015,.05),.02); return x
@son('sur_eau',3,cible=-20,fin=.15)
def sur_eau(rng,k):
    x=vide(1.1); pose(x,E(gerbe(rng,.5,env([(0,0),(.012,1),(.09,.4),(.5,0)],.5),500,5200),.05),.0); pose(x,E(lp(souffle(rng,.2,90,900,.003,.03,-2),1100),.06),.002); pose(x,E(bulles(rng,.7,70*np.exp(-T(N(.7))/.14)+5,(380,1700),.11,.5),.05),.03)
    pose(x,E(prise(f'40-cc0-water-splash-slime-sfx/water-splash-slime-sfx/splash_{[2,8,14][k]:02d}.ogg',0,.9,150,7000,.9,o=.2),.06),.0); return x
