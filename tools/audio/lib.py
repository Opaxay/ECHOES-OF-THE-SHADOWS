"""Boite a outils de synthese : bruits, filtres, modal, voix, cordes, reverbes, mastering."""
import numpy as np, os, tempfile
from numba import njit
from scipy import signal as sg
from scipy.io import wavfile
SR=44100
# les rendus intermédiaires (wav 24 bits, images d'analyse) restent hors du dépôt
ROOT=os.environ.get('ECHOES_SON',os.path.join(tempfile.gettempdir(),'echoes-son'))
for _d in ('wav','png'): os.makedirs(os.path.join(ROOT,_d),exist_ok=True)
def N(t): return int(round(t*SR))
def T(n): return np.arange(n)/SR
def db(g): return 10**(g/20)

# ---------- enveloppes / modulateurs
def env(pts,dur,shape='cos'):
    """pts [(t,v)...] ; interpolation cosinus, lineaire ou exponentielle (v>0)"""
    t=T(N(dur)); p=np.array(pts,float); tt,v=p[:,0],p[:,1]
    i=np.clip(np.searchsorted(tt,t,side='right')-1,0,len(tt)-2)
    u=np.clip((t-tt[i])/np.maximum(tt[i+1]-tt[i],1e-9),0,1)
    if shape=='cos': u=(1-np.cos(np.pi*u))/2
    if shape=='exp':
        lv=np.log(np.maximum(v,1e-5)); return np.exp(lv[i]+(lv[i+1]-lv[i])*u)
    return v[i]+(v[i+1]-v[i])*u
def rnd(dur,rate,rng,lo=-1,hi=1):
    """modulateur aleatoire lisse a `rate` Hz"""
    from scipy.interpolate import PchipInterpolator
    k=int(dur*rate)+4; x=np.arange(k)/rate
    x=x+rng.uniform(-.3,.3,k)/rate; x[0]=0; x=np.sort(x); x+=np.arange(k)*1e-6
    return PchipInterpolator(x,rng.uniform(lo,hi,k),extrapolate=True)(np.minimum(T(N(dur)),x[-1]))
def fade(x,i=.004,o=.02):
    x=np.array(x,float); a,b=N(i),N(o); s=(slice(None),)+(None,)*(x.ndim-1)
    if a: x[:a]*=((1-np.cos(np.pi*np.arange(a)/a))/2)[s]
    if b: x[-b:]*=((1+np.cos(np.pi*np.arange(1,b+1)/b))/2)[s]
    return x

# ---------- bruits & filtres
def noise(dur,rng,slope=0.,lo=20,ch=1):
    """bruit colore, pente en dB/oct"""
    n=N(dur); m=sg.next_fast_len(n+2048) if hasattr(sg,'next_fast_len') else n+2048
    f=np.fft.rfftfreq(m,1/SR); g=(np.maximum(f,lo)/1000)**(slope/6.0206); g*=(f/lo)**2/(1+(f/lo)**2)
    o=[]
    for _ in range(ch):
        x=np.fft.irfft(np.fft.rfft(rng.standard_normal(m))*g,m)[:n]; o.append(x/np.std(x))
    return o[0] if ch==1 else np.stack(o,1)
def lp(x,f,o=2): return sg.sosfilt(sg.butter(o,min(f,SR*.49),'low',fs=SR,output='sos'),x,axis=0)
def hp(x,f,o=2): return sg.sosfilt(sg.butter(o,f,'high',fs=SR,output='sos'),x,axis=0)
def bp(x,a,b,o=2): return sg.sosfilt(sg.butter(o,[a,min(b,SR*.49)],'band',fs=SR,output='sos'),x,axis=0)
def peak(x,f,q,g):
    A=10**(g/40); w=2*np.pi*f/SR; al=np.sin(w)/(2*q); c=np.cos(w)
    b=np.array([1+al*A,-2*c,1-al*A]); a=np.array([1+al/A,-2*c,1-al/A]); return sg.lfilter(b/a[0],a/a[0],x,axis=0)
def shelf(x,f,g):
    A=10**(g/40); w=2*np.pi*f/SR; al=np.sin(w)/2*np.sqrt(2); c=np.cos(w); s=2*np.sqrt(A)*al
    b=A*np.array([(A+1)+(A-1)*c+s,-2*((A-1)+(A+1)*c),(A+1)+(A-1)*c-s]); a=np.array([(A+1)-(A-1)*c+s,2*((A-1)-(A+1)*c),(A+1)-(A-1)*c-s])
    return sg.lfilter(b/a[0],a/a[0],x,axis=0)
