"""LA MÈRE FREDONNE. La même gorge que `mother_voice` (personnages/voix.py), la bouche presque fermée : cinq notes de l'air du jeu, puis elle s'arrête.
  python3 fredon.py [dossier]     livre mother_hum dans public/audio/sfx (ou ailleurs, pour mesurer avant de livrer)
Prérequis et enregistrements : ceux de personnages/. Une vraie phrase retournée, choisie parce qu'elle ne s'interrompt jamais : on en garde les mouvements, à peine étirés.
Aucun souffle ajouté : sur une voix si basse, le moindre bruit de synthèse s'entendrait plus qu'elle."""
import os,sys; sys.path.insert(0,os.path.join(os.path.dirname(os.path.abspath(__file__)),'personnages'))
from base import *
from base import _gorge,_plein,_sm
from voix import MERE,_mere
# Dans un souvenir la musique tourne 4,5 % moins vite (music.ts, `bend`) : la voix est écrite à cette hauteur et à ce pas, fa majeur comme `echo_du_passe`.
PLI=.955; TEMPS=60/90/PLI
# (temps, durée en temps, note). La suite n'est jamais chantée ; la cinquième se défait toute seule
AIR=[(0,1,'F3'),(1,.5,'C4'),(1.5,1,'Bb3'),(2.5,.5,'G3'),(3,1.35,'A3')]
DEMI=dict(C=0,D=2,E=4,F=5,G=7,A=9,B=11)
def hz(n): return 440*2**((DEMI[n[0]]+('b' in n)*-1+12*(int(n[-1])+1)-69)/12)*PLI
def _creux(x,k):
    """les `k` meilleurs passages d'une syllabe à l'autre, à peu près où les notes changent"""
    e=_sm(np.abs(lp(x,1200)),.05); b=np.array([a for a,_,_ in AIR[1:]])/(AIR[-1][0]+AIR[-1][1])*len(x); return [int(c-N(.12)+np.argmin(e[int(c)-N(.12):int(c)+N(.12)])) for c in b[:k]]
def fredonne(x,rng,ferme=.72):
    f0,sp,ap=analyse(x,110,380); n=len(f0); fin=AIR[-1][0]+AIR[-1][1]; L=int(fin*TEMPS/.005)
    cs=[0]+[c/SR for c in _creux(x,4)]+[len(x)/SR]; cd=[a*TEMPS for a,_,_ in AIR]+[fin*TEMPS]; i=np.clip(np.interp(np.arange(L)*.005,cd,cs)/.005,0,n-1).astype(int); w=lambda a: np.array([gaussian_filter1d(c,2) for c in a.T]).T
    # bouche fermée : l'enveloppe se rapproche de celle de ses propres m et n, pris là où presque rien ne passe au-dessus de 600 Hz
    q=np.arange(sp.shape[1])*SR/2/(sp.shape[1]-1); bande=lambda a,b: sp[:,(q>=a)&(q<b)].sum(1); p=bande(80,5000); r=np.where((f0>0)&(p>np.percentile(p,30)),bande(600,3000)/bande(80,450),9.); m=np.argsort(r)[:max(8,n//14)]
    ls=np.log(sp+1e-16); nez=ls[m].mean(0); nez-=np.log(np.exp(nez).sum()); u=ls-np.log(sp.sum(1)+1e-16)[:,None]; niv=np.log(p+1e-16); niv=gaussian_filter1d(niv,5); niv=np.maximum(niv,np.percentile(niv,70)-1.6)*.55     # une voix qui fredonne ne retombe pas entre deux syllabes
    s=w(((1-ferme)*u+ferme*nez+niv[:,None])[i])
    # hauteur : tenue, le passage d'une note à l'autre glisse en un dixième de seconde ; un reste du tremblement de la vraie voix
    t=np.arange(L)*.005; c=np.log(hz(AIR[0][2]))+0*t
    for a,_,nom in AIR: c[t>=a*TEMPS]=np.log(hz(nom))
    lf=np.log(_plein(f0)); mic=(lf-gaussian_filter1d(lf,18))[i]; c=gaussian_filter1d(c,7)+.10*np.clip(mic,-.03,.03)+.003*gaussian_filter1d(rng.standard_normal(L),4)*3.8
    tenue=np.clip((t-3.35*TEMPS)/.4,0,1); c+=.0065*tenue*np.sin(2*np.pi*np.cumsum(4.9+.35*gaussian_filter1d(rng.standard_normal(L),30)*8)*.005)+.0025*gaussian_filter1d(rng.standard_normal(L),24)*8.5
    c-=.05*np.exp(-t/.06)                                     # la voix prend sa première note par-dessous
    # le grain de sa voix quand elle porte, le même du début à la fin : celui de ses consonnes ferait des bouffées de bruit entre les notes
    # Au-dessus de 1500 Hz une vraie voix bouche fermée n'a presque plus d'harmoniques nettes : les laisser donne le grésillement des voix de machine
    a=np.maximum(np.median(ap[(f0>0)&(p>np.percentile(p,60))],0),.93/(1+(1250/np.maximum(q,1))**4)); a=np.repeat(a[None],L,0)
    y=pw.synthesize(np.ascontiguousarray(np.exp(c)),np.ascontiguousarray(_gorge(np.exp(s),MERE['corps'])),np.ascontiguousarray(a),SR)
    return y*np.interp(T(len(y)),[0,.10,.9*TEMPS,1.6*TEMPS,3*TEMPS,3.6*TEMPS,fin*TEMPS-.02],[0,.85,.8,1,.88,.7,0])
def mother_hum(rng): return chez(echo_avant(rms(shelf(_mere(fredonne(retourne(5,5.95,8.35),rng)),1500,-5)),.30,.16),part=.06)
if __name__=='__main__':
    import livrer
    if sys.argv[1:]: livrer.SFX=os.path.abspath(sys.argv[1]); os.makedirs(livrer.SFX,exist_ok=True)
    livrer.livre(mother_hum(livrer.graine('mother_hum')),'mother_hum_1',3,cible=-22,fin=.25)
    if not sys.argv[1:]: livrer.manifeste()
