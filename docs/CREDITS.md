# Crédits et licences


## Musiques composées pour le jeu (`public/audio/music/`)

Morceaux originaux, écrits par code (`tools/music/`). Aucune mélodie existante n'est reprise.

| Banque d'instruments | Auteur | Licence | Utilisée pour |
|---|---|---|---|
| [VSCO 2 Community Edition](https://github.com/sgossner/VSCO-2-CE) | Versilian Studios | CC0 1.0 | cordes, vents, cor, trombone, percussions |
| [Versilian Community Sample Library](https://github.com/sgossner/VCSL) | Versilian Studios | CC0 1.0 | harpe, pianos, cloches, glockenspiel, vibraphone, gong, flûte à bec |
| Karoryfer x bigcat cello | Karoryfer Samples, bigcat Instruments | CC0 1.0 | violoncelle solo |
| FluidR3 GM | © 2000-2002, 2008 Frank Wen, © 2008 Toby Smithe | MIT | choeurs |

Pour régénérer les morceaux, il faut retélécharger ces banques (environ 5 Go), adapter le chemin `M` en tête de `engine.py`, `bank.py` et `export.sh`, préparer les instruments avec `bank.py`, puis lancer `all.sh` et `export.sh`.

## Voix, chien et veilleur (`public/audio/sfx/` : `mother_*`, `child_*`, `old_*`, `man_call_*`, `washer_scream_*`, `dying_*`, `boy_*`, `sufferer_*`, `elder_*`, `breath_giant_*`, `dog_*`, `watcher_*`)

Montés par code (`tools/audio/personnages/`) à partir d'enregistrements CC0 ou du domaine public, retournés, ralentis ou réaccordés. Personne n'y parle une langue réelle.

<!-- personnages -->
| Enregistrement | Auteur | Licence | Sert à |
|---|---|---|---|
| [Frightened Breathing.aiff](https://freesound.org/s/112557/) | nickrave | CC0 1.0 | `boy_breath`, `boy_cry` |
| [babys crying](https://freesound.org/s/152007/) | winsx87 | CC0 1.0 | `boy_breath`, `boy_cry`, `dying_terror`, `mother_scream`, `mother_sob`, `sufferer_moan` |
| [breath.wav](https://freesound.org/s/30709/) | UncleSigmund | CC0 1.0 | `boy_breath`, `boy_laugh`, `breath_giant`, `sufferer_breath` |
| [laugh.mp3](https://freesound.org/s/244526/) | smartxxd | CC0 1.0 | `boy_laugh` |
| [Man Snoring](https://freesound.org/s/233312/) | trentbh | CC0 1.0 | `breath_giant` |
| [Snoring](https://freesound.org/s/151557/) | Erik Pritzens | CC0 1.0 | `breath_giant` |
| [human snore](https://freesound.org/s/236288/) | mffm | CC0 1.0 | `breath_giant` |
| [LJ Speech, extraits LJ001](https://keithito.com/LJ-Speech-Dataset/) | Linda Johnson (LibriVox), corpus de Keith Ito | domaine public | `child_call`, `child_two`, `dying_murmur`, `dying_relief`, `mother_hum`, `mother_voice`, `old_joy`, `old_voice`, `washer_scream` |
| [Cough](https://freesound.org/s/155650/) | poorenglishjuggler | CC0 1.0 | `child_cough` |
| [Sound Effects Pack](https://opengameart.org/content/sound-effects-pack) | OwlishMedia | CC0 1.0 | `child_cough`, `child_laugh`, `child_sob`, `child_two`, `dying_murmur`, `dying_relief`, `dying_terror`, `elder_grunt`, `mother_breath`, `mother_scream`, `old_joy`, `old_voice`, `sufferer_breath`, `sufferer_moan`, `sufferer_relief` |
| [cough1](https://freesound.org/s/142604/) | loisgwenllian | CC0 1.0 | `child_cough` |
| [woman cough](https://freesound.org/s/87412/) | bowlingballout | CC0 1.0 | `child_cough` |
| [Young girl laughing uncontrollably](https://freesound.org/s/164243/) | caculo | CC0 1.0 | `child_laugh`, `child_two` |
| [Dog Barks](https://freesound.org/s/191687/) | UnderlinedDesigns | CC0 1.0 | `dog_bark`, `dog_happy` |
| [Dog Grunt](https://opengameart.org/content/dog-grunt) | qubodup | CC0 1.0 | `dog_growl` |
| [Dog Snarl Grunt Grumble](https://opengameart.org/content/dog-snarl-grunt-grumble) | qubodup | CC0 1.0 | `dog_growl` |
| [Dog sounds](https://opengameart.org/content/dog-sounds) | pauliuw | CC0 1.0 | `dog_growl`, `dog_happy`, `dog_whine` |
| [Toupie1](https://freesound.org/s/203128/) | Pierre Grandjean | CC0 1.0 | `dog_growl` |
| [Breath_Woman](https://freesound.org/s/108160/) | audione | CC0 1.0 | `child_sob`, `dog_happy`, `dying_terror`, `mother_breath` |
| [Buddy Bark](https://freesound.org/s/114587/) | InDaHouse20 | CC0 1.0 | `dog_happy` |
| [Creepy Incoherent Chanting](https://opengameart.org/content/creepy-incoherent-chanting) | OwlishMedia | CC0 1.0 | `dying_murmur`, `dying_relief` |
| [80 CC0 creture SFX #2](https://opengameart.org/content/80-cc0-creture-sfx-2) | rubberduck | CC0 1.0 | `dying_relief` |
| [Voice Clip Packs for Visual Novels and RPGs](https://opengameart.org/content/voice-clip-packs-for-visual-novels-and-rpgs) | cicifyre | CC0 1.0 | `dying_relief`, `mother_breath` |
| [Female Hurt Grunts & Groans](https://opengameart.org/content/female-hurt-grunts-groans) | Nocturnal_Vanguard | CC0 1.0 | `dying_terror` |
| [Girl_Heavy_Breathing](https://freesound.org/s/235593/) | tcrocker68 | CC0 1.0 | `dying_terror` |
| [Undead Moans](https://opengameart.org/content/undead-moans) | AntumDeluge | CC0 1.0 | `dying_terror` |
| [Male sick cough](https://freesound.org/s/146873/) | tgfcoder | CC0 1.0 | `elder_cough` |
| [Man Coughing.wav](https://freesound.org/s/125418/) | jyoung20 | CC0 1.0 | `elder_cough` |
| [Scorchers Foley Sounds](https://opengameart.org/content/scorchers-foley-sounds) | scorcher24 | CC0 1.0 | `elder_grunt`, `sufferer_breath`, `sufferer_relief` |
| [Proto-Germanic Voices](https://opengameart.org/content/proto-germanic-voices) | Andrettin | CC0 1.0 (licence indiquée par le miroir, page d'origine non vérifiée) | `man_call` |
| [Girly Scream](https://opengameart.org/content/girly-scream) | Ferk | CC0 1.0 | `mother_scream`, `washer_scream` |
| [Crying baby](https://freesound.org/s/185575/) | ciccarelli | CC0 1.0 | `child_sob`, `mother_sob` |
| [More baby noises...](https://freesound.org/s/187207/) | k3pp | CC0 1.0 | `sufferer_moan` |
| [100 CC0 SFX](https://opengameart.org/content/100-cc0-sfx) | rubberduck | CC0 1.0 | `watcher_alert`, `watcher_slam`, `watcher_step` |
| [75 CC0 breaking / falling / hit sfx](https://opengameart.org/content/75-cc0-breaking-falling-hit-sfx) | rubberduck | CC0 1.0 | `watcher_alert`, `watcher_slam`, `watcher_step`, `watcher_toll` |
| [80 CC0 RPG SFX](https://opengameart.org/content/80-cc0-rpg-sfx) | rubberduck | CC0 1.0 | `watcher_alert`, `watcher_slam`, `watcher_step`, `watcher_toll` |
| [Breaking Rock](https://opengameart.org/content/breaking-rock) | themightyglider | CC0 1.0 | `watcher_alert`, `watcher_slam`, `watcher_step` |
| [Chain winch sounds](https://opengameart.org/content/chain-winch-sounds) | bart | CC0 1.0 | `watcher_alert`, `watcher_step`, `watcher_toll` |
| [Moving Boulder](https://opengameart.org/content/moving-boulder) | themightyglider | CC0 1.0 | `watcher_alert`, `watcher_slam`, `watcher_step` |
| [Stone Door](https://opengameart.org/content/stone-door) | bonebrah | CC0 1.0 | `watcher_alert`, `watcher_step` |
| [Stone, rock or wood moved sound](https://opengameart.org/content/stone-rock-or-wood-moved-sound) | pauliuw | CC0 1.0 | `watcher_step` |
<!-- /personnages -->

Les sons d'OpenGameArt ont été pris sur un miroir GitHub (`zuujis-cc0`), qui recopie auteur, licence et page d'origine. Les clips de Freesound viennent du corpus ESC-50 : l'ensemble du corpus est sous CC BY-NC, mais chaque clip garde la licence de son auteur, et seuls des clips marqués CC0 ont été pris.

## Gestes et sons des lieux (`public/audio/sfx/`)

Les effets sont écrits par code (`tools/audio/`) : chocs, frottements, eau et vent calculés, mêlés pour certains à des extraits d'enregistrements libres, filtrés, ralentis et superposés. Un son absent de ce tableau est entièrement calculé.
Les fichiers d'OpenGameArt sont pris dans la copie CC0 [zuujis-cc0](https://github.com/zuujis-cc0), ceux de Freesound dans [ESC-50](https://github.com/karolpiczak/ESC-50), dont le fichier LICENSE donne la licence extrait par extrait. Le tableau est écrit par `tools/audio/prises.py`.

<!-- gestes et lieux : début -->
| Enregistrement | Auteur | Licence | Sons où il entre |
|---|---|---|---|
| [10 Slime/Water Monster/Water](https://opengameart.org/content/10-slimewater-monsterwater) | StarNinjas | CC0 1.0 | `pas_mouille`, `vase` |
| [100 CC0 metal and wood SFX](https://opengameart.org/content/100-cc0-metal-and-wood-sfx) | rubberduck | CC0 1.0 | `audience`, `capture_ecrase`, `forge`, `grille_claque`, `item_drop_bois`, `land`, `lantern_lower`, `lantern_raise`, `lantern_swing`, `marteau`, `mille_volets`, `pierre_travaille`, `plank_fall`, `seat_up` |
| [111224_04 wind.WAV](https://freesound.org/s/179496/) | toiletrolltube | CC0 1.0 | `courant`, `margelle` |
| [1125coughing.wav](https://freesound.org/s/63679/) | sagetyrtle | CC0 1.0 | `audience_cough` |
| [12 wet towel hitting/falling/punching floor sounds](https://opengameart.org/content/12-wet-towel-hittingfallingpunching-floor-sounds) | qubodup | CC0 1.0 | `capture_ecrase`, `linge_lourd` |
| [20 Rustles of dry leaves](https://opengameart.org/content/20-rustles-dry-leaves) | qubodup | CC0 1.0 | `ruban` |
| [202 More Sound Effects](https://opengameart.org/content/202-more-sound-effects) | OwlishMedia | CC0 1.0 | `bag_close`, `bag_open`, `chiffon`, `curtain_fall`, `foule_ombres`, `grip`, `item_drop_tissu`, `land`, `ombres_plongent`, `souffle_manches`, `sur_tissu` |
| [25 CC0 mud sfx](https://opengameart.org/content/25-cc0-mud-sfx) | rubberduck | CC0 1.0 | `capture_ecrase`, `step_dirt`, `sur_terre` |
| [40 CC0 water / splash / slime SFX](https://opengameart.org/content/40-cc0-water-splash-slime-sfx) | rubberduck | CC0 1.0 | `capture_ecrase`, `sur_eau` |
| [68 Workshop Sounds](https://opengameart.org/content/68-workshop-sounds) | bart | CC0 1.0 | `forge` |
| [75 CC0 breaking / falling / hit sfx](https://opengameart.org/content/75-cc0-breaking-falling-hit-sfx) | rubberduck | CC0 1.0 | `forge` |
| [80 CC0 creature SFX](https://opengameart.org/content/80-cc0-creature-sfx) | rubberduck | CC0 1.0 | `audience_cough` |
| [8am.wav](https://freesound.org/s/204618/) | jareilly | CC0 1.0 | `gue` |
| [adding salt](https://opengameart.org/content/adding-salt) | TinyWorlds | CC0 1.0 | `sun_fade`, `sun_pale`, `sun_wake` |
| [Applause in a large hall or church](https://opengameart.org/content/applause-in-a-large-hall-or-church) | eXpl0it3r | CC0 1.0 | `applause`, `applause_below`, `applause_end` |
| [Baoding Balls](https://opengameart.org/content/baoding-balls) | OO | CC0 1.0 | `arbre`, `lampions` |
| [Book Flip Sounds](https://opengameart.org/content/book-flip-sounds) | Voltiment555 | CC0 1.0 | `livre_leve`, `page_dechire`, `page_tourne` |
| [Chain winch sounds](https://opengameart.org/content/chain-winch-sounds) | bart | CC0 1.0 | `chainon` |
| [Clap.mp3](https://freesound.org/s/76408/) | therabidfrog | CC0 1.0 | `applause_end`, `clap` |
| [Cough](https://freesound.org/s/204604/) | pikachu09 | CC0 1.0 | `audience_cough` |
| [Cough](https://freesound.org/s/209719/) | Bramdv | CC0 1.0 | `audience_cough` |
| [Cough 2.wav](https://freesound.org/s/154443/) | ecfike | CC0 1.0 | `audience_cough` |
| [Cough!](https://freesound.org/s/169726/) | qubodup | CC0 1.0 | `audience_cough` |
| [cough.wav](https://freesound.org/s/123896/) | Sempoo | CC0 1.0 | `audience_cough` |
| [Cough.wav](https://freesound.org/s/208761/) | Harris85 | CC0 1.0 | `audience_cough` |
| [coughing](https://freesound.org/s/184871/) | Eelke | CC0 1.0 | `audience_cough` |
| [Coughing Cough.wav](https://freesound.org/s/157296/) | husky70 | CC0 1.0 | `audience_cough` |
| [Creaking pier](https://freesound.org/s/191497/) | morosopher | CC0 1.0 | `poulie` |
| [creaking-wood-screws.AIF](https://freesound.org/s/123712/) | alienistcog | CC0 1.0 | `poutre` |
| [distant cough.mp3](https://freesound.org/s/98676/) | TheWah | CC0 1.0 | `audience_cough` |
| [Dock,Wood,Creak,Water,Laping.wav](https://freesound.org/s/91912/) | Filipe Chagas | CC0 1.0 | `roue_bois` |
| [Dripping water loop](https://opengameart.org/content/dripping-water-loop) | qubodup | CC0 1.0 | `suintement` |
| [Fabric Rustling](https://opengameart.org/content/fabric-rustling) | Iochi Glaucus | CC0 1.0 | `bag_close`, `bag_open`, `cape`, `grip`, `item_drop_tissu`, `item_refuse`, `journal_close`, `kneel`, `land`, `lantern_lower`, `lantern_raise`, `lantern_swing`, `rise`, `step_cloth`, `sur_tissu`, `touch` |
| [Footsteps Leather, Cloth, Armor](https://opengameart.org/content/footsteps-leather-cloth-armor) | HaelDB | CC0 1.0 | `grelot`, `souffle_manches` |
| [kast_extreem_kraken.mp3](https://freesound.org/s/103401/) | stijnjobse | CC0 1.0 | `poutre`, `volet` |
| [Knakande dörr.wav](https://freesound.org/s/94355/) | Ryding | CC0 1.0 | `poutre` |
| [Loopable Dungeon Ambience](https://opengameart.org/content/loopable-dungeon-ambience) | JaggedStone | CC0 1.0 | `fond_puits` |
| [Male sick cough](https://freesound.org/s/146873/) | tgfcoder | CC0 1.0 | `audience_cough` |
| [mantelclock.wav](https://freesound.org/s/198965/) | photog123 | CC0 1.0 | `balancier` |
| [Metal Impact Sounds](https://opengameart.org/content/metal-impact-sounds) | BMacZero | CC0 1.0 | `forge` |
| [Metal Interactions](https://opengameart.org/content/metal-interactions) | qubodup | CC0 1.0 | `item_drop_metal` |
| [Mild Wind Background Noise](https://opengameart.org/content/mild-wind-background-noise) | Bashar3A | CC0 1.0 | `escalier` |
| [Rain in the Gutter Loop](https://opengameart.org/content/rain-gutter-loop) | Ogrebane | CC0 1.0 | `grille`, `water` |
| [roaring wind.aiff](https://freesound.org/s/117773/) | klangfabrik | CC0 1.0 | `arbre`, `corde_linge`, `courant` |
| [Scorchers Foley Sounds](https://opengameart.org/content/scorchers-foley-sounds) | scorcher24 | CC0 1.0 | `papier_mobile`, `vaisselle` |
| [Sea and river wave sounds](https://opengameart.org/content/sea-and-river-wave-sounds) | RandomMind | CC0 1.0 | `eau_noire`, `fond_lavoir`, `water` |
| [Sound Effects Pack](https://opengameart.org/content/sound-effects-pack) | OwlishMedia | CC0 1.0 | `applause_end`, `audience_cough`, `clap`, `mains_prises`, `plume_gratte`, `plume_trait`, `prompter_breath`, `souffle_bronze` |
| [Storm Arwen 2022](https://opengameart.org/content/storm-arwen-2022) | Tsorthan Grove | CC0 1.0 | `conduit`, `fond_dehors`, `fond_maison` |
| [Swamp Environment Audio](https://opengameart.org/content/swamp-environment-audio) | LokiF | CC0 1.0 | `bonde` |
| [tos1(16.01.2009).ogg](https://freesound.org/s/87794/) | aneolus | CC0 1.0 | `audience_cough` |
| [tos2(16.01.2009).ogg](https://freesound.org/s/87795/) | aneolus | CC0 1.0 | `audience_cough` |
| [tos6(16.01.2009).ogg](https://freesound.org/s/87799/) | aneolus | CC0 1.0 | `audience_cough` |
| [Various Paper Sound Effects](https://opengameart.org/content/various-paper-sound-effects) | Luckius | CC0 1.0 | `page_dechire` |
| [Versilian Community Sample Library](https://github.com/sgossner/VCSL) | Versilian Studios | CC0 1.0 | `forge`, `grelot`, `note_finale`, `souffle_bronze` |
| [Water dripping on metal.wav](https://freesound.org/s/166324/) | Adam_N | CC0 1.0 | `cuve` |
| [Water drop](https://freesound.org/s/156907/) | Elfman-Rox | CC0 1.0 | `linge_goutte` |
| [Water droplets](https://freesound.org/s/212604/) | l3ardoc | CC0 1.0 | `linge_goutte` |
| [Water Waves](https://opengameart.org/content/water-waves) | qubodup | CC0 1.0 | `bassin`, `clapot`, `clapot_pierre` |
| [water-drip-rhythm.aif](https://freesound.org/s/124564/) | alienistcog | CC0 1.0 | `suintement` |
| [Water_dripping_echoing.wav](https://freesound.org/s/166326/) | Adam_N | CC0 1.0 | `galerie` |
| [Waterflow Sound](https://opengameart.org/content/waterflow-sound) | TyberiusGames | CC0 1.0 | `gue` |
| [Wet Footsteps in Small Shower Cabin.wav](https://freesound.org/s/51147/) | RutgerMuller | CC0 1.0 | `pas_mouille` |
| [Wind](https://opengameart.org/content/wind) | IgnasD | CC0 1.0 | `margelle` |
| [wind1](https://opengameart.org/content/wind1) | Luke.RUSTLTD | CC0 1.0 | `breche` |
| [windy ambient noise](https://opengameart.org/content/windy-ambient-noise) | Some Weirdo | CC0 1.0 | `fenetre` |
| [winter wind 01a.aiff](https://freesound.org/s/117504/) | klangfabrik | CC0 1.0 | `escalier` |
| [Wood Wobbling & Rattling](https://opengameart.org/content/wood-wobbling-rattling) | qubodup | CC0 1.0 | `planches`, `sur_bois` |
<!-- gestes et lieux : fin -->
