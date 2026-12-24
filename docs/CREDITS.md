# Crédits et licences


## Musiques composées pour le jeu (`public/audio/music/`)

Morceaux originaux, écrits par code (`tools/music/`). Aucune mélodie existante n'est reprise.

| Banque d'instruments | Auteur | Licence | Utilisée pour |
|---|---|---|---|
| [VSCO 2 Community Edition](https://github.com/sgossner/VSCO-2-CE) | Versilian Studios | CC0 1.0 | cordes, vents, cor, trombone, percussions |
| [Versilian Community Sample Library](https://github.com/sgossner/VCSL) | Versilian Studios | CC0 1.0 | harpe, pianos, cloches, glockenspiel, vibraphone, gong |
| Karoryfer x bigcat cello | Karoryfer Samples, bigcat Instruments | CC0 1.0 | violoncelle solo |
| FluidR3 GM | © 2000-2002, 2008 Frank Wen, © 2008 Toby Smithe | MIT | choeurs |

Pour régénérer les morceaux, il faut retélécharger ces banques (environ 5 Go), adapter le chemin `M` en tête de `engine.py`, `bank.py` et `export.sh`, préparer les instruments avec `bank.py`, puis lancer `all.sh` et `export.sh`.

## Voix, chien et veilleur (`public/audio/sfx/` : `mother_*`, `child_*`, `dying_*`, `dog_*`, `watcher_*`)

Montés par code (`tools/audio/personnages/`) à partir d'enregistrements CC0 ou du domaine public, retournés, ralentis ou réaccordés. Personne n'y parle une langue réelle.

<!-- personnages -->
| Enregistrement | Auteur | Licence | Sert à |
|---|---|---|---|
| [LJ Speech, extraits LJ001](https://keithito.com/LJ-Speech-Dataset/) | Linda Johnson (LibriVox), corpus de Keith Ito | domaine public | `child_call`, `dying_murmur`, `dying_relief`, `mother_voice` |
| [Cough](https://freesound.org/s/155650/) | poorenglishjuggler | CC0 1.0 | `child_cough` |
| [Sound Effects Pack](https://opengameart.org/content/sound-effects-pack) | OwlishMedia | CC0 1.0 | `child_cough`, `child_laugh`, `dying_murmur`, `dying_relief`, `dying_terror`, `mother_breath`, `mother_scream` |
| [cough1](https://freesound.org/s/142604/) | loisgwenllian | CC0 1.0 | `child_cough` |
| [woman cough](https://freesound.org/s/87412/) | bowlingballout | CC0 1.0 | `child_cough` |
| [Young girl laughing uncontrollably](https://freesound.org/s/164243/) | caculo | CC0 1.0 | `child_laugh` |
| [Dog Barks](https://freesound.org/s/191687/) | UnderlinedDesigns | CC0 1.0 | `dog_bark`, `dog_happy` |
| [Dog Grunt](https://opengameart.org/content/dog-grunt) | qubodup | CC0 1.0 | `dog_growl` |
| [Dog Snarl Grunt Grumble](https://opengameart.org/content/dog-snarl-grunt-grumble) | qubodup | CC0 1.0 | `dog_growl` |
| [Dog sounds](https://opengameart.org/content/dog-sounds) | pauliuw | CC0 1.0 | `dog_growl`, `dog_happy`, `dog_whine` |
| [Toupie1](https://freesound.org/s/203128/) | Pierre Grandjean | CC0 1.0 | `dog_growl` |
| [Breath_Woman](https://freesound.org/s/108160/) | audione | CC0 1.0 | `dog_happy`, `dying_terror`, `mother_breath` |
| [Buddy Bark](https://freesound.org/s/114587/) | InDaHouse20 | CC0 1.0 | `dog_happy` |
| [Creepy Incoherent Chanting](https://opengameart.org/content/creepy-incoherent-chanting) | OwlishMedia | CC0 1.0 | `dying_murmur`, `dying_relief` |
| [80 CC0 creture SFX #2](https://opengameart.org/content/80-cc0-creture-sfx-2) | rubberduck | CC0 1.0 | `dying_relief` |
| [Voice Clip Packs for Visual Novels and RPGs](https://opengameart.org/content/voice-clip-packs-for-visual-novels-and-rpgs) | cicifyre | CC0 1.0 | `dying_relief`, `mother_breath` |
| [Female Hurt Grunts & Groans](https://opengameart.org/content/female-hurt-grunts-groans) | Nocturnal_Vanguard | CC0 1.0 | `dying_terror` |
| [Girl_Heavy_Breathing](https://freesound.org/s/235593/) | tcrocker68 | CC0 1.0 | `dying_terror` |
| [Undead Moans](https://opengameart.org/content/undead-moans) | AntumDeluge | CC0 1.0 | `dying_terror` |
| [babys crying](https://freesound.org/s/152007/) | winsx87 | CC0 1.0 | `dying_terror`, `mother_scream`, `mother_sob` |
| [Girly Scream](https://opengameart.org/content/girly-scream) | Ferk | CC0 1.0 | `mother_scream` |
| [Crying baby](https://freesound.org/s/185575/) | ciccarelli | CC0 1.0 | `mother_sob` |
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
