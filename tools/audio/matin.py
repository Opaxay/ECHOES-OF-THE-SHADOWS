"""LE ROND ET LE MATIN : le coeur, le sommeil, le bronze qui glisse, la grande cloche, les souffles, l'oiseau.
Tout est calculé ici, sans aucune prise de son. Rien n'est fait pour faire peur : ni attaque dure, ni chute de hauteur, ni dissonance."""
from bronze import *

# ═════════ LE CORPS ═════════
@son('heart',4,cible=-21,fin=.12)
def coeur(rng,k):
    # deux chocs mous dans une poitrine : le second plus court, plus haut, plus faible. Les harmoniques entre 100 et 220 Hz le portent sur de petits haut-parleurs
    x=vide(.72); v=[1,.93,1.05,.97][k]
    def valve(f,d,g,t):
        n=N(.42); u=T(n); h=f*(1+.22*np.exp(-u/.03)); p=2*np.pi*np.cumsum(h)/SR; y=(.85*np.sin(p)+.70*np.sin(2*p+.4)*np.exp(-u/.07)+.62*np.sin(3*p+1.1)*np.exp(-u/.055)+.36*np.sin(4*p)*np.exp(-u/.045)+.16*np.sin(5*p)*np.exp(-u/.04))*np.minimum(u/.012,1)**1.5*np.exp(-u/d); pose(x,E(y,.1)*g,t)
        pose(x,E(lp(souffle(rng,.12,90,330,.010,.022,-2),340),.018)*g,t)          # la chair autour
    valve(47*rng.uniform(.985,1.015),.062,v,.010); valve(58*rng.uniform(.985,1.015),.040,.60*v,.305+rng.uniform(-.006,.006)); return lp(x,420)
@son('sleep_breath',4,cible=-30,fin=.3)
def sommeil(rng,k):
    # un petit qui dort : il prend l'air par le nez, attend un peu, le rend plus long et plus bas. Le moteur les enchaîne toutes les quatre secondes
    x=vide(3.2); a=[1.10,1.02,1.18,1.06][k]; b=[1.45,1.6,1.4,1.55][k]; g=[1,.9,1.05,.95][k]
    n=noise(a,rng,-.6); e=env([(0,0),(a*.55,1),(a*.9,.55),(a,0)],a)*(1+.10*rnd(a,14,rng)); y=svf(n,env([(0,820),(a*.6,1180),(a,980)],a),2.2,'bp')+.35*svf(n,env([(0,1900),(a,2300)],a),3.,'bp'); pose(x,E(y*e,.040)*g,.01)
    n=noise(b,rng,-1.4); e=env([(0,0),(.16,1),(b*.45,.62),(b,0)],b)*(1+.08*rnd(b,9,rng)); y=svf(n,env([(0,760),(b*.4,600),(b,430)],b),1.7,'bp')+.22*svf(n,1500,2.5,'bp'); pose(x,E(y*e,.050)*g,.01+a+.16)
    if k==2: pose(x,E(svf(noise(.09,rng,-1),620,3,'bp')*np.hanning(N(.09)),.012),.01+a+.16+b*.8)      # les lèvres, une fois sur quatre
    return lp(x,3400,1)
@son('crumple',3,cible=-23,stereo=True,fin=.4)
def affaisse(rng,k):
    # un grand manteau que plus rien ne porte. Aucun poids : seulement du drap, de l'air qui s'échappe, des plis qui se couchent
    D=2.6; b=buf(D); d=[.55,.48,.64][k]; x=vide(D); pose(x,E(etoffe(rng,d,env([(0,.25),(d*.65,1),(d,.5)],d),130,1700,13,1.),.085),0); pose(x,E(svf(noise(d+.3,rng,-2.4),env([(0,260),(d,620),(d+.3,200)],d+.3),.9,'bp')*env([(0,0),(d*.9,1),(d+.3,0)],d+.3),.070),.02)
    pose(x,E(cuir(rng,.2,(230,390,610)),.014),d*.7); put(b,st(x),0); t=d+.05
    for i in range(4): e=.30+.22*i; put(b,pan(pli(rng,e,env([(0,.5),(e*.25,1),(e,0)],e),1100-170*i,.050*.58**i),rng.uniform(-.4,.4)),t); t+=.20+.13*i
    return rev(b,'crypte',.12,.95,wlp=1500)

