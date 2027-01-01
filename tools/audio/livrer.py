"""RENDU, NIVEAU, ENCODAGE.
  python3 livrer.py effets [préfixe...]     effets, gestes et évènements des lieux, livrés dans public/audio/sfx
  python3 livrer.py signatures              cloche, ombre reconnue, réveil d'écho (recettes retenues par le créateur)
  python3 livrer.py fonds [préfixe...]      fonds, sources continues des lieux et couches de danger
  python3 livrer.py ajoute <id> <fichier...>  met à niveau et livre des sons faits ailleurs (voix, chien, veilleur) : une prise par fichier
  python3 livrer.py replis                  double en mp3 les boucles ogg de public/audio/music, pour les navigateurs qui ne lisent pas l'ogg
  python3 livrer.py manifeste               réécrit src/audio/manifest.ts d'après les fichiers présents
MP3 et non OGG : seul format décodé partout, y compris les vieux Safari et les fenêtres WebKit des applications de bureau."""
import sys,subprocess,zlib,re,glob
from lib import *
ICI=os.path.dirname(os.path.abspath(__file__)); DEPOT=os.path.abspath(os.path.join(ICI,'../..')); SFX=os.path.join(DEPOT,'public/audio/sfx')

def niveau(x,cible=-20.,plafond=-2.5,debut=.0015,fin=.05,coupe=False,stereo=False,bas=32,integre=False):
    """coupe-bas, silence de fin retiré, fondus, niveau momentané maximal, limiteur vrai-crête"""
    x=np.asarray(x,float); x=st(x) if x.ndim==1 else x
    if not stereo: x=np.repeat(x.mean(1)[:,None],2,1)
    x=hp(x,bas,2); m=np.abs(x).max(1); s=np.nonzero(m>m.max()*db(-58))[0][-1]+1; x=np.vstack([np.zeros((N(.0015),2)),x[:min(len(x),s+N(.02))]])
    x=fade(x,debut,min(fin,len(x)/SR*.5)); x=x*db(cible-lufs(x)[0 if integre else 1]); red=max(0,tp(x)-plafond); x=limit(x,plafond) if red>0 else x; return x,red
def encode(x,nom,stereo=False,q=4):
    w=os.path.join(ROOT,'wav',nom+'.wav'); y=x if stereo else x[:,:1]; wavfile.write(w,SR,(np.clip(y,-1,1)*32767).astype(np.int16)); os.makedirs(SFX,exist_ok=True)
    subprocess.run(['ffmpeg','-y','-loglevel','error','-i',w,'-c:a','libmp3lame','-q:a',str(q),'-map_metadata','-1','-fflags','+bitexact',os.path.join(SFX,nom+'.mp3')],check=True)
def livre(x,nom,q=4,**r):
    s=r.get('stereo',False); x,red=niveau(x,**r); encode(x,nom,s,q); i,m=lufs(x); print(f'{nom:22s} {len(x)/SR:5.2f}s M {m:6.1f} crête {tp(x):5.1f} limiteur {red:4.1f}',flush=True)
def replis():
    # une seconde du début est recopiée à la fin : le moteur boucle loin des bords, que le mp3 abîme
    d=os.path.join(DEPOT,'public/audio/music')
    # seuls les morceaux que TRACKS joue en ont besoin
    src=open(os.path.join(DEPOT,'src/audio/tracks.ts')).read(); fichier=dict(re.findall(r"^  (\w+): \{ file: music\('(\w+)'\)",src,re.M)); joues={fichier[k] for k in re.findall(r'PROPOSITIONS\.(\w+)',src.split('export const TRACKS')[1])}
    for f in glob.glob(d+'/*.mp3'):
        if os.path.basename(f)[:-4] not in joues: os.remove(f)
    for f in sorted(os.path.join(d,n+'.ogg') for n in joues):
        w=os.path.join(ROOT,'wav','_repli.wav'); subprocess.run(['ffmpeg','-y','-loglevel','error','-i',f,'-c:a','pcm_f32le',w],check=True); sr,x=wavfile.read(w); wavfile.write(w,sr,np.vstack([x,x[:sr]]).astype(np.float32))
        subprocess.run(['ffmpeg','-y','-loglevel','error','-i',w,'-c:a','libmp3lame','-q:a','4','-map_metadata','-1',f[:-3]+'mp3'],check=True); print(os.path.basename(f),len(x)/sr,'s')
    os.remove(w)
def graine(nom): return np.random.default_rng(zlib.crc32(nom.encode()))
def choisis(noms,filtres): return [n for n in noms if not filtres or any(n.startswith(f) for f in filtres)]
def manifeste():
    prises={}
    for f in sorted(os.listdir(SFX)):
        m=re.fullmatch(r'(.+)_(\d+)\.mp3',f)
        if m: prises.setdefault(m[1],[]).append(int(m[2]))
    lignes=''.join(f'  {k}: {len(v)},\n' for k,v in sorted(prises.items()) if sorted(v)==list(range(1,len(v)+1))); trous=[k for k,v in prises.items() if sorted(v)!=list(range(1,len(v)+1))]
    open(os.path.join(DEPOT,'src/audio/manifest.ts'),'w').write('/** Nombre de prises par son. Écrit par tools/audio/livrer.py manifeste : ne pas modifier à la main. */\nexport const TAKES: Record<string, number> = {\n'+lignes+'};\n')
    print('manifeste :',len(prises),'sons',('numérotation à trous : '+str(trous)) if trous else '')

if __name__=='__main__':
    quoi,*f=sys.argv[1:] or ['']
    if quoi=='effets':
        import prises; from effets import SONS; import gestes,lieux,quartier,bronze,matin,plume,soleil,theatre,costume,murs,attelage,capture,peur,enregistres
        for id in choisis(SONS,f):
            fn,n,r=SONS[id]; prises.POUR=id
            for k in range(n): livre(fn(graine(f'{id}{k}'),k),f'{id}_{k+1}',**{c:v[k] if isinstance(v,tuple) else v for c,v in r.items()})   # un réglage en liste change d'une prise à l'autre
            prises.note()
    elif quoi=='signatures':
        import signatures as s
        livre(s.cloche(),'bell_1',3,cible=-14.5,stereo=True,fin=1.2); livre(s.reconnue(),'belief_lock_1',3,cible=-16,stereo=True,fin=.8); livre(s.reveil(),'echo_in_1',3,cible=-16,stereo=True,fin=.8,debut=.02)
    elif quoi=='fonds':
        import prises; from fonds import FONDS; import lieux,quartier,bronze,matin,plume,soleil,theatre,murs,attelage,capture
        for id in choisis(FONDS,f): fn,r=FONDS[id]; nom=id.replace('#','_') if '#' in id else id+'_1'; prises.POUR=id.split('#')[0]; livre(fn(graine(id)),nom,**{'q':7 if r.get('stereo') else 5,'cible':-22,'integre':True,'debut':.01,'fin':.01,**r}); prises.note()
    elif quoi=='ajoute':
        id,*fs=f
        for k,p in enumerate(fs): sr,x=wavfile.read(p); x=x/(2.**31 if x.dtype==np.int32 else 2.**15); x=x if sr==SR else sg.resample_poly(x,SR,sr,axis=0); livre(x,f'{id}_{k+1}',3,cible=-19,stereo=x.ndim==2 and id.startswith('watcher'),fin=.1)
    elif quoi=='replis': replis(); sys.exit()
    elif quoi!='manifeste': sys.exit(__doc__)
    manifeste()
