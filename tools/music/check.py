import sys,pickle,numpy as np,soundfile as sf,librosa,scipy.signal as ss
from concurrent.futures import ProcessPoolExecutor
W='/tmp/claude-0/s/199910938364/scratchpad/audio/music/wav/'; N=['C','C#','D','Eb','E','F','F#','G','Ab','A','Bb','B']
SKIP={'gc','cymbale','gong','frottis','timb','coeur','cloche','cloches','gouttes','roulement','timb_roul','timbales','gc'}
def go(n):
    y,sr=sf.read(W+n+'.wav'); m=y.mean(1); E=pickle.load(open(W+n+'.ev.pkl','rb')); out=[f'== {n}  {len(y)/sr:.1f}s']
    z=librosa.resample(m,orig_sr=sr,target_sr=22050); 
    C=np.abs(librosa.cqt(z,sr=22050,hop_length=512,fmin=librosa.note_to_hz('C2'),n_bins=72,bins_per_octave=12))**2
    ch=C.reshape(6,12,-1).sum(0); t=np.arange(ch.shape[1])*512/22050
    evs=[(a,a+d,m_) for k,v in E['ev'].items() if k not in SKIP for a,d,m_,dy in v]; bad=[]; R=[]
    for b in range(0,int(E['beats'])):
        t0,t1=np.interp([b,b+1],E['g'],E['t']); ex={int(round(p))%12 for a,e,p in evs if a<t1-.05 and e+.9>t0}
        q=ch[:,(t>=t0)&(t<t1)].mean(1); q/=q.sum()+1e-12; r=sum(q[i] for i in ex); R.append(r)
        if r<.80: bad.append((b,round(r,2),[N[i]+f':{q[i]:.2f}' for i in np.argsort(-q)[:5] if i not in ex],[N[i] for i in sorted(ex)]))
    out.append(f'  énergie chroma dans les notes écrites: moy {np.mean(R):.3f} min {np.min(R):.2f}; temps faibles: {bad[:6]}')
    out.append(f'  accord global {librosa.estimate_tuning(y=z,sr=22050)*100:+.0f} cents')
    hp=ss.sosfilt(ss.butter(4,9000,'hp',fs=sr,output='sos'),m); f=88; e=10*np.log10((hp[:len(hp)//f*f].reshape(-1,f)**2).mean(1)+1e-12); med=ss.medfilt(e,51); d=e-med; ons=np.array(sorted(a for v in E['ev'].values() for a,*_ in v)); cl=[]
    for i in np.where((d>16)&(e>-78))[0]:
        tt=i*f/sr
        if np.min(np.abs(ons-tt))>.045 and (not cl or tt-cl[-1][0]>.03): cl.append((round(tt,2),round(d[i]),round(e[i])))
    out.append(f'  clics suspects: {cl[:12]}')
    r=20*np.log10(np.sqrt(np.convolve(m**2,np.ones(4410)/4410,'same'))+1e-9); fr=r[::4410]; q=np.where(fr[:-15]<-52)[0]
    out.append(f'  niveau: min intérieur {fr[3:-25].min():.0f} dB ; trames<-52dB hors fin: {list(np.round(q[:10]*.1,1))}; échantillons>=0.999: {(np.abs(y)>=.999).sum()}')
    c=np.corrcoef(y[:,0],y[:,1])[0,1]; mono=10*np.log10((m**2).mean()/((y**2).mean()+1e-12)); out.append(f'  corrélation G/D {c:.2f} ; perte en mono {mono:.1f} dB')
    return '\n'.join(out)
if __name__=='__main__':
    L=sys.argv[1:] or ['1_le_puits','2_la_ville_figee','3_theatre_d_ombres','4_les_veilleurs','5_echo_du_passe','6_premier_ciel']
    with ProcessPoolExecutor(3) as ex:
        for r in ex.map(go,L): print(r,flush=True)
