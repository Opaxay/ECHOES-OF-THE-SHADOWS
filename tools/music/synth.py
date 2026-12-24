import numpy as np, pickle, scipy.signal as ss
from sf2 import SF2
SR=44100; M='/tmp/claude-0/s/199910938364/scratchpad/audio/music/'
def drop(f=1300,a=1.,rng=None,big=False):
    rng=rng or np.random.default_rng(0); n=int(.35*SR); t=np.arange(n)/SR; k=rng.uniform(1.5,4.5); d=rng.uniform(.018,.05)*(2 if big else 1)
    fi=f*(1+k*np.clip(t,0,.09)); x=np.sin(2*np.pi*np.cumsum(fi)/SR)*np.exp(-t/d)*np.clip(t/.0015,0,1)
    x+=.25*np.sin(2*np.pi*np.cumsum(fi*1.51)/SR)*np.exp(-t/(d*.5))*np.clip(t/.001,0,1); n0=ss.lfilter(*ss.butter(2,[2500,7000],'bp',fs=SR),rng.standard_normal(n))*np.exp(-t/.004)*.12
    return a*(x+n0)
def heart(a=1.,f0=74,f1=43.65,dec=.42,drive=1.):
    n=int(2.2*SR); t=np.arange(n)/SR; f=f1+(f0-f1)*np.exp(-t/.06); x=np.sin(2*np.pi*np.cumsum(f)/SR)*np.exp(-t/dec)*np.clip(t/.003,0,1)
    x+=.18*np.sin(4*np.pi*np.cumsum(f)/SR)*np.exp(-t/(dec*.35)); x+=.10*np.sin(2*np.pi*np.cumsum(f)/SR*3)*np.exp(-t/(dec*.2)); return a*np.tanh(1.3*drive*x)*np.clip((2.2-t)/.2,0,1)
def mbox(f,a=1.,rng=None):
    """lamelle de boîte à musique (poutre encastrée-libre: 1 / 6.27 / 17.5) + pincement + résonance de caisse"""
    rng=rng or np.random.default_rng(0); n=int(3.2*SR); t=np.arange(n)/SR; d=1.5*(523/f)**.55
    x=np.zeros(n)
    for r,g,dd in((1,1,1),(2.002,.10,.55),(3.01,.05,.4),(6.267,.30,.16),(17.55,.10,.05)):
        if f*r<17000: x+=g*np.sin(2*np.pi*f*r*(1+rng.normal(0,.0006))*t+rng.uniform(0,6))*np.exp(-t/(d*dd))
    x*=np.clip(t/.0012,0,1); 
    c=ss.lfilter(*ss.butter(2,[1800,6500],'bp',fs=SR),rng.standard_normal(n))*np.exp(-t/.0035)*.5
    return a*(x+c)*np.clip((3.2-t)/.3,0,1)
def tick(f=2300,rng=None):
    rng=rng or np.random.default_rng(1); n=int(.09*SR); t=np.arange(n)/SR; return (np.sin(2*np.pi*f*t)*np.exp(-t/.006)+.6*rng.standard_normal(n)*np.exp(-t/.002))
def wind(T,lo=180,hi=900,seed=5,rate=.09):
    rng=np.random.default_rng(seed); n=int(T*SR); out=[]
    for c in range(2):
        w=rng.standard_normal(n); a=ss.sosfilt(ss.butter(2,[lo,hi],'bp',fs=SR,output='sos'),w); k=int(T*rate*6)+4; e=np.interp(np.arange(n)/SR,np.linspace(0,T,k),rng.uniform(.25,1,k)); out.append(a*e)
    return np.stack(out,1)
def souffle_boucle(T,*a,x=3.,**k):
    """souffle avec entrée et sortie en fondu à puissance constante : se replie sans couture sur une boucle de T secondes"""
    y=souffle(T+x,*a,**k); n=int(x*SR); w=np.sin(np.linspace(0,np.pi/2,n))[:,None].astype('f4'); y[:n]*=w; y[-n:]*=w[::-1]; return y
def souffle(T,band_db=-49.,seed=9,f1=1800,f2=5000,hp=900,corr=.25):
    """souffle de bande stéréo ; band_db = niveau efficace visé dans 4-8 kHz"""
    n=int(T*SR); r=np.random.default_rng(seed); x=np.stack([r.standard_normal(n),r.standard_normal(n)],1); x=(1-corr)*x+corr*x[:,::-1]
    for b,a in(ss.butter(1,f1,fs=SR),ss.butter(1,f2,fs=SR),ss.butter(1,hp,'hp',fs=SR)): x=ss.lfilter(b,a,x,axis=0)
    y=ss.sosfilt(ss.butter(4,[4000,8000],'bp',fs=SR,output='sos'),x[:SR*4],axis=0); return (x*10**(band_db/20)/np.sqrt((y**2).mean())).astype('f4')
def build_choir():
    S=SF2(M+'dl/fluid/usr/share/sounds/sf2/FluidR3_GM.sf2')
    for num,nm in((52,'choir'),(53,'ooh')):
        R=[]; seen=set(); P=S.preset(num=num); by={}
        for z in P:
            if z['name'] in seen: continue
            seen.add(z['name']); by.setdefault(z['root'],{})[z['pan']>0]=(S.smp(z['h']),z['sr'],z['cents'])
        for root,q in by.items():
            if len(q)<2: continue
            (l,sr,c),(r,_,_)=q[False],q[True]; m=min(len(l),len(r)); y=np.stack([l[:m],r[:m]],1); g=np.gcd(44100,sr); y=ss.resample_poly(y,44100//g,sr//g,axis=0).astype('f4')
            s=y[int(.4*SR):].mean(1); y*=.1/np.sqrt((s**2).mean()); nn=min(len(y),800); y[-nn:]*=np.linspace(1,0,nn,dtype='f4')[:,None]
            R.append(dict(root=float(root)-c/100,nom=root,l=0,lay=.5,data=np.ascontiguousarray(y),name=f'{nm}{root}',lev=0,conf=1))
        pickle.dump(dict(name=nm,kind='sus',regions=R,nl=1),open(M+f'cache/{nm}.pkl','wb'),4); print(nm,[(r['root'],round(len(r['data'])/SR,1)) for r in R])
if __name__=='__main__': build_choir()
