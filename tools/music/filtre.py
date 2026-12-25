"""Ce qui reste d'un morceau sous la cloche (passe-bas), et deux garanties : pas de pouls caché, aucun instant qui choque si on coupe.
   python3 filtre.py <nom> [coupure Hz]"""
import sys,pickle,numpy as np,soundfile as sf,scipy.signal as ss
from engine import lufs
M='/tmp/claude-0/s/199910938364/scratchpad/audio/music/'; n=sys.argv[1]; fc=float(sys.argv[2]) if len(sys.argv)>2 else 600.
y,sr=sf.read(M+f'wav/{n}_boucle.wav',dtype='float32'); E=pickle.load(open(M+f'wav/{n}.ev.pkl','rb')); T=len(y)/sr
z=ss.sosfilt(ss.butter(4,fc,fs=sr,output='sos'),y,axis=0).astype('f4'); sf.write(M+f'ana/{n}_cloche.wav',z,sr)
m=lambda x:np.sqrt((x.mean(1)[:len(x)//sr*sr].reshape(-1,sr)**2).mean(1))+1e-9
print(f'{n} : sous {fc:.0f} Hz il reste {lufs(z)-lufs(y):+.1f} dB (niveau perçu) ; par seconde, perte médiane {np.median(20*np.log10(m(z)/m(y))):+.1f}, pire {np.min(20*np.log10(m(z)/m(y))):+.1f}')
# pouls : autocorrélation des montées de niveau, par bandes, comparée au hasard
import librosa
x=librosa.resample(y.mean(1),orig_sr=sr,target_sr=11025); o=librosa.onset.onset_strength(y=x,sr=11025,hop_length=256); h=11025/256; o=o-ss.savgol_filter(o,int(h*8)|1,2); a=np.fft.irfft(np.abs(np.fft.rfft(o,2*len(o)))**2)[:len(o)//2]; a/=a[0]
L=np.arange(len(a))/h; w=(L>.4)&(L<13); pk,_=ss.find_peaks(a[w],height=.02,distance=int(h*.25)); pk=sorted(pk,key=lambda i:-a[w][i])[:6]; print('  pouls (autocorrélation) :',' '.join(f'{L[w][i]:.2f}s={a[w][i]:.2f}' for i in pk),'| à 6 s',f'{a[(L>5.7)&(L<6.3)].max():.2f}','3 s',f'{a[(L>2.85)&(L<3.15)].max():.2f}','2 s',f'{a[(L>1.9)&(L<2.1)].max():.2f}','; écart-type du fond',f'{a[w].std():.3f}')
print('  attaque la plus vive : montée max en 50 ms', f'{np.max(20*np.log10((e:=np.sqrt(np.convolve(x**2,np.ones(551)/551,"same")[::276])+1e-4)[2:]/e[:-2])):.1f} dB')
# coupure : à chaque instant, les notes écrites qui sonnent encore (chacune décroît après sa fin) sont-elles en paix ?
ev=[(t0,d,p,v) for t0_ in(0,) for k,q in E['ev'].items() if k not in('souffles','braises','gong','frottis') for t0,d,p,v in q]; mal=0; cas={}
G=np.arange(0,T,.1); g=[]
for t in G:
    act=sorted({int(round(p)) for a,d,p,v in ev for a in(a,a-T) if a<=t<a+d+.15}); d=set()
    for i,p in enumerate(act):
        for q in act[i+1:]:
            if (q-p) in(1,6,11,13) : d.add((p,q))
    if d: mal+=1; [cas.__setitem__(k,cas.get(k,0)+.1) for k in d]
N='do do# ré mib mi fa fa# sol lab la sib si'.split(); print(f'  frottements (demi-ton, triton, 7e majeure, 9e mineure) : {100*mal/len(G):.0f} % du temps',{f'{N[a%12]}{a//12-1}-{N[b%12]}{b//12-1}':round(v,1) for (a,b),v in sorted(cas.items(),key=lambda x:-x[1])[:8]})
