"""LE CHIEN. De vrais chiens, à peine passés à l'envers : on doit le reconnaître tout de suite, et s'y attacher.
Pas d'écho de phrase entière ici : à l'analyse, il transforme le chien en oiseau. Seulement un dixième de seconde d'envers avant l'attaque."""
from base import *
from lib import _sm
def _pas_encore(x,g=.16):
    am=fade(lp(x[:N(.10)][::-1],3200),.05,.003); return am*np.linspace(0,1,len(am))**2*g
def _sans_secteur(x):
    """l'enregistrement porte une étincelle de courant toutes les 20 ms : on recoud le signal par-dessus"""
    e=np.abs(hp(x,9000)); m=np.convolve(e>12*uniform_filter(e,N(.008)),np.ones(25),'same')>.5; y=x.copy(); y[m]=np.interp(np.flatnonzero(m),np.flatnonzero(~m),x[~m]); return y
def _plainte(cle,a,z,v,dos=False):
    """la plainte d'un gros chien, resserrée : c'est un petit. Peu nettoyée, sinon il ne reste qu'un sifflet"""
    x=debruite(hp(_sans_secteur(prend(cle)),300),3,1.05,.3)[N(a):N(z)]; x=fade(x[::-1].copy() if dos else x,.02,.07); return rms(vitesse(x,v))
def dog_whine(rng,k):
    """0 un hoquet puis la longue plainte  1 il appelle, plus haut  2 petite, interrogative  3 retournée : elle monte vers toi  4 toute petite, seul dans le noir.
    Jamais plus de 1,9 s, queue comprise : au puits, le silence total tombe à 1,95 s et ne doit pas la couper."""
    y=[lambda:_plainte('chien_triste',0,1.56,1.28),lambda:colle((0,_plainte('chien_triste',0,.42,1.35),.8),(.34,_plainte('chien_triste',1.55,2.75,1.50),1)),lambda:colle((0,_plainte('chien_triste',0,.42,1.5),.7),(.29,_plainte('chien_triste',1.55,2.20,1.5),1)),
       lambda:colle((0,_plainte('chien_triste',0,.42,1.40),.45),(.30,_plainte('chien_triste',.50,1.56,1.45,True),1)),lambda:colle((0,_plainte('chien_triste',0,.42,1.15),.7),(.385,_plainte('chien_triste',2.85,3.60,1.15),1))][k]()
    return cale(chez(np.r_[_pas_encore(y,.12),fade(y,.004,.16)],part=.05),min(N(1.82),len(y)+N(.45)))
def _ouaf(cle,a,z,v,coffre=.12):
    x=vitesse(debruite(hp(prend(cle,a,z),110),4,1.1,.25),v); i=max(0,int(np.argmax(np.abs(x)>np.abs(x).max()*.08))-N(.006)); x=fade(rms(x[i:]),.002,.06); n=len(x); e=_sm(np.abs(x),.015); e/=e.max(); t=T(n)
    c=np.sin(2*np.pi*np.cumsum(120+75*np.exp(-t/.05))/SR)*e**1.3; return np.r_[_pas_encore(x),x+rms(np.tanh(2*c))*coffre]      # un peu de coffre
ABOIS=[(.28,.62),(.74,1.08),(1.80,2.16),(2.88,3.20),(3.58,3.90),(4.34,4.66)]
def dog_bark(rng,k):
    o=lambda j,v,c=.14:_ouaf('aboie',*ABOIS[j],v,c); y=[lambda:o(2,.93),lambda:o(5,.92,.18),lambda:colle((0,o(1,.94),.85),(.34,o(2,.92),1)),lambda:colle((0,o(0,.94),1),(.42,o(4,.95),.8))][k](); return chez(y,part=.07)
JAPPE=[('buddy',.60,.92,1.08),('buddy',1.55,1.85,1.10),('buddy',3.40,3.72,1.12),('aboie',.28,.62,1.28),('aboie',1.80,2.16,1.24)]
def _hale(a,d,v=1.4): return rms(fade(vitesse(hp(prend('halete1'),420),v)[N(a):N(a+d)],.03,.08))
def dog_happy(rng,k):
    """0 un jappement, puis il halète  1 deux jappements  2 petite plainte joyeuse qui finit en jappement  3 il halète et jappe deux fois"""
    j=lambda i:_ouaf(*JAPPE[i],0)
    y=[lambda:colle((0,j(3),1),(.40,_hale(.6,.80),.20)),lambda:colle((0,j(1),.85),(.27,j(4),1),(.62,_hale(.6,.55),.16)),lambda:colle((0,_plainte('chien_triste',0,.80,1.40),.6),(.61,j(3),1)),lambda:colle((0,_hale(.6,.62),.26),(.52,j(0),.85),(.80,j(4),1))][k](); return chez(y,part=.06)
def dog_growl(rng,k):
    """Énorme : un vrai chien qui gronde, à demi-vitesse, une poitrine dessous, et de quoi l'entendre aussi sur de petites enceintes. Il monte vers la morsure."""
    cle,a,v,dos,D=[('chien_gronde',1.40,.50,True,2.45),('chien_gronde',8.22,.48,False,2.45),('toupie2',2.80,.48,True,2.6)][k]; n=N(D); x=hp(prend(cle),45)[N(a):N(a+D*v+.02)]; x=vitesse(x[::-1].copy() if dos else x,v); x=cale(x,n)
    s=uniform_filter(uniform_filter(np.abs(x),N(.12)),N(.12)); x=x/(s+.08*s.max())**.85      # le grondement ne retombe jamais tout à fait
    e=env([[(0,0),(.35,.5),(1.2,.7),(D-.18,1),(D,0)],[(0,0),(.12,.9),(.7,.6),(1.6,.9),(D,0)],[(0,0),(.5,.4),(1.5,.65),(2.35,1),(D,0)]][k],D)[:n]; x=rms(x*e); f=rms(vitesse(hp(prend(['grogne4','grogne2','grogne4'][k]),45),.42)); f=cale(np.concatenate([fade(f,.12,.12)]*4),n)*e
    r=_sm(np.abs(x),.004); r/=r.max(); bas=lp(x,140,2); m=np.abs(bas).max()+1e-9; h=np.tanh(bas/m*3.2+.3)-np.tanh(.3); t=T(n); poi=np.sin(2*np.pi*np.cumsum(47+3*np.sin(2*np.pi*.7*t))/SR)*(.35+.65*r**.5)*e
    x=x+rms(f)*.22+rms(bp(h,110,420,1))*.25+rms(poi)*.35; x=fade(x,.05,.1); return chez(np.r_[_pas_encore(x[N(.2):],.10),x],part=.06)
SONS={'dog_whine':(dog_whine,5,dict(cible=-21,fin=.35)),'dog_bark':(dog_bark,4,dict(cible=-17,fin=.12)),'dog_happy':(dog_happy,4,dict(cible=-20,fin=.12)),'dog_growl':(dog_growl,3,dict(cible=-16,fin=.15,plafond=-2))}
