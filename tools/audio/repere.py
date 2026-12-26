"""IL T'A VU. Le seul son du jeu qui n'est nulle part : il est dans la tête du joueur.
L'air se retire, le bronze et les archets montent d'un cri qui se tord, un poids frappe la poitrine, puis tout s'étire et se fond dans `danger_cordes` et la poursuite.
La poursuite est en la : le cri s'arrête sur la, si bémol et mi bémol, un demi-ton et un triton. Ce qui glace, c'est le grain (30 à 50 battements par seconde), jamais l'aigu : presque rien au-dessus de 4 kHz.
Tout est calculé ici, sans aucune prise de son."""
from effets import *

LA=220.
CLOCHE=np.array([.5,1,1.19,1.5,2.,2.52,3.02,4.1])                     # les partiels de sa tête (personnages/veilleur.py)
def courbe(rng,pts,d,tremble=.35): return 2**((env(pts,d)+tremble*rnd(d,7,rng)*env([(0,1),(.5,.8),(1.2,.35),(d,.2)],d))/12)      # demi-tons ; une main qui ne tient pas sa note
def cri(rng,f,e,rauque):
    """du bronze qui crie : ses partiels glissent ensemble, hachés comme une gorge"""
    n=len(f); d=n/SR; a=np.array([.35,1.,.62,.55,.80,.42,.40,.20]); x=oscs(f[:,None]*CLOCHE[None]*(1+rng.normal(0,.004,8)),np.stack([a[j]*e*(1+.3*rnd(d,9,rng)) for j in range(8)],1),rng); x=x/np.abs(x).max()
    m=.5+.5*np.sin(2*np.pi*np.cumsum(rauque*(1+.10*rnd(d,12,rng)))/SR); x=np.tanh(2.1*x)*(.35+.65*m**1.4); return peak(peak(lp(x,3000,2),620,1.1,5),1350,1.3,5)

@son('repere',3,cible=-14,plafond=-2.5,integre=False,stereo=True,fin=1.)
def repere(rng,k):
    D=3.1; ta=[.20,.17,.22][k]; b=buf(D); d=D-ta; n=N(d)
    # l'air se retire : une queue de cloche à l'envers, et le vide juste avant
    i=noise(ta,rng,-1.2); a=(np.arange(N(ta))/N(ta))**2.6; a[-N(.022):]*=np.linspace(1,0,N(.022)); put(b,E(svf(i,env([(0,360),(ta,1500)],ta),1.1,'bp')*a,.050)+E(corps(rng,LA*CLOCHE[1:6],[1,.7,.5,.5,.3],[.9]*5,ta,.002)[:N(ta)][::-1]*a,.045),0)
    # la poitrine : une chute, et ses harmoniques pour les petites enceintes
    t=T(N(1.3)); s=np.sin(2*np.pi*np.cumsum(43+82*np.exp(-t/.05))/SR)*np.minimum(t/.003,1)*np.exp(-t/.21); put(b,fade(s*.7+bp(np.tanh(3*s+.7*s**2),100,520,1)*.75,0,.2)*.25,ta)
    put(b,E(corps(rng,LA/4*np.array([1,2,2.38,3,4,5.04,6.04]),[.7,1,.7,.6,.6,.35,.25],[1.6,1.4,1.1,.9,.7,.5,.35],2.,.004,.006,split=5),.060),ta)
    # le cri : chacun monte à sa vitesse, dépasse, se tord, et retombe un peu
    h=[.40,.52,.33][k]; tord=[[(.66,-1.3),(.86,.9),(1.1,-.5)],[(.74,.8),(.95,-1.6),(1.2,.3)],[(.55,-1.8),(.72,.6),(.98,-1.1)]][k]; e=env([(0,0),(.04,.46),(h*.6,.66),(h,1),(h+.22,.92),(1.15,.50),(1.8,.16),(d,0)],d); fin=env([(0,0),(h*.45,.10),(h*1.05,1),(1.2,.60),(1.9,.18),(d,0)],d)
    f=LA*2*courbe(rng,[(0,-[13,12,14][k]),(h,.7),*tord,(1.7,-.6),(d,-1.6)],d); put(b,E(cri(rng,f,e,env([(0,27),(h,49),(1.1,33),(d,24)],d)),.150),ta)
    for j,(q,g,de) in enumerate(((1.0595,.075,-11),(1.4142,.070,-9),(.5,.050,-5),(.5297,.045,-4))):      # si bémol, mi bémol, et leurs graves
        r=h*rng.uniform(.85,1.3); c=courbe(rng,[(0,de),(r,rng.uniform(.3,1.)),(r+.25,-rng.uniform(.3,1.1)),(r+.5,rng.uniform(0,.6)),(1.8,-.4),(d,-1.3)],d,.28); put(b,E2(strings(LA*2*q*c,d,fin,rng,3,2300,.05,15,.035),g),ta)
    # ce qui reste : les archets tremblent déjà comme ceux de la poursuite
    v=np.clip(.45+.55*np.sin(2*np.pi*np.cumsum(13.2*(1+.08*rnd(d,1.3,rng)))/SR),0,None)**1.2*env([(0,0),(.8,0),(1.35,1),(2.,.6),(d,0)],d)
    for q,g in ((1.,.030),(1.0595,.026),(1.4983,.022)): put(b,E2(strings(LA*q,d,v,rng,2,2400,.04,11,.06),g),ta)
    return shelf(hp(rev(b,'nef',.20,.95,wlp=2000),40,2),2800,-5)
