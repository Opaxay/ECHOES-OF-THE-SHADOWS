"""Prépare les instruments (VSCO-2-CE CC0, VCSL CC0, Karoryfer x bigcat cello CC0, FluidR3 MIT) -> cache .pkl
region: root (midi réel mesuré), lay (0..1), data (n,2) float32 normalisé, on (idx attaque)"""
from scipy.ndimage import uniform_filter1d as uf
import glob,os,re,sys,pickle,numpy as np,soundfile as sf,scipy.signal as ss
from concurrent.futures import ProcessPoolExecutor
M='/tmp/claude-0/s/199910938364/scratchpad/audio/music/'
V=M+'dl/vsco/VSCO-2-CE-master/'; C=M+'dl/vcsl/VCSL-master/'; K=glob.glob(M+'dl/cello/kar*')[0]+'/Samples/'
CH=C+'Chordophones/';ID=C+'Idiophones/Struck Idiophones/'
# nom: (dossier, regex couche -> ordre, décalage octave, type)
I={
'celli':(V+'Strings/Cello Section/susvib',r'_v(\d)',12,'sus'),
'violas':(V+'Strings/Viola Section/susvib',r'_v(\d)',12,'sus'),
'violins':(V+'Strings/Violin Section/susVib',r'_v(\d)',12,'sus'),
'violinsolo':(V+'Strings/Solo Violin/Arco Vib',r'_([pf])\.',0,'sus'),
'bass':(V+'Strings/Solo Contrabass/SusVib',r'_v(\d)',12,'sus'),
'cellosolo':(K+'sus',r'_(p|mp|mf|f)_',12,'sus'),
'cellopizz':(K+'pizzcato',None,12,'hit'),
'horn':(V+'Brass/F Horn/sus',r'_v(\d)',12,'sus'),
'hornmute':(V+'Brass/F Horn/mute',r'_v(\d)',12,'sus'),
'trombone':(V+'Brass/Tenor Trombone/sus',r'_v(\d)',12,'sus'),
'flute':(V+'Woodwinds/Flute/susvib',r'_v(\d)',12,'sus'),
'clarinet':(V+'Woodwinds/Clarinet/susLong',r'_v(\d)',12,'sus'),
'bassoon':(V+'Woodwinds/Bassoon/vib',r'_v(\d)',12,'sus'),
'oboe':(V+'Woodwinds/Oboe/Vib',r'_v(\d)',12,'sus'),
'recorder':(C+'Aerophones/Edge-blown Aerophones/Baroque Bass Recorder/SusVib',None,12,'sus'),
'vtrem':(V+'Strings/Violin Section/Trem',r'_v(\d)',12,'sus'),
'atrem':(V+'Strings/Viola Section/trem',r'_v(\d)',12,'sus'),
'ctrem':(V+'Strings/Cello Section/trem',r'_v(\d)',12,'sus'),
'btrem':(V+'Strings/Solo Contrabass/Trem',r'_v(\d)',12,'sus'),
'cspic':(V+'Strings/Cello Section/spic',r'_v(\d)',12,'hit'),
'aspic':(V+'Strings/Viola Section/spic',r'_v(\d)',12,'hit'),
'vspic':(V+'Strings/Violin Section/Spic',r'_v(\d)',12,'hit'),
'bspic':(V+'Strings/Solo Contrabass/Spic',r'_v(\d)',12,'hit'),
'vpizz':(V+'Strings/Violin Section/Pizz',r'_v(\d)',12,'hit'),
'apizz':(V+'Strings/Viola Section/pizz',r'_v(\d)',12,'hit'),
'cpizz':(V+'Strings/Cello Section/pizzT',r'_v(\d)',12,'hit'),
'bpizz':(V+'Strings/Solo Contrabass/Pizz',r'_v(\d)',12,'hit'),
'harp':(CH+'Composite Chordophones/Concert Harp',r'_(p|mp|mf|f)\d\.',0,'hit'),
'piano':(CH+'Zithers/Grand Piano, Steinway B/Sus',r'_vl(\d)',0,'hit'),
'upright':(CH+'Zithers/Upright Piano, Knight/Sustains',r'_vl?(\d)',12,'hit'),
'tubbell':(ID+'Tubular Bells 1',r'_(pp|p|f|ff|fff)_',12,'bell'),
'tubbell2':(ID+'Tubular Bells 2',r'_v(\d)',0,'bell'),
'handchime':(ID+'Hand Chimes',None,12,'hit'),
'glock':(ID+'Glockenspiel',r'_(soft|medium|loud)_',12,'hit'),
'bowvib':(ID+'Vibraphone/Bowed',None,12,'sus'),
'vibes':(ID+'Vibraphone/Soft Mallets',r'_v(?:l)?(\d)',12,'hit'),
'wine':(C+'Idiophones/Friction Idiophones/Wine Glasses/Sustains/Slow',None,12,'sus'),
'kalimba':(C+'Idiophones/Plucked Idiophones/Kalimba, Kenya',None,12,'hit'),
}
N={'C':0,'D':2,'E':4,'F':5,'G':7,'A':9,'B':11}
ORD={'pp':0,'p':1,'mp':2,'mf':3,'f':4,'ff':5,'fff':6,'soft':0,'medium':1,'loud':2}
def nn(s):
    m=re.match(r'([A-G])([#b]?)(\d)',s); return 12*(int(m[3])+1)+N[m[1]]+{'#':1,'b':-1,'':0}[m[2]]
