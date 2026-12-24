import sys,pickle,numpy as np,soundfile as sf
from peaks import nm
W='/tmp/claude-0/s/199910938364/scratchpad/audio/music/wav/'
for n in sys.argv[1:]:
    y,sr=sf.read(W+n+'.wav'); m=y.mean(1); E=pickle.load(open(W+n+'.ev.pkl','rb')); SK={'gc','cymbale','gong','frottis','timb','coeur','gouttes','bois','mecanisme'}
    ev=[(a,a+d,p) for k,v in E['ev'].items() if k not in SK for a,d,p,_ in v]; T=[];bad=[]
    for b in range(int(E['beats'])):
        t0,t1=np.interp([b,b+1],E['g'],E['t']); s=m[int(t0*sr):int(t1*sr)]; N=1<<17; X=np.abs(np.fft.rfft(s*np.hanning(len(s)),N))**2; f=np.arange(len(X))*sr/N
        act={p for a,e,p in ev if a<t1-.03 and e+2.2>t0}; hs=np.array(sorted({h*440*2**((p-69)/12) for p in act for h in range(1,13)})); 
        if len(hs)==0: continue
        w=(f>60)&(f<3000); Y=np.where(w,X,0); tot=Y.sum(); res=1/((t1-t0))*2.2; ok=np.zeros(len(X),bool)
        for h in hs:
            bw=max(res,h*(2**(40/1200)-1)); ok[int((h-bw)*N/sr):int((h+bw)*N/sr)+2]=True
        r=Y[ok].sum()/tot; T.append(r)
        if r<.85:
            Z=np.where(ok,0,Y); i=Z.argmax(); bad.append((b,round(float(r),2),nm(f[i])))
    print(n,'énergie expliquée par les notes écrites et leurs harmoniques : moy %.3f min %.2f'%(np.mean(T),min(T)),'| temps<0.85:',bad[:10])
