"""PRISES DE SON LIBRES (CC0) des gestes et des lieux. Rien n'est stocké dans le dépôt : chaque fichier est pris à son adresse la première fois,
puis gardé dans $ECHOES_SON/sources. Ce qui sert vraiment est noté dans provenance.json, d'où sort le tableau de docs/CREDITS.md :
  python3 prises.py     réécrit ce tableau, entre ses deux repères"""
import json,os,subprocess,urllib.parse
import numpy as np
from scipy import signal as sg
from lib import SR,ROOT,hp,lp,fade,N
ICI=os.path.dirname(os.path.abspath(__file__)); CACHE=os.path.join(ROOT,'sources'); NOTES=os.path.join(ICI,'provenance.json')
# Versilian Community Sample Library : « vcsl/ », puis le chemin dans son dépôt. Toute la collection est CC0.
VCSL=('Versilian Community Sample Library','Versilian Studios','https://github.com/sgossner/VCSL')
# OpenGameArt : dossier (numéro du miroir GitHub zuujis-cc0, titre, auteur). Toute la collection du miroir est CC0.
OGA={
 '10-slimewater-monsterwater':(9,'10 Slime/Water Monster/Water','StarNinjas'),'100-cc0-metal-and-wood-sfx':(10,'100 CC0 metal and wood SFX','rubberduck'),'100-cc0-sfx':(10,'100 CC0 SFX','rubberduck'),
 '100-cc0-sfx-2':(9,'100 CC0 SFX #2','rubberduck'),'12-wet-towel-hittingfallingpunching-floor-sounds':(12,'12 wet towel hitting/falling/punching floor sounds','qubodup'),'20-rustles-dry-leaves':(12,'20 Rustles of dry leaves','qubodup'),
 '202-more-sound-effects':(10,'202 More Sound Effects','OwlishMedia'),'25-cc0-mud-sfx':(10,'25 CC0 mud sfx','rubberduck'),'40-cc0-water-splash-slime-sfx':(10,'40 CC0 water / splash / slime SFX','rubberduck'),'baoding-balls':(10,'Baoding Balls','OO'),
 'book-flip-sounds':(10,'Book Flip Sounds','Voltiment555'),'80-cc0-creature-sfx':(10,'80 CC0 creature SFX','rubberduck'),'applause-in-a-large-hall-or-church':(10,'Applause in a large hall or church','eXpl0it3r'),'adding-salt':(11,'adding salt','TinyWorlds'),'bubble-sound-effects':(9,'Bubble Sound Effects','BMacZero'),'chain-winch-sounds':(11,'Chain winch sounds','bart'),'dripping-water-loop':(12,'Dripping water loop','qubodup'),'fabric-rustling':(9,'Fabric Rustling','Iochi Glaucus'),
 'insect-sounds':(3,'Insect Sounds','fvcalderan'),'loopable-dungeon-ambience':(11,'Loopable Dungeon Ambience','JaggedStone'),'metal-interactions':(11,'Metal Interactions','qubodup'),'mild-wind-background-noise':(9,'Mild Wind Background Noise','Bashar3A'),
 'object-dropping-into-water-0':(11,'Object Dropping into Water','angeloyazar'),'rain-gutter-loop':(11,'Rain in the Gutter Loop','Ogrebane'),'scorchers-foley-sounds':(12,'Scorchers Foley Sounds','scorcher24'),
 'sea-and-river-wave-sounds':(10,'Sea and river wave sounds','RandomMind'),'skippy-fish-water-sound-collection':(11,'Skippy Fish Water Sound Collection','jcpmcdonald'),'steps-in-wood-floor':(10,'Steps in wood floor','mikeask'),
 '68-workshop-sounds':(11,'68 Workshop Sounds','bart'),'75-cc0-breaking-falling-hit-sfx':(10,'75 CC0 breaking / falling / hit sfx','rubberduck'),'footsteps-leather-cloth-armor':(11,'Footsteps Leather, Cloth, Armor','HaelDB'),'metal-impact-sounds':(9,'Metal Impact Sounds','BMacZero'),
 'sound-effects-pack':(10,'Sound Effects Pack','OwlishMedia'),'storm-arwen-2022':(8,'Storm Arwen 2022','Tsorthan Grove'),'swamp-environment-audio':(12,'Swamp Environment Audio','LokiF'),'tree-creaking':(9,'Tree Creaking','AntumDeluge'),'various-paper-sound-effects':(9,'Various Paper Sound Effects','Luckius'),'water-drops':(10,'Water Drops','CeoxBlackj'),'water-waves':(12,'Water Waves','qubodup'),
 'waterflow-sound':(9,'Waterflow Sound','TyberiusGames'),'wind':(11,'Wind','IgnasD'),'wind1':(12,'wind1','Luke.RUSTLTD'),'windy-ambient-noise':(3,'windy ambient noise','Some Weirdo'),'wood-wobbling-rattling':(12,'Wood Wobbling & Rattling','qubodup'),
}
# Freesound, extraits découpés par ESC-50 (karolpiczak/ESC-50) : titre et auteur ; licence CC0 donnée extrait par extrait dans son fichier LICENSE
ESC={
 '2-91912-A-33':('Dock,Wood,Creak,Water,Laping.wav','Filipe Chagas'),
 '2-91912-B-33':('Dock,Wood,Creak,Water,Laping.wav','Filipe Chagas'),
 '5-191497-A-33':('Creaking pier','morosopher'),
 '3-103401-A-33':('kast_extreem_kraken.mp3','stijnjobse'),
 '2-123712-A-33':('creaking-wood-screws.AIF','alienistcog'),
 '3-94355-A-33':('Knakande dörr.wav','Ryding'),
 '5-51149-A-25':('Footsteps Wooden Stairs Squeaking 1.wav','RutgerMuller'),
 '3-166324-A-15':('Water dripping on metal.wav','Adam_N'),
 '3-166326-A-15':('Water_dripping_echoing.wav','Adam_N'),
 '2-124564-A-15':('water-drip-rhythm.aif','alienistcog'),
 '4-212604-B-15':('Water droplets','l3ardoc'),
 '4-212604-C-15':('Water droplets','l3ardoc'),
 '3-156907-A-15':('Water drop','Elfman-Rox'),
 '4-204618-A-11':('8am.wav','jareilly'),
 '5-208810-A-11':('sea waves atmo.wav','monotraum'),
 '3-117504-A-16':('winter wind 01a.aiff','klangfabrik'),
 '5-179496-A-16':('111224_04 wind.WAV','toiletrolltube'),
 '5-179496-B-16':('111224_04 wind.WAV','toiletrolltube'),
 '5-117773-A-16':('roaring wind.aiff','klangfabrik'),
 '1-51147-A-25':('Wet Footsteps in Small Shower Cabin.wav','RutgerMuller'),
 '4-198965-A-38':('mantelclock.wav','photog123'),
 '5-202898-A-10':('EXT_RainInPuddle.wav','jongrubbs'),
 '1-63679-A-24':('1125coughing.wav','sagetyrtle'),
 '2-123896-A-24':('cough.wav','Sempoo'),
 '2-87794-A-24':('tos1(16.01.2009).ogg','aneolus'),
 '2-87795-A-24':('tos2(16.01.2009).ogg','aneolus'),
 '2-87799-A-24':('tos6(16.01.2009).ogg','aneolus'),
 '2-98676-A-24':('distant cough.mp3','TheWah'),
 '3-146873-A-24':('Male sick cough','tgfcoder'),
 '4-154443-A-24':('Cough 2.wav','ecfike'),
 '4-157296-A-24':('Coughing Cough.wav','husky70'),
 '4-169726-A-24':('Cough!','qubodup'),
 '5-184871-A-24':('coughing','Eelke'),
 '5-204604-A-24':('Cough','pikachu09'),
 '5-209719-A-24':('Cough','Bramdv'),
 '5-208761-A-24':('Cough.wav','Harris85'),
 '2-76408-A-22':('Clap.mp3','therabidfrog'),
}
def adresse(cle):
    if cle in ESC: return 'esc',cle+'.wav','https://raw.githubusercontent.com/karolpiczak/ESC-50/master/audio/'+cle+'.wav'
    if cle.startswith('vcsl/'): return 'vcsl',cle[5:],'https://raw.githubusercontent.com/sgossner/VCSL/HEAD/'+urllib.parse.quote(cle[5:])
    return 'oga',cle,f'https://raw.githubusercontent.com/zuujis-cc0/opengameart-sound-effect-{OGA[cle.split("/")[0]][0]}/HEAD/'+urllib.parse.quote(cle)
