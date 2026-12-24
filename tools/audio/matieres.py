"""MATIÈRES : gestes physiques élémentaires (frapper, frotter, froisser, faire des bulles) à partir desquels tous les effets sont composés.
Tout est mono (le moteur place les sons dans l'espace) sauf mention contraire."""
from lib import *

def vide(d): return np.zeros(N(d))
def pose(b,x,t,g=1.):
    """ajoute x (mono, ou stéréo ramenée au centre) dans b à l'instant t"""
    x=np.asarray(x); x=x.mean(1)*np.sqrt(2) if x.ndim==2 else x; i=N(t)
    if i<0: x=x[-i:]; i=0
    n=min(len(x),len(b)-i)
    if n>0: b[i:i+n]+=g*x[:n]
    return b
def coup(n,a,d):
    """enveloppe percussive : montée a, chute exponentielle d (s)"""
    t=T(n); return np.minimum(t/a,1)*np.exp(-np.maximum(t-a,0)/d)

# ───────── chocs
def masse(rng,f,d,dur=.3,chute=.9):
    """le poids du geste : grave amorti dont la hauteur tombe"""
    n=N(dur); t=T(n); h=f*(1+chute*np.exp(-t/.014))*rng.uniform(.96,1.04)
    return np.sin(2*np.pi*np.cumsum(h)/SR)*coup(n,.003,d)
def souffle(rng,dur,a,b,att,d,pente=-1.):
    """bouffée de bruit dans la bande a..b"""
    return bp(noise(dur,rng,pente),a,b,1)*coup(N(dur),att,d)
def corps(rng,f,a,t60,dur,contact,ecart=.03,**k):
    """objet frappé : résonances propres légèrement différentes à chaque prise"""
    f=np.asarray(f,float)*(1+rng.normal(0,ecart,len(f))); a=np.asarray(a,float)*rng.uniform(.6,1.25,len(f))
    return strike(f,a,np.asarray(t60,float)*rng.uniform(.8,1.2,len(f)),dur,rng,contact=contact,width=0,**k).mean(1)*np.sqrt(2)
def au_hasard(rng,k,a,b,t0,t1,pente=.7):
    """k résonances quelconques entre a et b Hz : pierre, plâtre, gravats"""
    f=np.sort(np.exp(rng.uniform(np.log(a),np.log(b),k))); return f,rng.uniform(.35,1,k)*(a/f)**pente,rng.uniform(t0,t1,k)
PIERRE=lambda rng,g=1.,k=12:corps(rng,*au_hasard(rng,k,240,2100,.018,.06),.16,.0015/g)
def bois(rng,f=210.,t=.10,contact=.0016,dur=.5,creux=0.):
    """planche : résonances de lame, plus la cavité si l'objet est creux"""
    r=np.array([1,1.57,2.16,2.83,3.71,4.9,6.4,8.3]); x=corps(rng,f*r,[1,.75,.62,.42,.34,.2,.13,.08],t*r**-.55,dur,contact,.035,split=6)
    if creux: x=x+creux*corps(rng,[f*.44,f*.71],[1,.6],[t*2.1,t*1.5],dur,.003)
    return x
def metal(rng,f=420.,t=.7,contact=.0006,dur=1.4,clair=1.):
    """tôle, fer forgé : partiels serrés et faux, battements"""
    r=np.array([1,1.41,1.93,2.62,3.27,4.35,5.41,6.93,8.7,11.2]); return corps(rng,f*r,np.array([.55,.9,.8,.7,.5,.42,.3,.2,.12,.07])*clair**np.arange(10),t*r**-.6,dur,contact,.025,split=5)
def terre(rng,f=560.,t=.16,contact=.0009,dur=.5):
    """poterie : un ton mat, un peu fêlé"""
    r=np.array([1,1.37,1.86,2.41,3.3,4.42,5.9]); return corps(rng,f*r,[.8,.5,.7,.6,.4,.25,.14],t*r**-.5,dur,contact,.045,split=16)

# ───────── frottements
def frotte(rng,dur,a,b,grain=60.,e=None,pente=-1.):
    """semelle, corde, toile : bruit haché par les aspérités"""
    m=np.clip(.35+.85*rnd(dur,grain,rng),0,None)**1.7; x=bp(noise(dur,rng,pente),a,b,1)*m
    return x*(env([(0,0),(dur*.35,1),(dur,0)],dur) if e is None else e)
def grain(rng,dur,rate,f=(700,4200),t=(.002,.012),amp=.06,maxi=.35,nm=3):
    """gravier, éclats, braises : nuage de tout petits chocs"""
    return grains(dur,rate,rng,lambda r:tick(r,f,t,nm),lambda r:min(r.pareto(1.9)*amp,maxi)).mean(1)*np.sqrt(2)