def f0ref(m,sr,nom,kind):
    seg=m[int(.15*sr):int(2.2*sr)]
    if len(seg)<4000: seg=m[:int(.5*sr)]
    if len(seg)<1500: return nom,0
    n=1<<18; X=np.abs(np.fft.rfft(seg*np.hanning(len(seg)),n)); f=69; f=440*2**((nom-69)/12)
    est=[];w=[]
    hs={'sus':(1,2,3,4,5),'hit':(1,2,3),'bell':(2,3,4)}[kind]
    for h in hs:
        a,b=int(h*f*2**(-70/1200)*n/sr),int(h*f*2**(70/1200)*n/sr)+2
        if b>=len(X): break
        s=X[a:b]; p=s.argmax(); 
        q=(s>s.max()*.5); c=(np.arange(a,b)[q]*s[q]**2).sum()/(s[q]**2).sum()
        est.append(1200*np.log2(c*sr/n/h/f)); w.append(s.max())
    est=np.array(est);w=np.array(w)
    if kind=='bell': return nom+est[0]/100,w[0]/X.max()
    c=(est*w).sum()/w.sum(); return nom+c/100, w.max()/X.max()
def build(k):
    d,lr,off,kind=I[k]; fs=sorted(glob.glob(d+'/*.wav')); R=[]; 
    labs=[]
    for f in fs:
        b=os.path.basename(f); mm=re.search(r'(?:^|_)([A-G][#b]?\d)(?=[_.])',b)
        if not mm: continue
        nom=nn(mm[1])+off; l=0
        if lr:
            q=re.search(lr,b)
            if not q: continue
            l=ORD.get(q[1],None); l=int(q[1]) if l is None else l
        y,sr=sf.read(f,always_2d=True,dtype='float32')
        if y.shape[1]==1: y=np.repeat(y,2,1)
        y=y[:,:2]
        if sr!=44100: y=ss.resample_poly(y,44100,sr,axis=0).astype('f4'); sr=44100
        y=ss.sosfiltfilt(ss.butter(2,max(20,440*2**((nom-69)/12)*.45),'hp',fs=sr,output='sos'),y,axis=0).astype('f4')
        m=y.mean(1); 
        w=int(.02*sr) if kind!='sus' else int(.05*sr)
        r=np.sqrt(np.maximum(uf(m*m,w,mode='constant'),0)); mx=r.max()
        thr=.12 if kind=='sus' else .06
        on=int(np.argmax(r>mx*thr)); on=max(0,on-(w//2 if kind!='sus' else w//4))
        if kind!='sus':  # affine: premier échantillon > 3% du pic
            on=max(0,int(np.argmax(np.abs(m)>np.abs(m).max()*.03))-60)
        end=len(r)-int(np.argmax(r[::-1]>mx*(.10 if kind=='sus' else .0012)))
        root,conf=f0ref(m[on:],sr,nom,kind)
        if conf<.04: print('  ignoré/peu fiable',k,b,round(conf,3)); 
        if conf<.04 and k=='clarinet': continue
        if k in('btrem','bpizz'): root=nom
        if kind=='sus':   # égalise l'évolution lente de l'intensité (l'expression est jouée par le moteur)
            w2=int(.7*sr); q=m[on:end]; e2=np.sqrt(np.maximum(uf(q*q,w2,mode='nearest'),0))+1e-7
            a0=min(int(.35*sr),len(q)-1); e2[:a0]=e2[a0]; b0=max(a0+1,len(q)-int(.4*sr)); e2[b0:]=e2[b0-1]; g2=(np.median(e2)/e2)**.8; g2=np.clip(g2,.25,4); y=y.copy(); y[on:end]*=g2[:,None].astype('f4'); y[end:]*=g2[-1]; m=y.mean(1)
        s=m[on+int(.25*sr):on+int(3*sr)] if kind=='sus' else None
        lev=np.sqrt((s**2).mean()) if kind=='sus' else np.sqrt(np.maximum(uf(m*m,4410,mode='constant'),0)).max()
        y=y[on:min(end+2000,on+int(14*sr) if kind=='sus' else on+int(16*sr))]*(.1/max(lev,1e-6))
        n=min(len(y),1500); y[-n:]*=np.linspace(1,0,n,dtype='f4')[:,None]
        a=min(len(y),64); y[:a]*=np.linspace(0,1,a,dtype='f4')[:,None]
        R.append(dict(root=root,nom=nom,l=l,data=np.ascontiguousarray(y),name=b,conf=conf,lev=20*np.log10(lev)))
    ls=sorted({r['l'] for r in R}); 
    for r in R: r['lay']=(ls.index(r['l'])+.5)/len(ls)
    # bruit: couches ; rr
    out=dict(name=k,kind=kind,regions=R,nl=len(ls)); pickle.dump(out,open(M+f'cache/{k}.pkl','wb'),4)
    dev=[round((r['root']-r['nom'])*100) for r in R]
    return f"{k:11s} n={len(R):3d} couches={len(ls)} midi {min(r['nom'] for r in R)}-{max(r['nom'] for r in R)} dev cents min{min(dev)} max{max(dev)} med{int(np.median(dev))} niv {min(r['lev'] for r in R):.0f}..{max(r['lev'] for r in R):.0f} dBFS dur {min(len(r['data']) for r in R)/44100:.1f}-{max(len(r['data']) for r in R)/44100:.1f}"
def special():
    Vp=V+'VSCO 1 Percussion/'; import glob as g
    def one(name,files,kind='hit',maxs=9,noms=None):
        R=[]
        for i,f in enumerate(files):
            y,sr=sf.read(f,always_2d=True,dtype='float32'); y=np.repeat(y,2,1) if y.shape[1]==1 else y[:,:2]
            if sr!=44100: y=ss.resample_poly(y,44100,sr,axis=0).astype('f4')
            m=np.abs(y.mean(1)); on=max(0,int(np.argmax(m>m.max()*.02))-80); y=y[on:on+int(maxs*44100)]; r=np.sqrt(np.convolve(y.mean(1)**2,np.ones(4410)/4410,'same')).max(); y=y*(.1/r); n=min(3000,len(y)); y[-n:]*=np.linspace(1,0,n,dtype='f4')[:,None]
            nom=60 if noms is None else noms[i]; R.append(dict(root=float(nom),nom=nom,l=i if noms is None else 0,lay=(i+.5)/len(files) if noms is None else .5,data=np.ascontiguousarray(y),name=os.path.basename(f),lev=0,conf=1)); print(name,os.path.basename(f),round(len(y)/44100,2),'pic à',round(float(np.argmax(np.convolve(y.mean(1)**2,np.ones(4410),'same')))/44100,2))
        pickle.dump(dict(name=name,kind=kind,regions=R,nl=len(files)),open(M+f'cache/{name}.pkl','wb'),4)
    c=Vp+'varMetal/Cymbals/susp/'
    one('cymroll',[c+'susp_hit_softmall_roll2_cresc.wav']); one('cymsoft',[c+'susp_hit_softmall_p.wav',c+'susp_hit_softmall_mp.wav']); one('cymscrape',[c+'susp_FX_scrape_1.wav',c+'susp_FX_scrape_2.wav',c+'susp_FX_scrape_3.wav'])
    d=Vp+'drums/bass/'; one('bdrum',[d+x for x in('bdrum_ppp_1.wav','bdrum_pp_1.wav','bdrum_p_1.wav','bdrum_mp_1.wav','bdrum_f_1.wav','bdrum_ff_1.wav')]); one('bdmute',[d+x for x in('bdrum_muted_ppp_1.wav','bdrum_muted_pp_1.wav','bdrum_muted_mp_1.wav','bdrum_muted_mf_1.wav','bdrum_muted_ff_1.wav')]); one('bdroll',[d+'bdrum_roll-quietest.wav',d+'bdrum_roll_quieter.wav',d+'bdrum_roll_long1.wav'])
    one('gong',[C+'Idiophones/Struck Idiophones/Gong 1/'+x for x in('gong_p.wav','gong_mf.wav')],maxs=14); one('gongscrape',[C+'Idiophones/Struck Idiophones/Gong 1/gong_scrape_mf.wav'],maxs=14)
    T=V+'Percussion/Timpani/'; 
    from f0t import f0low
    fs=[T+f'Timpani{i}_Hit_v3_rr1_Sum.wav' for i in range(1,6)]; one('timp',fs,noms=[f0low(f) for f in fs]); fs=[T+f'Rolls/Timpani{i}_Roll_v{4 if i==5 else 5}_rr1_Sum.wav' for i in range(1,6)]; one('timproll',fs,noms=[f0low(f) for f in fs],maxs=9)
if __name__=='__main__' and sys.argv[1:]==['special']: special()
elif __name__=='__main__':
    os.makedirs(M+'cache',exist_ok=True)
    with ProcessPoolExecutor(4) as ex:
        for s in ex.map(build,sys.argv[1:] or list(I)): print(s,flush=True)