POUR=None; USAGE={}   # son en cours de rendu ; source -> sons
_lu={}
def _lis(cle,voies):
    lot,f,url=adresse(cle); p=os.path.join(CACHE,lot,f); USAGE.setdefault(cle,set()).add(POUR)
    if (p,voies) not in _lu:
        if not os.path.exists(p): os.makedirs(os.path.dirname(p),exist_ok=True); subprocess.run(['curl','-sSfL','-m','90','-o',p+'.part',url],check=True); os.replace(p+'.part',p)
        _lu[p,voies]=np.frombuffer(subprocess.run(['ffmpeg','-loglevel','error','-i',p,'-f','f32le','-ac',str(voies),'-ar',str(SR),'-'],capture_output=True,check=True).stdout,np.float32).astype(float)
    return _lu[p,voies]
def entier(cle):
    """la prise telle quelle, en stéréo"""
    return _lis(cle,2).reshape(-1,2).copy()
def prise(cle,a=0.,b=None,bas=None,haut=None,vit=1.,gain=None,i=.004,o=.02):
    """extrait [a, b] s, en mono. `vit` : lu plus vite (plus aigu) ou plus lentement ; `gain` : crête voulue"""
    x=_lis(cle,1)[N(a):N(b) if b else None]
    if vit!=1: x=sg.resample_poly(x,1000,int(round(1000*vit)))
    x=np.r_[np.zeros(64),x,np.zeros(64)]
    if bas: x=hp(x,bas)
    if haut: x=lp(x,haut)
    x=fade(x[64:-64],i,min(o,len(x)/SR/2)); return x*(gain/np.abs(x).max()) if gain else x
