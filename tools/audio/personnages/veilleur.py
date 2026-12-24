"""LE VEILLEUR, d'après la version « bagnard » choisie par le créateur : il hale un bloc enchaîné, et le poids est dans la traînée autant que dans le pas.
Pierre, métal et chaînes réels, ralentis (plus lent = plus grand), sur une cloche fêlée : sa tête. Tout tombe à l'instant zéro : c'est l'animation qui porte l'élan."""
from base import *
FA=82.4      # la note de sa tête
def S(cle,v=1.,a=None,d=None):
    """un son réel à la vitesse v, calé sur son attaque, crête 1"""
    x=hp(prend(cle),32); i=N(a) if a is not None else max(0,int(np.argmax(np.abs(x)>np.abs(x).max()*.03))-30); x=vitesse(np.r_[x[i:],np.zeros(N(.01))],v); x=x[:N(d)] if d else x; return fade(x/np.abs(x).max(),.001,min(.08,len(x)/SR*.4))
def corps(f0,f1,tc,d,force=2.2):
    """la masse : une chute de hauteur, et ses harmoniques pour les petites enceintes"""
    t=T(N(d)); s=np.sin(2*np.pi*np.cumsum(f1+(f0-f1)*np.exp(-t/.045))/SR)*np.minimum(t/.0025,1)*np.exp(-t/tc); h=np.tanh(force*(s+.22*s**2))-np.tanh(force*.22*s**2)*.5; return fade(s*.9+bp(h,95,520,1)*.75,0,.05)
def poids(x,mix=1.):
    l=lp(x,110,2); m=np.abs(l).max()+1e-9; return x+mix*m*bp(np.tanh(l/m*3.7+.35)-np.tanh(.35),120,430,1)
def bourdon(rng,p,d,sourd=.5,fele=0.,battement=1.2):
    r=np.array([.5,1,1.19,1.5,2.0,2.52,2.66,3.02,3.4,4.1,4.6,5.35,6.6,8.0,9.6,11.3,13.4]); a=np.array([.9,.95,.75,.3+fele*.4,1.,.28+fele*.6,.5,.62,.28+fele*.4,.5,.28+fele*.3,.40,.3,.22,.16,.11,.08]); t6=np.array([11,8,7,5.5,5.5,4.4,4,3.6,3,2.7,2.3,2,1.5,1.1,.8,.6,.45])
    y=strike(p*r,a*np.exp(-sourd*r*.33),t6*(1-.72*sourd)/(1+sourd*r*.06),d,rng,split=battement,contact=.0008+.004*sourd**2,width=0,imb=.5).mean(1); return y/np.abs(y).max()
def poussiere(rng,d): e=np.clip(T(N(d))/.12,0,1)*np.exp(-T(N(d))/(d*.28)); return bp(noise(d,rng,-1),1800,7500,1)*e*.03+grains(d,150*np.exp(-T(N(d))/(d*.25)),rng,lambda r:tick(r,(1100,6500),(.001,.007),3),lambda r:min(.012+r.pareto(2.)*.02,.12)).mean(1)
def grelot(rng,cles,d,dens=13):
    """tout ce qui n'est pas scellé grelotte"""
    b=np.zeros(N(d+.4)); t=.03
    while t<d*.75: s=S(cles[rng.integers(len(cles))],rng.uniform(.8,1.15),d=rng.uniform(.06,.22)); b[N(t):N(t)+len(s)]+=s*.5*np.exp(-t/.42)*rng.uniform(.4,1); t+=rng.exponential(1/dens)+.02
    return b
def hale(rng,d,j=0):
    """le bloc racle, les maillons passent un à un"""
    x=S('porte',.40,.25+.5*j,d); e=np.clip(.55+.8*rnd(d,8,rng),.05,1.5)*env([(0,0),(.15,1),(d*.7,.8),(d,0)],d); n=min(len(x),len(e)); b=np.zeros(n+N(.3)); b[:n]=x[:n]*e[:n]+lp(noise(d,rng),140)[:n]*e[:n]*.2; k=S('frott',.35,d=.5)
    for i in range(2): t=N(d*(.1+.42*i)+rng.uniform(0,.05)); m=min(len(k),len(b)-t); b[t:t+m]+=k[:m]*.45
    for i in range(int(d*8)): t=N(i/8+rng.uniform(0,.04)); s=S(['treuil','treuil2'][i%2],rng.uniform(.42,.6),rng.uniform(.1,1.),.2); m=min(len(s),len(b)-t); b[t:t+m]+=s[:m]*np.hanning(len(s))[:m]**.5*.22
    return b
def ecrase(y,gras=5.,clair=5.,force=1.7,lieu='salle',part=.10,brillant=3200,mix=1.7):
    """bus du veilleur : graves lisibles partout, puis écrasement général, comme une bande saturée"""
    y=rev(st(y),lieu,part,1,wlp=brillant,whp=95).mean(1); y=shelf(shelf(poids(y,mix),95,gras),800,clair); m=np.abs(y).max(); return np.tanh(y/m*force)/np.tanh(force)
