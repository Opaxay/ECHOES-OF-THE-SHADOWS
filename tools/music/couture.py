"""La boucle dans le jeu : le fichier livré, mis bout à bout. Compare la crête aiguë et le saut au joint à ce qui se passe autour.  python3 couture.py coulisses dessous ..."""
import sys,numpy as np,soundfile as sf,scipy.signal as ss
for n in sys.argv[1:]:
    x,r=sf.read(f'/home/user/ECHOES-OF-THE-SHADOWS/public/audio/music/{n}.ogg',dtype='float32'); y=np.concatenate([x[-2*r:],x[:2*r]]).mean(1); h=ss.sosfiltfilt(ss.butter(4,6000,'hp',fs=r,output='sos'),y); j=2*r; k=int(.006*r)
    db=lambda z:20*np.log10(np.abs(z).max()+1e-9); ref=np.percentile([db(h[i:i+2*k]) for i in range(0,len(h)-2*k,2*k)],90); d=np.abs(np.diff(y)); lv=lambda z:10*np.log10((z**2).mean()+1e-12)
    print(f'{n:10s} aigu au joint {db(h[j-k:j+k]):.0f} dB (90e centile autour {ref:.0f}) ; saut {d[j-1]:.5f} (max autour {d.max():.5f}) ; niveau avant/après {lv(y[j-r//2:j]):.0f}/{lv(y[j:j+r//2]):.0f} dB')
