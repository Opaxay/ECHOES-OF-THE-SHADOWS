"""ÉCRASÉ. Ce qu'on entend quand la cloche tombe sur quelqu'un : aucun métal. Un poids, une étoffe trempée, des os sous la chair, puis presque rien.
Prises CC0 ralenties de moitié (serviette mouillée, boue, bave, bois qui craque) ; la recette est celle que le créateur a retenue, à garder telle quelle : une seule prise, son mixage et son plafond compris."""
from effets import *
from scipy.signal import fftconvolve

D=3.2; L=N(D)
P={'boue':'25-cc0-mud-sfx/25-CC0-mud-sfx/mud_%02d.ogg','bave':'40-cc0-water-splash-slime-sfx/water-splash-slime-sfx/slime_%02d.ogg','os':'100-cc0-metal-and-wood-sfx/100-CC0-wood-metal-SFX/wood_cracking_%02d.ogg','linge':'12-wet-towel-hittingfallingpunching-floor-sounds/wet_towel_on_floor/wet_towel_on_floor/wet_towel_on_floor-%02d.flac'}
def brut(s,k):
    """la prise sans son silence, à force égale"""
    x=prise(P[s]%k,i=0,o=0); e=np.convolve(x**2,np.ones(220)/220,'same'); a=np.where(e>e.max()*.003)[0]; x=x[max(0,a[0]-60):a[-1]+900]; return x/np.sqrt(np.sort(x**2)[-len(x)//3:].mean())
def lent(s,k,v,haut=None,bas=None):
    x=brut(s,k); i=np.arange(0,len(x)-1,v); x=np.interp(i,np.arange(len(x)),x)
    if haut: x=lp(x,haut)
    if bas: x=hp(x,bas)
    m=min(len(x)//4,400); x[-m:]*=np.linspace(1,0,m); return x
def met(o,x,t,g,p=0.):
    a=int(t*SR); m=min(len(x),L-a); o[a:a+m]+=(x[:m]*g*1.41)[:,None]*np.array([np.cos((p+1)*np.pi/4),np.sin((p+1)*np.pi/4)])
def poids(o,g=1.,t=0.,f0=118,f1=37,d=.24):
    u=T(N(1.)); x=np.sin(2*np.pi*np.cumsum(f1+(f0-f1)*np.exp(-u/.045))/SR)*np.minimum(u/.002,1)*np.exp(-u/d); met(o,x*.9+.35*bp(np.tanh(3*x),110,480),t,g)
def poitrine(o,g):
    """l'air chassé d'un coup"""
    u=T(N(.3)); met(o,bp(np.random.default_rng(3).standard_normal(len(u)),180,900)*np.minimum(u/.01,1)*np.exp(-u/.07),.01,g)
def dalles(o,g=.12):
    """la salle de pierre autour, courte"""
    n=N(.9); h=bp(np.random.default_rng(5).standard_normal((n,2)),160,2600)*np.exp(-T(n)/.16)[:,None]; h/=np.sqrt((h**2).sum(0)); return o+g*np.stack([fftconvolve(o[:,c],h[:,c])[:L] for c in (0,1)],1)

@son('capture_ecrase',1,cible=-9.7,plafond=-1.5,bas=20,stereo=True,fin=.4,q=3)
def capture_ecrase(_,k):
    o=np.zeros((L,2)); r=np.random.default_rng(11); poids(o,1.5); poitrine(o,.35); met(o,lent('linge',3,.62),0,.55); met(o,lent('linge',7,.7),.004,.45,-.15)
    for t,q,v,g,p in ((.006,1,.42,.40,-.2),(.022,4,.36,.55,.2),(.041,2,.45,.42,-.35),(.066,3,.34,.36,.3),(.098,4,.5,.3,0),(.21,1,.38,.26,-.2),(.25,4,.42,.24,.25)): met(o,lent('os',q,v,3600,160),t,g,p)
    for s,q,v,t,g,p in (('boue',4,.55,.0,.5,-.1),('bave',4,.55,.012,.55,.15),('boue',3,.6,.05,.45,.2),('boue',17,.62,.17,.42,-.25),('bave',9,.6,.20,.36,.2)): met(o,lent(s,q,v,4200),t,g,p)
    poids(o,.5,.205,95,40,.12)                                           # il s'affaisse d'un cran
    for t in (.95,1.42):                                                 # deux gouttes, dans le noir
        s,q,v=[('boue',24,.8),('boue',23,.7),('boue',10,.7),('bave',12,.65),('boue',15,.7)][r.integers(5)]; met(o,lent(s,q,v*r.uniform(.8,1.15),4200),t,.10*r.uniform(.45,1),r.uniform(-.8,.8))
    o=hp(dalles(o),32); o*=np.minimum(1,(D-T(L))/.4)[:,None]; o=np.tanh(o*db(-12.5)/np.sqrt((o[:N(.58)]**2).mean())*1.15)/1.15; return o*min(1,.82/np.abs(o).max())
