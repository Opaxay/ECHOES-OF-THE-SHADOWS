"""FONDS DE LIEU ET COUCHES DE DANGER. Longs, sans évènement reconnaissable : le moteur les relit par tranches prises au hasard, fondues l'une dans l'autre,
si bien qu'aucune boucle ne s'entend. Les évènements rares (gouttes, craquements, gravats) sont semés par le moteur."""
from matieres import *
from signatures import mkflame, crowd
from scipy.ndimage import map_coordinates
FONDS={}
def fond(id,**r):
    def f(fn): FONDS[id]=(fn,r); return fn
    return f
def houle(d,p,rng,lo=.3,hi=1.):
    """lente respiration : période moyenne p secondes, jamais régulière"""
    return lo+(hi-lo)*(.5+.5*np.tanh(1.4*rnd(d,1/p*2,rng)))
def large(x,ms=11.):
    """mono -> stéréo diffuse, sans perdre le grave au centre"""
    b=lp(x,160,1); h=x-b; n=N(ms/1000); g=np.concatenate([np.zeros(n),h[:-n]]); return np.stack([b+h*.8+g*.45,b+h*.8-g*.45],1)
def loin(x,nom='puits',lpf=2500,g=1.): return rev(x,nom,g,0,pre=.02,wlp=lpf)
def replie(x,f):
    """la fin se fond dans le début : fichier lisible en boucle tel quel (labo, secours)"""
    k=N(f); u=np.arange(k)/k*np.pi/2; y=x[:-k].copy(); y[:k]=y[:k]*np.sin(u)[:,None]+x[-k:]*np.cos(u)[:,None]; return y

@fond('fond_puits',stereo=True)
def puits(rng):
    # une colonne d'air de cent mètres qui respire ; tout en haut, le vent passe sur la margelle
    D=44.; x=noise(D,rng,-3,ch=2); b=np.zeros_like(x)
    for f,q,g,p in ((41,9,1.,9),(62.5,11,.95,7),(83,13,.55,11),(125,15,.42,6),(187,16,.20,8)): b+=svf(x,f*2**(.05*rnd(D,.4,rng)),q,'bp')*(g*houle(D,p,rng,.25))[:,None]
    v=noise(D,rng,-2,ch=2); m=houle(D,8,rng,.08); h=svf(v,330*2**(.7*rnd(D,.45,rng)+.5*(m-.5)),2.4,'bp')*(m**1.4)[:,None]; s=svf(v,790*2**(.22*rnd(D,.5,rng)),17,'bp')*(np.clip(m-.55,0,1)**1.3)[:,None]*1.6
    return replie(b*.55+loin(h+s,'puits',1700,.42)+hp(lp(v,900),200)*.012,4.)
@fond('fond_lavoir',stereo=True)
def lavoir(rng):
    # voûte mouillée : l'air y est lourd, l'eau noire lèche la pierre au loin, les draps bougent à peine
    D=44.; x=noise(D,rng,-3,ch=2); b=np.zeros_like(x)
    for f,q,g,p in ((55,8,1.,8),(98,9,.5,10),(147,10,.28,7)): b+=svf(x,f*2**(.04*rnd(D,.5,rng)),q,'bp')*(g*houle(D,p,rng,.35))[:,None]
    e=houle(D,5,rng,.15); c=np.stack([bulles(rng,D,7*e,(240,900),.10,.4,(.05,.3)) for _ in (0,1)],1); l=svf(noise(D,rng,-2.5,ch=2),340*2**(.6*rnd(D,1.7,rng)),1.6,'bp')*(e**2*np.clip(.5+.6*rnd(D,2.3,rng),0,None))[:,None]
    d=lp(noise(D,rng,-3,ch=2),620)*(np.clip(houle(D,9,rng,-.8,1.),0,1)**2*np.clip(.5+.5*rnd(D,3.1,rng),0,None))[:,None]
    return replie(b*.42+loin(lp(c,900)*.9+l*.55,'nef',1500,.55)+l*.03+loin(d,'salle',1200,.11),4.)
