# SOLUTIONS DES ÉNIGMES : ⚠️ DIVULGÂCHE TOUT

> **Ne pas lire si vous comptez jouer.** Réservé aux équipes de niveau. Rien de ce fichier ne doit apparaître dans le jeu, le README, un commit ou un message au créateur, qui veut jouer à l'aveugle.

Tout est mesuré dans les vraies salles (`src/levels/*.room.ts`) par `npx tsx tools/solve.ts [énigme] [tirages]`, avec les règles d'appui et la finesse de masque du jeu (cellule 2). À relancer si une cote, un modèle ou un seuil bouge.

## Lire les tableaux
- **Cran** : 1/16 de tour, sens horaire à l'écran. ↓ = basculé une fois (à l'envers).
- **Marge** : de combien on peut bouger UN réglage, les autres restant justes. Une pile bouge d'un bloc. « lampe % » = distance lampe-objet.
- **À la main** : réussite quand tout est faux à la fois (objets ±3 px, lampe ±3 px et ±15 % de distance, sauf brasero, qui ne bouge pas ; un cran d'écart une fois sur deux). Le joueur voit l'ombre bouger en direct : 60 % reste jouable.
- **Bric-à-brac** : 450 assemblages de 1 à 3 objets au hasard. Part reconnue à tort.

## Règles d'optique à connaître
- Agrandissement `s = (Ly - M) / (Ly - Oy)`, hauteur d'ombre `Lz + (Oz - Lz)·s`. Flamme : posée 10, portée 18, levée 36, brasero 21, bougie 11 ; plus l'appui.
- **Un objet plus bas que la flamme ne dépasse jamais la hauteur de la flamme au mur.** La balle au sol ne fait un disque que près du mur (moins de 30 % de la distance lampe-mur) ; plus loin, un dôme, refusé.
- **Une flamme plus basse que le dessus d'un appui fait monter l'ombre de l'appui**, qui mange le pied de l'objet (15 % admis). Pour la coupe et la cloche : flamme au-dessus de l'appui.
- Une silhouette **tranchée par le cadre ou par la portée de la lampe** est refusée. Garder 8 px d'air autour de l'ombre dans le rectangle passé à `findShape`.
- Appuis portables : col du manteau 20 (viser le centre), siège de chaise 12, seau renversé 18, pot renversé 12. Rien ne tient sur la balle.

## Lieu 1, le Puits
| Énigme | Lampe | Objets | Marge | À la main | Bric-à-brac |
|---|---|---|---|---|---|
| **Échelle** raccordée à la vraie (x 557-587, bas à z 62) | posée (572, 298) | `chaise` (572, 262) cran 8 : dossier vers la flamme | x ±6, y -25/+12, ±1 cran, lampe x ±9, -40/+60 % | 96 % | 0 % |
| **Disque** pour le chien, **même lanterne**, chaise en place | idem | + `balle` au sol (536, 214) | x -5/+30, y -30/+16, lampe x -30/+8 | 100 % | 0,4 % |
| **Le tas** (facultatif, aucune réaction visible) | posée (408, 252) | `tas_puits` (384, 216) cran 0, à 20 px du mur | lampe x -6/+4, -25/+60 % | 51 % | sans objet |

- Échelle : ombre de 32 × 62 px. `findShape('echelle', 'mur', cadre, { fit: { x0: 557, x1: 587, top: 62 } })`, `fit` en px monde. `tol` vaut 9 px par défaut ; la note descend en douceur autour : avec `loose`, la lisière peut frémir quand on approche.
- La projection agrandit 2,8 fois ce que fait la main. La tolérance au mur est donc large (`RACCORD`, 21 px), et l'ombre tire ensuite la chaise à elle (`emboiter`, src/levels/puits.ts) jusqu'à ce que les montants se touchent à l'oeil. La lisière s'éveille de loin et s'affermit en approchant.
- En jeu, le chien est plus conciliant que le solveur : il suit la balle elle-même tant qu'on voit un rond là où elle doit tomber, même coupé par le sol ou touché par une autre ombre (`rondLa`, src/levels/puits.ts).
- La chaise attend en (548, 218), cran 9, près du mur : son ombre y passe quand on longe la paroi avec la lanterne, sans jamais raccorder l'échelle (essai « là où l'enfant l'a laissée »).
- Le disque tombe à x ≈ 528, juste à gauche de l'échelle : le chien est attiré à son pied.
- Bougie du choix final (236, 262) : balle au sol entre y 204 et 216, x 216 à 236.
- Sans lui, elle casse toujours : le chien se lève, accourt jusqu'à 160 px d'elle et gémit (`gemir`, src/levels/puits.chien.ts), et l'image tient les deux. Chaque fois, pas seulement la première.
- Le tas : la lampe est à (+24, +36) du tas, soit 34° à l'est de la perpendiculaire au mur. À 10° près, le capuchon se fend en deux.

## Lieu 2, le Lavoir
| Énigme | Lampe | Objets | Marge | À la main | Bric-à-brac |
|---|---|---|---|---|---|
| **Pont** (56 px) | posée (456, 298) | `chaise` (486, 298) cran 12 : dossier vers la flamme | x -6/+17, y ±4, ±5 crans, lampe x -18/+10 | 100 % | 0,2 % sans la bonne chaise |
| **Coupe à la chaîne** | brasero B3 (826, 276) | `seau` debout sur la pierre (826, 230) | x ±8, y ±8 | 100 % | 0 % |
| idem, sans B3 | portée (854, 280) | `seau` (846, 230) | x ±6, y -8/+7, lampe x ±11 | 99 % | 0 % |
| **Cloche à la chaîne** (sommet 58 px) | brasero B3 (826, 276) | `seau` ↓ sur la marque de la pierre (830, 230) | x -18/+15, y -8/+10 | 100 % | 0,2 % |
| idem, sans B3 (sommet 101 px) | portée (844, 252) | `seau` ↓ (844, 230) | x -12/+5, y -8/+3, lampe x -6/+13 | 93 % | 0,2 % |
| idem, lampe posée (sommet 111 px) | posée (842, 258) | `seau` ↓ (844, 230) | x -12/+6, y -8/+2, lampe x -7/+12 | 83 % | 0,2 % |

- **La cloche marche au brasero comme à la lanterne.** Le niveau compare son sommet, `z + heightPx`, à 50 px, et non `heightPx` seul : l'ombre de la pierre mange le pied de la figure, qui saute de 10 à 20 px d'un cran à l'autre. Au brasero le sommet va de 53 à 71 px selon l'endroit de la pierre (y 224 à 240) ; à la lanterne, de 53 px (loin) à 123 px (tout près).
- La coupe ne passe jamais pour une cloche : le seau debout plafonne à 0,67 sur ce modèle (0,45 au brasero), le seau couché à 0,78, pour un seuil de 0,86 (0,83 au plus crédule que ce lieu permette).
- **Ce que répondent les gisants** (`src/levels/lavoir.presque.ts`) : toute ombre d'objet près de leur main (78 px) leur fait tourner la tête et presser le souffle ; à 7 px, posée une demi-seconde, la main la touche et la lâche, une fois par place. Rien de ce qu'on montre aux draps n'ouvre quoi que ce soit : seule l'ombre couchée sur l'eau compte.
- Le seau à moins de 7 px de la trace ronde de la pierre de l'est (832, 231) s'y cale avec un cran.
- Une ombre trop courte sur le canal : poussé contre le bord, il pose la main et l'eau s'ouvre là où l'ombre manque.
- **Ceux du drap du canal** (`src/levels/lavoir.passeurs.ts`) : deux ombres assises dans le noir. Éclairées (B2 allumé, ou la lanterne à moins de 56 px du drap), elles se lèvent, vont au bord, y mettent un pied, tendent la main vers l'autre rive, renoncent, reviennent, et recommencent. Ombre entière pendant qu'elles sont debout : elles sortent du drap et passent, et c'est leur pas qui la rend solide ; elles nous attendent en face. L'ombre manque sous elles : elles s'enfoncent, on les retrouve assises, elles recommencent. L'ordre est libre.
- **Entière et sans témoin debout** (`QUETE`, `cherche`, `sonder`) : dans le noir elles la sentent, la main va vers l'eau puis vers le brasero éteint, qui rougit un instant ; l'ombre s'éclaire et meurt avec la main. La première fois l'image prend le drap et l'eau ensemble ; ensuite elles recommencent, de plus en plus rarement. Chaque fois que le héros y pose la main, elle s'enfonce et l'image les montre encore.
- **La soif, à la chaîne** (`soif`) : toutes les 5 s une goutte tombe de la voûte sur la pierre de l'est ; son ombre tombe sur le mur, au bout de leurs doigts, et la main la manque. Le seau debout sur la pierre la reçoit (le bruit change). Le `seau` est à côté, contre le bassin des morts (716, 318) : il ne sert plus avant la roue.
- La chaise au bord (34 px, dans le couloir du pont) se frôle (`Level.frole`). Main pleine, montrer l'air au-dessus d'une pierre à battre ou son flanc, c'est poser dessus ; montrer un drap de face, c'est poser à son pied, de notre côté (`aimant`, `devant`).
- **Souvenirs** : pendant l'un d'eux le géant s'arrête à 96 px et écoute ; 3 s sans prise possible après (partout dans le jeu, `depuisEcho`), et il ne sent plus notre flamme pendant 7 s. Déjà vu, un souvenir ne revient qu'à 44 px de sa gravure et pas avant 8 s (`EchoScene.revoir`, ici seulement).
- Répit : tant qu'une ombre répond, le géant ne sent pas les flammes pendant sa ronde, 14 s au plus (`REPIT`), sauf à moins de 120 px de nous.
- Pont : couloir `{ x: 498, y: 282, w: 56, h: 32 }`, direction `'x'`, vrai à partir de 0,98. Jour maximal enjambé : 28 px.
- Mesuré avec les portées et les fenêtres du niveau (B2 170, B3 225 ; coupe de 28 à 66 px, bord droit entre 832 et 880 ; cloche dont le sommet est à 50 px et plus). Avec B3 en x 826, la coupe tient même si sa portée descend à 140.
- **Après la roue, le bruit ramène le géant au pont** : rester à l'est, voilé, et n'aller reprendre la lanterne que lui revenu à sa ronde (x > 690 ou < 300). Pris, tout le Lavoir est à refaire.

## Lieu 3, le Seuil
| Énigme | Lampe | Objets | Marge | À la main | Bric-à-brac |
|---|---|---|---|---|---|
| **L'enfant** sur la porte | posée (716, 252) | `manteau` (716, 164) cran 0 + `balle` au même point | x ±12, y -14/+20, ±2 crans, tête ±4 px | 100 % | 0 % |
| tête en pot renversé | idem | `pot` ↓ cran 4 | x ±13, y -14/+5, -2/+1 cran, tête ±4 px | 99 % | 0 % |
| tête en pot debout | idem | `pot` cran 4 | x ±13, y -14/+5, ±1 cran | 99 % | 0 % |
| avec le cerf-volant | idem | + `cerfvolant` (734, 168) cran 0 | x -14/+2 | 87 % | 0 % |
| **Le démon** | posée (716, 240) | `manteau` (716, 196) + `bois_cerf` dessus | y -10/+13, ±3 crans, bois ±3 px et ±1 cran | 100 % | 0 % |
| **La cloche**, sur le tabouret | posée (662, 234) | `seau` ↓ (658, 206) | x ±9, y -7/+4, -20/+30 % | 93 % | 0 % |
| la cloche, sur la chaise | posée (716, 240) | `chaise` (716, 216) + `seau` ↓ dessus | x ±16, y -8/+2 | 83 % | 0 % |

- Enfant : à ce réglage, **33 px pile, la dernière taille gravée sur le montant**. Avec le pot, 38 px : la fenêtre 27,5 à 39 du niveau l'accepte de justesse.
- Cerf-volant : il ne doit pas toucher la tête. Fausse solution voisine : « balle sur seau renversé » note de .74 à .87, au-dessus du seuil du niveau (.86, et .80 avec le cerf-volant). Le niveau exige donc que l'ombre du manteau soit à moins de 12 px de la silhouette (tests/seuil.test.ts).
- `enfant_sans_tete` : le manteau seul, note .95. Il ne passe jamais pour un enfant entier (.68 au plus).
- Démon : ombre de 88 px. Le haut du mur est à 108.
- Cloche et démon : la mère fuit quand le **sommet** de l'ombre atteint 72 px (`PLAN.terreur`, src/levels/seuil.room.ts) ; le mur s'arrête à 108. Sur le tabouret, la lampe a une course de 14 px (y 228 à 242). L'ombre grandit à vue d'oeil quand on approche : cela se cherche bien.
- Pour une cloche posée sur un meuble, se fier au **sommet** (`z + heightPx`), pas à `heightPx` seul : l'ombre du meuble cache le pied, et la hauteur visible saute de 10 à 20 px d'un cran à l'autre alors que le sommet reste stable.

## Épisode 2 : silhouettes prêtes, à remesurer quand les lieux seront finis
| Silhouette | Lampe | Objets | Marge | À la main | Bric-à-brac |
|---|---|---|---|---|---|
| **Un homme**, mur de l'aile est de la cour | posée (750, 294) | `grand_manteau` (750, 258) cran 0 + `chapeau` au même point ; sur le portemanteau, en (748, 254), .97 | x -12/+8, y -16/+11, ±2 crans, chapeau -3/+4 px | 98 % | 0 % |
| **Le tas de la niche** (maison) | posée, flamme en (427, 189) | `tas_niche` (403, 153), tablette à 48 | lampe x -10/+8 px, -10/+20 % | fixe | sans objet |

- Un homme : note .94 à .99. Au plus près sans en être un : manteau à l'envers et chapeau .90, petit manteau et balle .90, chapeau retourné .88.
- Tas de la niche : la flamme est plus basse que lui, son ombre monte. Il lui faut la niche retouchée (tablette à 48, voûte à 88, fond en 143) ; dans la niche d'origine, trop basse, la voûte lui coupe la tête.
- Tas de la barque au soleil : `BARQUE_FIGURE` (src/art/models/tas.ts), exacte à 1 px près (mesurée à 20 et 60 px du mur), au cran 0 seulement.

**Pose du tas de la niche** (appliquée à la maison, note .93 par `findShape`, vérifiée par `tests/seuil.test.ts`) :
- `src/levels/seuil.room.ts` : `niche: { x: 398, r: 14, z0: 48, z1: 88, fond: 143 }` ; écran `{ id: 'niche', y: PLAN.niche.fond, x0: 384, x1: 412, z0: 48, z1: 97 }` ; tablette en occulteur : x 380 à 417, y 150 à 157, z 45 à 48, sans appui.
- `tools/rooms/seuil.ts`, `niche()` : profondeur de la tablette `Y + 7` au lieu de `Y + 5`, retirer le tas peint et le petit pot tourné, repeindre la salle.
- Niveau : `addObject('tas_niche', { x: 403, y: 153, z: 48 }, 0)`, puis `findShape('pere_enfant', 'niche', { x: 382, y: 58, w: 32, h: 40 })` et une distance de 12 px au plus à la place juste, comme `guetter()` dans `puits.ts`. Lanterne posée en (427, 183).
- Si ces cotes changent, seule la constante `NICHE` de `src/art/models/tas.ts` est à suivre.

### Lieu 1, les Toits (`src/levels/toits.ts`)
| Corde (y) | Pied et tête de l'ombre (z) | Bout d'échelle réel | Ce qu'on peut monter |
|---|---|---|---|
| 1 (178) | 20 à 82, coupée à 70 par le haut du drap | aucun | rien : dès qu'on y croit elle tombe, rien ne la porte, et se défait ; de nouveau 3,6 s plus tard |
| **2 (252)** | 1,6 à 63,6 | 63 à 88 | tout, jusqu'à la coursive (z 88) |
| 3 (368) | -27 à 34,8 | 63 à 88 | rien : il manque 28 px en haut ; dès qu'on y croit elle se balance, puis bascule sur le côté (`CHUTE`) ; de nouveau 3,6 s plus tard |

- **Le drap** se prend au passage (`use`), se tend sur une corde (`use`, ou posé à moins de 30 px d'elle), se reprend autant qu'on veut.
- **Un regard, un morceau** (`REGARD`, `porter`) : chacun de ceux d'en face dont le regard se pose sur l'ombre en tient un sixième, du pied vers le haut ; on voit le trait de lumière partir de ses yeux. Il en faut six. Le drap du passage tombé, les quatre fenêtres à battants se ferment (`clos`) : il n'en reste que quatre, l'échelle s'arrête aux deux tiers. **Lever sa lanterne deux fois, à découvert** (vu des fenêtres), en rouvre une, la plus proche ; deux fois ainsi suffisent. Une seule levée ne fait qu'entrouvrir. Sans signe de nous pendant 9 s, une voisine lève sa lampe vers un volet clos, qui bouge.
- **Être cru** : drap tendu, trois fenêtres sur neuf au plus nous voient (`PRESQUE` ; derrière le drap, contre la coursive), et notre lanterne ne mange pas l'échelle : voilée, ou assez loin pour en effacer moins de 12 % (`RONGE`, même règle que l'image). Les regards se posent alors l'un après l'autre, en 2 à 5 s. Vu plus de ,45 s, tous retombent ; les fenêtres rouvertes le restent.
- **La main sur l'ombre** : au pied de l'échelle, « agir » ou pousser vers elle la fait frémir (jamais décrocher le drap) ; rongée, son bord pâlit du côté de la lanterne. Devenue bois, « agir » l'empoigne. Du palier, tirer sur le drap le secoue sans le décrocher.
- **Les bûches** (676, 385), au bout de la coursive : du bois scié et sa scie, du décor. Elles répondent à la main, ne se prennent pas, et ne laissent plus le clic partir vers le drap.
- **Sortir sans la lanterne** : il se retourne vers elle, revient sur ses pas, et le noir tombe (`src/levels/oubli.ts`, aussi à la sortie de la cour).
- **Frapper à une porte** vide la rue pendant 9 s : la croyance tombe. Rien d'autre ne la chasse.
- La lampe portée n'efface l'ombre que de près (`sunWash` .27 dans l'ambiance de la salle).
- Un nouveau plan des cordes se vérifie en relançant `tests/toits.test.ts` : les cordes 1 et 3 ne doivent pas mener en haut.

### Lieu 2, la Cour (`src/levels/cour.ts`)
- **Passer la ruelle** : attendre voilé sous le porche (162, 232) que le géant s'éloigne. Il court à notre vitesse s'il nous repère ou nous entend courir : dans la ruelle, marcher.
- **Le treuil** (hotspot `treuil`) : tenir ou tapoter. Barrée, la barque bute à x 630 ; dénouer le `taquet` ; elle descend alors jusqu'à 470 et y roule seule dès qu'on lâche passé x 560. **On ne peut pas se bloquer** : une fois en place, la manivelle ne sait que l'en hisser (jusqu'à x 558) et la pente l'y ramène. À chaque bout, un choc et un cran qui saute. Le fracas du taquet attire le géant, et la manivelle aussi : s'écarter en (744, 292), voilé et immobile, jusqu'à ce qu'il soit rentré dans la ruelle. Pris, toute la cour est à refaire.
- **Ce qui efface la figure du drap** : la lampe de la boutique. La rafale (toutes les 10 à 14 s, et juste après chaque butée ou chaque main sur la lampe) pousse l'enseigne devant elle : on le voit 3 s, les yeux s'ouvrent ensuite. La rafale ne fait que l'entrevoir : ce qu'elle découvre ne compte jamais pour une réponse (`sansVent`).
- **Une issue** (`cour = 1`, grâce +.3) : prendre la `corde` du manteau, reculer jusqu'à (572, 262), lever la lanterne deux fois.
- **L'autre** (`cour = -1`, grâce -.3) : le manteau du linge et le chapeau en (748, 254), au même point que le portemanteau (`valet`, qui porte le chapeau au départ et se rhabille d'un clic), lanterne en main vers (742, 291), lever deux fois.
- **La lampe** (hotspot `lampe`) répond à la main, même de loin : elle la prend contre elle et la vue se tourne vers elle. Rien ne l'éteint que son geste à elle.
- **La lanterne oubliée dans la ruelle** se reprend en sens inverse : attendre voilé sous le porche que le géant reparte vers l'est. Il revient avant qu'on ait regagné le porche : l'attendre au bout de la ruelle, voilé et immobile, puis marcher derrière lui.
- `tests/cour.test.ts` (vingt coups de treuil au hasard, puis la fin) ; `FINIR=1 npx tsx tools/singe.ts cour 0-9 3`.

