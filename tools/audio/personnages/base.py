"""OUTILS DES VOIX : enregistrements réels, vocodeur WORLD (pip install pyworld), traitement « à l'envers » choisi par le créateur.
Une phrase est retournée : ses mots disparaissent, ses attaques deviennent des aspirations. On lui rend ensuite une intonation humaine à l'endroit, et on la fait précéder de son propre écho."""
import os,sys,subprocess; sys.path.insert(0,os.path.join(os.path.dirname(os.path.abspath(__file__)),'..'))
from lib import *
from lib import _sm
import pyworld as pw
from scipy.ndimage import gaussian_filter1d,map_coordinates,uniform_filter
from sources import chemin
_lu={}
def prend(cle,a=0,z=None):
    if cle not in _lu: _lu[cle]=np.frombuffer(subprocess.run(['ffmpeg','-loglevel','error','-i',chemin(cle),'-f','f32le','-ac','1','-ar',str(SR),'-'],capture_output=True,check=True).stdout,np.float32).astype(float)
    chemin(cle); return _lu[cle][N(a):N(z) if z else None].copy()
def cale(x,L): return np.pad(x,(0,max(0,L-len(x))))[:L]
def rms(x,g=.1):
    """niveau de ce qui sonne, silences non comptés"""
    a=np.abs(x); m=a>a.max()*.03; return x/np.sqrt((x[m]**2).mean()+1e-15)*g
def debruite(x,nz=8,fort=1.6,fond=.06):
    f,t,S=sg.stft(x,SR,nperseg=2048,noverlap=1536); M=np.abs(S); n=np.percentile(M,nz,axis=1)[:,None]*1.6; G=uniform_filter(np.clip(1-fort*(n/np.maximum(M,1e-12))**2,fond,1),(3,5)); return cale(sg.istft(S*G,SR,nperseg=2048,noverlap=1536)[1],len(x))
def vitesse(x,r):
    """lecture à vitesse variable : hauteur et corps ensemble, le grain réel reste intact"""
    r=np.full(int(len(x)/r),float(r)) if np.isscalar(r) else np.asarray(r,float); p=np.cumsum(r); p=p[p<len(x)-2]; return map_coordinates(x,[p],order=3)

# ── vocodeur ──
def _plein(f):
    k=np.nonzero(f>0)[0]; return np.interp(np.arange(len(f)),k,f[k]) if len(k) else np.full(len(f),150.)
def analyse(x,lo,hi): x=np.ascontiguousarray(x,float); f,t=pw.harvest(x,SR,f0_floor=lo,f0_ceil=hi); return f,pw.cheaptrick(x,f,t,SR,f0_floor=71),pw.d4c(x,f,t,SR)
def _gorge(sp,k):
    """allonge (k<1) ou raccourcit (k>1) la gorge : déplace les formants"""
    n=sp.shape[1]; q=np.minimum(np.arange(n)/k,n-1); i=q.astype(int); j=np.minimum(i+1,n-1); w=q-i; return np.exp((1-w)*np.log(sp[:,i]+1e-16)+w*np.log(sp[:,j]+1e-16))
def intonation(x,hauteur,temps=None,corps=1.,souffle=1.,micro=1.,rng=None,lo=90,hi=420,tenu=False,brise=0.,tremble=(0,6)):
    """rejoue une vraie voix sur une autre intonation. hauteur [(t sortie, Hz)], temps [(t source, t sortie)] ; rend la voix et sa hauteur, une valeur toutes les 5 ms"""
    f0,sp,ap=analyse(x,lo,hi); n=len(f0); dur=len(x)/SR; tm=np.array(temps or [(0,0),(dur,dur)],float); L=int(tm[-1,1]/.005); src=np.clip(np.interp(np.arange(L)*.005,tm[:,1],tm[:,0])/.005,0,n-1.001); i=src.astype(int); w=(src-i)[:,None]
    sp=np.exp((1-w)*np.log(sp[i]+1e-16)+w*np.log(sp[i+1]+1e-16)); ap=(1-w)*ap[i]+w*ap[i+1]; v=f0[i]>0; lf=np.log(_plein(f0)); mic=(lf-gaussian_filter1d(lf,18))[i]
    c=np.array(hauteur,float); f=np.exp(gaussian_filter1d(np.interp(np.arange(L)*.005,c[:,0],np.log(c[:,1])),6)+micro*np.clip(mic,-.06,.06))
    if tenu: v=np.ones(L,bool); ap=np.repeat(np.clip(.12+.88*(np.arange(ap.shape[1])*SR/2/(ap.shape[1]-1)/3200)**.8,0,1)[None],L,0)
    rng=rng or np.random.default_rng(0); f=f*(1+.036*gaussian_filter1d(rng.standard_normal(L),3)*.55)*(1+tremble[0]*np.sin(2*np.pi*tremble[1]*np.arange(L)*.005+rng.uniform(0,6)+gaussian_filter1d(rng.standard_normal(L),20)*4))
    ap=1-(1-ap)/max(1,souffle)
    if brise: b=np.clip((gaussian_filter1d(rng.standard_normal(L),9)*5.3-1.1)*2,0,1)*brise; ap=ap+b[:,None]     # la voix lâche : le souffle remplace la note
    return pw.synthesize(np.ascontiguousarray(np.where(v,f,0.)),np.ascontiguousarray(_gorge(sp,corps)),np.ascontiguousarray(np.clip(ap,1e-4,1)),SR),np.where(v,f,0.)