@njit(cache=True)
def _svf(x,fc,q,mode):
    n=len(x); y=np.empty(n); a=b=0.
    for i in range(n):
        g=np.tan(np.pi*min(max(fc[i],10.),20000.)/44100.); k=1./q[i]
        a1=1./(1.+g*(g+k)); a2=g*a1; a3=g*a2
        v3=x[i]-b; v1=a1*a+a2*v3; v2=b+a2*a+a3*v3; a=2*v1-a; b=2*v2-b
        y[i]=v2 if mode==0 else (k*v1 if mode==1 else x[i]-k*v1-v2)
    return y
def svf(x,fc,q=.707,mode='lp'):
    m={'lp':0,'bp':1,'hp':2}[mode]; x=np.asarray(x,float)
    if x.ndim==2: return np.stack([svf(x[:,c],fc,q,mode) for c in range(x.shape[1])],1)
    n=len(x); return _svf(x,np.broadcast_to(np.asarray(fc,float),n).copy(),np.broadcast_to(np.asarray(q,float),n).copy(),m)

# ---------- stereo / placement
def st(x): return x if x.ndim==2 else np.stack([x,x],1)*np.sqrt(.5)
def pan(x,p):
    """p -1..1 scalaire ou courbe, avec petit retard interaural si scalaire"""
    p=np.asarray(p,float); a=(p+1)*np.pi/4
    if p.ndim==0:
        d=int(round(abs(p)*.0005*SR)); L,R=np.cos(a)*x,np.sin(a)*x
        if d: 
            if p>0: L=np.concatenate([np.zeros(d),L[:-d]])
            else: R=np.concatenate([np.zeros(d),R[:-d]])
        return np.stack([L,R],1)
    p2=np.broadcast_to(a,len(x)); return np.stack([np.cos(p2)*x,np.sin(p2)*x],1)
def buf(dur): return np.zeros((N(dur),2))
def put(b,x,t,g=1.):
    x=st(np.asarray(x)); i=N(t); 
    if i<0: x=x[-i:]; i=0
    n=min(len(x),len(b)-i)
    if n>0: b[i:i+n]+=g*x[:n]
    return b
def vdelay(x,d):
    """lecture a retard variable (s), interpolation cubique"""
    from scipy.ndimage import map_coordinates
    pos=np.arange(len(x))-np.broadcast_to(d,len(x))*SR
    return map_coordinates(x,[pos],order=3,mode='constant')

# ---------- modal
@njit(cache=True,fastmath=True)
def _modal(f,a,t60,ph,pl,pr,n):
    y=np.zeros((n,2))
    for k in range(len(f)):
        w=2*np.pi*f[k]/44100.; r=np.exp(-6.9078/(t60[k]*44100.)); cr=r*np.cos(w); ci=r*np.sin(w)
        re=a[k]*np.cos(ph[k]); im=a[k]*np.sin(ph[k])
        for i in range(n):
            y[i,0]+=pl[k]*im; y[i,1]+=pr[k]*im
            re,im=re*cr-im*ci,re*ci+im*cr
            if i%4096==0 and re*re+im*im<1e-16: break
    return y
def strike(f,a,t60,dur,rng,split=1.,contact=.001,width=.6,imb=.35,ph0=True):
    """corps frappe : chaque mode = doublet (battement), force de contact demi-sinus"""
    f=np.asarray(f,float); a=np.asarray(a,float); t60=np.asarray(t60,float); k=len(f)
    sp=split*rng.uniform(.35,1.,k)*np.sqrt(f/f.min())**.5; th=np.pi/4+rng.uniform(-imb,imb,k)
    F=np.r_[f-sp/2,f+sp/2]; A=np.r_[a*np.cos(th),a*np.sin(th)]; TT=np.r_[t60*rng.uniform(.9,1,k),t60*rng.uniform(1,1.12,k)]
    keep=F<19000; p=rng.uniform(-width,width,2*k); p[k:]=-p[:k]*rng.uniform(.5,1,k); ang=(p+1)*np.pi/4
    ph=np.zeros(2*k) if ph0 else rng.uniform(0,2*np.pi,2*k)
    y=_modal(F[keep],A[keep],TT[keep],ph[keep],np.cos(ang)[keep],np.sin(ang)[keep],N(dur))
    m=max(2,N(contact)); h=np.sin(np.pi*(np.arange(m)+.5)/m); h/=h.sum()
    return sg.oaconvolve(y,h[:,None],axes=0)[:N(dur)]
@njit(cache=True,fastmath=True)
def _osc(F,A,ph):
    n,k=F.shape; y=np.zeros(n)
    for j in range(k):
        p=ph[j]
        for i in range(n):
            p+=F[i,j]/44100.; 
            if p>1.: p-=1.
            y[i]+=A[i,j]*np.sin(2*np.pi*p)
    return y
