import sys,numpy as np,soundfile as sf,scipy.signal as ss,subprocess,re
from concurrent.futures import ProcessPoolExecutor
B=[20,45,90,180,355,710,1400,2800,5600,11000,20000]
def m(f):
    y,sr=sf.read(f,always_2d=True); y=y[:sr*150]
    mid=y.mean(1); side=(y[:,0]-y[:,-1])/2
    fr,p=ss.welch(mid,sr,nperseg=16384); 
    e=np.array([p[(fr>=a)&(fr<b)].sum() for a,b in zip(B[:-1],B[1:])]); e=10*np.log10(e/e.sum()+1e-12)
    cen=(fr*np.sqrt(p)).sum()/np.sqrt(p).sum()
    import librosa
    z=librosa.resample(mid,orig_sr=sr,target_sr=22050)
    c2=librosa.feature.spectral_centroid(y=z,sr=22050).mean(); on=len(librosa.onset.onset_detect(y=z,sr=22050))/(len(z)/22050)
    w=10*np.log10((side**2).mean()/((mid**2).mean()+1e-20)+1e-12)
    r=subprocess.run(['ffmpeg','-hide_banner','-nostats','-i',f,'-af','ebur128=peak=true','-f','null','-'],capture_output=True,text=True).stderr
    I=re.findall(r'I:\s+(-?[\d.]+) LUFS',r)[-1]; L=re.findall(r'LRA:\s+(-?[\d.]+) LU',r)[-1]; T=re.findall(r'Peak:\s+(-?[\d.]+) dBFS',r)[-1]
    return f"{f.split('/')[-1]:22s} {len(y)/sr:5.1f}s I{I} LRA{L} TP{T} cen{int(c2)} on{on:.2f} S/M{w:.1f} | "+' '.join(f'{x:6.1f}' for x in e)
if __name__=='__main__':
    print('bands',B)
    with ProcessPoolExecutor(4) as ex:
        for r in ex.map(m,sys.argv[1:]): print(r)
