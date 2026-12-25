"""Timbres fabriqués, partagés par plusieurs morceaux : tambour de bois, bronze frotté."""
from engine import *
nm=lambda p:440*2**((P(p)-69)/12)
def tronc(f0,rng,dur=1.1):
    n=int(dur*SR); t=np.arange(n)/SR; x=np.zeros(n)
    for r,g,d in((1.,.85,.135),(1.497,.55,.11),(2.76,.42,.055),(3.9,.25,.036),(5.4,.20,.022),(8.9,.08,.010)):
        x+=g*np.sin(2*np.pi*f0*r*(1+rng.normal(0,.002))*(t+.0035*(1-np.exp(-t/.02)))+rng.uniform(0,.6))*np.exp(-t/d)
    x+=.2*np.sin(2*np.pi*f0*.5*t)*np.exp(-t/.09); w=rng.standard_normal(n)
    x+=ss.sosfilt(ss.butter(2,[260,1700],'bp',fs=SR,output='sos'),w)*np.exp(-t/.006)*1.3; x+=ss.sosfilt(ss.butter(2,[90,320],'bp',fs=SR,output='sos'),w)*np.exp(-t/.05)*.5
    return (x*np.clip(t/.0012,0,1)*np.clip((dur-t)/.2,0,1)).astype('f4')
PART=dict(A2=('A1','A2','C3','E3','A3','C4','E4'),B2=('B1','B2','E3','G3','B3','E4','B4'),C3=('C2','C3','E3','G3','C4','E4','G4'),G2=('G1','G2','B2','E3','G3','B3','E4'))
def bronze(p,T,seed):
    f0=nm(p); parts=[(nm(q)/f0,g) for q,g in zip(PART[p],(.8,1.,.38,.45,.55,.20,.16))]+[(2.76,.10),(4.13,.08),(5.43,.05)]
    r=np.random.default_rng(seed); n=int(T*SR); t=np.arange(n)/SR; y=np.zeros((n,2)); u=t/T; k=max(5,int(T/1.7))
    for q,g in parts:
        for tw in(0,1):
            fq=f0*q*(1+r.normal(0,.0012)+tw*r.uniform(.0015,.004)); e=np.interp(u,np.linspace(0,1,k),r.uniform(.15,1,k)); e=ss.sosfiltfilt(ss.butter(1,.8,fs=SR/256,output='sos'),e[::256]); e=np.interp(np.arange(n),np.arange(len(e))*256,e)
            c=r.uniform(.05,.35)*(1+.6*np.log2(max(q,1))); env=np.sin(np.pi*np.clip((u-c*.3)/(1-c*.3),0,1)**r.uniform(.6,.95))**2; p=r.uniform(0,np.pi/2); s=np.sin(2*np.pi*fq*t+.25*np.sin(2*np.pi*r.uniform(3.1,4.7)*t)*0+r.uniform(0,6))*e*env*g
            y[:,0]+=s*np.cos(p); y[:,1]+=s*np.sin(p)
    # le grain de l'archet : un bruit très étroit autour des partiels, à peine
    w=r.standard_normal(n); b,a=ss.iirpeak(f0*2,14,fs=SR); y+=(ss.lfilter(b,a,w)*np.sin(np.pi*u)**2*.35)[:,None]
    return (y*.25).astype('f4')