def rauque(y,f,rng,gigue=.0004,sub=.35,shim=.25):
    """gorge abîmée : gigue, scintillement, et une vibration sur deux plus faible"""
    n=len(y); fi=np.interp(np.arange(n)/SR,np.arange(len(f))*.005,_plein(f)); ph=np.cumsum(fi)/SR; k=n//441+2; g=np.interp(np.arange(n),np.arange(k)*441,np.clip(.5+gaussian_filter1d(rng.standard_normal(k),12)*3.2,0,1))
    return vdelay(y,.004+gigue*lp(rng.standard_normal(n),45)*9)*(1-sub*g*(.5+.5*np.cos(np.pi*ph)))*(1+shim*np.clip(lp(rng.standard_normal(n),38)*16,-1,1)*.6)
def bouche(car,voix,sig=60,force=.8):
    """imprime la bouche de `voix` sur une matière (souffle, eau, verre)"""
    n=min(len(car),len(voix)); sp=analyse(voix[:n],71,500)[1]; f,t,S=sg.stft(car[:n],SR,nperseg=2048,noverlap=1792); E=gaussian_filter1d(gaussian_filter1d(np.abs(S),sig,axis=0),3,axis=1); H=np.sqrt(sp[np.clip(t/.005,0,len(sp)-1).astype(int)].T); return cale(sg.istft(S/(E+.02*E.max())**.9*(H/H.max())**force,SR,nperseg=2048,noverlap=1792)[1],n)

# ── à l'envers ──
def retourne(i,a,z): return fade(hp(prend(f'lj{i}')[::-1][N(a):N(z)],70),.02,.02)
def dit(i,a,z,hauteur,duree,rng,corps=1.,souffle=1.35,aspire=.55,**k):
    """un fragment de phrase retourné, redit sur `hauteur` en `duree` secondes, chaque attaque aspirant l'air"""
    x=retourne(i,a,z); y,f=intonation(x,hauteur,[(0,0),(len(x)/SR,duree)],corps,souffle,rng=rng,micro=.7,**k); y=rms(shelf(y,6500,-3)); return rms(y+aspiration(y,rng)*aspire),f
def aspiration(y,rng):
    e=_sm(np.abs(y),.04); d=np.clip(np.gradient(e),0,None); d=_sm(d/(d.max()+1e-12),.05); return rms(bouche(noise(len(y)/SR+.01,rng)[:len(y)],y))*np.clip(d*2.2,0,1)
def echo_avant(y,avance,force=.34,lieu='salle',clair=4200):
    """la réverbération de la phrase, retournée : on l'entend venir avant qu'elle soit dite. Rend `avance` s d'amorce puis la phrase."""
    a=N(avance); z=np.r_[np.zeros(a),y]; r=sg.oaconvolve(z[::-1],ir(lieu).mean(1))[:len(z)][::-1]; r=lp(r,clair); k=min(a,N(.4)) or 1; r[:k]*=np.linspace(0,1,k)**1.3; r=r/np.sqrt((r**2).mean()+1e-15)*.1*np.sqrt((y**2).mean())/.1; return z+r*force
def chez(x,lieu='salle',part=.07,clair=4500):
    """un soupçon de lieu : le moteur ajoute la vraie réverbération"""
    return rev(st(x),lieu,part,1,wlp=clair).mean(1)*np.sqrt(2)
def colle(*morceaux):
    """[(t, son, gain)] vers une bande mono"""
    b=np.zeros(max(N(t)+len(x) for t,x,_ in morceaux)); 
    for t,x,g in morceaux: b[N(t):N(t)+len(x)]+=x*g
    return b
def inspire(rng,d,cle='souffle_f2',a=.25,z=.62,saccades=0,clair=7000):
    """une vraie expiration retournée : elle se tend et se coupe net. saccades : hoquets par seconde"""
    x=debruite(hp(prend(cle,a,z),220),8)[::-1]; x=vitesse(x,len(x)/N(d)*1.0001); t=T(len(x)); e=(t/t[-1])**1.2*np.clip((t[-1]-t)/.018,0,1)
    if saccades: e=e*(.35+.65*np.clip(np.sin(2*np.pi*saccades*t*(1+.12*np.sin(5*t)))*2.2+.4,0,1))
    return rms(lp(x*e,clair))