@fond('fond_maison',stereo=True)
def maison(rng):
    # tout est absorbé : bois, laine, suie. Dehors, un vent immobile appuie sur les volets et trouve parfois une fente
    D=44.; x=noise(D,rng,-4.5,ch=2); b=lp(x,210)*.30; p=houle(D,7,rng,.1); v=noise(D,rng,-2.5,ch=2)
    w=svf(v,235*2**(.5*rnd(D,.5,rng)),2.2,'bp')*(p**1.5)[:,None]; w=lp(w,620); f=svf(v,1040*2**(.10*rnd(D,.6,rng)),26,'bp')*(np.clip(p-.62,0,1)**1.4)[:,None]; t=lp(noise(D,rng,-3,ch=2),140)*(p**2*np.clip(.3+.9*rnd(D,11,rng),0,None))[:,None]
    a=grain(rng,D,.55,(900,2600),(.002,.006),.010,.05); return replie(b*.55+w*.85+loin(f,'crypte',2600,.5)*1.0+t*.26+st(lp(a,2600))*.5,4.)
@fond('fond_dehors',stereo=True)
def dehors(rng):
    # l'heure ne passe plus. Pas d'oiseau, pas de vent : la pression du ciel, une ville qui murmure sans bouche, et très loin quelque chose d'énorme qui brûle
    D=44.; u=lp(noise(D,rng,-3,ch=2),75)*.32; air=bp(noise(D,rng,-1,ch=2),2600,8200,1)*(houle(D,12,rng,.4))[:,None]*.010
    s=mkflame(1,1,0,.0,8)(D/6,rng).mean(1); s=np.interp(np.arange(N(D))/6,np.arange(len(s)),s); s=s*np.clip(.62+.38*rnd(D,1.1,rng),.1,None); s=large(lp(s,260),17)*6.5
    c=crowd(); k=N(8.); n=N(D); i=(np.arange(n)*.5)%(k-1); w=np.abs(np.sin(np.pi*np.arange(n)*.5/k))[:,None]; j=(i+k/2)%(k-1); c=np.stack([np.interp(i,np.arange(k),c[:k,q])*w[:,0]+np.interp(j,np.arange(k),c[:k,1-q])*(1-w[:,0]) for q in (0,1)],1)
    c=loin(bp(c,130,900,1),'nef',760,1.)*(houle(D,8,rng,.15)**1.3)[:,None]; return replie(u*.6+air*.6+s*.55+svf(s,330,.8,'bp')*1.1+c*.52,4.)
@fond('hum',stereo=True,cible=-24)
def bourdon(rng):
    # le silence, quand il dure : la pierre qui porte tout ce poids, deux graves qui battent, un souffle à la limite de l'aigu
    D=30.; t=T(N(D)); g=np.zeros((N(D),2))
    for f,a,p in ((49,1.,-.2),(49.31,.9,.2),(98.2,.50,.5),(97.9,.48,-.5),(146.6,.26,.3),(147.1,.2,-.4),(195.7,.18,-.3),(196.3,.16,.4),(293.4,.05,.1)): g+=pan(np.sin(2*np.pi*f*t+rng.uniform(0,6)),p)*(a*houle(D,7,rng,.45))[:,None]
    s=lp(noise(D,rng,-3,ch=2),420)*(houle(D,5,rng,.4))[:,None]*.9; h=svf(noise(D,rng,0,ch=2),6100*2**(.05*rnd(D,.5,rng)),20,'bp')*(houle(D,9,rng,.2))[:,None]*.014; return replie(g*.5+s*.5+h,3.)
@fond('water')
def eau(rng):
    # canal d'eau noire, lente et épaisse
    D=30.; e=houle(D,3.2,rng,.25); n=noise(D,rng,-2.2); a=svf(n,430*2**(.9*rnd(D,2.6,rng)),1.1,'bp')*(e*np.clip(.55+.6*rnd(D,5,rng),0,None)); b=svf(n,1250*2**(.6*rnd(D,3.3,rng)),1.8,'bp')*(e**2*np.clip(.4+.7*rnd(D,7,rng),0,None))
    q=bulles(rng,D,26*e,(260,1500),.07,.35,(.05,.35)); return replie(st(E_(a,.10)+E_(b,.030)+E_(lp(q,2600),.055)+E_(lp(noise(D,rng,-3),190),.035)),3.)