### Lieu 3, l'Arche (`src/levels/arche.ts`)
| Silhouette | Lampe | Objets | Marge | À la main | Bric-à-brac |
|---|---|---|---|---|---|
| **Un enfant**, planches de la dernière porte | posée ou portée (1128, 302) | `manteau` (1128, 260) cran 0 + `pot` (1128, 260) cran 4 | objets y 254 à 270, flamme y 296 à 308 ; milieu de l'ombre entre 1119 et 1160, haute de 24 à 62 px | .92 à .97 | 0 % |

- **Les portes, dans l'ordre** : la 2e maison (3 coups), la 4e (3), la 1re (2), la 5e (1). Une suite se ferme 1,25 s après le dernier coup ; une faute ne rouvre que la dernière maison.
- **Raccourci** : « deux, deux » à n'importe quelle porte (moins de .62 s entre deux coups, une pause franche entre les paires).
- **Deux sorties** : passer (`rue = -1`, grâce -.1) ou montrer l'enfant à la dernière porte et tenir 1,2 s (`rue = 1`, grâce +.3). Le manteau et le pot sont apportés en (1093, 251) et (1104, 255) quand la porte n'est plus là.
- Pire coin accepté : objets à y 270 et flamme à y 296, note .82.
- **Dernière place** (`FIN`, `regarder`) : quatre secondes au plus, et la scène le mène au pied du mur ; la lumière baisse deux fois ; on reprend la main (la touche se montre), lever deux fois fait répondre la lumière et finit l'épisode. Sans réponse, elle le redit à 5,5 s et tout finit à 11 s.