# ═════════ LA GRANDE CLOCHE ═════════
@fond('bronze_slide',stereo=True,cible=-27)
def glisse(rng):
    # un bord de bronze immense avance sur la pierre, si lentement qu'il ne grince presque pas
    D=26.; m=houle(D,4.5,rng,.45); y=np.stack([lp(plainte(rng,D,[(0,16),(D*.3,24),(D*.6,15),(D,21)],(82.4,123.5,196.,329.6,493.9),34,.5,e=np.ones(N(D))),900) for _ in (0,1)],1); y=normal(y)*m[:,None]
    f=normal(bp(noise(D,rng,-2.4,ch=2),110,900,1)*np.clip(.45+.6*np.stack([rnd(D,7,rng),rnd(D,7,rng)],1),0,None))*(m**1.4)[:,None]; g=normal(svf(noise(D,rng,-3,ch=2),82,3,'bp'))*houle(D,6,rng,.5)[:,None]
    return replie(rev(y*.030+f*.034+g*.050,'puits',.30,.85,wlp=1500),3.)
RE1=36.708
def fermer(rng,D,t,g):
    """le bord se pose tout autour : la pierre reçoit le poids, et l'air du puits, d'un seul coup, n'a plus de sortie"""
    b=buf(D); put(b,st(E(masse(rng,RE1,.16,1.2,.12),.10)),t); put(b,st(E(lp(souffle(rng,.7,34,240,.020,.13,-3),260),.055)),t)
    for i in range(9): put(b,pan(E(lp(PIERRE(rng,.35,8),700),.02),float(rng.uniform(-.9,.9))),t+abs(rng.normal(0,.035)),rng.uniform(.4,1))
    return b*g
def corps_immense(rng,r,a,t6,D,split,attaque):
    """partiels en doublets très proches : chacun bat à son pas, sur plusieurs secondes"""
    # la septième note est le rang 8, 293,7 Hz : deux octaves sous la clochette. Ce qui est dessous se sent, ce qui est au-dessus fait le bronze
    f=RE1*np.asarray(r,float); y=np.zeros((N(D),2)); t=T(N(D))
    for i,(fi,ai,ti) in enumerate(zip(f,a,t6)):
        s=split*rng.uniform(.6,1.2)*(.6+.4*(fi/RE1)**.35); p=min(.75,.06*i); A=attaque*rng.uniform(.8,1.2)*(1+.5*(fi<80)); e=(1-np.exp(-t/A))*np.exp(-6.9078*t/ti)
        for q,(df,w) in enumerate(((-s/2,1.),(s/2,.55*rng.uniform(.7,1.2)))): y+=pan(np.sin(2*np.pi*(fi+df)*t+(q*.9)),(p if (i+q)%2 else -p) if fi>100 else 0)*(ai*w*e)[:,None]
    return y