def E_(x,g): return x/np.sqrt((x**2).mean())*g
@fond('fire')
def feu(rng): return replie(mkflame(1,1.1,1,5,7.5)(31.,rng),3.)                            # la boucle de la lanterne A, en plus long
@fond('crowd',stereo=True)
def foule(rng):
    # la place du marché, derrière un mur de siècles : la même rumeur que dans le réveil d'écho
    c=crowd(); k=len(c); f=N(1.6); u=np.arange(f)/f*np.pi/2; o=buf(28.); t=0; i=0
    while t<len(o):                                                                       # huit secondes de voix rebattues : sens des côtés, vitesse et départ changent à chaque passage
        r=[1,.955,1.04,.98,1.02][i%5]; d=int(k/r)-8; y=np.stack([np.interp(np.roll(np.arange(d),0)*r,np.arange(k),c[:,(q+i)%2]) for q in (0,1)],1); y=np.roll(y,int(d*[0,.37,.71,.18,.55][i%5]),0); y[:f]*=np.sin(u)[:,None]; y[-f:]*=np.cos(u)[:,None]; m=min(d,len(o)-t); o[t:t+m]+=y[:m]; t+=d-f; i+=1
    return replie(rev(lp(o,3400),'nef',.42,.8,wlp=3000),2.5)

# ───────── danger : trois couches qui s'ajoutent (le battement du veilleur, lui, est joué coup par coup par le moteur)
@fond('danger_grave',stereo=True,cible=-20)
def danger_grave(rng):
    # métal frotté dans une cave, sur un Do que son demi-ton voisin fait trembler. Le moteur l'accorde à la musique
    D=30.; t=T(N(D)); b=np.zeros((N(D),2))
    for f,a,p in ((32.7,.8,0),(65.41,1.,-.15),(65.72,.8,.15),(69.3,.34,.35),(98.0,.30,-.4),(130.9,.18,.4),(138.5,.10,-.5)): b+=pan(np.sin(2*np.pi*f*t*(1)+.5*rnd(D,1.2,rng)+rng.uniform(0,6)),p)*(a*houle(D,6,rng,.5))[:,None]
    x=noise(D,rng,-1,ch=2)*np.clip(.3+.8*rnd(D,9,rng),0,None)[:,None]; r=resbank(x,np.array([65.4,98.3,139,208,277,415.]),[1.6,1.4,1.2,1.,.8,.6],[.8,.8,1.1,.9,.9,.55]); r=r/np.sqrt((r**2).mean())*(houle(D,5,rng,.2))[:,None]
    return replie(rev(b*.40+r*.46+lp(noise(D,rng,-3,ch=2),110)*.25,'salle',.35,.9,wlp=1400),3.)
@fond('danger_cordes',stereo=True,cible=-22)
def danger_cordes(rng):
    # archets près du chevalet, tremblés ; chaque pupitre a son propre rythme de nerfs
    D=26.; b=buf(D)
    for f,g,p in ((261.63,1.,2),(277.18,.8,2),(392.,.7,2),(415.3,.65,2),(554.4,.30,2)):
        v=13.2*rng.uniform(.93,1.07); q=np.cumsum(v*(1+.10*rnd(D,1.3,rng)))/SR; tr=np.clip(.42+.58*np.sin(2*np.pi*q),0,None)**1.3*(1+.3*rnd(D,13,rng)); e=np.clip(tr*houle(D,4.2,rng,.15),0,1)
        y=strings(f,D,e,rng,p,3400,.04,11,.10); b+=hp(y,230)*g+bp(noise(D,rng,0,ch=2),1900,5200,1)*(e**1.4)[:,None]*.035*g
    return replie(rev(b*.1,'crypte',.35,.9),3.)
