"""ENREGISTREMENTS LIBRES (CC0, domaine public) dont sortent les voix, le chien et le veilleur.
Rien n'est stocké dans le dépôt : chaque fichier est pris à son adresse la première fois, puis gardé dans $ECHOES_SON/sources.
  python3 sources.py     réécrit le tableau de docs/CREDITS.md, entre ses deux repères"""
import os,re,sys,urllib.parse,subprocess,tempfile
ICI=os.path.dirname(os.path.abspath(__file__)); CACHE=os.path.join(os.environ.get('ECHOES_SON',os.path.join(tempfile.gettempdir(),'echoes-son')),'sources')
BASE={'oga':'https://raw.githubusercontent.com/zuujis-cc0/opengameart-sound-effect-{}/HEAD/','esc':'https://raw.githubusercontent.com/karolpiczak/ESC-50/master/audio/','lj':'https://raw.githubusercontent.com/coqui-ai/TTS/dbf1a08a0d4e47fdad6172e433eeb34bc6b13b4e/tests/data/ljspeech/wavs/'}
PAGE={'oga':'https://opengameart.org/content/{}','esc':'https://freesound.org/s/{}/'}
# dossier du miroir : (numéro du miroir, titre, auteur)
OGA={
 'creepy-incoherent-chanting':(10,'Creepy Incoherent Chanting','OwlishMedia'),'voice-clip-packs-for-visual-novels-and-rpgs':(10,'Voice Clip Packs for Visual Novels and RPGs','cicifyre'),'sound-effects-pack':(10,'Sound Effects Pack','OwlishMedia'),
 '80-cc0-creture-sfx-2':(10,'80 CC0 creture SFX #2','rubberduck'),'female-scream-1':(8,'Female Scream 1','Nocturnal_Vanguard'),'female-exasperated-yell':(8,'Female Exasperated Yell','Nocturnal_Vanguard'),
 'female-hurt-grunts-groans':(8,'Female Hurt Grunts & Groans','Nocturnal_Vanguard'),'girly-scream':(12,'Girly Scream','Ferk'),'undead-moans':(10,'Undead Moans','AntumDeluge'),
 'dog-sounds':(11,'Dog sounds','pauliuw'),'dog-snarl-grunt-grumble':(11,'Dog Snarl Grunt Grumble','qubodup'),'dog-grunt':(11,'Dog Grunt','qubodup'),
 'breaking-rock':(9,'Breaking Rock','themightyglider'),'moving-boulder':(9,'Moving Boulder','themightyglider'),'stone-door':(8,'Stone Door','bonebrah'),'earthquake-and-open-sesame':(11,'Earthquake and Open sesame','mieki256'),'stone-rock-or-wood-moved-sound':(12,'Stone, rock or wood moved sound','pauliuw'),
 '75-cc0-breaking-falling-hit-sfx':(10,'75 CC0 breaking / falling / hit sfx','rubberduck'),'100-cc0-sfx':(10,'100 CC0 SFX','rubberduck'),'80-cc0-rpg-sfx':(10,'80 CC0 RPG SFX','rubberduck'),'chain-winch-sounds':(11,'Chain winch sounds','bart'),
}
# extraits Freesound tels que découpés par ESC-50 : (titre, auteur) ; licence donnée extrait par extrait dans son fichier LICENSE
ESC={
 '4-164243-A-26':('Young girl laughing uncontrollably','caculo'),'2-87412-A-24':('woman cough','bowlingballout'),'3-142604-A-24':('cough1','loisgwenllian'),'4-155650-A-24':('Cough','poorenglishjuggler'),
 '3-108160-A-23':('Breath_Woman','audione'),'2-95567-A-23':('breathing_female','Kuroseishin'),'4-191687-A-0':('Dog Barks','UnderlinedDesigns'),'2-114587-A-0':('Buddy Bark','InDaHouse20'),'5-9032-A-0':('Dog bark2','MisterTood'),'5-203128-A-0':('Toupie1','Pierre Grandjean'),'5-203128-B-0':('Toupie1','Pierre Grandjean'),
 '3-152007-A-20':('babys crying','winsx87'),'3-152007-B-20':('babys crying','winsx87'),'3-152007-E-20':('babys crying','winsx87'),'4-185575-C-20':('Crying baby','ciccarelli'),'5-235593-A-23':('Girl_Heavy_Breathing','tcrocker68'),'5-234335-A-23':('Breath','mcroce'),
}
CV='voice-clip-packs-for-visual-novels-and-rpgs/Free Voice Clips Pack - Mature Female/Free Voice Clips Pack - Mature Female/noises/'; HU='sound-effects-pack/Owlish Media Sound Effects/Human/'; H75='75-cc0-breaking-falling-hit-sfx/sfx_breaking_and_falling/bfh1_'; C100='100-cc0-sfx/100-CC0-SFX_0/'
FICHIER={
 **{f'lj{i}':('lj',f'LJ001-{i:04d}.wav') for i in range(1,33)}, **{f'psalmodie{i}':('oga',f'creepy-incoherent-chanting/Creepychanting/chant{i}.wav') for i in range(1,17)}, **{f'rale{i}':('oga',f'undead-moans/undead-moans/undead-{i}.ogg') for i in range(1,5)}, **{f'gorge{i}':('oga',f'80-cc0-creture-sfx-2/80-CC0-creature-sfx-2/human_0{i}.ogg') for i in range(1,9)},
 **{k:('oga',v) for k,v in {
  'soupir1':CV+'sigh1.wav','soupir2':CV+'sigh2.wav','rire_mure':CV+'laugh.wav','cri':'female-scream-1/female_scream_1.ogg','colere':'female-exasperated-yell/female_exasperated_yell.ogg',
  'souffle_f':HU+'breath-female.wav','souffle_f2':HU+'breath-female2.wav','souffle_h':HU+'breath-male.wav','gorgee':HU+'drink-sip-and-swallow.wav','baille':HU+'yawn2.wav',
  'plaintes':'female-hurt-grunts-groans/female_hurt_grunts_groans_1.ogg','strident':'girly-scream/wscream_2_0.wav',
  'chien_triste':'dog-sounds/dog/Dog/Sad Dog.wav','chien_triste2':'dog-sounds/dog/Dog/Sad Dog 1.wav','chien_gronde':'dog-sounds/dog/Dog/Dog 2.wav','chien_gros':'dog-sounds/dog/Dog/Dog.wav','grogne1':'dog-snarl-grunt-grumble/dog_0/dog/dog-growl.flac','grogne2':'dog-snarl-grunt-grumble/dog_0/dog/dog-grumble.flac','grogne3':'dog-snarl-grunt-grumble/dog_0/dog/dog-snarl.flac','grogne4':'dog-grunt/dog-frieda-grunt-96khz-01.flac',
  'casse':'breaking-rock/rock_break_0.ogg','chute':'moving-boulder/boulder_drop_0.ogg','bloc':'moving-boulder/move_boulder_0.ogg','porte':'stone-door/stone_door.ogg','seisme':'earthquake-and-open-sesame/shake.flac','frott':'stone-rock-or-wood-moved-sound/stone_rock_or_wood_moved.mp3',
  'h7':H75+'hit_07.ogg','bois':H75+'wood_hit_02.ogg','c1':H75+'rock_breaking_01.ogg','c2':H75+'rock_breaking_02.ogg','c3':H75+'rock_breaking_03.ogg','f1':H75+'rock_falling_01.ogg','f2':H75+'rock_falling_02.ogg','f3':H75+'rock_falling_03.ogg','metal':H75+'metal_hit_02.ogg',
  'gong':C100+'gong_02.ogg','d1':C100+'dishes_01.ogg','d3':C100+'dishes_03.ogg','d4':C100+'dishes_04.ogg','chaine':'80-cc0-rpg-sfx/80-CC0-RPG-SFX_0/chain_03.ogg','treuil':'chain-winch-sounds/winch/winch - Marker #7.wav','treuil2':'chain-winch-sounds/winch/winch - Marker 2.wav'}.items()},
 **{k:('esc',v+'.wav') for k,v in {'rire_fille':'4-164243-A-26','toux1':'2-87412-A-24','toux2':'3-142604-A-24','toux3':'4-155650-A-24','halete1':'3-108160-A-23','halete2':'2-95567-A-23','halete3':'5-234335-A-23','aboie':'4-191687-A-0','buddy':'2-114587-A-0','petit_chien':'5-9032-A-0','toupie1':'5-203128-A-0','toupie2':'5-203128-B-0','larmes1':'3-152007-A-20','larmes2':'3-152007-B-20','larmes3':'3-152007-E-20','larmes4':'4-185575-C-20','halete4':'5-235593-A-23'}.items()},
}
SERVIS=set()   # ce qui a vraiment servi : c'est cela qu'on crédite
def chemin(cle):
    lot,f=FICHIER[cle]; p=os.path.join(CACHE,lot,f)
    if not os.path.exists(p):
        os.makedirs(os.path.dirname(p),exist_ok=True); url=(BASE[lot].format(OGA[f.split('/')[0]][0]) if lot=='oga' else BASE[lot])+urllib.parse.quote(f); subprocess.run(['curl','-sSfL','-m','90','-o',p+'.part',url],check=True); os.replace(p+'.part',p)
    SERVIS.add(cle); return p
def credits(usage):
    """usage : {clé: {identifiants de sons}} ; une ligne par oeuvre"""
    L={}
    for cle,ids in usage.items():
        lot,f=FICHIER[cle]
        if lot=='lj': k=('LJ Speech, extraits LJ001','Linda Johnson (LibriVox), corpus de Keith Ito','domaine public','https://keithito.com/LJ-Speech-Dataset/')
        elif lot=='oga': _,t,a=OGA[f.split('/')[0]]; k=(t,a,'CC0 1.0',PAGE['oga'].format(f.split('/')[0]))
        else: t,a=ESC[f[:-4]]; k=(t,a,'CC0 1.0',PAGE['esc'].format(f.split('-')[1]))
        L.setdefault(k,set()).update(ids)
    return '\n'.join(f'| [{t}]({p}) | {a} | {l} | {", ".join(f"`{i}`" for i in sorted(s))} |' for (t,a,l,p),s in sorted(L.items(),key=lambda q:(sorted(q[1])[0],q[0])))
