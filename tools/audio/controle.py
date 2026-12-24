"""CONTRÔLE DES FICHIERS LIVRÉS (les mp3 décodés, pas les originaux).
  python3 controle.py mesures [préfixe...]        niveau, crête, bords, clics, équilibre ; signale ce qui sort des clous
  python3 controle.py gestes [préfixe...]         attaque (moins de 15 ms), corps, fin naturelle, écart entre les prises d'un même geste
  python3 controle.py image <sortie.png> <préfixe...>  planche de spectrogrammes à lire"""
import sys,subprocess,glob,re
from lib import *
SFX=os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)),'../../public/audio/sfx'))
def lis(p):
    c=int(subprocess.run(['ffprobe','-v','error','-show_entries','stream=channels','-of','csv=p=0',p],capture_output=True,text=True).stdout.strip())
    return np.frombuffer(subprocess.run(['ffmpeg','-loglevel','error','-i',p,'-f','f32le','-'],capture_output=True).stdout,np.float32).reshape(-1,c).astype(float)
def fichiers(pre): return sorted((f for f in glob.glob(SFX+'/*.mp3') if not pre or any(os.path.basename(f).startswith(q) for q in pre)),key=lambda f:(re.sub(r'_\d+\.mp3','',f),int(re.search(r'_(\d+)\.mp3',f)[1])))
def clics(m):
    """résidu de prédiction linéaire très au-dessus du voisinage, hors attaque des chocs (énergie qui suit)"""
    d=np.abs(np.diff(m,3)); loc=sg.fftconvolve(d,np.ones(2205)/2205,'same')+3e-6; r=d/loc; o=[]
    for i in np.nonzero(r>30)[0]:
        apres=np.sqrt((m[i+40:i+600]**2).mean()) if i+600<len(m) else 0; pic=np.abs(m[max(0,i-3):i+4]).max()
        if apres<pic*.03 and pic>.004 and (not o or i/SR-o[-1]>.02): o.append(round(i/SR,3))
    return o