def oscs(F,A,rng): return _osc(np.ascontiguousarray(F),np.ascontiguousarray(A),rng.uniform(0,1,F.shape[1]))
def resbank(x,f,t60,a):
    """banc de resonateurs excites par x (cordes sympathiques, metal frotte)"""
    y=np.zeros_like(x)
    for fk,tk,ak in zip(f,t60,a):
        r=np.exp(-6.9078/(tk*SR)); w=2*np.pi*fk/SR
        y+=ak*sg.lfilter([(1-r)*2*np.sin(w)],[1,-2*r*np.cos(w),r*r],x,axis=0)*8
    return y

# ---------- petits evenements
def grains(dur,rate,rng,fn,amp=lambda r:r.pareto(2.2)*.25):
    """nuage de Poisson ; rate = courbe ou scalaire (evts/s) ; fn(rng)->mono/stereo"""
    b=buf(dur); r=np.broadcast_to(rate,N(dur)); hits=np.nonzero(rng.random(N(dur))<r/SR)[0]
    for h in hits: put(b,pan(fn(rng),rng.uniform(-.7,.7)),h/SR,min(amp(rng),2.))
    return fade(b,0,.012)
def tick(rng,f=(900,4500),t=(.006,.03),nm=3):
    d=t[1]*2.5; f0=np.exp(rng.uniform(np.log(f[0]),np.log(f[1]))); fr=f0*np.r_[1,rng.uniform(1.3,3.4,nm-1)]
    x=_modal(fr,rng.uniform(.3,1,nm),rng.uniform(t[0],t[1],nm)*2,np.zeros(nm),np.ones(nm),np.zeros(nm),N(d))[:,0]
    return fade(x,.0004,.004)

# ---------- espaces (reponses impulsionnelles)
_ir={}
def _tail(rt,dur,rng,buildup=.03,mono=180):
    bands=[(0,90),(90,180),(180,355),(355,710),(710,1400),(1400,2800),(2800,5600),(5600,11000),(11000,21000)]
    n=N(dur); t=T(n); m=sg.next_fast_len(n) if hasattr(sg,'next_fast_len') else n
    f=np.fft.rfftfreq(n,1/SR); out=np.zeros((n,2)); lf=np.log2(np.maximum(f,20))
    c=np.array([60,127,253,502,997,1980,3960,7850,15200.]); C=np.log2(c)
    for i in range(9):
        w=np.interp(lf,C,np.eye(9)[i])
        a,b=rng.standard_normal((2,n)); 
        if c[i]<mono: b=.8*a+.6*b
        out+=np.stack([np.fft.irfft(np.fft.rfft(z)*w,n) for z in (a,b)],1)*np.exp(-6.9078*t/rt[i])[:,None]
    return out*(1-np.exp(-t/buildup))[:,None]
def ir(name):
    if name in _ir: return _ir[name]
    rng=np.random.default_rng({'puits':11,'salle':22,'nef':33,'crypte':44}[name])
    if name=='puits':
        x=_tail([2.6,3.0,2.8,2.6,2.3,1.8,1.2,.7,.4],3.6,rng,.02); t=T(len(x))
        # echos axiaux (2L/c), de plus en plus diffus et sourds
        e=np.zeros_like(x)
        for k in range(1,14):
            d=.094*k; m=.0015*k**1.3; nn=N(.12); g=np.exp(-T(nn)/m)[:,None]*rng.standard_normal((nn,2)); g/=np.sqrt((g**2).sum(0))
            put(e,lp(g,9000/k**.75,1),d+rng.uniform(-.002,.002),.80**k)
        # reflexions radiales serrees : couleur de tube
        for k in range(1,9): put(e,np.array([[1,.8],[.0,.2]])[::rng.choice([1,-1])],.0083*k+rng.uniform(-.0006,.0006),.55*.72**k)
        a=1.35; z=np.array([1.841,3.054,3.832,4.201,5.317,5.331,6.416,6.706,7.016,8.015]); f=z*343/(2*np.pi*a)
        md=_modal(f*rng.uniform(.99,1.01,10),np.ones(10)*.018,rng.uniform(1.4,2.6,10),rng.uniform(0,6.28,10),rng.uniform(.5,1,10),rng.uniform(.5,1,10),len(x))
        x=x/np.sqrt((x**2).sum(0))*1.0+e*.55+md*.13
    else:
        L,rt,bu,dur,ea={'salle':((14.2,9.7,7.1),[2.6,2.9,3.0,2.8,2.4,1.9,1.3,.8,.45],.035,3.6,.7),
              'nef':((38,17,21),[4.6,5.4,5.6,5.2,4.4,3.3,2.0,1.1,.5],.09,6.2,.45),
              'crypte':((6.3,4.4,3.1),[1.1,1.3,1.35,1.25,1.1,.9,.7,.5,.3],.012,1.7,.8)}[name]
        x=_tail(rt,dur,rng,bu); x/=np.sqrt((x**2).sum(0)); e=np.zeros_like(x)
        s=np.array(L)*[.42,.36,.25]; m=np.array(L)*[.55,.63,.24]; R=range(-3,4)
        for i in R:
            for j in R:
                for k in R:
                    for q in range(8):
                        o=[(1-2*((q>>b)&1))*s[b]+2*[i,j,k][b]*L[b]-m[b] for b in range(3)]; d=np.linalg.norm(o); ref=abs(i)+abs(j)+abs(k)+bin(q).count('1')
                        if ref==0 or d/343>.16: continue
                        p=np.clip(o[0]/d,-1,1)*.8; g=.86**ref*(np.linalg.norm(s-m)+1)/d
                        nn=N(.0012*ref+.0004); w=np.exp(-np.arange(nn)/(nn/3+1))*rng.choice([-1,1],nn) if ref>1 else np.ones(1); w=w/np.sqrt((w**2).sum())
                        put(e,pan(np.r_[w,np.zeros(30)],float(p)),d/343,g)
        e=lp(e,7500,1); x=x+e/np.sqrt((e**2).sum(0).mean())*ea
    x=hp(x,35); x=fade(x,0,.3); x/=np.sqrt((x**2).sum(0).mean()); _ir[name]=x; return x
