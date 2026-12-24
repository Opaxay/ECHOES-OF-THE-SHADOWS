"""LE CHIEN. De vrais chiens, à peine passés à l'envers : on doit le reconnaître tout de suite, et s'y attacher."""
from base import *
from lib import _sm
def _plainte(cle,a,z,v,dos=False):
    """la plainte d'un gros chien, resserrée : c'est un petit. Peu nettoyée, sinon il ne reste qu'un sifflet"""
    x=debruite(hp(hp(prend(cle),420),420),8,1.2,.12)[N(a):N(z)]; x=fade(x[::-1].copy() if dos else x,.025,.06); return rms(vitesse(x,v))
def _pas_encore(x,g=.18):
    """son écho le précède d'un dixième de seconde : ce chien-là n'est plus qu'une ombre"""
    am=fade(lp(x[:N(.10)][::-1],3200),.05,.003); return am*np.linspace(0,1,len(am))**2*g
def dog_whine(rng,k):
    """0 longue plainte  1 deux plaintes, la seconde remonte  2 petite, interrogative  3 retournée : elle monte vers toi  4 toute petite, seul dans le noir"""
    y=[lambda:_plainte('chien_triste',.36,1.52,1.25),lambda:colle((0,_plainte('chien_triste2',.62,1.62,1.32),.75),(.86,_plainte('chien_triste2',1.68,2.80,1.28),1)),lambda:_plainte('chien_triste',2.85,3.75,1.42),
       lambda:_plainte('chien_triste',.50,1.50,1.30,True),lambda:colle((0,_plainte('chien_triste',1.60,2.72,1.38),.8),(1.05,_plainte('chien_triste2',3.10,3.58,1.45),.4))][k](); return chez(echo_avant(fade(y,.02,.1),.16,.16,clair=5000),part=.06)
def _ouaf(cle,a,z,v,coffre=.16):
    x=debruite(hp(prend(cle,a,z),130),8,1.2,.12); x=vitesse(x,v); i=max(0,int(np.argmax(np.abs(x)>np.abs(x).max()*.10))-N(.006)); x=fade(rms(x[i:]),.002,.06); n=len(x); e=_sm(np.abs(x),.015); e/=e.max(); t=T(n)
    c=np.sin(2*np.pi*np.cumsum(120+75*np.exp(-t/.05))/SR)*e**1.3; x=x+rms(np.tanh(2*c))*coffre+.10*x[::-1]*e      # un peu de coffre, un peu de son propre envers
    return np.r_[_pas_encore(x),x]
ABOIS=[(.28,.62),(.74,1.08),(1.80,2.16),(2.88,3.20),(3.58,3.90),(4.34,4.66)]
def dog_bark(rng,k):
    o=lambda j,v,c=.16:_ouaf('aboie',*ABOIS[j],v,c); y=[lambda:o(2,.90),lambda:o(5,.87,.22),lambda:colle((0,o(1,.92),.85),(.34,o(2,.90),1)),lambda:colle((0,o(3,.90),1),(.42,o(4,.93),.8))][k](); return chez(y,part=.08)
JAPPE=[('petit_chien',.03,.24,.95),('petit_chien',.74,.98,.92),('petit_chien',2.05,2.36,.96),('buddy',.30,.62,1.18),('buddy',.92,1.24,1.22)]
def _hale(a,d,v=1.45): return rms(fade(peak(vitesse(debruite(hp(prend('halete1'),420),6,1.2,.12),v)[N(a):N(a+d)],2100,1.1,5),.03,.08))
def dog_happy(rng,k):
    """0 un jappement, puis il halète  1 deux jappements  2 petite plainte joyeuse qui finit en jappement  3 il halète et jappe"""
    j=lambda i:_ouaf(*JAPPE[i],.05)
    y=[lambda:colle((0,j(3),1),(.36,_hale(.2,.75),.24)),lambda:colle((0,j(0),.8),(.24,j(1),1),(.58,_hale(1.0,.55),.20)),lambda:colle((0,_plainte('chien_triste',2.95,3.60,1.60),.45),(.42,j(4),1)),lambda:colle((0,_hale(.2,.70),.32),(.64,j(4),1),(.93,j(3),.8))][k](); return chez(y,part=.07)
def dog_growl(rng,k):
    """Énorme : un vrai chien qui gronde, à demi-vitesse, une poitrine dessous, et de quoi l'entendre aussi sur de petites enceintes. Il monte vers la morsure."""
    D=[2.45,2.45,2.6][k]; n=N(D); b=np.zeros(n)
    def nappe(l,v,xf=.10):
        o=np.zeros(n+N(3.)); p=j=0
        while p<n: c,a,z=l[j%len(l)]; s=rms(vitesse(hp(prend(c,a,z),45),v)); q=min(N(xf),len(s)//3); w=np.sin(np.linspace(0,np.pi/2,q)); s[:q]*=w; s[-q:]*=w[::-1]; m=min(len(s),len(o)-p); o[p:p+m]+=s[:m]; p+=len(s)-q; j+=1
        return o[:n]
    G=[('chien_gronde',2.95,3.75),('chien_gronde',6.35,7.05),('chien_gronde',5.05,5.75),('chien_gronde',8.64,9.10)]; G=G[k:]+G[:k]; F=[('grogne2',.09,.42),('grogne4',.05,.45),('grogne1',.05,.42)]; F=F[k:]+F[:k]
    x=nappe(G,.52)+.45*nappe(F,.62)+.45*lp(nappe(G[::-1],.36),1100)
    e=env([[(0,0),(.35,.5),(1.2,.7),(D-.18,1),(D,0)],[(0,0),(.12,.9),(.7,.55),(1.6,.9),(D,0)],[(0,0),(.5,.4),(1.5,.65),(2.35,1),(D,0)]][k],D)[:n]
    x*=e; r=_sm(np.abs(x),.004); r/=r.max(); bas=lp(x,140,2); m=np.abs(bas).max()+1e-9; h=np.tanh(bas/m*3.2+.3)-np.tanh(.3); t=T(n); poi=np.sin(2*np.pi*np.cumsum(47+3*np.sin(2*np.pi*.7*t))/SR)*(.35+.65*r**.5)*e
    x=rms(x)+rms(bp(h,110,420,1))*.35+rms(poi)*.42; x=fade(peak(x,2300,.9,3),.05,.1); return chez(np.r_[_pas_encore(x[N(.2):],.10),x],part=.08)
SONS={'dog_whine':(dog_whine,5,dict(cible=-21,fin=.2)),'dog_bark':(dog_bark,4,dict(cible=-17,fin=.12)),'dog_happy':(dog_happy,4,dict(cible=-20,fin=.12)),'dog_growl':(dog_growl,3,dict(cible=-16,fin=.15,plafond=-2))}