@son('great_bell',3,cible=-14.5,stereo=True,fin=4.,plafond=-3,bas=22)
def grande_cloche(rng,k):
    D=30.; g=np.random.default_rng([7,77,707][k])
    if k==0:      # la cloche : hum, prime, tierce mineure discrète, quinte, octaves. La plus « cloche » des trois
        r=[1,2,2.38,3,4,4.76,6,8,9.5,12,16,19,24,32]; a=[.9,1.,.16,.46,.72,.16,.66,.70,.14,.30,.13,.05,.06,.025]; t6=[34,31,22,30,32,22,29,28,16,19,13,6,7,4]; y=corps_immense(g,r,a,t6,D,.34,.012)
        put(y,E(lp(PIERRE(g,.3,10),1100),.05)[:,None]*np.ones(2)*.7,0); d=.010
    elif k==1:    # ouverte : rien que des octaves et des quintes, qui respirent les unes contre les autres. La plus paisible
        r=[1,2,3,4,6,8,12,16,24,32]; a=[.95,1.,.52,.80,.74,.74,.34,.16,.06,.025]; t6=[36,34,32,34,32,30,21,14,8,5]; y=corps_immense(g,r,a,t6,D,.22,.030); d=.0
    else:         # du dedans : le poids d'abord, puis le bronze éclôt au-dessus de nous en une seconde, et tout le conduit chante avec
        r=[1,2,3,4,6,8,10,12,16,24,32]; a=[1.,.95,.40,.66,.58,.66,.14,.28,.12,.05,.02]; t6=[36,33,32,33,32,31,20,23,15,8,5]; y=corps_immense(g,r,a,t6,D,.26,.020)*.62; e=corps_immense(g,r[2:],a[2:],t6[2:],D,.5,.55); y=y+e*.85; d=.0
    b=np.roll(y,N(.02+d),0); b[:N(.02+d)]=0; b=b*.12+fermer(g,D,.012,[.8,.75,1.05][k])
    # cent mètres de conduit : le son monte, touche le bronze, redescend, de plus en plus sourd
    w=np.zeros_like(b)
    for i in range(1,9): q=N(.583*i); w[q:]+=lp(b[:len(b)-q],900/i**.5,1)*(.62**i)
    b=b+.55*w; b=b+rev(lp(b,1500),'nef',.30,0,pre=.05,wlp=900); t=T(len(b)); return b*np.where(t>D-9,np.cos(np.clip((t-(D-9))/9,0,1)*np.pi/2)**1.5,1)[:,None]

# ═════════ LA VILLE, D'EN BAS ═════════
def foule_de(rng,D,n,debut,fin,seuls):
    """instants d'une foule : quelques-uns d'abord, un par un, puis tous, puis les derniers"""
    t=np.sort(np.r_[np.array(seuls),debut+(fin-debut)*rng.beta(1.7,2.6,n),fin+np.array([.35,1.0])]); return t[t<D-.9]
@son('breaths_out',2,cible=-25,stereo=True,fin=1.5)
def souffles(rng,k):
    # une lampe qu'on souffle, une autre, puis toute la ville, de plus en plus haut et loin. Le dernier est seul
    D=10.; b=buf(D); T_=foule_de(rng,D,430,1.7,6.9,[.01,.85,1.35]); n=len(T_)
    for i,t in enumerate(T_):
        seul=i<3 or i>=n-2; d=rng.uniform(.22,.42) if seul else rng.uniform(.14,.36); q=1. if seul else rng.uniform(1.5,6.); z=noise(d,rng,-1.2); f=rng.uniform(620,1250); e=env([(0,0),(.05,.8),(d*.45,1),(d,0)],d)
        y=lp(svf(z,env([(0,f*.8),(d*.4,f*1.25),(d,f*.6)],d),1.2,'bp')*e,3200/q**.5,1); put(b,pan(y/np.sqrt((y**2).mean())*.05,float(rng.uniform(-.25,.25) if seul else rng.uniform(-.95,.95))),t,(.62 if i==n-1 else .8) if seul else .55/q)
    return rev(b,'puits',.55,.6,wlp=1600)