def rev(x,name,wet=.3,dry=1.,pre=0.,wlp=None,whp=None,extra=True):
    """reverbe a convolution ; renvoie un buffer de meme duree"""
    x=st(x); w=sg.oaconvolve(x,ir(name),axes=0)[:len(x)]
    if pre: w=np.concatenate([np.zeros((N(pre),2)),w])[:len(x)]
    if wlp: w=lp(w,wlp)
    if whp: w=hp(w,whp)
    return dry*x+wet*w

# ---------- voix
#        F1   F2   F3   bw-mult  voix souffle fric(fc,bw)
PH={'a':(740,1230,2550,1,1,.05,0,0,0),'A':(640,1080,2450,1,1,.05,0,0,0),'e':(400,2050,2750,1,.9,.05,0,0,0),'E':(540,1780,2560,1,.95,.05,0,0,0),
 'i':(290,2230,2950,1,.8,.05,0,0,0),'o':(440,860,2500,1,.95,.05,0,0,0),'O':(560,960,2500,1,1,.05,0,0,0),'u':(320,760,2300,1,.8,.06,0,0,0),
 'y':(280,1850,2250,1,.8,.05,0,0,0),'@':(500,1400,2450,1.1,.9,.06,0,0,0),'2':(390,1480,2300,1,.9,.05,0,0,0),
 'm':(260,1000,2200,2.4,.42,.0,0,0,0),'n':(260,1450,2500,2.4,.42,.0,0,0,0),'N':(270,1900,2600,2.4,.38,0,0,0,0),
 'l':(340,1150,2700,1.4,.5,.02,0,0,0),'r':(420,1300,1750,1.4,.22,.02,0,0,0),'w':(290,650,2250,1.2,.45,.03,0,0,0),'j':(270,2200,2950,1.2,.5,.03,0,0,0),
 'h':(0,0,0,1.5,.04,.75,0,0,0),'S':(330,1750,2500,1.5,0,.05,.55,3100,2600),'s':(330,1600,2600,1.5,0,.03,.32,6300,3500),'T':(330,1350,2500,1.5,0,.05,.16,5200,6000),
 'f':(330,1000,2300,1.5,0,.05,.14,4200,7000),'v':(300,1000,2300,1.5,.35,.03,.05,4200,6000),'z':(300,1600,2500,1.5,.35,.02,.13,5800,3500),'x':(420,1300,2400,1.5,0,.35,.35,1500,900),
 'k':(300,1700,2300,1.5,0,0,0,0,0),'t':(300,1700,2700,1.5,0,0,0,0,0),'p':(280,900,2200,1.5,0,0,0,0,0),'d':(280,1650,2600,1.5,.12,0,0,0,0),'g':(280,1600,2300,1.5,.12,0,0,0,0),'_':(0,0,0,1.3,0,0,0,0,0)}
