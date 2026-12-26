"""L'ENFANT PLEURE TOUT BAS. La même petite gorge que `child_laugh` et `child_cough` (personnages/voix.py) ; il se retient, on n'entend que ce qui échappe : des hoquets avalés, puis l'air qui sort en tremblant.
  python3 sanglot.py [dossier]     livre child_sob dans public/audio/sfx (ou ailleurs, pour mesurer avant de livrer)
Prérequis et enregistrements : ceux de personnages/. De vraies larmes, trop jeunes, ralenties jusqu'à son âge. Jamais un cri : rien ne dépasse la moitié de sa voix."""
import os,sys; sys.path.insert(0,os.path.join(os.path.dirname(os.path.abspath(__file__)),'personnages'))
from base import *
from voix import _halete

def hoquet(rng,force=1.):
    """l'air entre par à-coups dans une gorge serrée, et s'arrête net"""
    d=rng.uniform(.17,.23); x=_halete('souffle_f2',.05,.05+d,rng.uniform(1.12,1.28)); t=T(len(x)); n=rng.integers(2,4); m=np.clip(.35+.65*np.sin(np.pi*n*np.clip(t/t[-1],0,1))**2,0,1); x=lp(x*m,4200); x[-N(.012):]*=np.linspace(1,0,N(.012))
    v=vitesse(hp(prend('larmes4',1.62,1.92),150),.80)[::-1].copy(); v=rms(fade(lp(v[:N(.13)],2200),.03,.02)); y=np.r_[x,np.zeros(N(.02))]*.55; i=max(0,len(x)-len(v)); y[i:i+len(v)]+=v[:len(y)-i]*.22*rng.uniform(.6,1.1); return y*force
def filet(rng,d,h,a,z,souffle=2.4,brise=.5):
    """ce qui reste de voix dans le souffle : elle descend, tremble, lâche"""
    x=vitesse(hp(prend('larmes4',a,z),150),.78); y,_=intonation(x,h,[(0,0),(len(x)/SR,d)],1.,souffle,rng=rng,micro=.6,lo=150,hi=700,brise=brise,tremble=(.022,6.6)); return rms(fade(lp(shelf(y,2600,-4),4200),.05,.16))
def tremblant(rng,d,v=1.12):
    """la longue expiration : le ventre la secoue, de moins en moins vite"""
    x=_halete('halete1',.80,.80+d*v,v); x=x[:N(d)]; t=T(len(x)); s=.5+.5*np.sin(2*np.pi*np.cumsum(np.interp(t,[0,d],[8.2,5.2])*(1+.12*rnd(len(x)/SR,3,rng)[:len(x)]))/SR); return lp(x,5200)*(1-.62*s**1.5)*np.interp(t,[0,.10,.4*d,d],[0,1,.62,0])
def child_sob(rng,k):
    """0 deux hoquets, une plainte bouche fermée  1 un hoquet, puis tout l'air sort en tremblant  2 trois hoquets de plus en plus serrés, et il se retient"""
    if k==0: p=filet(rng,.52,[(0,300),(.14,345),(.52,268)],3.12,3.74,1.7,.25); y=colle((0,hoquet(rng),1),(.40,hoquet(rng,.8),1),(.74,peak(lp(p,1500),330,1,4),.60),(.80,tremblant(rng,.55),.26))
    elif k==1: e=np.interp; p=filet(rng,1.35,[(0,335),(.25,322),(.7,285),(1.35,236)],3.10,3.92,1.3,.15); p*=e(T(len(p)),[0,.2,.8,1.4],[.5,1,.6,.2]); y=colle((0,hoquet(rng,1.05),1),(.44,tremblant(rng,1.75),.44),(.50,p,.80))
    else: p=filet(rng,.40,[(0,318),(.12,350),(.40,300)],3.10,3.55,2.2,.35); y=colle((0,hoquet(rng),1),(.33,hoquet(rng,.85),1),(.57,hoquet(rng,.70),1),(.86,peak(lp(p,1300),340,1,4),.46),(1.02,tremblant(rng,.80),.40))
    return chez(echo_avant(rms(shelf(y,6500,-4)),.14,.14),'puits',part=.06)
if __name__=='__main__':
    import livrer
    if sys.argv[1:]: livrer.SFX=os.path.abspath(sys.argv[1]); os.makedirs(livrer.SFX,exist_ok=True)
    for k in range(3): livrer.livre(child_sob(livrer.graine(f'child_sob_{k+1}'),k),f'child_sob_{k+1}',3,cible=[-23,-23,-24][k],plafond=-7,fin=.25)
    if not sys.argv[1:]: livrer.manifeste()
