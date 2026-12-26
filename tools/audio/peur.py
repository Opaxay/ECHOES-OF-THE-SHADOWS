"""LA PEUR : ce qu'on entend de celui qui nous cherche, quand tout le reste s'est étouffé. Son coeur et son souffle, jamais les nôtres.
Le coeur est celui du créateur (matin.py, retenu dans la vidéo de la poursuite), plus lent à retomber, avec les harmoniques qui le portent sur de petits haut-parleurs et un fond de bronze : la poitrine n'est pas la même."""
from effets import *
from matin import coeur
import subprocess

@son('coeur_bronze',4,cible=-15,plafond=-1.5,fin=.12)
def coeur_bronze(rng,k):
    x=coeur(rng,k); i=np.arange(0,len(x)-1,.94); x=np.interp(i,np.arange(len(x)),x); x=x/np.abs(x).max()
    y=x+.55*bp(np.tanh(9*bp(x,45,160)),110,520); b=bronze(rng,k,.35)[:len(y)]; b=np.pad(b,(0,len(y)-len(b))); y=y+.10*lp(b/np.abs(b).max(),700)
    return np.tanh(1.9*y/np.abs(y).max())                                    # serré : il doit rester devant sans être plus fort
@son('souffle_bronze',4,cible=-24,fin=.15)
def souffle_bronze(rng,k):
    # le même souffle que dans la vidéo, une quinte plus bas, qui résonne contre la paroi de sa cloche
    f=os.path.join(os.path.dirname(os.path.abspath(__file__)),f'../../public/audio/sfx/boy_breath_{k+1}.mp3'); x=np.frombuffer(subprocess.run(['ffmpeg','-v','error','-i',f,'-f','f32le','-ac','1','-ar',str(SR),'-'],capture_output=True,check=True).stdout,np.float32).astype(float)
    i=np.arange(0,len(x)-1,.70); x=lp(np.interp(i,np.arange(len(x)),x),1100); x=np.pad(x,(0,N(.25))); return lp(x+.5*sum(svf(x,q,9,'bp') for q in (196,311,466)),1200) # pas de souffle clair : quand la peur est là, plus rien ne brille