BURST={'k':(1900,900,.5),'t':(4200,3000,.4),'p':(900,1200,.3),'d':(3600,2500,.18),'g':(1700,900,.22)}
@njit(cache=True)
def _glot(f0,oq,jit,shim,nz):
    os=4; n=len(f0); y=np.zeros(n*os); g=np.zeros(n*os); p=0.; f=f0[0]; a=1.; c=0
    for i in range(n*os):
        j=i//os; p+=f/(44100.*os)
        if p>=1.:
            p-=1.; c=(c+1)%len(jit); f=f0[j]*(1+jit[c]); a=1+shim[c]
        o=oq[j]
        if p<o:
            u=p/o; g[i]=6.75*(u*u-u*u*u); y[i]=a*(2*u-3*u*u)
    return y,g
@njit(cache=True)
def _tract(x,F,B,n):
    k=F.shape[0]; y=np.empty(n); s1=np.zeros(k); s2=np.zeros(k); T=1/44100.
    for i in range(n):
        v=x[i]
        for j in range(k):
            r=np.exp(-np.pi*B[j,i]*T); c=-r*r; b=2*r*np.cos(2*np.pi*F[j,i]*T); a=1-b-c
            o=a*v+b*s1[j]+c*s2[j]; s2[j]=s1[j]; s1[j]=o; v=o
        y[i]=v
    return y