### Épisode 3, lieu 1, le Dortoir (`src/levels/dortoir.ts`, la chambre : `dortoir.chevet.ts`)
Cotes : `dortoir.room.ts` ; réglages : `HEURE`, `PAS` et `K` (dortoir.dormeurs.ts), `CAPE` (cape.ts), `CHEVET` (src/art/chevet.ts, gestes au bord du lit).

- **La chambre, le lit vide.** Celui à l'oiseau dort debout derrière la cloison. Passer le seuil avec la petite cloche, ou réveiller le voisin : il vient. La première fois il sonne devant le voisin (son ombre au mur), puis au pied du petit lit (l'ombre d'un lit plat, 2,7 s) ; il tâte, nous trouve et nous recouche. Ce n'est pas une mort. Ensuite il ne resonne que si le lit a changé.
- **Remplir le lit** : le traversin, plié sur le grand lit du voisin (`traversin`, à deux mains), sous la couverture (`petit_lit`), puis la petite cloche sur l'oreiller (`petit_lit` encore). Une moitié seule ne suffit pas : il défait, tout est par terre à portée. L'ordre est libre.
- **Reprendre la cloche** (`oreiller`) : quand l'heure sonne, sa main se lève dans le jour, la cloche s'allume, tinte, et son ombre reste seule sur l'enduit (`dortoir.main.ts`, `dortoir.jourlit.ts`, instants dans `src/art/lit.ts`). On a 3,8 s pour appuyer, dont une demi-seconde d'avance ; la touche ne se montre que pendant ce temps. Trop tôt ou trop tard, sa main se referme sur la cloche et sur la nôtre 1,5 s, puis lâche : rien n'est perdu. `dortoir_lit` : 1 rempli, 2 cloche reprise.
- **Sortir sans elle** (`dortoir.nu.ts`) : rien ne nous arrête. Dans la nef le plus proche vient, cherche la petite cloche sur notre tête, n'y trouve rien et nous prend, entre 1,5 et 6 s après le seuil. Ni l'immobilité, ni la cape, ni l'heure n'y changent rien ; le demi-tour, si. On recommence dans la chambre (`veille`), le lit fait.
- **La cloche reprise**, on remonte le bout du traversin à sa place : c'est lui qu'il veille. **Quand il vient compter les lits**, on se range contre le montant du seuil (`ranger`).
- **Il découvre le lit vide** (`dortoir.decouvre.ts`, instants et places dans `src/art/decouvre.ts`, gestes dans `tools/chars/veilleur_decouvre.ts`), une seule fois, quand on s'éloigne du seuil avec la petite cloche : il sort le traversin, se lève, vient au seuil, appelle un coup, et écoute. Un pas hors de l'heure, il l'entend à 330 px (96 sous la cape) : le premier le fait venir, le suivant à moins de 125 px nous ramène au début de l'allée. Se figer suffit toujours. Une heure plus tard il marche derrière nous, écoute encore, renonce, et va reborder le lit. Le boudin pend devant l'ombre de la traverse (rangées 1119 à 1122 de `dortoir.sun`) : plus au nord de quelques px, il serait noir.
- **La petite cloche demandée pendant qu'une scène nous tient** (dortoir, forge, lampes) : il la lève à moitié et se retient ; sous la cape, elle frémit et tinte étouffée (`PetiteCloche.empecher`). Personne ne l'entend.
- **L'heure** tombe toutes les 5,4 s et couvre nos pas 1,95 s : avancer tant que les têtes sont baissées, se figer ensuite. Un faux pas se pardonne à qui se fige. Un pas qu'on entend fait un rond au sol, large comme le bruit (`dortoir.ronds.ts`) ; sous l'heure, il n'en fait pas.
- **La cape, une seule règle dans tout l'épisode** (`src/levels/cape.ts`) : voilé ET immobile (moins de 14 px/s), on n'est plus là ; un géant qui cherche vient à nos côtés, touche la petite cloche du doigt, écoute, et rentre (`geants.ts`, 3,8 s ; sa main s'en va à 2,8 s). Un pas, ou la cape lâchée plus de .35 s avant : pris. Un mur entre lui et nous : il fait le tour (`voie.ts`). Voilé en marchant, le pas pèse trois fois moins ; on n'est pris qu'au contact (26 px). Elle se montre une fois, toute seule, au premier dormeur de la nef (`vu_cape`), et finit par quatre pas voilés.
- **La porte** : une seule poussée, à n'importe quelle heure, et l'on est à la fonderie.
- **Sans effet sur la suite** : le vieux poêle fendu (le toucher ; sonner à moins de 130 px, et ce qu'on y a gravé passe sur la dalle, `jeter`), les deux bouts de chaîne, et ce qui répond à la main dans la chambre (`dortoir.choses.ts`). Ils répondent, et font remuer les plus proches si l'heure ne couvre pas.
- **L'allée** (`allee.ts`, `allee.ecoute.ts`, instants dans `src/art/allee.ts`) : un pas dans le silence, le plus proche relève la tête ; un pas de plus, il sort du rang et son bras barre l'allée ; encore un, la main se referme. Figé, elle cherche, frôle et rentre. Marcher sans s'arrêter fait prendre dans le premier tiers ; un demi-pas de trop prévient. Mesures : `npx tsx tools/allee.ts`.
- **Pris dans la nef** : elle recommence à son entrée (`nef`), le petit lit reste plein. La petite cloche est par terre à côté de lui, à ramasser (`petite_cloche.ts`) ; il ne s'éloigne pas sans elle, il se retourne de lui-même. Dans la chambre on ne meurt pas.
- **Anciens points** (`vestiaire`, `arche`, `gamelles`…) : l'entrée de la nef si la petite cloche a été trouvée, sinon `start`.
- Un nouveau plan se vérifie en relançant `tests/dortoir.test.ts` et `tests/voie.test.ts`.

### Épisode 3, lieu 2, la Fonderie (`src/levels/fonderie.ts`, `src/levels/fonderie.forge.ts`)
Ici la lampe est un bruit : la place qui compte est celle du **héros quand il sonne**. L'ombre se lit sur la grande porte (x 575 à 1005), une seule fois par coup, .4 s après lui.

**1. Passer derrière le forgeron.** Il frappe trois coups, le dernier plus grave, se redresse, et le métal chante encore : pendant ces 3 s, aucun pas ne s'entend, de personne. Puis il retourne sa pièce et écoute, 3,4 s. Un pas alors, à moins de 115 px en marchant (195 en courant, 29 sous la cape) : le marteau remonte et ne retombe pas, la cloche se tourne vers le bruit. Ce signe dure une seconde pleine avant que l'image ne se décolore ; il le garde 2,6 s en tout (4,2 s la toute première fois). Encore un ou deux pas passé .8 s (2,4 s la première fois) : il couche ses outils et vient voir. Voilé et immobile, il ne trouve rien et reprend. La petite cloche l'alerte à 330 px, marteau ou pas : le signe dure une seconde, et il vient au premier coup. Celui des moules l'entend dès que le métal s'est tu. Exceptions : un souvenir qui se réveille là, et la grande porte.
- Le souvenir du mur (262, 194, rayon 92 ; 28 s) ne se joue qu'une fois ; ensuite, sonner là fait venir le forgeron.
- `habit` attend déjà sur la marche (730, 170), bien en vue ; `seau` retourné sous sa goutte (482, 262), qui tinte dessus. Entre le soufflet et la première chape, plus de creux où se coincer. Un second géant va d'un moule à l'autre (x 336 à 468, y 335) : dans le silence, il entend un pas à 88 px ; frôlé, il se dresse et gronde .75 s avant de prendre (`sursauter`). À la première visite, le corbeau montre la règle, et le signe.

**2. La marche et l'encoche.** Dès qu'on arrive devant la porte (1,6 s), avant tout coup de cloche, le géant de gauche donne l'exemple : sa main suit les encoches jusqu'à la dernière, descend dans le vide à cette hauteur, trouve l'étoffe trop bas, la froisse, la lâche et remonte à l'encoche (`tater`). On voit donc sans un mot ce qu'il attend, où, et ce qui manque. Il le refait 5 s après chaque chose posée ou ôtée, sinon toutes les 16 puis 26 s (`K.attente`). Quand la figure est entière, il ne tâte plus : il tend sa cloche vers la place et attend un bruit (`tendre`).

Chaque coup de cloche devant la porte lui fait refaire son geste. Ce que sa main trouve :

| Ombre au-dessus de la marche (x 716 à 744) | Haut de l'ombre | Réponse |
|---|---|---|
| rien, une autre forme, ou à côté | | elle tapote le vide, descend jusqu'à ce qui est posé s'il y a quelque chose, et revient à l'encoche |
| `petit_cloche` trop petit | moins de 44,5 px | il s'accroupit, quatre petites tapes claires tout en bas, puis deux coups d'ongle à l'encoche : on l'a posé par terre, ou sonné de trop loin |
| **le petit** | 44,5 à 54,5 px | elle s'arrête, sa cloche s'incline |
| trop grand | plus de 54,5 px | choc sourd, il saute en arrière de 15 px, l'autre sursaute, et il repousse à deux paumes : on a sonné de trop près |
| `seau` à 5 px ou plus de l'axe de la robe | | le seau branle et ferraille, dès qu'on le pose puis sous la main (`branler`) ; d'aplomb, il tinte clair (`poser`) |

- **Nous sur la marche** (x 711 à 749, y jusqu'à 180) : la main vient à notre x, passe l'encoche, se pose sur la capuche (z 42) ou sur la cloche (z 46), donc un peu trop bas, descend à l'épaule, tâte la cape, la lâche et remonte montrer l'encoche. On est tenu 3 à 4 s, jamais puni. Sans sonner, il le fait aussi au bout de .9 s immobile, la main presque deux fois plus vite : on a la réponse en moins de six secondes (5 s d'attente et l'allure habituelle les fois suivantes). Au contact, il nous ôte la petite cloche de la tête : la suite se voit au grand jour. Chaque encoche touchée fait un petit rond, visible sous la cloche. Notre propre ombre n'existe pas : la porte ne s'ouvre jamais ainsi.
- Solution : `habit` (730, 170) est déjà sur la marche, `seau` retourné par-dessus, sonner de (730, 250). Marge à la main : figure x 722 à 738, y 164 à 176 ; héros x 700 à 770, y 225 à 285. Par terre à y 188 : 43 px de y 262, donc trop petit, mais la bonne taille de y 225 ; c'est admis.
- **Première issue** (`fonderie = 1`, grâce +.3) : 5 s sans un geste une fois la main posée (2,5 px de tolérance, .9 s pour finir le sien ; poser, sonner, déplacer un objet rompent). Rompu : il retire sa main et se rendort, on recommence autant qu'on veut. Mettre ou ôter la cloche reste permis.
- Personne n'est jamais puni devant la porte pour avoir sonné, même à leurs pieds. Y courir à moins de 23 px d'eux les réveille.
- Un coup de cloche pendant le geste compte : il recommence avec ce que ce coup-là a dessiné. Si l'on n'y touche pas, il refait son geste tout seul (`K.attente`).
- **Le premier coup sonné devant la porte ne l'ouvre jamais**, même si tout est en place : il montre le souvenir, puis la main dans le vide, ou, si la figure est entière, le géant qui tend sa cloche et attend. C'est le coup suivant qui compte. Rien ne s'ouvre pendant un souvenir.
- Le souvenir de la porte (780, 200, rayon 226 ; sa gravure est sur le pilastre à gauche de la porte, x 560) ne se joue qu'une fois ; ensuite c'est le vrai géant qui répond.
- **La clarté du coup** part de notre cloche, blanche comme un bruit, et s'ouvre jusqu'au mur (`luire`, `ONDE`) ; elle prend sa place à l'instant (`Light.vive`, `src/world/choix.ts`). **Une chose à la main, la vue ne se recadre pas** sur la marche.
- **Ce qui répond sans servir** : la poche pendue, le tas, les braseros, le four, le soufflet, les chapes, le bas-relief (`fonderie.choses.ts`) ; le chariot poussé jusqu'à la porte la cogne, celui de droite écoute et se rendort ; la porte du dortoir est close, elle rend un choc sourd ; les braseros sont sur des couronnes de briques, plus sur des roulettes.
- Avant d'ouvrir, celui de l'est remmène le chariot au bout de sa voie (`ranger`), sauf s'il y est déjà. Après un refus, le géant revient à sa place d'un pas de côté, jamais de dos (`decaler`).
- La porte ouverte, ce qui est posé reste là et ne se ramasse plus ; ce qu'on porte reste dans le sac. En sortant, les deux géants s'inclinent de part et d'autre.

**3. L'autre issue** (`fonderie = -1`, grâce -.3) : **l'Ancien** (`ancien`), ombre de 100 px au moins, à 24 px au plus de sa place, sonné derrière le `chariot`, à 50 px au plus de l'axe, collé à lui ou plus loin, c'est pareil : à moins de 35, 37 ou 42 px selon le cran, le coup est lu comme donné de là. Crans y 178, 202, 226 : oui ; cran 248, celui du départ : jamais. Toute la forge s'incline, ils ouvrent. L'un reste incliné ; l'autre va au chariot, pose la main sur la cloche, cherche l'épaule, ne trouve qu'une robe vide et recule : c'est là qu'ils comprennent, se tournent vers nous 1,2 s, puis viennent où l'on a sonné. Rien ne nous retient pendant ces 8 s ; si l'on est déjà au seuil, on se retourne et on les voit comprendre avant de sortir. S'écarter, et passer par le sud à pas de loup quand les deux sont à plus de 120 px de l'axe.
- **Si les deux ombres sont au mur**, c'est le petit qui compte.
- **Deux lectures du petit** : tout le mur, puis une fenêtre de 80 px autour de la figure, sinon une ombre voisine peut s'y coller.
- **La peur** (`Level.peur`) : rien tant que le signe n'a pas duré une seconde, puis .35, .7 quand on nous cherche ; elle ne redescend jamais tant que l'un d'eux cherche à moins de 90 px. Devant la porte et sans poursuivant : rien à craindre.
- **La première fois qu'on nous rejoint** (`flags.forge_cape`, une fois, jamais après une prise) : le héros tire la cape sur lui, la main passe, et il ne se découvre qu'au premier coup de marteau (`rappeler`).
- **Pris** : la salle recommence à son entrée. La cape suit la règle du dortoir, à l'identique, partout.
- Le chariot se pousse d'un cran par appui, des deux côtés, en visant n'importe quel point de son image, la grande cloche comprise (`Hotspot.prop`) ; si l'on est devant lui, tourné vers la porte, il ne prend la main que si on le vise ; un appui donné pendant qu'il roule compte pour le cran suivant.
- Un nouveau plan de la marche, des crans ou de la porte se vérifie en relançant `tests/fonderie.test.ts`.

### Épisode 3, lieu 3, les Lampes (`src/levels/lampes.ts`)
On cherche à l'oreille, entre des rondes ; puis une seule silhouette, et une seconde issue sans silhouette. Cotes : `lampes.room.ts`, `LAMPES_GEO`.

| Silhouette | Lampe | Marge | Notes |
|---|---|---|---|
| **L'échelle** (seuil .60, au bord de la trappe) | la nôtre, posée au sol dans la loge, spawn `juste` | 91 places justes sur la grille d'essai | la veilleuse la fait aussi (1.00), mais elle ne compte pas seule : il faut qu'il regarde, donc que notre flamme soit posée |

- **Où est la nôtre** : une des trois `caches` (x 122, 412, 536), tirée à l'entrée et gardée dans `flags.lampes_ou` (1, 2, 3). Les deux autres places portent une lampe comme les autres.
- **La vague** (`lampes.vague.ts`) : sonner. De loin, cinq temps d'ouest en est (travée 1, 2, la niche seule et très aiguë, 3, 4) ; la travée de la nôtre reste noire et muette. À moins de 62 px du mur et 16 px d'une travée, ses sept lampes répondent une à une, de gauche à droite ; la nôtre se tait. L'éclat et la note partent toujours ensemble ; quand la vague est passée, tout le mur garde une braise 2,2 s de plus, sauf un endroit. Une vague chasse l'autre : un second coup ne la relance pas.
- **La reprendre** : la touche de la lanterne ou « agir », sous la cloche ou non, à 13 px de côté et 44 au sud du mur. Entrer dans la loge sans elle est permis. À l'œil : une braise dans le verre, un fil de fumée, l'éteignoir glissé contre elle ; ensuite il reste couché par terre, et ne sert à rien. Dès qu'on s'en va, la vue nous suit (`BORD`).
- **Les rondes** (`lampes.rondes.ts`) : trois, aux trois allées. Un coup de cloche les attire de 480 px ; notre flamme découverte se sent à 118 px. Voilé et immobile, on n'est plus là (`cape.ts`) : il se penche, ne trouve personne, s'en retourne de 110 px, écoute, puis reprend son tour ; on a neuf secondes. Un reste de ciel les suit (`CIEL` dans `lampes.rondes.ts`, lumière `lointaine` : sans halo ni reflet) : un fil froid sur la cloche et l'épaule, un peu de clarté sous leurs pieds. Celui du mur s'arrête 5,6 s devant la niche à chaque passage : alors on passe dans son dos. Derrière la grille, ils ne nous cherchent plus. Tant qu'ils cherchent, l'image est grise et le son sourd (`peur`, fond .3) ; elle monte quand l'un d'eux tend l'oreille, vient ou se penche, et ne retombe jamais tant qu'il est à moins de 90 px (`PEUR`) ; tout revient avec notre flamme, dans la loge, et quand c'est fini.
- **Pris** : la salle recommence à son entrée (`start`), ou au pied du mur si la nôtre était reprise (`lueur`), ou derrière la grille (`nuit`). La petite cloche est par terre ; on ne passe pas la grille sans elle.
- **Première issue** (`souffrant = -1`, grâce -.3) : l'échelle reconnue 2 s (`CROIRE`), puis monter jusqu'en haut. Elle se fait désirer (`DESIR`) : le bord s'allume, le bois craque deux fois ; tant qu'on marche lanterne en main elle s'offre sans tenir, elle prend dès qu'on s'arrête ou qu'on pose. Reprendre la lanterne en chemin fait redescendre. La petite cloche reste dans la loge.
- **Seconde issue** (`souffrant = 1`, grâce +.3) : manteau devant la veilleuse, à 34 px au plus, notre flamme cachée ou restée dehors, 18 s ; 12 s après un premier essai rompu. De 34 à 104 px le bras ne descend qu'à moitié et rien n'avance : c'est la réponse « presque ». Dès qu'on couvre pour de bon, le bras quitte ses yeux en deux secondes ; à mesure que la flamme baisse, la nuit de la trappe éclaire le mur à sa place. Lâcher trop tôt : il sursaute, on recommence.
- **Tout répond** (`lampes.choses.ts`) : trappe, râtelier, chaise, mesures, jarres, établi, couche, mains de la grille, lampes du mur, étoffe au barreau tordu (des deux côtés), éteignoir par terre. Rien de cela ne sert ; toucher la flamme fait broncher le dormeur. Pousser contre l'ombre de l'échelle quand personne n'y croit : la main passe au travers.
- **Où aller ensuite** : quand il dort, la vue glisse vers notre lampe si elle attend encore, sinon vers la niche ; une lueur et une petite note y restent (`Appel`).
- **Ensuite** : à la niche du milieu (x 322, 24 px de côté), la touche pose notre lampe, un second appui la couvre de la petite cloche. Entre les deux il lève sa petite cloche, et recommence toutes les 6,5 s ; après 20 s sans geste, il le fait seul (`OFFRE`). S'éloigner de 74 px rend la vue. Puis suivre celui qui se lève jusqu'à la baie de l'est : il ne la force que si l'on est à moins de 230 px, et appelle tant qu'on tarde. Passer entre les barreaux.
- **Le souvenir** (`refus`, `lampes.echos.ts`, `lampes.chale.ts`) : sonner dans la loge, à moins de 60 px de la chaise (898,236). Gravure au mur, x 917. Facultatif. Une trentaine de secondes, dont huit pour le châle ouvert. La page du livre s'écrit à la fin.
- **La ruelle** : on arrive sans rien. La lampe puis la petite cloche nous sont rendues ; la lampe se reprend avec sa touche, la cloche avec « agir ». La flaque ne répond qu'avec les deux.
- Reprises : `start`, `lueur`, `loge`, `nuit`, `coin`, `miroir` ; un autre nom ramène à `start`.
- **Durée** : 2 min 15 par le haut, 3 min 05 par la petite place, pour qui connaît tout et ne se trompe jamais (robot, de l'entrée à la salle suivante).
- `tests/lampes.test.ts` ; `FINIR=1 npx tsx tools/singe.ts lampes 0-9 3`.

### Épisode 4, lieu 1, les Coulisses (`src/levels/coulisses.ts`)
D'abord **le souvenir** `coulisses_attente`, obligatoire : effleurer ou prendre le petit pantin (sur la petite croix de craie, à l'ouest) fait tinter son grelot, le signe au-dessus répond ; sonner à moins de 128 px de ce signe. Tant qu'il n'a pas été vu, le machiniste garde les yeux sur le petit et ne tourne pas : deux poids justes ne font que ramener la vue vers lui (`rappel`).

| Ce qu'il faut voir | Lanterne | Lampe à pied | Objet | Marge |
|---|---|---|---|---|
| deux ronds égaux sur les deux marques (x 618 et 662, z 70) | (596, 360) | (686, 360), cran 0 | `cerceau` en (640, 296), de face | l'une ou l'autre lampe de chaque côté, posée ou en main ; chaque marque couverte aux deux tiers par une ombre pas plus grosse que 1,4 fois elle (`OEIL`, `src/levels/coulisses.ronds.ts`), soit 7 px à côté, tous sens ; lampes de 38 à 52 px de part et d'autre du rond, à 96 px du mur |

- **Ce qui rate** : une seule lampe (il compte un), une ombre trop grande ou trop petite (`trop_grand`, `trop_petit` : ses mains se resserrent ou s'écartent), à côté (`montre`, le doigt vers le rond qui manque), flamme au cran 1 ou 2 (`regle`), lampes trop serrées ou trop écartées. Il faut 0,7 s, arrêté.
- **Tu brûles** : le clair monte dans chaque ombre à mesure qu'elle approche de son rond, une note plus haute à chaque marche, la corde se tend. Bonne, un disque clair s'en détache, glisse sur la marque et s'y emboîte ; il y reste tant qu'elle la couvre à moitié. Les deux : l'encre y monte, ils pèsent.
- **La hauteur s'apprend ici** : la lampe se trouve au cran 2, le plus haut, et il faut la descendre au cran 0 (molette vers le bas, LB à la manette ; vers le haut ou RB elle monte ; main vide ou lampe en main ; portée, elle garde son cran). Deux ronds de la bonne taille mais pas à la même hauteur : le machiniste fait `regle` et coulisse son propre mât, avec ses crans. 
- **Ce qui répond sans servir** : la grande roue avance d'un cran et revient ; la porte verte de la rue est barrée, pour toujours.
- **Les deux chapeaux de craie** (facultatif, `src/levels/coulisses.craie.ts`) : une flamme basse sur le rond de craie (218, 340), la lampe au cran 0 ou notre lanterne ; `mannequin` pris puis reposé sur la petite croix (232, 296) se coiffe du petit chapeau (assis comme on le trouve, `mannequin_assis`, il est trop bas), sur la grande (184, 308, aimantée à 11 px) du grand, et son ombre joue au grand 3 s. À la main aussi, si taille et place y sont, 0,55 s. `cl_craie0`, `cl_craie1` : combien de fois.
- **Assis ou debout** : on trouve le petit assis (`mannequin_assis`, un décor qui devient `mannequin` dans la main, `DEBOUT` dans `src/world/items.ts`). Remis sur sa croix il reste debout (`cl_leve` 1) ; le souvenir le rassoit. Sa découpe est celle du petit du souvenir (`ASSIS`, essai dans `tests/coulisses.test.ts`) : changer l'un, c'est changer l'autre. Souvenir : 26 s.
- **Partir sans `mannequin`** : une fois (`cl_regarde`), un grelot et la vue qui va le voir, 4 s ; puis on part si l'on veut.
- **Le machiniste** dit l'état : `treuil` rien, `compte` un rond, `pese` deux ronds différents, `leve_deux` deux ronds égaux mais ailleurs qu'aux marques (il regarde celle qui manque), `regle` c'est la hauteur, `treuille` c'est bon ; la nuit levée, il soulève sa casquette devant le petit.
- **Ce qui sort du lieu** : `mannequin`, dans le sac. On peut passer sans lui : la salle le réclame, et l'ouest y reste ouvert tant qu'il manque. Le `cerceau` et la lampe sont posés au bord du passage à la sortie. État : `cl_<objet>` 0 à sa place, 1 pris, 2 par terre (`_x _y _z _r`) ; lampe `cl_lx cl_ly cl_ln cl_le` ; `cl_vu` : on est déjà allé sur la scène.
- **Vieilles sauvegardes** : sans `sl_v = 2`, le lieu reprend à son début, sac vide.
- `tests/coulisses.test.ts` ; `FINIR=1 npx tsx tools/singe.ts coulisses 0-9 3`.

### Épisode 4, lieu 2, la Salle (`src/levels/salle.ts`)
Distances en px au sud de la toile (d) ; `rampe` = sa lampe à pied, au cran 2 (flamme à z 62). L'homme est une ombre vivante sur la toile, à x 140 (`HOMME`). Étape : `flags.sl_etape`, 0 à 8, un point de reprise à chacune (`ETAPES`).

| Point atteint | Ce qu'il faut | Rampe | Lanterne | Marge |
|---|---|---|---|---|
| `epaules` | allumer sa lampe éteinte (110, d 34) à notre lanterne, avec « agir » | | portée | |
| `soir` | `mannequin` devant lui (x 140, d 46) : son ombre s'assoit sur les épaules de l'homme, 0,8 s | | x 140, d 120, posée | lanterne ±20 px de côté, d 100 au bord de scène ; pantin ±7 px de côté, −13 / +9 en profondeur |
| `fenetre` | sonner : le souvenir `dernier_soir` (18 s), vu ou quitté | | | |
| `fenetre`, 1er temps (`flags.sl_fen`) | `cape_theatre`, le châssis (il attend au bord droit, x 444, d 64) : x 304, d 50, debout et de face ; le jour de son ombre autour de la marque pâle (x 304, z 25 à 65), 1 s. La fenêtre reste sur la toile, froide ; le châssis remonte aux cintres | | x 304, posée à d 94, ou portée | lanterne d 73 à 133, ou châssis d 36 à 63 ; de côté, châssis ±8 ou lanterne ±16 (l'ombre : taille ×0,78 à ×1,36, 16 px de côté, 17 px de haut) |
| `revient`, 2e temps | une flamme dans les carreaux, 1 s, posée ou tenue | x 304, d 24, cran 2 (ou cran 1, d 27 au plus) | ou bien elle, LEVÉE, à d 24 au plus | à 14 px des carreaux : 31 px de côté ; cran 2 jusqu'à d 50 |
| `deux` | `mannequin` près de la petite croix (226, d 26) ; son ombre petite, puis nettement plus grande, entre l'homme et la fenêtre : la lanterne de d 104 à d 68, ou le pantin vers la lanterne. Pleine, c'est gagné | | portée, levée ou posée ; le pantin posé ou dans la main | milieu de l'ombre x 168 à 274 ; pantin à 46 px de côté, d 5 à 58 ; environ +12 à +18 % depuis la plus petite vue (`GRANDIT`, `Grandir`) ; rien ne se perd, elle redescend en 3 s |
| `salut` | lever deux fois (la gauche) et frapper deux fois à la porte (la droite), dans l'ordre qu'on veut | | portée | 2,2 s entre deux levers, 1,6 s entre deux coups |
| `souffle` | rien : le petit rentre dans son pantin ; l'homme salue derrière ses habits, qui font le même geste ; tout tombe ensemble, le chapeau roule jusqu'à la trappe, un silence, le machiniste l'ouvre | | | |

- **Rapporter le chapeau** (`flags.acteur = 1`, `weigh(+.3)`) : à partir de `souffle`, reposer `chapeau_plume` à moins de 34 px de ses habits tombés. Rien ne le demande ; si on ne l'a pas ramassé, le drapeau n'existe pas. Avant comme après la première issue. Arrivé à la trappe avec le chapeau, il va le rendre de lui-même (`rendreLeSien`) : même drapeau, même poids.
- **Première issue** (`flags.salle = 1`, `weigh(+.35)`) : poser la lanterne au bord du trou (22 px de côté au plus, moins de 20 px au nord). 1,7 s pour la reprendre. Une lanterne déjà là quand le tableau commence ne compte pas. Elle reste éteinte jusqu'au dessous ; plus rien ne s'allume dans la salle (`sansFlamme`), et la petite lampe de scène ne se prend plus (`fixe`). Point `fin`.
- **Seconde issue** (`flags.salle = -1`, `weigh(-.3)`) : descendre par la trappe, lanterne en main. Sans elle il refuse et la regarde. Un clic n'importe où dans l'ouverture suffit, même la main pleine. On ne remonte pas.
- **Tenue ou posée** : les deux temps de la fenêtre se jouent dans la main ou au sol. Une lampe à pied dans la main, la molette et le clic sont à elle, même devant le châssis (`tiens`).
- **Ce que l'homme demande** : `demande` : la main à plat, haut comme ça, puis la visière à gauche et à droite (le petit), tant qu'on ne l'a pas sorti du sac ; la souffleuse reprend la question avec `mime_petit`, un petit à plume puis sa place vide, `bras_ouverts` (il attend), `cadre_fenetre` (la fenêtre), `oreille_gauche` ou `oreille_droite` (la moitié qui n'a pas répondu).
- **Ce qui cloche** (`jugerFenetre`, `dire`), quand on n'a plus bougé depuis 0,9 s, une seule chose à la fois. `petite` : la salle tend le cou, `mime_grandit`. `grande` : elle se recule, la fenêtre du trou rapetisse. `cote` : toutes les têtes vers la marque, qui bat, et l'homme la montre. `travers` : il la redessine, droite. `basse` (2e temps) : dans le trou, la lampe monte sur son mât.
- **La boîte de la souffleuse** (x 184 à 296, y 320 à 374) redit la consigne depuis le début quand on s'approche ou qu'on sonne. Elle tient 4,5 s l'image à composer (`IMAGE`). Le sac s'ouvre à sa droite (`RoomDef.sac`).
- **Presque** : la salle se penche à proportion (`Presque.note`, 0 à 1). Une moitié d'image juste, posée depuis 0,6 s : quelques têtes se tournent, la même figure se fige dans la boîte, sans trait ni son. Le souffle retenu ne s'entend qu'à partir de 0,5.
- **Le petit qui revient** (`Presque.retour`, `jugerRetour`, `Grandir`, `approcher`) : l'ombre se calcule, elle ne se reconnaît plus au masque (le lambrequin coupait le chapeau et tout s'éteignait). Elle se remplit des pieds à la plume (`setBelief`, `jauge`), un degré de `GAMME` à chaque palier ; aux sept dixièmes elle finit seule, et il faut l'avoir vue se remplir une seconde. La plus petite ombre se retient lampe par lampe (la petite de l'une et la grande de l'autre ne comptent pas) et pas en un éclair. À côté depuis 0,9 s : l'homme montre la petite croix, qui bat trois fois, un grelot y tinte, redit au plus toutes les 7 s. Trop grande : la salle se recule, la souffleuse reprend du début. Lever sa lampe n'y fait dire non à personne.
- **La gravure** n'est au mur qu'à partir de `soir` : le plâtre s'écaille, le trait se creuse. Celui qui frappe derrière (`behind('salle')`) ne vient qu'à `souffle`, après 5 s.
- **Sa lampe éteinte** rougeoie et fume toutes les 2,8 s tant qu'on ne l'a pas allumée (`couver`), et la souffleuse la regarde.
- **L'arche** posée près de la toile devient transparente quand elle cache son propre jour (`PlacedObject.trame`), sauf si l'on est à moins de 30 px d'elle.
- **Treuil et trappe** avant `souffle` : un cran, la corde se tend, les battants se soulèvent et retombent, elle fait non. Un coup à la porte de droite : la moitié droite se retourne, elle fait non aussi, sauf au point `deux`.
- **L'ouest** se ferme dès que le petit est de ce côté-ci, et se rouvre à `fin`. Fermé, ou sans la lanterne, il refuse et se retourne vers ce qui le retient. État : `sl_<objet>`, `sl_rampe`, `sl_fen`, `sl_cloison`.
- **Vieilles sauvegardes** : sans `sl_v = 2`, arrêtées au milieu, elles reprennent la salle à son début, le `mannequin` dans le sac et rien d'autre ; déjà finies, elles restent finies.
- `tests/salle.test.ts`, `tests/dessous.souvenir.test.ts` (le souvenir finit sur la pose exacte du présent ; la lampe s'arrête aux coups, revient d'un pas, sort à 8 s) ; `FINIR=1 npx tsx tools/singe.ts salle 0-9 3`.

### Épisode 4, lieu 3, le Dessous (`src/levels/dessous.ts`)
N = 152, le mur. Places de la lampe posée ; ce qui compte est la flamme, 6 px plus au sud.

| Point atteint | Ce qu'il faut | Lanterne | Marge |
|---|---|---|---|
| `pont` | l'ombre des ailes sur les épaules de celle du géant, 0,9 s (1,3 s lampe en main, sans bouger) | (166, 242) | le boulon à 17 px en x, 22 en z de l'épaule : x 140 à 198 à y 248, x 162 à 192 à y 236 |
| `loge` | la petite maison à taille d'homme au mur, 0,8 s, lampe posée | (640, 232), dans les ronds brûlés | agrandie de 2,1 à 4,3 fois, sans couvrir la porte : x 616 à 670 à y 236 |

- **Première issue** (`flags.dessous = 1`, `weigh(+.3)`) : la famille là, se tenir près du bout de l'établi, vers (676, 206) : notre ombre tombe sur la porte (à 34 px en x, tête entre z 48 et 132), 1 s sans bouger, 2,6 s en bougeant. Partout où la maison est juste, il existe une place juste. Il va alors vers le mur, son ombre rapetisse jusqu'à leur taille, dehors, sur le pas de leur porte. Le chien saute, le petit court à table (`Famille.accueillir`) ; ensuite seulement il ouvre, entre, referme, pose sa lanterne sur la table et s'assoit sur la chaise vide (`Famille.joie`). Personne ne se touche, le petit n'est jamais près de la porte avec lui. 13,6 s en tout, dont 4 s de tablée ; elle reste au mur, notre ombre avec elle, tant qu'on ne reprend pas la lampe (`quitter`).
- **Seconde issue** (`flags.dessous = -1`, `weigh(-.2)`) : la famille là, frapper deux fois à la porte (le second tant qu'ils écoutent, 3,4 s ; 1,6 s s'il n'y a personne).
- **Ce qui met sur la voie de l'une et de l'autre** (`Famille.suivre`, `Famille.toquer`) : notre ombre sur leur mur, même en passant (2,6 s au moins), le petit et le chien se tournent vers elle, on tire la chaise vide, le chien court l'attendre à leur porte ; elle s'en va, le petit fait signe. Un seul coup : trois têtes vers la porte, plus un geste, le monde se tait. Le reste du temps ils jouent (le petit court, le cerf-volant vole derrière), puis regardent la chaise (`jouer`, `songer`).
- **Le géant éveillé reprend ses ailes de bois** (`rendre`, dans `eveiller`) : elles glissent dans son dos pendant que son ombre ouvre les siennes. Rien à faire pour ça, et l'énigme n'en dépend plus.
- **Ce qui rate** : frapper quand la maison est vide, un seul coup, passer devant la porte sans s'arrêter, emporter la lampe (ils s'effacent, on recommence).
- **Sortie** : aller à la porte, lanterne allumée en main ; sinon il s'arrête et la regarde. Il ne la passe pas : il suit les ailes au-dessus des planches et remonte par l'échelle (`partir`), là où commence le passage qui suit. Le coffre (`malle`) répond et ne s'ouvre pas. Rien du théâtre ne passe la trappe : le sac est vide en bas.
- **Souvenir de la loge** (`loge_appel`, `src/levels/dessous.echos.ts`, 12 s, facultatif) : le géant éveillé, sonner à moins de 150 px de (590, 202), quand la petite maison n'est pas habitée. Il ne change rien au jeu.
- **Arrivée** : deux lames manquent au-dessus du géant, le jour tombe sur lui ; cette lumière baisse quand notre flamme approche (`Dessus.vif`), pour ne pas pâlir les ombres. `flags.salle = 1`, la lanterne est éteinte, posée à ses pieds ; la reprendre la rallume ; au-dessus, des pas s'en vont, et le carré de la trappe est plein de nuit. `-1` : la lumière de la salle passe entre les lames, et l'on tousse.
- `tests/dessous.test.ts` ; `FINIR=1 npx tsx tools/singe.ts dessous 0-9 3`.

### Épisode 5, lieu 1, le Grenier (`src/levels/grenier.ts`)
Aucune silhouette à composer : des lampes à remettre à leur place, puis une allure à suivre. Cotes : `grenier.room.ts` (`place(n)`, y 630, une tous les 44 px depuis x 80) ; allure de la ronde : `grenier.allure.ts` (40 px/s).

- **Une place est juste** à 9 px près dans chaque sens : la personne se dresse aussitôt, lampe de ronde ou pas (`shadow_solid`, le seul moment où on l'entend). Jusqu'à 22 px en x et 34 en y, elle remue tout de suite, d'autant plus haut que c'est près, et des étincelles vont de la mèche vers elle. Notre lanterne à sa place : elle remue aussi, rien de plus.
- **Prendre la lampe de quelqu'un** demande deux appuis à moins de 3 s : au premier il lève la tête, au second elle est à nous. Seules les lampes égarées portent le liseré. Deux lampes à la même place : la plus loin du centre est en trop, elle se prend d'un seul appui.
- **La file** : il manque n = 4 (sa lampe est contre la banquette, x 256, y 613) et n = 7 (roulée dans l'allée, x 366, y 666). Les deux remises, la file ne s'interrompt plus.
- **Passer** : suivre la lampe sur la bande, de 24 px devant à 90 px derrière (à 190 on tombe). Au retour de la lampe, on revient avec elle. La cloche la rappelle au début, et l'attendre 1 s au bord de l'accès (x < 126, y < 590) quand elle est déjà passée.
- **Tomber** : tout le grenier recommence, les lampes remises sont de nouveau égarées ; celle du porteur est déjà sur la bande, sans rejouer le petit.
- **Au premier passage** (point `start` seulement, jamais après une chute), quelqu'un de petit prend la bande derrière la lampe, saute les deux places vides et lâche en (606, 576) la lampe du porteur (`grenier.petit.ts`). La lampe rappelée avant la fin, il recommence.
- **Toucher la flamme qui passe** : elle s'arrête 1,5 s et se penche ; ceux qui sont debout se tournent. Rien d'autre.
- **Sons** : un passage où l'on ne fait rien ne donne que deux ruptures (`belief_break`), une par place vide, et seulement à moins de 300 px du héros.
- **Le porteur** (place (796, 630)) : sa lampe est tombée sur la bande, (606, 576), à prendre en passant ; ou n'importe quelle autre. Il tend les mains 7 s quand la ronde s'arrête devant lui : monter vers lui ou « agir ». Trop tard, il recommence au passage suivant. Tant qu'on est de l'autre côté du vide, la lampe fait demi-tour en x 500 (`DEMI`) : 16 s d'absence au lieu de 45.
- **Les deux issues** : la lampe de chacun rendue, `weigh(+.1)` ; -.1 par personne laissée sans la sienne, deux au plus. La sortie est la même, `atelier/start`, sac vide.
- `tests/grenier.test.ts` ; `FINIR=1 npx tsx tools/singe.ts grenier 0-9 3`. Le joueur fou signale la lampe tombée sur la bande « hors de portée » : c'est voulu, on ne l'atteint qu'en passant.

### Épisode 5, lieu 2, l'Atelier (`src/levels/atelier.ts`)
Aucune silhouette à composer : une main à tenir. Cotes : `atelier.room.ts` ; personnage : `atelier.petite.ts`.

- **Passer** (`derniere = 1`) : « agir » au bord du lit, la touche gardée 3 s en tout. Le fil file par trois crans (à .24, .54 et .87 du geste), le cerf-volant descend de 15 px, le souffle ralentit ; lâchée avant, tout remonte en 2,6 s, et reprendre en route repart de là. Il n'y a pas de mauvais moment, seule la durée compte : après un appui bref (moins de 1,7 s) sa main reste ouverte et s'avance encore 2,7 s avant de renoncer (`ATTARDE`), et des appuis brefs ne s'additionnent pas. Elle rend le fil, le cerf-volant tombe et se ramasse, la bobine vient avec. La porte du fond s'ouvre dès que rien n'est devant.
- **Rester** (`derniere = 2`) : la main tenue 42 s de plus, en une ou plusieurs fois (lâcher ne coûte que 3 s). Le dernier quart n'avance que si sa lampe à lui est au chevet ; dès la moitié, elle n'en repart plus.
- Aucune des deux ne change la grâce ni la suite. Tirer sur le cerf-volant avant : rien ne cède. Toucher sa lampe quand il passe : elle s'arrête et se penche, comme au grenier.
- **Fausse piste refermée** : l'ombre du cerf-volant ne sert à rien ici. Nette et immobile 1,2 s sous notre lanterne, il se met de profil 2,4 s et elle se défait (`piste`, `derober`).
- **Ses yeux** : clarté sur l'oreiller, `clarte()` ; fermés au-dessus de .42, ouverts au-dessous de .30. Notre lanterne voilée ne compte pas, la sienne compte.
- **Le coup** (`camp`) : 2,6 s après le fil rendu si l'on tient encore, sinon dès que la porte est libre.
- Près de trois minutes après l'endormissement, si l'on est toujours là, il n'y a plus personne ; la porte s'ouvre toujours.
- Option « un appui » : un appui tient, le suivant ou un pas lâche (`src/world/hand.ts`).

### Épisode 5, lieu 3, la Porte (`src/levels/porte.ts`)
Une ombre à montrer à celui qui passe avec sa lampe : le cerf-volant pendu à un crochet, monté à la bobine, le chariot à la cloche hors de la lumière. Crochets `clou0..4` de gauche à droite (x 250 à 490), crans de la bobine 0 à 4, chariot au rang 3 au départ (x 406).

- **Ce qui marche, chariot écarté** : crochet 3 ou 4 aux crans 2, 3 et 4 ; crochet 2 au cran 4 seulement. Crochets 0 et 1 : jamais. Le bout de fil rouge resté au mur est au crochet 3.
- **Le chariot, au cran 2** : crochet 3, bon aux rangs 0, 1, 2 et 4 ; crochet 4, bon aux rangs 0, 1, 3 et 4. Le rang qui reste (3 pour le crochet 3, 2 pour le crochet 4) et le crochet 2 au rang 4 donnent l'autre issue (`porte_fin = -1`), après deux reculs de la lampe. Tant qu'on n'a jamais touché au chariot, son ombre fait seulement reculer la lampe : rien ne se décide.
- **Le chariot se montre** : tant qu'on n'y a pas touché, un coup dans le mur le fait rouler de 22 px et revenir ; son ombre découvre celle du cerf-volant puis la reprend (`tressaillir`).
- **La ronde** : après deux passages manqués, si l'on travaille encore, la lampe repart de plus près, environ 5 s au lieu de 15 (`RETOUR`, `revenir`).
- **Le crochet** : à la souris, viser à moins de 26 px suffit (`CROC`), et il le faut : être à côté n'accroche rien, ne tourne pas la bobine (`montre`). Montrer le chariot le pousse, du côté où l'on est. Pendant 1,1 s un second appui ne décroche pas.
- **La porte barrée** (`ville0..4`) ne cède jamais : un son sourd, de la poussière, un silence, un coup de l'autre côté.
- **Le seuil** : porte ouverte, marcher sur l'un des trois derniers pas dans le sable, (148, 292), (130, 272), (112, 256), ou arriver sous l'arche (`devant`) montre l'empreinte, une fois (`porte_pas`). Ensuite on est libre : c'est en passant la porte à pied (y < 248) que l'épisode finit (`sortir`). La page du carnet s'écrit à ce moment : elle s'annonce à l'épisode suivant.
- **Le livre sur son pupitre** : on y pose la main, une page se soulève et se recouche. Rien d'autre.

### Épisode 6, lieu 1, la Route (`src/levels/route.ts`)
Quatre plis dans une seule image, un point de reprise à chacun (`start`, `faille`, `arbre`, `champ`), plus `portes`. Chaque pli est une salle : s'y défaire recommence ce pli-là, le champ depuis son bas même arrivé aux portes. Coordonnées du pli (`PLIS` de `route.room.ts`). Au soleil, il se défait en 3,5 s ; à l'ombre, 1,6 s le remettent d'aplomb.

| Pli | Ce qu'il faut | Qui | Geste | Marge |
|---|---|---|---|---|
| `start` | aller d'ombre en ombre : (118, 420), (258, 400), (406, 372), (572, 330), (700, 232), puis la crête en x 608 | personne | marcher | trous de lumière de 1 à 1,7 s en marchant |
| `faille` | un pont : l'ombre de celui qui se retourne | `lampe1` (356, 178) ou `banc1` (284, 174) | lever la lanterne, ou sonner | à 130 px ; 2,8 s pour se retourner, il regarde 12 s, et tant qu'on est dessus |
| `arbre` | l'ombre du tronc (x 350) va d'une rive à l'autre ; les spectateurs s'assoient, la dégagent et la regardent | `banc2` à `banc6` | sonner, de n'importe où | trois assis suffisent ; 5 s environ |
| `champ` | 340 px sans abri (315 en courant) : le géant nous couvre de sa cloche | `geant` (276, 216) | voiler, dans son ombre, à moins de 150 px | sous la cloche on marche où l'on veut, il suit ; il la lève devant les portes (x 712 à 812) |
| `portes` | une porte s'ouvre, le passage est derrière | `porteur0` à `porteur2` | frapper sur la porte | les trois mènent à la crête |

- **Fausses pistes voulues** : `lampe2` (462, 150) se retourne si on lève la lanterne, son ombre porte, mais elle s'arrête au milieu de la faille. Un mauvais geste fait rentrer la tête 2,4 s, l'ombre se tasse d'un tiers.
- **Grâce** : craint (`grace` < -.15), ils se retournent en 1,8 s et personne ne voyage dans notre ombre (`equipage`, `plaine.ts`) ; aimé, ils regardent jusqu'à 16 s.
- **Le géant répond avant qu'on ait trouvé** (`route.geant.ts`, marionnette `balance_dos` et `balance_face`) : une seule balance, 0 ébloui, 1 rien, 2 penché sur nous. Lanterne levée : 0. Portée : il se penche, notre lumière l'arrête, il se couvre, et il réessaie toutes les 5,5 s. Posée à ses pieds : 1,5 ; posée à 180 px de lui : 1,8. Voilée trop loin : presque 2. Sonner, le toucher, ouvrir le livre : il se penche, puis la lumière décide. Rien de tout cela ne l'appelle ; son ombre garde au moins les trois quarts de sa surface.
- **Arriver déjà voilé** à moins de 150 px de lui vaut le geste fait sur place.
- **La petite cloche** (`plaine.cloche.ts`, partagé avec le Grand Éteignoir) : lanterne posée et hors de portée, sa touche la fait lever jusqu'au visage, regarder ceux qui en portent une, puis rendre à la ceinture, en 2,55 s. Un pas l'interrompt. Aucun effet, ni bruit pour les autres. Le geste entier ne se fait que dans la Fenêtre.
- `tests/route.test.ts` ; `FINIR=1 npx tsx tools/singe.ts route 0-9 3`.

### Épisode 6, lieu 2, le Grand Éteignoir (`src/levels/attelage.ts`)
Une masse, une file attachée devant elle, et leurs ombres. Un coup de cloche les fait avancer jusqu'au prochain arrêt (`ARRETS`), de n'importe où, par tirées de 56 px (0,35 s de tension, 1,7 s de glissade) : 1, 2, 1, puis 3 d'affilée. Quatre pas en tout, 392 px ; un coup donné pendant un pas en vaut un de plus. Au soleil, il se défait en 1,5 s. À moins de 7 px d'une ombre franche, le compte s'arrête (`world/jour.ts`, les trois lieux). Cotes : `attelage.room.ts` (tout se compte en tirées, depuis `masse(cran)`).

| Moment | Ce qu'il faut | Marge |
|---|---|---|
| de l'ombre de la masse à celle de la file | sonner, se cacher voilé sans bouger, puis suivre à pas de loup, dans son ombre, celui qui rentre | 270 px sans abri, on en court 135 : on se défait à mi-chemin, bien en vue. Il rentre à 28 px/s, on va à 31 ; se tenir de 36 à 70 px au sud de lui ; son ombre fait 30 px de large |
| 2e pas, deux tirées | avancer avec l'ombre ; un seul se détache, plutôt derrière nous : s'écarter | il ôte sa sangle pendant la dernière tirée, à plus de 104 px ; une fois l'ombre posée, il s'en retourne 4 s plus tard |
| l'aiguille (`BUTE`, 3 tirées) | elle retient la masse tant que le levier (884, 246) n'est pas basculé | le levier est dans l'ombre de la file jusque-là ; on peut le basculer dès qu'on y est. Sonner quand même : rien n'avance ; la première fois, quelqu'un va fouiller au levier |
| 3e pas, une tirée | deux se détachent, un de chaque côté : l'un vient le long du rail (y 248), l'autre au bord de l'ombre (y 290). Passer sous le premier, ou au-dessus du second | ils partent de plus de 150 px ; ne pas rester entre les deux |
| 4e pas, trois tirées | toute la foule se redresse d'un coup ; un homme va et vient en travers du chemin (`POSTE`, x 1560, de y 236 à 292). Passer d'un côté quand il est de l'autre | il s'arrête 1,9 s à chaque bout ; à 64 px, même un pas normal ne s'entend pas. Une fois dépassé, il rentre. Personne en travers si l'on est déjà au-delà de x 1440 |
| la sortie | la tranchée où la voie passe la crête, x 1862 à 1930, y < 201 | 35 px de soleil, puis l'ombre du premier talus (`TALUS`), qui mène au passage |

- **Celui qui se détache** (`attelage.gardes.ts`) va à un bras (22 px) de l'endroit où l'on a sonné, cherche 1,4 s, rentre. Pendant qu'il ôte sa sangle (2,2 s), un pas à moins de 130 px l'attire là où il l'entend. De l'ombre de la masse, c'est toujours quelqu'un qu'on peut suivre : lui seul rentre lentement, trois phalènes dans son ombre. Jamais plus de deux dehors. Il sent une lanterne levée ou nue à 58 px, entend un pas à 55 px, un pas de loup à 25. **Immobile et sans flamme (posée, éteinte ou voilée), on n'est jamais pris**, où qu'on soit : il passe autour, à 15 px, et renonce en 1,4 s, même s'il chargeait. S'il nous entend courir, il court aussi, à 90 px/s comme nous, jamais plus. Un coup qui ne fait rien avancer ne détache personne (sauf la première fois à l'aiguille) : l'un d'eux se redresse, écoute, et se remet. Pris : on se relève à l'ombre, la masse ne recule pas.
- **Facultatif** (`flags.vieil_eteigneur = 1`, `weigh(+.35)`), au dernier arrêt, à moins de 50 px de (1776, 292) : pousser sa cloche trois fois (`at_roule`), sonner, frapper trois fois sur les traverses (1782, 271), lever la lanterne deux fois, voiler 0,7 s. Un autre ordre ne fait rien ; s'éloigner de 130 px ou resonner recommence. Passer sans le faire : `-1`, `weigh(-.25)`, au moment de sortir.
- **Ce que les autres répondent** (`File.tourner`, `saluer`, `retourner`) : à la cloche, tous laissent la sangle et se tournent vers lui, jusqu'au rang d'après la crête ; aux trois coups, la main sur le coeur ; à la lanterne, les cloches se penchent ; au voile, ils s'inclinent et ne se relèvent plus. Si l'on s'éloigne, ils reprennent la sangle.
- **Par où l'on sort** (`attelage.sortie.ts`) : dès le dernier arrêt, un filet de phalènes longe la file et sort par la tranchée ; passé x 1640, la vue s'y porte 4 s et le corbeau s'y pose. Après l'adieu, ou si on laisse celui qui est tombé, il y en a deux fois et demie plus et il appelle toutes les 7,5 s, cinq fois.
- **On passe partout** autour de celui qui est tombé, et par-dessus les traverses. Pousser droit contre lui mène de côté (`contourner`).
- **Rien ne le demande** : l'ordre des gestes est la frise de la masse, de gauche à droite.
- État : `at_cran` (en tirées, 0 à 7 ; une valeur d'une ancienne partie est ramenée à l'arrêt juste avant, `arret()`), `at_aig`, `at_bute`, `at_vu`, `at_ou` (place dans la file), `at_roule`. Points `start`, `masse`, `file`, `tete` : gardés après chaque pas si l'on est à l'ombre, et recalculés d'après `at_cran`.
- `flags.fonderie` > 0 : deux de plus au premier rang ; sinon leurs sangles pendent, vides.
- `tests/attelage.test.ts` ; `FINIR=1 npx tsx tools/singe.ts attelage 0-9 3`.

### Épisode 6, lieu 3, la Fenêtre (`src/levels/fenetre.ts`)
Une plaine où l'on n'arrive pas, puis le noir, puis ce que c'était. Cotes : `fenetre.room.ts`. Points : `start`, `plaine`, `fenetre`, `page`, `echo`. Au soleil, il se défait en 3,4 s.

| Moment | Ce qu'il faut | Marge |
|---|---|---|
| la plaine | aller du cerf-volant (478, 925) au corps, puis tout droit vers le nord | l'ombre est continue après y 790 ; la bande se répète sans fin (`endless`), marcher plus longtemps ne sert à rien |
| le noir | poser la lanterne (sa touche), attendre 0,45 s, la même touche met la cloche ; 0,62 s plus tard tout est noir | possible n'importe où dans la plaine ; la lanterne se reprend à la main (rayon 26) |
| la note | aller vers elle : elle est du côté où elle sonne, et son battement ralentit en approchant (2,4 Hz à 150 px, nul à 12 px) | elle suit à moins de 150 px en x et 88 en y : on ne peut pas la perdre |
| ôter la cloche | la touche de la lanterne, à moins de 38 px d'elle | plus loin, on se retrouve au soleil, à l'endroit exact d'où l'on était parti |
| l'appui | « agir » trois fois, à moins de 48 px : la feuille, le souvenir, la lampe | le souvenir s'ouvre aussi à la cloche ; la lampe se prend aussi avec la touche de la lanterne |

- **Sans le son** : une braise (`w.warm`) bat au même pas que la note. Sous `k` .28 l'écran n'en garde rien ; au plus loin elle va de .19 à .38, quatre points de l'image au mieux.
- **Sous la cloche on marche sans fin** : le héros est porté 8 000 px à l'ouest (`DESERT`), où aucune image, aucun mur n'arrive ; il en revient quand il l'ôte.
- **Qui est là** : `seuil` = 1, une personne de plus à gauche. `porte_fin` = -1, le souvenir est plus pressé. La grâce ne règle que l'ombre du héros. Sans aucun drapeau, tout se finit de même.
- Fin : `endEpisode` vers `murs`.
- `tests/fenetre.test.ts` ; `FINIR=1 npx tsx tools/singe.ts fenetre 0-9 3`.

### Épisode 7, lieu 1, les Murs (`src/levels/murs.ts`)
De gauche à droite, la lampe à la main. Cotes : `murs.room.ts` ; la ville : `murs.ville.ts` (image), `murs.image.ts` (quand elle change). Points : `start`, `fosse`, `arche`, `rue`, `cour`, `gradins`, `ouvert`.

- **Le fossé** (`murs.mains.ts`) : poser la lampe sur la première rive, là où les deux bouts de doigts se touchent sur le mur, puis traverser sans elle. Passé le milieu, elles se tiennent (`murs_pont`) : revenir prendre la lampe, traverser de nouveau.

| Flamme en y | 260 | 264 | 268 | 272 | 276 | 280 |
|---|---|---|---|---|---|---|
| x bons | 726 à 740 | 712 à 730 | 697 à 720 | 683 à 710 | 669 à 700 | 654 à 691 |

  Un vide de 7 px au mur ou un recouvrement de 12 px sont acceptés (`TOUCHE`). Partie de peur (`rue` < 0 ou grâce < -.2) : elles ne se tendent que si la lampe est posée et qu'on s'en écarte de 30 px. Lampe reprise avant d'avoir traversé : tout se défait.
- **Sans la lampe** on ne passe pas x 966.
- **Les dessins** : « agir » sur les deux pieds au sol. Facultatif, ne change rien.
- **La grille** : se tenir sur la dalle (2840, 306), il s'y cale seul ; lever la lampe deux fois de suite. Voilée, ou depuis un autre endroit, la ville bouge mais ne répond pas.
- **Qui est là** (`murs.gens.ts`, `murs.ts`) : `rue`, `cour`, `acteur`, `salle`, `souffrant`, `puits_chien`, `seuil`. Aucun ne ferme le passage ; sans aucun drapeau, quatre passants au fossé.
- `tests/murs.test.ts` ; `FINIR=1 npx tsx tools/singe.ts murs 0-9 3`. Le joueur fou signale `shutter_open` répété : c'est la réponse de la ville.

### Épisode 7, lieu 2, le Foyer (`src/levels/foyer.ts`)
- **La porte** (`foyer.porte.ts`) : « agir » deux fois, puis ne plus pousser. Trois vagues, quatre si `seuil` < 0. Le jour entre les planches dit où l'on en est : il s'élargit tant qu'on ne bouge pas, il se pince dès qu'on pousse.
- **La maison** (`foyer.dedans.ts`) : les volets et la trappe, dans l'ordre qu'on veut ; la trappe est la sortie. Le théâtre, le lit et la niche répondent autant de fois qu'on veut et ne changent rien.
- `tests/foyer.test.ts` ; `FINIR=1 npx tsx tools/singe.ts foyer 0-9 3`. Le joueur fou signale un glissement de 3 px devant la porte : c'est elle qui repousse.

### Épisode 7, lieu 3, le Fond (`src/levels/fond.ts`)
Cotes : `PLACE` dans `fond.room.ts`. Points : `start`, `pret`, `retour`, `jeu`, `eclipse`, `matin`.

- **Composer** (`fond.porter.ts`), dans l'ordre qu'on veut : la lampe à (408, 246), le manteau debout à (402, 202), une tête ronde posée dessus (balle ou pot). La lampe se cale seule à moins de 32 px, et jusqu'à 66 px si son image est déjà bonne.
- **Le petit d'abord** : manteau et tête, n'importe où devant le mur, sont reconnus tout de suite, dans une taille crédible (16 à 108 px) ; une fois la lampe à sa place, ils rejoignent la leur d'eux-mêmes. Le cerf-volant est facultatif : posé à moins de 90 px, il ressert plus loin.
- **Ensuite** (`fond.jeu.ts`, `mur.ts`) : n'importe quelle touche fait tressaillir l'ombre, une direction la fait marcher. Au retour, pousser à gauche, puis lever le bras deux fois, aussi longtemps qu'on veut, avec moins de 7 s bras baissé entre les deux (`BRAS.deux`) ; tant que le second compterait, il garde la tête levée. De partout sur ce mur. Puis ne plus bouger.
- **L'autre issue** (`fond_cote`) : 90 s sans un geste, sans avoir levé deux fois.
- `tests/fond.test.ts`, `tests/mur.test.ts` ; `FINIR=1 npx tsx tools/singe.ts fond 0-9 3`.

## Seuils (`src/world/templates.ts`)
disque .78, échelle .60, coupe .82, cloche .86, enfant .88, enfant sans tête .84, démon .72, passeur .90, homme .925, père et enfant .84. Les bonnes constructions notent .89 à 1.00.

## Fausses solutions connues, laissées en l'état
- **Pont** : une cage éclairée de haut (flamme levée) ou mêlée à d'autres objets donne parfois une ombre à barreaux acceptée : 3 assemblages sur 3000 tirages. L'image s'y prête.
- **Disque** : une branche retournée, une cage ou un manteau de profil peuvent faire un petit rond (0,4 % des tirages). Le chien s'y laisse prendre.
- **Pont, chaise tournée autrement** : passe aussi debout aux crans 0, 4 et 8, et à l'envers au cran 12. Ses traverses font une échelle étroite ; c'est admis.
