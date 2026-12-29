"""LE COSTUME ET LE PETIT (épisode 4) : un grelot, un chapeau qui roule, une veste vide, l'air du conte arrêté une note trop tôt, et cette note.
Tout est synthétisé. Un seul mi relie l'ensemble : c'est la note que l'air n'a jamais jouée, celle du grelot, et celle qui tombe enfin."""
from effets import *

MI=659.255; GRELOT=MI*4   # mi 7 : au-dessus de tout ce qui parle dans la salle, sous ce qui pique l'oreille
HZ=lambda n:440*2**(({'C':-9,'D':-7,'E':-5,'F':-4,'G':-2,'A':0,'B':2}[n[0]]+n.count('#'))/12+int(n[-1])-4)

# ═════════ LE GRELOT ═════════
def bille(rng,force=1.):
    """la bille de fer touche la coque, rebondit deux fois : toujours les mêmes partiels, à un cheveu près. C'est à eux qu'on le reconnaît"""
    r=np.array([.5,1,1.483,1.992,2.41,2.93]); a=np.array([.16,1,.95*force**.4,.80*force**.7,.42*force,.26*force]); t=np.array([.30,.52,.34,.24,.15,.10])*rng.uniform(.9,1.1,6)
    x=strike(GRELOT*r*(1+rng.normal(0,.0012,6)),a,t,1.1,rng,split=11,contact=.00012,width=0).mean(1); x=x/np.abs(x).max(); y=x.copy()
    for d,g in ((rng.uniform(.014,.020),.34),(rng.uniform(.030,.038),.15)): i=N(d); y[i:]+=x[:-i]*g*force
    # la coque de laiton, toute petite : un rien de tôle au contact
    return (y+.16*force*bp(coup(N(1.1),.0003,.005)*rng.standard_normal(N(1.1)),2600,8200,1))*force
@son('grelot',7,cible=-25,plafond=-7,fin=.25)
def grelot(rng,k):
    # 1-4 : il a bougé (ti-ti-ting). 5-6 : il court. 7 : une manche s'est posée sur lui
    x=vide([1.15,1.0,1.25,1.1,2.3,1.9,1.5][k])
    if k<4: L=[[(0,.42),(.085,.62),(.19,1.)],[(0,.6),(.11,1.)],[(0,.36),(.07,.5),(.165,1.),(.31,.4)],[(0,1.),(.13,.45),(.21,.6)]][k]
    elif k<6:
        # deux pas, deux tintements, jamais tout à fait pareils ; le second s'éloigne
        L=[]; t=0.; i=0
        while t<[1.75,1.35][k-4]:
            g=(1. if i%2==0 else .66)*rng.uniform(.8,1.1)*(1 if k==4 else 1-.45*t/1.35); L+=[(t,g),(t+rng.uniform(.055,.075),g*.42)]; t+=rng.uniform(.165,.19); i+=1
    else: L=[(0,.5),(.16,.22)]
    for t,g in L: pose(x,bille(rng,g),t+.002)
    return piece(lp(x,11000 if k<6 else 6000,1),.12)

# ═════════ LE CHAPEAU QUI ROULE ═════════
@son('chapeau_roule',1,cible=-23,plafond=-6,fin=.2)
def roule(rng,k):
    # il tombe debout sur son bord, rebondit, roule en se couchant de plus en plus, tremble comme une pièce et s'aplatit à 2,55 s
    D=3.2; x=vide(D); feutre=lambda g:E(lp(masse(rng,128,.035,.25,.7),700),.09*g)+E(lp(souffle(rng,.25,140,1500,.004,.035,-2),1700),.05*g)+E(bois(rng,176,.07,.004,.25),.022*g)
    for t,g in ((0,1.),(.23,.55),(.38,.28)): pose(x,feutre(g),t+.003)
    # le bord sur les planches : un frottement qui passe à chaque demi-tour, d'abord vite, puis moins, puis le tremblement
    a,b=.36,2.52; n=N(b-a); tour=env([(0,3.4),(.7,2.7),(1.35,2.1),(1.55,3.2),(1.95,8.5),(b-a,15)],b-a); ph=np.cumsum(tour)/SR; force=env([(0,.55),(.25,1),(1.3,.75),(1.8,.55),(b-a,.12)],b-a)
    passe=(.5+.5*np.cos(2*np.pi*ph))**2.2; r=noise(b-a,rng,-2); g=np.clip(.55+.5*rnd(b-a,48,rng),0,None)
    y=(bp(r,240,1500,1)*g*.8+svf(r,env([(0,520),(1.3,430),(b-a,820)],b-a),2.4,'bp')*.8)*passe*force; pose(x,E(y,.055),a)
    # les joints du plancher sous lui, un sur deux tours ; et la plume, qui balaie à chaque passage
    for i in np.nonzero(np.diff(np.floor(ph*1.0+.35)))[0]:
        t=i/SR+a; pose(x,E(bois(rng,rng.uniform(210,300),.035,.003,.16),.026*force[i]),t)
        if t<2.0: d=.17; pose(x,E(bp(noise(d,rng,-1),1300,4200,1)*np.hanning(N(d))**1.4,.013*force[i]),t+.09)
    pose(x,feutre(.9),2.55); pose(x,E(lp(souffle(rng,.4,90,900,.012,.08,-3),900),.045),2.56); pose(x,E(bp(noise(.4,rng,-1),1100,3600,1)*coup(N(.4),.05,.09),.010),2.62)
    return piece(x,.22)