def _sm(x,w):
    m=max(3,N(w)|1); h=np.hanning(m+2)[1:-1]; h/=h.sum(); return np.convolve(np.pad(x,m//2,mode='edge'),h,'valid')
def speak(seq,f0,rng,amp=None,scale=1.,whisper=0.,breath=.12,oq=.6,tilt=2600,vib=(0,5.2,.3),jitter=.007,shimmer=.05,coart=.07,ring=0.,drift=.012,bwm=1.):
    """seq : 'm.10 a.32 ...' (phoneme.centiemes) ; f0 : [(t,Hz)] ; renvoie mono"""
    ph=[(s[0],int(s[2:])/100) for s in seq.split()]; tail=.12; dur=sum(d for _,d in ph)+tail; n=N(dur); t=T(n)
    P=np.zeros((9,n)); i=0; last=None; marks=[]
    for idx,(p,d) in enumerate(ph):
        v=list(PH[p]); m=N(d)
        if v[0]==0:
            nxt=next((PH[q] for q,_ in ph[idx+1:] if PH[q][0]),None) if p=='h' else None; r=nxt or last or PH['@']; v[:3]=r[:3]
        P[:,i:i+m]=np.array(v,float)[:,None]; marks.append((p,i,m)); i+=m; last=v
    P[:,i:]=P[:,i-1][:,None]; P[4:7,i:]=0
    for k in range(4): P[k]=_sm(P[k],coart)
    for k in (4,5,6): P[k]=_sm(P[k],.032)
    for k in (7,8):
        nzv=P[k]>0; 
        if nzv.any(): P[k]=np.where(nzv,P[k],np.median(P[k][nzv]))
        P[k]=np.maximum(P[k],300)
    A=np.ones(n) if amp is None else np.interp(t,*np.array(amp,float).T); A=_sm(A,.05)
    pit=np.exp(_sm(np.interp(t,[q[0] for q in f0],np.log([q[1] for q in f0])),.06))
    vd,vr,von=vib; ve=np.clip((t-von)/.5,0,1); pit=pit*2**((vd*ve*np.sin(2*np.pi*np.cumsum(vr*(1+.08*rnd(dur,2,rng)))/SR+rng.uniform(0,6)))/12)*(1+drift*rnd(dur,3.5,rng))
    js=rng.standard_normal(4096)*jitter; ss=rng.standard_normal(4096)*shimmer
    g,op=_glot(pit,np.full(n,oq),js,ss,0); g=sg.resample_poly(g,1,4)[:n]; op=sg.resample_poly(op,1,4)[:n]
    g=lp(g-g.mean(),tilt,1)*3.2
    nz=noise(dur,rng); asp=hp(lp(nz,7000,1),300,1)*.35
    F=np.vstack([P[0]*scale*(1+.18*whisper),P[1]*scale,P[2]*scale,np.full(n,3450*scale),np.full(n,4350*scale),np.full(n,5600*scale)])
    F=np.minimum(F*(1+.012*np.array([rnd(dur,5,rng) for _ in range(6)])),18000)
    B=np.vstack([70+F[0]*.04,80+F[1]*.03,110+F[2]*.025,np.full(n,240.),np.full(n,320.),np.full(n,480.)])*P[3]*(1+.9*whisper)*bwm
    src=(1-whisper)*P[4]*(g+breath*asp*(.25+op))+asp*P[5]*.55+whisper*asp*(P[4]*.8)
    y=_tract(src,F,B,n)
    if whisper: y=y+whisper*.0
    fr=np.zeros(n)
    if P[6].max()>0: fr=_svf(_svf(nz,P[7],np.maximum(P[7]/P[8],.5),1),P[7]*1.05,np.maximum(P[7]/P[8],.5),1)*P[6]*.32
    for p,i,m in marks:
        if p in BURST:
            fc,bw,g0=BURST[p]; L=N(.05); e=np.exp(-T(L)/.007)*np.minimum(T(L)/.0012,1); b=bp(rng.standard_normal(L),max(200,fc-bw/2),fc+bw/2,1)*e*g0*.8
            j=i+int(m*.75); q=min(L,n-j); fr[j:j+q]+=b[:q]*A[min(j,n-1)]
    y=y+fr*(1+.3*whisper)
    if ring: y=y+ring*_tone_ring(nz,pit,P[4],n)
    return fade(y*A,.01,.06)
def _tone_ring(nz,pit,av,n):
    o=np.zeros(n)
    for h,g in ((1,1.),(2,.5),(3,.22)): o+=g*_svf(_svf(nz,pit*h,np.full(n,28.),1),pit*h,np.full(n,28.),1)
    return o*av*1.4

# ---------- cordes frottees d'ensemble
def strings(f0,dur,e,rng,players=7,bright=1800,vib=.16,detune=7,bow=.02,glide=None,spread=.8):
    """f0 Hz (ou courbe), e enveloppe ; additif, joueurs independants"""
    n=N(dur); out=np.zeros((n,2)); base=np.broadcast_to(np.asarray(f0,float),n); t=T(n)
    body=lambda f:1+.9*np.exp(-((f-280)/70)**2)+.8*np.exp(-((f-470)/90)**2)+.5*np.exp(-((f-1100)/250)**2)-.35*np.exp(-((f-1600)/300)**2)+.4*np.exp(-((f-2700)/500)**2)
    for p in range(players):
        vr=rng.uniform(4.6,6.0); f=base*2**((rng.normal(0,detune)/100+vib*np.sin(2*np.pi*vr*t+rng.uniform(0,6)+.6*rnd(dur,1.5,rng))*np.clip((t-.15)/.6,0,1)+.05*rnd(dur,3,rng))/12)
        k=int(min(28,7000/base.mean())); h=np.arange(1,k+1); fm=base.mean()*h; ee=np.clip(e,0,1)**.8
        am=(1+.18*rnd(dur,6,rng))*e; A=np.empty((n,k))
        br=bright*(.35+.65*ee)
        for j in range(k): A[:,j]=am/h[j]*body(fm[j])*np.exp(-fm[j]/br)*(1+.25*rnd(dur,5,rng))
        x=oscs(f[:,None]*h[None],A,rng)+bow*bp(noise(dur,rng),900,4200,1)*e*(1+.5*rnd(dur,9,rng))
        out+=pan(x,rng.uniform(-spread,spread))
    return out/np.sqrt(players)
def felt_piano(f0,dur,rng,vel=.5,B=3.5e-4):
    k=int(min(24,5000/f0)); h=np.arange(1,k+1); f=f0*h*np.sqrt(1+B*h*h); F=[];A=[];TT=[]
    for s,c in ((0,1),(rng.uniform(.3,.8),.8),(-rng.uniform(.3,.7),.7)):
        for a,tm in ((1,1.6),(.22,7.)):
            F+=list(f*2**(s/1200*1.6)); A+=list(c*a*np.exp(-h*(.80-.6*vel))*(1-.6*np.abs(np.cos(np.pi*h/8.5)))*1.8); TT+=list(tm*(220/f0)**.4/(1+.12*h))
    F,A,TT=map(np.array,(F,A,TT)); p=(np.clip(np.log2(f0/261)*.2,-.4,.4)+1)*np.pi/4
    y=_modal(F,A,TT,np.zeros(len(F)),np.full(len(F),np.cos(p)),np.full(len(F),np.sin(p)),N(dur))
    m=N(.0021); hh=np.hanning(m+2)[1:-1]; y=sg.oaconvolve(y,(hh/hh.sum())[:,None],axes=0)[:N(dur)]
    th=lp(noise(.12,rng),320)*np.exp(-T(N(.12))/.018)*.25; put(y,fade(th,.002,.02),0); return y

# ---------- mastering
def lufs(x):
    b,a=[1.53512485958697,-2.69169618940638,1.19839281085285],[1,-1.69065929318241,.73248077421585]
    y=sg.lfilter(b,a,x,axis=0); y=sg.lfilter([1,-2,1],[1,-1.99004745483398,.99007225036621],y,axis=0)
    w,h=N(.4),N(.1); 
    if len(y)<w: y=np.vstack([y,np.zeros((w-len(y),2))])
    c=np.cumsum(np.vstack([np.zeros(2),y**2]),0); i=np.arange(0,len(y)-w+1,h); p=((c[i+w]-c[i])/w).sum(1)+1e-12
    l=-.691+10*np.log10(p); g=l>-70; r=-.691+10*np.log10(p[g].mean())-10; return -.691+10*np.log10(p[g&(l>r)].mean()), l.max()
def tp(x): return 20*np.log10(np.abs(sg.resample_poly(x,4,1,axis=0)).max()+1e-12)
def limit(x,ceil=-2.,look=.004,rel=.12):
    c=db(ceil); from scipy.ndimage import minimum_filter1d
    p=np.abs(sg.resample_poly(x,4,1,axis=0)).max(1); p=p[:len(x)*4].reshape(-1,4).max(1); g=np.minimum(1,c/np.maximum(p,1e-9))
    L=N(look); g=minimum_filter1d(g,2*L+1); r=np.exp(-1/(rel*SR)); g=_rel(g,r); h=np.hanning(2*L+3)[1:-1]; h/=h.sum()
    g=np.convolve(np.pad(g,L,mode='edge'),h,'valid'); return x*g[:,None]
@njit(cache=True)
def _rel(g,r):
    y=np.empty(len(g)); s=1.
    for i in range(len(g)):
        s=min(g[i],1-(1-s)*r); y[i]=s
    return y
def finish(x,name,target=-20.,ceil=-2.,fi=.004,fo=.6,low=28,measure='max'):
    """coupe-bas, fondus, niveau (LUFS momentane max), limiteur vrai-crete, wav 24 bits"""
    x=hp(x,low,2); M,S=x.mean(1),(x[:,0]-x[:,1])/2; S=hp(S,130,1); M-=0; bal=np.sqrt(((M+S)**2).sum()/((M-S)**2).sum())
    x=np.stack([(M+S)/bal**.5,(M-S)*bal**.5],1); x=fade(x,fi,fo)   # graves au centre, balance recentree
    l=lufs(x)[1 if measure=='max' else 0]; x=x*db(target-l); pk=tp(x); red=max(0,pk-ceil); x=limit(x,ceil)
    p=os.path.join(ROOT,'wav',name+'.wav'); wavfile.write(p,SR,(np.clip(x,-1,1)*(2**31-1)).astype(np.int32))
    i,m=lufs(x); print(f'{name:28s} {len(x)/SR:5.2f}s  LUFS-I {i:6.1f}  Mmax {m:6.1f}  TP {tp(x):5.1f}  reduc limiteur {red:4.1f} dB'); return x
def comp(x,ratio=2.5,win=.12,floor=.05):
    """compression lente : egalise les voyelles sans ecraser l'intonation"""
    m=x if x.ndim==1 else x.mean(1); e=np.sqrt(np.maximum(_sm(m**2,win),0)); ref=e.max(); g=(np.maximum(e/ref,floor))**(1/ratio-1); y=x*(g if x.ndim==1 else g[:,None]); return y/np.abs(y).max()*np.abs(x).max()
def halo(fs,dur,rng,att=.45,t60=6.,det=1.2):
    """le lieu repond : notes tenues qui eclosent apres le choc"""
    y=np.zeros((N(dur),2))
    for i,f in enumerate(fs):
        for s in (-1,1): y+=pan(np.sin(2*np.pi*(f+s*det*.5*rng.uniform(.3,1))*T(N(dur))+rng.uniform(0,6)),rng.uniform(-.9,.9))
    e=(1-np.exp(-T(N(dur))/att))**2*np.exp(-T(N(dur))*6.9078/t60); return y*e[:,None]/len(fs)
def whoomp(rng,f0=95,dur=.9,b=1.):
    n=N(dur); t=T(n); e=(1-np.exp(-t/.018))*np.exp(-t/.13); x=svf(noise(dur,rng,-3),env([(0,140),(.05,900*b),(.22,380),(dur,160)],dur),.8)*e
    f=f0*(1+.5*np.exp(-t/.05)); return fade(x*.6+np.sin(2*np.pi*np.cumsum(f)/SR)*(1-np.exp(-t/.012))*np.exp(-t/.11)*.45,.002,.1)
def creak(rng,dur,r0,r1,fr,q=14):
    """grincement : collage-glissement irregulier excitant quelques resonances"""
    n=N(dur); r=np.interp(T(n),[0,dur],[r0,r1])*(1+.25*rnd(dur,9,rng)); p=np.cumsum(r)/SR; h=np.nonzero(np.diff(np.floor(p)))[0]; x=np.zeros(n); x[h]=rng.uniform(.4,1,len(h))
    return fade(sum(svf(x,f*(1+.03*rnd(dur,6,rng)),q,'bp') for f in fr)*env([(0,0),(dur*.3,1),(dur*.7,.8),(dur,0)],dur)*3,.01,.03)
def loopable(fn,L,xf,rng):
    x=fn(L+xf,rng); k=N(xf); u=np.arange(k)/k; a,b=np.sin(u*np.pi/2)[:,None],np.cos(u*np.pi/2)[:,None]; y=x[:N(L)].copy(); y[:k]=y[:k]*a+x[N(L):N(L)+k]*b; return y
def cloth(rng,dur,e,lo=140,hi=2400,rate=9,rough=1.):
    """etoffe lourde : souffle module + claquements mous"""
    x=noise(dur,rng,-3,ch=2); fc=env([(0,lo*3),(dur*.45,hi),(dur,lo*3)],dur)*2**(.5*rnd(dur,rate,rng)); m=np.clip(.45+.75*rnd(dur,rate,rng),0,None)**1.6
    y=svf(hp(x,lo),fc,.7)*(e*m)[:,None]
    fl=grains(dur,e*7*rough,rng,lambda r:lp(r.standard_normal(N(.09)),r.uniform(250,700))*np.hanning(N(.09))**.7*1.2,lambda r:r.uniform(.1,.6))
    fib=grains(dur,e*45*rough,rng,lambda r:tick(r,(1500,5200),(.002,.007),2),lambda r:r.uniform(.01,.05))
    return y*.35+fl*.5+fib
def stone_step(rng,w=1.,dur=1.5,grit=1.,f=62):
    """pas de geant : masse, choc de pierre, gravier qui retombe"""
    n=N(dur); t=T(n); y=np.zeros((n,2))
    s=np.sin(2*np.pi*np.cumsum(f*(1+1.1*np.exp(-t/.028))*(1-.25*np.minimum(t/.4,1)))/SR)*np.minimum(t/.004,1)*np.exp(-t/(.13*w)); y+=st(s)*1.1
    k=14; fr=np.sort(rng.uniform(95,900,k)); put(y,strike(fr,rng.uniform(.3,1,k)*(200/fr)**.5*.28,rng.uniform(.06,.22,k),.6,rng,split=8,contact=.0022,width=.5),0)
    imp=lp(noise(.25,rng,-2,ch=2),1900)*(np.minimum(T(N(.25))/.002,1)*np.exp(-T(N(.25))/.035))[:,None]; put(y,imp,.001,.5)
    d=np.clip((t-.012)/.02,0,1)*(230*np.exp(-t/.10)+34*np.exp(-t/.38))*grit; put(y,grains(dur,d,rng,lambda r:tick(r,(600,4200),(.003,.018),3),lambda r:min(r.pareto(1.9)*.05,.35)),0)
    gr=bp(noise(dur,rng,-2,ch=2),180,1500,1)*(np.clip((t-.02)/.05,0,1)*np.exp(-t/.16)*np.clip(.5+rnd(dur,38,rng),0,1.5))[:,None]; y+=gr*.22*grit
    return fade(y,.001,.2)
def wind(rng,dur,f=(260,700),g=1.):
    x=noise(dur,rng,-2.5,ch=2); a=svf(x,np.sqrt(f[0]*f[1])*2**(.8*rnd(dur,.8,rng)),1.6,'bp')*(.6+.4*rnd(dur,.9,rng))[:,None]; b=svf(x,f[1]*1.35*2**(.35*rnd(dur,1.1,rng)),14,'bp')*np.clip(.3+.6*rnd(dur,.8,rng),0,1)[:,None]; return (a+.25*b)*g
def inhale(rng,dur,open_=1.,scale=1.12):
    """prise de souffle humaine : bruit dans un conduit qui s'ouvre"""
    n=N(dur); e=env([(0,0),(dur*.55,.7),(dur*.86,1),(dur,0)],dur); x=noise(dur,rng,1.5); y=0
    for a,b,q,g in ((420,760,4,1),(1500,1250,5,.8),(2700,2900,6,.6),(4300,4600,5,.35)): y=y+svf(x,env([(0,a*scale),(dur,b*scale)],dur)*(1+.02*rnd(dur,8,rng)),q,'bp')*g
    return y*e*(1+.12*rnd(dur,18,rng))*open_
def wavwrite(name,x,pk=-9.):
    x=x-x.mean(0); x=x/np.abs(x).max()*db(pk); wavfile.write(os.path.join(ROOT,'wav',name+'.wav'),SR,(x*(2**31-1)).astype(np.int32))