def watcher_step(rng,k):
    """un pas : le choc, le dallage qui se fend, les gravats, puis la chaîne qui suit. Jamais d'élan sonore avant : le jeu les enchaîne à son rythme."""
    f=[100,94,104,97,107,91][k]; c=[('c3',.50),('c1',.62),('c2',.48),('c3',.56),('c1',.55),('c2',.58)][k]; g=['f3','f1','f2','f1','f3','f2'][k]
    y=colle((0,S('casse',.85*rng.uniform(.94,1.05)),.95),(0,S('h7',.7*rng.uniform(.94,1.05)),.90),(.004,S('chute',.5*rng.uniform(.95,1.05)),.70),(.002,S('bois',.45),.75),(0,corps(f,44,.17,1.1),.85),(.001,corps(f*1.9,86,.10,.7,3),.62),(.018,S(*c),.60),(.11+rng.uniform(0,.05),S('c3',.55),.24),
     (.20,S(g,.6),.30),(.05,poussiere(rng,1.2),.7),(.05,grelot(rng,('chaine','d3'),.8),.10),(.30,hale(rng,.72,k%3),1.0),(.40,bourdon(rng,FA,1.15,.70),.50))[:N(1.6)]
    return fade(ecrase(y,3.5,5.5),.0005,.35)
def _tete(rng,d,sourd=0.,fele=.4,battement=1.6,f=FA):
    """trois octaves de la même cloche : en bas le poids, en haut ce qui la fait reconnaître comme une cloche"""
    return colle((0,bourdon(rng,f*4.01,d*.85,sourd,fele,battement*1.4),1),(0,bourdon(rng,f*2.003,d*.92,sourd,fele,battement),.65),(0,bourdon(rng,f,d,sourd,fele,battement),.65))
def watcher_toll(rng,k):
    """la cloche-tête : énorme, fêlée, un peu fausse.  0 pleine  1 étouffée  2 plus claire, elle bat  3 pleine, et la chaîne répond"""
    so,fe,ba=[(.0,.45,1.3),(.16,.2,.9),(.0,.8,2.6),(.12,.25,1.5)][k]; d=3.9; y=colle((0,_tete(rng,d,so,fe,ba),1),(.004,_tete(rng,d*.7,so+.1,fe,ba,FA*1.013),.22),(0,S('metal',.55,d=.4),[.20,.10,.24,.16][k]))
    if k==3: y=colle((0,y,1),(.55,grelot(rng,('chaine','treuil'),.9,9),.14))
    return fade(ecrase(y[:N(d)],-2,4,1.15,'nef',.10,3600,.4),.0008,1.3)
def watcher_alert(rng,k):
    """la chaîne se tend pendant une demi-seconde, puis tout s'abat à 0,50 s : c'est l'instant où il charge"""
    ta=.50; c=np.concatenate([S('treuil',[.62,.70,.56][k],d=.28),S('treuil2',[.70,.62,.78][k],d=.30)])[:N(ta-.02)]; c=c*np.linspace(.12,1,len(c))**1.4; g=S('porte',.42,.3+.4*k,ta-.03); g=g*np.linspace(0,1,len(g))**2; tr=[1.414,1.498*1.03,1.335*1.03][k]
    y=colle((0,c,1.5),(0,g,.75),(ta,corps(130,40,.30,1.5,3.),.85),(ta,S('metal',.42*[1,.94,1.07][k]),1.15),(ta+.008,S('chute',.36),.8),(ta+.004,S('casse',.5),1.2),(ta+.02,S(['c1','c2','c1'][k],.42),.85),(ta+.008,_tete(rng,2.4,0,.8,2.6),.46),(ta+.012,_tete(rng,2.1,0,.5,3.,FA*tr),.27),(ta+.35,S('f1',.5),.22),(ta+.05,grelot(rng,('chaine','d1','d4'),1.4,16),.20),(ta+.1,poussiere(rng,1.9),1.1))[:N(2.75)]
    y=ecrase(y,3,5,1.7); i=N(ta); y[max(0,i-N(.045)):i]*=np.linspace(1,.05,min(i,N(.045))); return fade(y,.004,.7)      # un souffle de vide juste avant le choc
def watcher_slam(rng,k):
    """Il éteint une lampe comme on exécute quelqu'un. Tout frappe ensemble, puis c'est coupé net à 0,56 s : la suite, c'est le vide."""
    y=colle((0,corps([145,132][k],38,.34,.8,3.4),1.1),(0,corps(250,84,.13,.5,3.6),.75),(0,S('casse',[.45,.52][k]),1.3),(0,S('h7',.55),1.1),(.003,S('chute',.36),.9),(0,S('metal',[.35,.44][k]),1.2),(.012,S(['c1','c2'][k],.42),1.),(.002,_tete(rng,.8,0,.9,3.,FA*[1,.944][k]),.60),(.006,_tete(rng,.8,0,.6,3.,FA*1.414),.34),(.02,S('d1',.9,d=.3),.30),(.05,S('d3',.8,d=.3),.22),(.09,grelot(rng,('d1','d4','chaine'),.5,30),.30),(.16,S('f2',.55,d=.5),.5),(.05,poussiere(rng,.7),1.2),([.24,.20][k],S('casse',.38),.55),([.24,.20][k],corps(100,36,.2,.4,3.),.6))
    y=ecrase(y,3.5,6,2.4,'salle',.14,5200)[:N(.58)]; e=np.ones(len(y)); m=N(.022); e[-m:]=np.linspace(1,0,m)**1.5; return y*e
SONS={'watcher_step':(watcher_step,6,dict(cible=-15,fin=.3,debut=.0005,plafond=-1.5)),'watcher_toll':(watcher_toll,4,dict(cible=-15.5,fin=.9,debut=.0005)),'watcher_alert':(watcher_alert,3,dict(cible=-13,fin=.6,plafond=-1.5)),'watcher_slam':(watcher_slam,2,dict(cible=-10,fin=.012,debut=.0005,plafond=-1))}