# ═════════ LA VESTE VIDE ═════════
@son('souffle_manches',2,cible=-24,plafond=-7,fin=.3)
def veste(rng,k):
    # plus d'épaules dedans : l'étoffe glisse, l'air sort des manches comme un soupir, puis une manche, la dernière, se pose
    D=2.3; x=vide(D); d=.62; e=env([(0,0),(.12,.35),(.42,1),(.55,.5),(d,0)],d); pose(x,E(etoffe(rng,d,e,150,1500,8,.8),.075),0)
    pose(x,E(lp(masse(rng,72,.07,.4,.5),260),.085),.5); pose(x,E(lp(souffle(rng,.4,80,900,.01,.07,-3),1000),.06),.5)
    # le soupir : un souffle, pas une voix. Il descend
    d=1.0; n=noise(d,rng,-1.6); f=env([(0,[760,700][k]),(.25,620),(d,300)],d); y=(svf(n,f,2.6,'bp')+.5*svf(n,f*2.3,3.2,'bp'))*env([(0,0),(.09,1),(.35,.55),(d,0)],d)**1.3; pose(x,E(y,.036),.5)
    t=[1.22,1.34][k]; d=.34; pose(x,E(etoffe(rng,d,None,170,1300,9,.6),.036),t); pose(x,E(lp(souffle(rng,.2,90,700,.006,.035,-3),800),.036),t+.2); pose(x,E(tick(rng,(1500,1900),(.012,.02),3),.012),t+.215)
    return piece(x,.2)

# ═════════ L'AIR DU CONTE ═════════ en noires, trois par mesure. Il descend vers un mi, et s'arrête sur la note d'avant
A=[(0,2,'B4'),(2,1,'E5'),(3,2,'F#5'),(5,1,'G5'),(6,3,'E5'),(9,2,'D5'),(11,1,'B4'),(12,2,'A4'),(14,1,'B4'),(15,2,'D5'),(17,1,'E5'),(18,6,'B4')]
B=[(0,2,'B4'),(2,1,'E5'),(3,2,'F#5'),(5,1,'G5'),(6,2,'E5'),(8,1,'D5'),(9,2,'C5'),(11,1,'B4'),(12,2,'A4'),(14,1,'G4'),(15,2,'F#4'),(17,1,'G4'),(18,3,'F#4')]
CA=[('E2',['G3','B3','E4']),('D2',['F#3','B3','D4']),('C2',['G3','C4','E4']),('G2',['G3','B3','D4']),('A2',['A3','C4','E4']),('D2',['F#3','A3','D4']),('G2',['G3','B3','D4']),('B1',['F#3','A3','D#4'])]
CB=CA[:2]+[('C2',['G3','C4','E4']),('A2',['A3','C4','E4']),('A2',['A3','C4','E4']),('B1',['F#3','B3','D#4']),('B1',['F#3','A3','D#4'])]
def lame(rng,f,g=1.,d=2.6):
    """une dent de peigne d'acier : la note, et loin au-dessus un éclat qui meurt aussitôt"""
    t=1.5*(440/f)**.35; x=strike(np.array([f,f*2.003,f*6.27,f*11.3]),[1,.16,.22*min(1,900/f),.05],[t,t*.6,.10,.03],d,rng,split=.5,contact=.0006,width=0).mean(1); return x/np.abs(x).max()*g
def tuyau(rng,f,d,g=1.):
    """un petit tuyau de bois, bouché : l'air d'abord, la note ensuite"""
    d2=d+.12; n=N(d2); e=env([(0,0),(.045,1),(max(.06,d-.03),.92),(d2,0)],d2); v=f*2**(.06*np.sin(2*np.pi*5.1*T(n)+rng.uniform(0,6))*np.clip(T(n)/.5,0,1)/12); h=np.array([1,2,3,5]); A_=np.array([1,.16,.30,.07])*np.exp(-f*h/3600)
    return (oscs(v[:,None]*h[None],np.ones((n,1))*A_[None],rng)*e+.10*svf(noise(d2,rng,0),f*3,6,'bp')*env([(0,0),(.012,1),(.07,.12),(d2,.05)],d2))*g
