"""LE COSTUME ET LE PETIT (épisode 4) : un chapeau qui roule, et l'air du conte arrêté une note trop tôt.
Ici tout est synthétisé. Le grelot, la veste vide et la note qui manque viennent d'enregistrements (enregistres.py). Un seul mi relie l'ensemble : c'est la note que l'air n'a jamais jouée, celle du grelot, et celle qui tombe enfin."""
from effets import *

HZ=lambda n:440*2**(({'C':-9,'D':-7,'E':-5,'F':-4,'G':-2,'A':0,'B':2}[n[0]]+n.count('#'))/12+int(n[-1])-4)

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