def etoffe(rng,dur,e=None,lo=160,hi=2200,rate=11,rough=.8):
    e=env([(0,0),(dur*.4,1),(dur,0)],dur) if e is None else e; x=cloth(rng,dur,e,lo,hi,rate,rough).mean(1)*np.sqrt(2)
    return x+bp(noise(dur,rng,-2.5),lo,hi*.8,1)*e**1.3*.16           # un fond continu : l'étoffe ne s'arrête jamais net entre deux plis
def papier(rng,dur,e,brillant=1.,craque=1.):
    """feuille : souffle clair et irrégulier, pliures qui craquent"""
    m=(.16+.84*np.clip(.5+.55*rnd(dur,30,rng),0,1)**2)*(.7+.3*rnd(dur,6,rng)); n=noise(dur,rng,-1.4)
    x=bp(n,900,5200*brillant,1)*m*.55+svf(n,560*2**(.45*rnd(dur,8,rng)),1.9,'bp')*m*.6
    return x*e+craque*grain(rng,dur,e*230,(1100,5200),(.0008,.0035),.030,.26,2)
def plainte(rng,dur,taux,f,q=16,irr=.32,e=None):
    """collé-glissé : la matière retient, lâche, retient. `taux` = saccades par seconde [(t,Hz)...]. Plus l'attente est longue, plus le lâcher est fort."""
    n=N(dur); r=env(taux,dur)*2**(.45*rnd(dur,5,rng)); x=np.zeros(n+N(.02)); t=rng.uniform(0,.02)
    while t<dur-.004:
        w=rng.lognormal(0,irr)/r[min(int(t*SR),n-1)]; t+=w; i=N(t)
        if i>=n: break
        m=N(rng.uniform(.0008,.0026)); x[i:i+m]+=rng.standard_normal(m)*np.hanning(m+2)[1:-1]*min((w*r[i])**1.3,2.4)*rng.uniform(.5,1)
    x=x[:n]; y=sum(g*svf(x,fk*(1+.05*rnd(dur,5,rng)),q*rng.uniform(.8,1.2),'bp') for g,fk in zip(np.linspace(1,.45,len(f)),f))
    y=y+.05*sum(svf(noise(dur,rng),fk,7,'bp') for fk in f)*np.clip(.4+.6*rnd(dur,13,rng),0,None); return fade(y*(env([(0,0),(dur*.22,1),(dur*.72,.8),(dur,0)],dur) if e is None else e),.004,.02)
def cuir(rng,dur,f=(410,730,1180)):
    """cuir ou lame de plancher : petite plainte sourde et brève"""
    a=rng.uniform(38,60); return lp(plainte(rng,dur,[(0,a),(dur*.5,a*rng.uniform(1.4,2.2)),(dur,a*1.1)],[q*rng.uniform(.88,1.12) for q in f],5,.42),2100)
def grince(rng,dur,taux,f,q=18,irr=.22): return plainte(rng,dur,taux,f,q,irr)

# ───────── eau
def bulle(rng,f,monte=.35,d=None):
    """une bulle : son grave d'autant plus long, qui monte en approchant de la surface"""
    d=d or min(.006+9./f,.11); n=N(d*5); t=T(n); return np.sin(2*np.pi*np.cumsum(f*(1+monte*t/d*.35))/SR)*coup(n,.0009,d)
def bulles(rng,dur,rate,f=(350,2400),amp=.12,maxi=.6,monte=(.1,.6)):
    """`rate` : évènements/s, scalaire ou courbe"""
    b=vide(dur); r=np.broadcast_to(rate,N(dur))
    for h in np.nonzero(rng.random(N(dur))<r/SR)[0]:
        q=np.exp(rng.uniform(np.log(f[0]),np.log(f[1]))); pose(b,bulle(rng,q,rng.uniform(*monte)),h/SR,min(rng.pareto(2.)*amp+.02,maxi)*(f[0]/q)**.35)
    return fade(b,0,.01)
def gerbe(rng,dur,e,a=700,b=6500):
    """eau projetée : nappe de gouttelettes"""
    n=noise(dur,rng,-1.5); m=np.clip(.5+.6*rnd(dur,55,rng),0,None)*(.7+.3*rnd(dur,11,rng)); return bp(n,a,b,1)*e*m

# ───────── finitions
def piece(x,g=.10):
    """un souffle de premières réflexions, pour que le son ne soit pas collé à l'oreille (la vraie réverbération vient du moteur)"""
    return x+g*rev(np.pad(x,(0,0)),'crypte',1,0).mean(1)
def egal(x,cible=.1):
    """même énergie pour chaque couche, quelle que soit sa recette"""
    k=N(.03); p=np.convolve(x**2,np.ones(k)/k,'same'); return x/np.sqrt(p.max()+1e-12)*cible