def joue(rng,D,air,accords,t0,quand,x,orgue,force):
    """`quand` : noire -> seconde. L'accompagnement fait un-deux-trois, à peine"""
    for q,d,n in air:
        t=t0+quand(q); f=HZ(n); g=force(t)*rng.uniform(.86,1.04); pose(x,lame(rng,f,.30*g),t+rng.uniform(-.006,.006)); 
        if orgue: pose(x,tuyau(rng,f,quand(q+d)-quand(q)-.02,.11*g),t)
    for m,(b,c) in enumerate(accords):
        t=t0+quand(m*3); g=force(t); pose(x,lame(rng,HZ(b)*2,.17*g),t)
        if orgue: pose(x,tuyau(rng,HZ(b)*2,.34,.10*g),t)
        for s in (1,2):
            if orgue or (m+s)%2:
                for j,n in enumerate(c): pose(x,(tuyau(rng,HZ(n),.17,.026*force(t)) if orgue else lame(rng,HZ(n),.045*g,1.6)),t0+quand(m*3+s)+j*.004)
def mecanique(rng,D,e,g):
    """le ressort et ses dents : sans lui, ce n'est qu'une mélodie"""
    x=vide(D); t=.02
    while t<D-.05: pose(x,tick(rng,(1700,2900),(.002,.006),3),t,g*float(np.interp(t,*e))*rng.uniform(.5,1)); t+=rng.normal(.118,.006)
    return x
@son('air_conte',2,cible=-24,plafond=-7,fin=.6,stereo=True)
def air(rng,k):
    if k==0:
        # aujourd'hui : la petite boîte seule, un peu faussée, qui ralentit. La seconde phrase, sans sa fin (13 s)
        D=13.4; x=vide(D); quand=lambda q:.545*q+.0022*max(0,q-12)**2.0; joue(rng,D,B,CB,.15,quand,x,False,lambda t:1-.22*t/D); x=vdelay(x,.004+.00055*np.sin(2*np.pi*.7*T(N(D))+1)); fin=.15+quand(21)
        x+=mecanique(rng,D,([0,fin-.3,fin-.1,D],[1,.8,0,0]),.016); return rev(st(lp(x,6200,1)),'crypte',.20,1)
    # autrefois : la boîte et le petit orgue de la fosse, les deux phrases. La dernière note manque à 26,8 s, avec la lampe
    D=27.0; x=vide(D); quand=lambda q:.562*q+.0063*max(0,q-30)**2; joue(rng,D,A,CA,.1,quand,x,True,lambda t:float(np.interp(t,[0,.1,19,26.5],[.9,1,1,.5]))); joue(rng,D,[(q+24,d,n) for q,d,n in B],[],.1,quand,x,True,lambda t:float(np.interp(t,[0,19,26.5],[1,1,.5])))
    for m,(b,c) in enumerate(CB):
        t=.1+quand(24+m*3); g=float(np.interp(t,[0,19,26.5],[1,1,.45])); pose(x,lame(rng,HZ(b)*2,.17*g),t); pose(x,tuyau(rng,HZ(b)*2,.34,.10*g),t)
        for s in (1,2): 
            for j,n in enumerate(c): pose(x,tuyau(rng,HZ(n),.17,.026*g),.1+quand(24+m*3+s)+j*.004)
    x=x*env([(0,1),(26.45,1),(26.95,0),(D,0)],D); return rev(st(lp(x,5200,1)),'salle',.13,.95,wlp=3200)
@son('note_finale',1,cible=-21,plafond=-5,fin=1.6,stereo=True)
def finale(rng,k):
    # le mi. Le grelot d'abord, la boîte et l'orgue avec lui ; puis la salle entière le porte : mi, si, et un sol dièse si bas qu'on le sent plus qu'on ne l'entend
    D=6.4; b=buf(D); pose_=lambda y,t,g,p=0.: put(b,pan(y,p),t,g)
    pose_(bille(rng,.8),.0,.05,.12); pose_(bille(rng,.35),.09,.04,.12)
    for f,g,t in ((MI/2,.34,.012),(MI,.30,.012),(MI/4,.26,.0),(MI*2,.07,.05)): pose_(lame(rng,f,1.,4.4),t,g,rng.uniform(-.15,.15))
    pose_(tuyau(rng,MI/2,1.9),.01,.10); pose_(tuyau(rng,MI/4,2.1),.01,.12)
    for f,g,m in ((MI/8,.8,.5),(MI/4,1.,.35),(MI*.75/2,.62,.6),(MI/2,.75,.45),(MI*2**(4/12)/2,.30,1.0)): d=D-.2; put(b,strings(f,d,env([(0,0),(m,.75),(m+1.1,1),(3.6,.5),(d,0)],d),rng,4,1500 if f>200 else 800,.10,6),.05,.060*g)
    return rev(b,'nef',.26,.92,pre=.02,wlp=4200)