def note():
    """ajoute ce rendu au registre ; un son refait oublie ses anciennes sources"""
    d=json.load(open(NOTES)) if os.path.exists(NOTES) else {}; faits={i for s in USAGE.values() for i in s}
    d={k:[i for i in v if i not in faits] for k,v in d.items()}
    for k,s in USAGE.items(): d[k]=sorted(set(d.get(k,[]))|s)
    json.dump({k:v for k,v in sorted(d.items()) if v},open(NOTES,'w'),indent=1,ensure_ascii=False); USAGE.clear()
def tableau():
    L={}
    for k,ids in json.load(open(NOTES)).items():
        if k in ESC: q=(ESC[k][0],ESC[k][1],f'https://freesound.org/s/{k.split("-")[1]}/')
        elif k.startswith('vcsl/'): q=VCSL
        else: d=k.split('/')[0]; q=(OGA[d][1],OGA[d][2],f'https://opengameart.org/content/{d}')
        L.setdefault(q,set()).update(ids)
    return '\n'.join(['| Enregistrement | Auteur | Licence | Sons où il entre |','|---|---|---|---|']+[f'| [{t}]({p}) | {a} | CC0 1.0 | {", ".join(f"`{i}`" for i in sorted(s))} |' for (t,a,p),s in sorted(L.items(),key=lambda q:q[0][0].lower())])
if __name__=='__main__':
    p=os.path.join(ICI,'../../docs/CREDITS.md'); s=open(p).read(); A,B='<!-- gestes et lieux : début -->','<!-- gestes et lieux : fin -->'
    if A not in s: s=s.rstrip()+f"""

## Gestes et sons des lieux (`public/audio/sfx/`)

Les effets sont écrits par code (`tools/audio/`) : chocs, frottements, eau et vent calculés, mêlés pour certains à des extraits d'enregistrements libres, filtrés, ralentis et superposés. Un son absent de ce tableau est entièrement calculé.
Les fichiers d'OpenGameArt sont pris dans la copie CC0 [zuujis-cc0](https://github.com/zuujis-cc0), ceux de Freesound dans [ESC-50](https://github.com/karolpiczak/ESC-50), dont le fichier LICENSE donne la licence extrait par extrait. Le tableau est écrit par `tools/audio/prises.py`.

{A}
{B}
"""
    i,j=s.index(A)+len(A),s.index(B); open(p,'w').write(s[:i]+'\n'+tableau()+'\n'+s[j:])