@son('bells_down',2,cible=-23,stereo=True,fin=1.5)
def poser(rng,k):
    # tout autour du bord, des mains nues posent leur cloche par terre : une, deux, puis mille
    D=10.; b=buf(D); T_=foule_de(rng,D,260,1.9,6.8,[.02,.95,1.5]); n=len(T_)
    for i,t in enumerate(T_):
        seul=i<3 or i>=n-2; q=1. if seul else rng.uniform(1.4,6.); f=rng.choice([164.8,196.,220.,261.6,329.6,392.,523.3])*rng.uniform(.985,1.015); y=vide(.9)
        pose(y,E(corps(rng,f*np.array([1,1.19,1.5,2.01,2.62,3.4]),[.8,.6,.6,.65,.40,.25],np.array([.34,.28,.24,.2,.13,.09])*rng.uniform(.7,1.4),.8,.0034,.008,split=3),.055),.0); pose(y,E(PIERRE(rng,.6,8),.026),0); pose(y,E(masse(rng,92,.022,.14,.3),.028),0)
        if i%5==0: pose(y,E(corps(rng,f*np.array([1,1.5,2.01]),[1,.6,.3],[.12,.1,.08],.4,.004,.01),.018),rng.uniform(.06,.11))      # le bord d'en face touche à son tour
        put(b,pan(lp(y,2600/q**.6,1),float(rng.uniform(-.3,.3) if seul else rng.uniform(-.95,.95))),t,.9 if seul else .75/q)
    return rev(b,'puits',.40,.75,wlp=1700)

# ═════════ L'OISEAU ═════════
def siffle(rng,d,f,g=1.,trem=0.):
    """une note flûtée : la hauteur se pose, tient, retombe à peine"""
    n=N(d); t=T(n); h=env([(0,f[0]),(d*.25,f[1]),(d*.75,f[1]*1.004),(d,f[2])],d)*(1+.0016*rnd(d,18,rng)+trem*np.sin(2*np.pi*27*t)); p=2*np.pi*np.cumsum(h)/SR
    return (np.sin(p)+.05*np.sin(2*p)+.012*np.sin(3*p))*env([(0,0),(min(.022,d*.25),1),(d*.6,.8),(d,0)],d)*(1+.06*rnd(d,30,rng))*g
@son('dawn_bird',2,cible=-27,stereo=True,fin=1.2)
def oiseau(rng,k):
    # le premier depuis très longtemps. Il essaie deux notes, écoute, recommence, et trouve sa phrase. Sol, la, do, mi : jamais le ré
    G,A,C,H=1568.,1760.,2093.,2637.; D=13.5; b=buf(D); x=vide(D); v=[1,.985][k]
    def dit(t,l,g=1.):
        for f,d,s in l: pose(x,siffle(rng,d,(f*s*v,f*v,f*.985*v),g*rng.uniform(.85,1.05),.012 if d>.3 else 0.),t); t+=d+rng.uniform(.025,.06)
        return t
    dit(.02,[(A,.16,.90),(C,.24,.93)],.55); dit(3.1,[(A,.15,.92),(C,.17,.94),(H,.34,.90)],.8); t=dit(6.5,[(G,.12,.92),(A,.14,.94),(C,.15,.95),(H,.40,.92)],1.); t=dit(t+.12,[(C,.11,1.05),(A,.13,1.04),(C,.30,.94)],.85)
    for i in range(5): pose(x,siffle(rng,.045,(3520*v,3136*v,2960*v),.22),t+.10+.075*i)
    dit(10.3,[(A,.15,.92),(C,.18,.94),(H,.36,.90)],.75)
    put(b,pan(x*.5,[.3,-.25][k]),0); return rev(b,'puits',.28,.80,wlp=2600)
for i in (1,2):
    @fond(f'fond_rond#{i}',stereo=True,cible=-26)
    def fond_rond(rng):
        # couché au fond, la tête en arrière : tout le conduit au-dessus de soi, et un ciel qui passe sur l'ouverture
        D=42.; x=noise(D,rng,-3,ch=2); b=sum(svf(x,f*2**(.02*rnd(D,.3,rng)),q,'bp')*(a*houle(D,p,rng,.4))[:,None] for f,a,q,p in ((41,.9,9,12),(55,1.,10,15),(82.4,.6,12,9),(110,.35,13,11))); h=loin(ciel_ouvert(rng,D,430,p=12,pente=-2.5,oct=.45),'puits',1500,1.)
        return replie(normal(b)*.045+normal(h)*.050,4.)
