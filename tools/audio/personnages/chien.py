"""LE CHIEN. De vrais chiens, à peine passés à l'envers : on doit le reconnaître tout de suite, et s'y attacher."""
from base import *
from lib import _sm
def _plainte(a,z,v,amorce=.24,dos=False,lo=300):
    x=debruite(hp(prend('chien_triste',a,z),lo,3),25,2.2,.02); x=fade(x[::-1].copy() if dos else x,.03,.07); return rms(vitesse(x,v))
def _nez(y,rng,g=.05):
    """l'air qui passe par la truffe, avec la plainte"""
    e=_sm(np.abs(y),.03); return y+rms(bp(noise(len(y)/SR+.01,rng)[:len(y)],1100,3800,1)*e)*g*10*.1
def dog_whine(rng,k):
    """0 longue plainte  1 deux plaintes, la seconde remonte  2 petite, interrogative  3 retournée : elle monte vers toi  4 toute petite, seul dans le noir"""
    if k==0: y=_plainte(.90,1.72,.74)
    elif k==1: y=colle((0,_plainte(1.02,1.50,.82),.7),(.66,_plainte(1.74,2.52,.80),1))
    elif k==2: y=_plainte(1.78,2.40,.92)
    elif k==3: y=_plainte(.90,1.60,.78,dos=True)
    else: y=colle((0,_plainte(1.10,1.62,.70),.8),(.92,_plainte(1.95,2.45,.72),.45))
    y=y*(1+.10*np.sin(2*np.pi*6.5*T(len(y))+rng.uniform(0,6))); return chez(echo_avant(_nez(fade(y,.02,.1),rng,.14),.26,.32,clair=5000),part=.07)
ABOIS=[(.28,.62),(.74,1.08),(1.80,2.16),(2.88,3.20),(3.58,3.90),(4.34,4.66)]
def _ouaf(j,v,rng,coffre=.35):
    a,z=ABOIS[j]; x=debruite(hp(prend('aboie',a,z),160,2),10); x=vitesse(x,v); i=max(0,int(np.argmax(np.abs(x)>np.abs(x).max()*.10))-N(.006)); x=fade(rms(x[i:]),.002,.06); n=len(x); e=_sm(np.abs(x),.015); e/=e.max()
    t=T(n); c=np.sin(2*np.pi*np.cumsum(118+70*np.exp(-t/.05))/SR)*e**1.3; c=rms(np.tanh(2*c))*coffre; am=fade(lp(x[:N(.10)][::-1],3200),.05,.003); am*=np.linspace(0,1,len(am))**2*.18      # la cage du chien, et l'écho qui le précède d'un dixième de seconde
    return np.r_[am,x+c+.22*x[::-1]*e]
def dog_bark(rng,k):
    y=[lambda:_ouaf(2,.86,rng),lambda:_ouaf(5,.83,rng,.45),lambda:colle((0,_ouaf(1,.88,rng),.85),(.34,_ouaf(2,.85,rng),1)),lambda:colle((0,_ouaf(3,.86,rng),1),(.42,_ouaf(4,.88,rng),.8))][k](); return chez(y,part=.10)
def _hale(rng,n,per=.155,v=1.35):
    """haleter : l'air entre et sort, vite, la langue dehors"""
    b=np.zeros(N(n*per+.12)); 
    for j in range(n):
        s=vitesse(debruite(hp(prend('souffle_f2',*[(.25,.62),(.95,1.35)][j%2]),500),8),v*rng.uniform(1.25,1.5)); s=s[:N(per*.80)]*np.hanning(N(per*.80))[:len(s[:N(per*.80)])]**.7; s=peak(rms(s[::-1] if j%2 else s),[1500,2300][j%2],1.2,7); t=N(j*per+rng.uniform(0,.012)); b[t:t+len(s)]+=s*[1,.7][j%2]*(1-.35*j/n)
    return b
def dog_happy(rng,k):
    """0 un jappement  1 deux jappements  2 petite plainte joyeuse qui finit en jappement  3 il halète et jappe"""
    jap=lambda j,v:_ouaf(j,v,rng,.16)
    if k==0: y=colle((0,jap(1,1.12),1),(.30,_hale(rng,3),.26))
    elif k==1: y=colle((0,jap(0,1.10),.8),(.25,jap(1,1.18),1),(.56,_hale(rng,2),.22))
    elif k==2: y=colle((0,_plainte(1.86,2.16,1.12),.45),(.30,jap(4,1.14),1))
    else: y=colle((0,_hale(rng,4),.42),(.62,jap(2,1.15),1))
    return chez(y,part=.08)
def dog_growl(rng,k):
    """Énorme : de vrais grognements ralentis, une poitrine dessous, et de quoi l'entendre aussi sur de petites enceintes."""
    D=[2.45,2.45,2.6][k]; n=N(D); b=np.zeros(n+N(.4))
    def nappe(cles,v,xf=.09):
        o=np.zeros(n+N(1.)); p=0; j=0
        while p<n:
            c,a,z=cles[j%len(cles)]; s=vitesse(hp(prend(c,a,z),45),v*rng.uniform(.95,1.05)); s=rms(s[::-1] if j%2 else s); q=N(xf); w=np.sin(np.linspace(0,np.pi/2,q)); s[:q]*=w; s[-q:]*=w[::-1]; m=min(len(s),len(o)-p); o[p:p+m]+=s[:m]; p+=len(s)-q; j+=1
        return o[:n]
    G=[('grogne1',.05,.42),('grogne2',.09,.42),('grogne3',.04,.48),('grogne4',.05,.45)]; G=G[k:]+G[:k]
    x=nappe(G,.50)+.65*nappe(G[::-1],.74)+.55*lp(nappe(G[1:],.30),900); e=[env([(0,0),(.35,.55),(1.2,.75),(D-.18,1),(D,0)],D),env([(0,0),(.12,.9),(.7,.6),(1.6,.95),(D,0)],D),env([(0,0),(.5,.45),(1.5,.7),(2.3,1),(D,0)],D)][k][:n]
    bat=26+7*np.cumsum(rnd(D,3,rng)[:n])/SR+[0,3,-3][k]; ph=np.cumsum(bat)/SR; pou=np.clip(np.sin(2*np.pi*ph)*1.3+.35,0,1.2)      # la gorge qui roule
    x=x*(.45+.75*pou)*e; bas=lp(x,120,2); m=np.abs(bas).max()+1e-9; h=np.tanh(bas/m*3.4+.35)-np.tanh(.35); x=rms(x)+rms(bp(h,110,420,1))*.55
    t=T(n); poi=np.sin(2*np.pi*np.cumsum(46+3*np.sin(2*np.pi*.7*t))/SR)*(.5+.5*pou)*e; x=x+rms(poi)*.55; am=N(.22); y=np.r_[np.zeros(am),x]; r=lp(x[:N(.5)][::-1],1400); y[:len(r)]+=r[:len(y)]*np.linspace(0,1,len(r))**2*np.where(np.arange(len(r))<am,1,0)*.22
    return chez(fade(peak(y,2300,.9,3),.05,.1),part=.09)
SONS={'dog_whine':(dog_whine,5,dict(cible=-21,fin=.2)),'dog_bark':(dog_bark,4,dict(cible=-17,fin=.12)),'dog_happy':(dog_happy,4,dict(cible=-20,fin=.12)),'dog_growl':(dog_growl,3,dict(cible=-16,fin=.15,plafond=-2))}
