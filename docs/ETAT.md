# Où en est le jeu (fiche courte, à lire en premier)

Règle : cette fiche remplace la relecture des gros fichiers. Elle dit où trouver chaque chose, pas son contenu. On la met à jour à chaque étape, en 90 lignes au plus.
Sans spoiler : aucune solution, aucun sens caché ici.

## Lire peu, ne rien perdre
1. Lire cette fiche, puis seulement le passage utile d'un fichier (`grep -n`, puis `sed -n 'a,bp'`), jamais le fichier entier « pour voir ».
2. Une sortie longue va dans un fichier ; dans la conversation, seulement le résultat (nombre d'essais, première erreur).
3. Une image vérifiée est résumée en une ligne ici ou dans la tâche, puis on ne la rouvre plus.
4. Un rapport d'agent : 15 lignes au plus (fait, pas fait, fichiers, comment vérifier, ce que le créateur doit savoir).
5. Une décision du créateur s'écrit ici le jour même, avec ses mots.

## Où est quoi
| Sujet | Où |
|---|---|
| Règles du jeu, touches, piliers | `docs/DESIGN.md` |
| Moteur, API de test, organisation | `docs/TEAM.md` |
| Animations, modèle des monstres | `docs/ART.md` |
| Histoire et solutions (**spoilers**) | `docs/SPOILERS_HISTOIRE.md`, `docs/SPOILERS.md`, `docs/SOLUTIONS.md` |
| Un lieu | `src/levels/<lieu>.ts`, cotes dans `<lieu>.room.ts`, peintre `tools/rooms/<lieu>.ts`, essai `tests/<lieu>.test.ts` |
| Ombres vivantes | `src/puppets/<nom>.ts` |
| Bords des ombres agrandies | `src/art/models/lisse.ts` : pour ce qu'on dessine seulement ; la reconnaissance lit les voxels bruts |
| Corps cuits | `tools/chars/`, cuisson `npx tsx tools/chars/build.ts [perso] [motif]` |
| Journal des corrections | `docs/CHANGEMENTS.md`, images avant et après dans le PDF |
| Sons | `src/audio/`, fabrication `tools/audio/` |
| Programme Windows | `bureau/`, fabriqué par GitHub Actions |

Ordre des lieux : I puits, lavoir, seuil, dehors · II toits, cour, arche · III dortoir, fonderie, lampes · IV coulisses, salle, dessous · V grenier, atelier, porte · VI route, attelage, fenetre · VII murs, foyer, fond, frise, rond.

## Décisions du créateur (26/12/2026)
- Chapitres : I Éveil, II Barricades, III Infiltration, IV Illusion, V Vestiges, VI Traversée, VII Échos (proposés, avis attendu).
- Mourir : on recommence la salle depuis zéro.
- Peur : gris, rouge qui ressort, son étouffé, coeur bien audible (version A). Silences forts : image saturée.
- Capture : bruit d'écrasement n° 1, plus de métal ; plus de « rrrou » quand on est repéré.
- Cloche portée : une seule image à la fois ; après une capture elle est par terre, à reprendre.
- Chapitre III : à refaire, trop confus, plus d'histoire et de vraies énigmes qui la font avancer. Accord donné le 26/12 (« Go chapitre III ») : en construction, une équipe par salle et une pour les personnages.
- Passage I : les maisons ne doivent pas disparaître. Passage II : garder le début, rien ne s'empile tout seul.
- Tous les passages : à la fin on attend le clic du joueur ; la musique continue et les mouvements naturels aussi (corde, flamme, eau), ce n'est pas une image figée.
- Le chapitre III reste un chapitre d'infiltration. Il a compris l'histoire des chapitres I et II, pas celle du III ni du IV : les rendre lisibles par l'image.
- Passage du III au IV : le théâtre plein et heureux d'avant, puis la même salle aujourd'hui ; au IV on est dans le présent, seuls les souvenirs montrent l'époque d'avant.
- Signe d'un souvenir à jouer (28/12/2026, remplace la plume)  : le créateur a refusé la plume et proposé des gravures dans le mur. Donc une GRAVURE creusée dans le mur, qui ne bouge jamais : creuse, il reste un souvenir ; l'encre y entre quand il commence ; pâle et comblée une fois vu. `src/world/gravures.ts`, champ `gravure` de chaque souvenir. Trois motifs au choix de Tom, réglage unique `MOTIF` : 1 la cloche (par défaut), 2 les cernes, 3 la coquille. Planche : `gravures/trois-gravures.png` dans les fichiers du projet. Avis attendu.
- Ombres vivantes : elles s'étirent, se tordent et coulent d'une pose à l'autre ; d'abord le machiniste, puis toutes si le geste reste lisible.
- PDF : un petit rapport par problème cité (ses mots, la cause, la correction, avant et après) ; « en cours » si pas réglé.
- Ne jamais lui dévoiler la fin, les solutions ni le sens caché.

## En cours
Depuis la 1.2.2 (nuit du 29 au 30/12, pas de nouveau programme Windows) : retours du créateur sur I à IV, détail en haut de `docs/CHANGEMENTS.md`. Énigme du lavoir refaite (deux ombres debout veulent passer, `lavoir.passeurs.ts`), pont qui sort de la rivière, fin du I qui n'emmène qu'en avant, toits en deux temps (chaque regard rend vrai un morceau, volets fermés), dernière place du II (4 s d'attente au plus), geste de la cour, son de l'entrée du III, sort de la cloche visible, héros tourné et immobile au premier visionnage, vingt marques différentes.
Retours du 31/12 (I, II, début du III), détail en haut de `docs/CHANGEMENTS.md` : chien, grille du lavoir, cloche de la maison, passage du I au II, corbeau qui rapporte la lanterne (`src/levels/oubli.corbeau.ts`), lanterne de la fenêtre, chapeau de la cour (`src/levels/chapeau.voisins.ts`), gestes d'un seul trait dans la chambre (`src/levels/dortoir.gestes.ts`), plancher du dortoir, retour au lit, mur de la chambre (`tools/rooms/dortoir.murs.ts`), course des hommes à cloche (`src/art/course.ts`, `src/world/foulees.ts` : le bruit part du pied, une scène ne compte jamais les pas). En attente du créateur : ses choix entre les sons refaits.
Il enverra des clips : animations où l'encre gêne, animations des géants à cloche pas fluides. Ne rien y changer avant.

Version 1.2.2 (29/12/2026) : chapitre IV refait sur ses trois lieux, chapitres I et III corrigés. Tous les essais passent ; le robot finit les sept chapitres des deux côtés.
- Joueurs neufs (sans aucune aide) : quatre ont fini tout le IV (128 à 169 coups, plaisir 7 à 8 sur 10) ; un a fini le V (100 coups, 8,5) ; un a fini le VI (134 coups, 8,5) ; un est sorti de la salle des lampes (56 coups). Trois autres ne sont pas allés au bout, après la 1.2.1 : lavoir (130 coups, 7), toits du II (120 coups, 6), VII (123 coups, 8 ; arrêté au dernier lieu, où l'ombre à moitié faite a l'air finie). Les lampes corrigées n'ont pas été rejouées.
- IV, où l'on perd encore du temps : le premier rond des coulisses et les deux chapeaux de craie ; la roue sous la scène, qui ne sert qu'à répondre ; trouver la porte dans la dernière pièce ; un clic trop loin reste parfois muet.
- VI, relevé et pas corrigé : on repart du bas après une chute tardive (règle « on recommence la salle ») ; une énigme peu claire vers la fin ; un collier muet ; les touches du clavier affichées en trop ; la lanterne montrée en main alors qu'elle est posée ; un mur invisible.
- Signe des souvenirs : une marque propre à chaque décor (fente, brique, accroc, couture, usure), jamais deux fois la même ; elle remplace la cloche gravée depuis le 30/12. Demande du créateur du 30/12 : sa forme évoque légèrement le souvenir qu'elle ouvre (`src/world/marques.ts`, une ligne au-dessus de chaque dessin dit laquelle). Un nouveau souvenir demande donc sa propre marque, et une marque qu'on déplace se redessine. L'homme au chapeau à plume a enfin son moment sur scène. Choisis par le créateur le 29/12.
- Lavoir : énigme refaite le 30/12 à la demande du créateur ; quand il manque quelqu'un, l'image le montre. Son bord bleu était franc : un joueur neuf y a vu un encouragement. Il se brise et tremble maintenant tant que l'ombre n'est pas vraie (pas dans la 1.2.1). Un souvenir ne nous met plus en danger, nulle part. Lampe à pied : molette vers le haut = la flamme monte.
- Méthode : « bots de lore » (des joueurs simulés racontent ce qu'ils ont compris, comparé à une liste écrite avant). De vrais joueurs neufs comprennent bien mieux que des bots devant des planches d'images : mesurer avec eux. Ni la liste ni les récits ne sont dans ce dépôt.
- Le programme Windows ne se fabrique que sur la branche principale, en changeant la version dans `bureau/` : une fois, à la fin d'une session de travail.
- Partout, un trait bleu franc veut dire « c'est vrai » (`beliefs.ts`, `incomplete` ; un lieu peut dire autre chose avec `trouble`). Surveillé par `tests/trait.test.ts`. Pas encore rejoué par un joueur neuf.
- Derniers joueurs neufs : II (110 coups, plaisir 8, clarté 5, arrêté au deuxième lieu ; il lit bien le trait brisé et le trait franc) ; lavoir (110 coups, 6,5, clarté 4, pas sorti). Deux défauts corrigés : chose posée derrière le drap, gravure muette à son pied. Reste au lavoir : on ne sait pas si l'on se trompe d'objet, d'endroit ou de réglage. Pas rejoué depuis.
- Toits : un clic sur la corde elle-même y tend le drap, sur toute sa hauteur.
Sons : les huit sons refaits à partir de vrais enregistrements sont dans le jeu, choisis à l'oreille par le créateur (1er janvier). Reste : la manette essayée par le créateur, elle marche ; son avis sur les noms des chapitres ; la souris au premier menu à confirmer sur son PC.

## Fait depuis la version 1.0.0
Voir `docs/CHANGEMENTS.md`.
- Le rapport des changements ne sera plus un PDF mais une page web en un seul fichier, qui s'ouvre d'un double-clic sans internet : vidéos avant/après, animations, sons à écouter, ses mots et la correction. Il la veut « ultra stylée ». À livrer avec le prochain programme.
- Cette page reprend TOUT depuis le premier jour (sa demande du 26/12) : le contenu du premier PDF, tous ses messages, toutes ses captures, toutes les corrections avec leurs images avant/après, plus les vidéos et les sons. Ce qui dévoile la suite est caché derrière un avertissement à ouvrir.
- Scènes (26/12, remplace l'attente du clic) : l'arrivée sur l'accueil, la première scène et les passages entre chapitres ne se passent JAMAIS, même en gardant une touche. À la fin, rien ne se passe tant qu'on n'appuie pas sur Espace (Y à la manette), qui fait sonner la cloche. Échap pour sortir d'un souvenir reste.
- Gardien à la cloche, chapitre I (26/12) : le créateur trouve qu'on le classe trop vite comme un ennemi. Gestes ajoutés autour de la capture pour qu'on sente que ce n'est pas volontaire et que ce n'est pas son rôle. Entiers la première fois, courts ensuite. Ses gestes d'avant ne changent pas.
- Ombres en encre (26/12) : validé par le créateur sur le machiniste, à reprendre partout dans le jeu « sauf quand c'est pas nécessaire ». Oui : ombres vivantes, souvenirs, naissance et disparition d'une ombre, ombre reconnue qui devient réelle, accueil, passages. Non : corps solides, objets durs, textes, livre, formes que le joueur doit comparer.