if __name__=='__main__':
    if sys.argv[1]=='mesures':
        tot=0; mauvais=0
        for f in fichiers(sys.argv[2:]):
            x=lis(f); m=x.mean(1); s=x if x.shape[1]==2 else np.repeat(x,2,1); P=np.abs(np.fft.rfft(m))**2; fr=np.fft.rfftfreq(len(m),1/SR); tot+=os.path.getsize(f)
            b=lambda a,c:10*np.log10(P[(fr>=a)&(fr<c)].sum()/P.sum()+1e-12); k=N(.02); L=[]
            if tp(s)>-.5: L.append('CRÊTE')
            if abs(x[0]).max()>.012 or abs(x[-1]).max()>.012: L.append('BORD')
            if clics(m): L.append(f'CLICS {clics(m)[:5]}')
            if abs(m.mean())>.002: L.append('CONTINU')
            if x.shape[1]==2 and 10*np.log10((m**2).mean()/(x**2).mean())<-4: L.append('PHASE')
            att=np.nonzero(np.abs(m)>np.abs(m).max()*.25)[0][0]/SR*1000; mauvais+=bool(L)
            print(f'{os.path.basename(f)[:-4]:22s} {len(m)/SR:6.2f}s {os.path.getsize(f)/1024:5.0f}ko {"st" if x.shape[1]==2 else "mo"} M {lufs(s)[1]:6.1f} crête {tp(s):5.1f} att {att:5.0f}ms cent {int((fr*P).sum()/P.sum()):5d} | <80 {b(20,80):4.0f} 80-300 {b(80,300):4.0f} -1k {b(300,1000):4.0f} -4k {b(1000,4000):4.0f} >4k {b(4000,20000):4.0f} {" ".join(L)}')
        print(f'total {tot/1e6:.2f} Mo, {mauvais} à revoir')
    elif sys.argv[1]=='gestes':
        G={}
        for f in fichiers(sys.argv[2:]): G.setdefault(re.sub(r'_\d+\.mp3','',os.path.basename(f)),[]).append(lis(f).mean(1))
        def trait(m):   # empreinte : énergie en dB par bande et par tranche de temps, comme une oreille grossière
            fr,t,S=sg.stft(m[:N(.6)] if len(m)>N(.6) else np.pad(m,(0,N(.6)-len(m))),SR,nperseg=1024,noverlap=768); P=abs(S)**2; B=[80,160,320,640,1280,2560,5120,12000]; F=np.array([P[(fr>=a)&(fr<b)].sum(0) for a,b in zip(B,B[1:])]); k=F.shape[1]//14; F=F[:,:k*14].reshape(len(F),14,k).sum(2); return 10*np.log10(F/F.max()+1e-5)
        for id,ms in G.items():
            L=[]; att=[]; corps=[]; fin=[]
            for m in ms:
                a=np.nonzero(np.abs(m)>.0025)[0][0]; m=m[a:]; w=N(.004); e=np.convolve(m**2,np.ones(w)/w,'same'); att.append(np.nonzero(e>e.max()*db(-24)**1)[0][0]/SR*1000); P=np.abs(np.fft.rfft(m))**2; fr=np.fft.rfftfreq(len(m),1/SR); corps.append(10*np.log10(P[(fr>70)&(fr<420)].sum()/P.sum()))
                q=lambda u,v:10*np.log10((m[N(u):N(v)]**2).mean()/e.max()+1e-9); D=len(m)/SR; fin.append(q(D-.07,D-.04))
            T_=[trait(m) for m in ms]; ec=min([np.sqrt(((a-b)**2).mean()) for i,a in enumerate(T_) for b in T_[i+1:]],default=99)
            if max(att)>15: L.append('ATTAQUE')
            if max(corps)<-14: L.append('MAIGRE')
            if max(fin)>-26: L.append('FIN')
            if ec<4: L.append('PRISES PROCHES')
            print(f'{id:20s} {len(ms)} prises | attaque {min(att):4.1f}-{max(att):4.1f} ms | corps {min(corps):5.1f}..{max(corps):5.1f} dB | avant la fin {max(fin):5.1f} dB | écart mini {ec:4.1f} dB {" ".join(L)}')
    else:
        import matplotlib; matplotlib.use('Agg'); import matplotlib.pyplot as plt
        fs=fichiers(sys.argv[3:]); c=min(6,len(fs)); r=-(-len(fs)//c); fig,ax=plt.subplots(2*r,c,figsize=(3.1*c+.6,3.1*r),gridspec_kw={'height_ratios':[3,1]*r},squeeze=False)
        for a in ax.flat: a.axis('off')
        for i,f in enumerate(fs):
            m=lis(f).mean(1); D=len(m)/SR; w=1024 if D<1.5 else 2048; fr,t,S=sg.stft(np.pad(m,(0,w)),SR,nperseg=w,noverlap=w-max(32,len(m)//500)); d=20*np.log10(abs(S)+1e-7); a,b=ax[2*(i//c),i%c],ax[2*(i//c)+1,i%c]
            a.axis('on'); a.pcolormesh(t,fr[1:],d[1:],vmin=d.max()-75,vmax=d.max(),cmap='magma',shading='auto'); a.set_yscale('log'); a.set_ylim(45,18000); a.set_xlim(0,D); a.set_yticks([100,400,1600,6400]); a.set_yticklabels(['100','400','1.6k','6.4k'],fontsize=6); a.tick_params(labelsize=6); a.set_title(os.path.basename(f)[:-4],fontsize=8,loc='left',pad=2)
            b.plot(np.arange(len(m))[::max(1,len(m)//3000)]/SR,m[::max(1,len(m)//3000)],lw=.4); b.set_xlim(0,D); b.set_ylim(-1,1)
        plt.subplots_adjust(.03,.02,.995,.97,.13,.22); plt.savefig(sys.argv[2],dpi=70); print(sys.argv[2])
