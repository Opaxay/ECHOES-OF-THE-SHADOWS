# Ce qui a changé depuis la version 1.0.0

Un rapport par problème cité par le créateur : ses mots, la cause, la correction. Les images avant et après sont dans le PDF. Sans spoiler.

## Retours du 1er janvier 2027

### Partout : Deux touches rapides, et un grand sac
- Ses mots : « la lenterne et la cloche font que de se chevaucher sur les bind c'est horribel », « deux bind ca peut etre X Y comme dans zelda link azwakening ».
- Cause : la même touche posait la lanterne et mettait la cloche sur la tête, selon ce qu'on portait et ce qu'on avait devant soi.
- Correction : deux touches rapides, F et R au clavier, X et Y à la manette, une pour la lanterne, une pour la cloche. Tab ouvre le sac : les outils d'un côté, les objets qu'on transporte de l'autre, et l'on y échange les deux touches. Le carnet est la seconde page du même menu. La clochette garde Espace ; à la manette elle sonne avec B, quand il n'y a rien à annuler.
- Vérifié : chaque touche essayée dans chaque lieu du chapitre III, les réglages d'avant gardés, le choix enregistré avec la partie.

### Partout : On ne continue pas sans sa lampe
- Ses mots : « seul la lampe et possible de posé par terre et on ne peux pas [...] continuer l'aventiure » sans elle.
- Correction : au passage vers la suite, sans elle, il s'arrête, se retourne, et là-bas sa flamme monte. Sauf là où l'histoire la lui a prise.
- Vérifié : un essai lui ôte la lampe à la sortie de quatorze lieux.

### III : On reconnaît qui nous rend la lanterne
- Ses mots : « qui est la main qui me donne la lanterne et la cloche ».
- Cause : on ne voyait qu'un bras, sorti du noir. Seule une petite note disait à qui il était.
- Correction : il entre au bord de l'image, derrière nous : ses épaules, et sa cloche avec l'oiseau gravé, celle du géant de la chambre. Il pose la lampe, puis la cloche, incline la tête, et s'en va.
- Vérifié : relu image par image ; la reprise de la partie, à cet endroit, ne change pas.

### IV : Le petit ne repart plus en arrière en descendant des épaules
- Ses mots : « le petit est roll back en arriere quand il descend des epaules ».
- Cause : une fois posé, il sautait de douze pixels vers l'homme avant de marcher jusqu'à sa croix.
- Correction : il part de là où ses souliers ont touché, et l'homme se relève en entier avant de lui parler. Même défaut, même correction sur la page de titre du chapitre.
- Vérifié : un essai suit le petit pas à pas, il ne recule jamais.

### III : Le géant s'aperçoit que le lit est vide
- Ses mots : « il se passe quoi quand le géant découvre qu'il n'y a plus notre personnage », puis « j'ai bien le fait qu'il vienne dans le dos pour ajouter de la pression », « bien faire la logique des mains qui sort le boudin », « les mains vont dans tout les sens ».
- Cause : d'abord, il ne se passait rien. Puis, dans la première version, les deux mains faisaient chacune trois ou quatre choses en quatre secondes, se retournaient, et le boudin pliait comme un arceau. En plus il passait du blanc au noir, selon qu'il touchait ou non l'ombre du montant.
- Correction : pendant qu'on s'en va, il appuie sur le lit, et comprend. Sa main gauche ouvre la couverture puis s'appuie au bord du lit, et n'en bouge plus. Sa main droite prend le boudin par le bout, le lève, le secoue une fois : c'est mou, ça pend, il n'y a personne. Elle le recouche. Alors il se lève, et il vient écouter dans notre dos.
- Vérifié : le boudin est une vraie chaîne de toile, avec son poids. Le geste a été relu image par image, dans la lumière du jeu. Qui reste immobile n'est jamais pris, qui ne marche que pendant l'heure passe.

### Accueil : Les peintures bougent sans à-coups
- Ses mots : « il faut les rendre plus fluide en gardant le style 8bit ».
- Cause : les peintures avaient 10 à 24 images par seconde, sur un écran qui en montre 60. Elles avançaient de quelques images, s'arrêtaient une image, et repartaient.
- Correction : chaque scène est redessinée à 60 images par seconde, en boucles entières. Les dessins, les couleurs et les gros pixels n'ont pas changé.
- Vérifié : mesuré sur l'image, plus aucune image à l'arrêt pendant un mouvement.
- Le chien, quand il se lève pour courir après sa balle : il changeait de dessin d'un coup au moment du coup de patte. Il passe maintenant de l'un à l'autre en huit images, sans saut.

### Accueil : Les images de chaque onglet, peintes sur le mur
- Ses mots : « en dehors de la da elle sont trop lisse ».
- Cause : c'étaient les petites silhouettes du jeu, agrandies de deux à presque cinq fois et remplies d'un noir uni. Leurs bords devenaient lisses, alors que le mur autour est fait de petits pixels.
- Correction : chaque ligne du menu a sa scène peinte sur les briques, en ocre, en rouge, en craie et en or. La lumière monte brique par brique et une peinture remplace l'autre. Et chaque peinture raconte quelque chose : le chien et sa balle devant la porte allumée, le petit lecteur et le corbeau au-dessus des niches, la mère qui règle la lampe, la troupe qui salue sous la lune.
- Vérifié : parcouru à toutes les vitesses, le mur n'est jamais vide et rien ne saute.

### III : Reprendre la cloche dans le lit
- Ses mots : « une plus grand fenetre et que ce soit plus explicite que le geant ne touche pas la cloche lorsqu'on a le temps de la prendre ».
- Cause : la fenêtre durait une seconde et demie, et rater ne faisait presque rien. En sortant sans la cloche, le héros se retournait tout seul.
- Correction : la main du géant se lève dans la lumière, la cloche s'allume, et le mur le montre en grand. On a presque quatre secondes. Si l'on se trompe, sa main se referme sur la nôtre, puis lâche. Et l'on est libre de sortir sans elle : on se fait prendre, et on recommence dans la chambre, le lit fait.
- Vérifié : appuyé à sept instants différents, la cloche vient à chaque fois ; en dehors, jamais ; on ne reste jamais coincé.

### III : L'allée des géants ne se traverse plus en marchant
- Ses mots : « on peut presque marcher sans s'arreter », « un peu plus servere ».
- Cause : les géants mettaient trop longtemps à se lever et à nous suivre ; on les laissait derrière soi.
- Correction : le plus proche relève la tête, puis son bras barre l'allée, puis sa main se referme. Pris là, on recommence au début de l'allée.
- Vérifié : dix traversées par façon de jouer ; qui marche sans s'arrêter est pris à tous les coups, qui s'arrête un peu trop tard est prévenu et passe.

### I : La balle près de la cheminée
- Ses mots : « refaire l'animation de la balle plus smooth ».
- Cause : elle était dessinée dans le même trait que les corps, suivait la main en retard, puis sautait au moment du lancer.
- Correction : une seule balle du début à la fin, légère ; elle rebondit de main en main, et on la suit des yeux.
- Vérifié : sa place et sa vitesse mesurées image par image, sans un à-coup.

### III et IV : Huit sons refaits à partir de vrais enregistrements
- Ses mots : « ca sonne faux, pas assez lourd » (le marteau, la grande note), « c'est pas des son naturel » (les grelots, le vêtement, le souffle).
- Cause : ces sons étaient entièrement calculés. La grande note du IV, en plus, ne s'entendait jamais : le silence d'avant l'avalait. Le grelot qui court se coupait toutes les demi-secondes.
- Correction : de vrais grelots, une vraie enclume, du vrai tissu, une vraie respiration. Le créateur a choisi chaque son à l'oreille, entre deux versions. Le marteau du géant frappe deux coups d'un métal, puis un troisième plus lourd, d'un autre, et toujours dans cet ordre, même interrompu.
- Vérifié : niveaux mesurés avant et après, aucune queue coupée ; un essai interrompt le marteau à plusieurs moments, il repart toujours du premier coup.

## Retours du 31/12/2026

Le créateur a rejoué les chapitres I, II et le début du III. Pour chaque remarque, trois versions différentes ont été filmées ; il a choisi, les autres sont effacées.

### I : Le chien au pied de l'échelle, en un seul mouvement
- Cause : on le faisait asseoir là où il se trouvait, même au milieu d'un demi-tour. Il se relevait, se tournait, se rasseyait, et alors seulement il pleurait.
- Correction : il finit ce qu'il faisait, court à l'échelle, se dresse contre elle, les pattes sur un barreau, et il appelle vers le haut. L'image attend qu'il ait fini.
- Vérifié : un essai par façon de partir (balle en poche, laissée, il joue, partie ordinaire) ; il ne s'assoit plus jamais deux fois.

### I : Au lavoir, on voit pourquoi ils lâchent la chaîne
- Cause : la cloche se posait sur eux, et ils disparaissaient sans qu'on sache pourquoi la grille s'ouvrait.
- Correction : ils sursautent, on voit qui porte la cloche, ils se protègent la tête, la grille s'ouvre ; puis le jour entre, et ils respirent encore.
- Vérifié : la grille s'ouvre dans le même temps qu'avant ; on peut partir au milieu sans rien casser.

### I : Dans la maison, l'homme tend sa cloche et le son traverse la chambre
- Correction : il s'arrête, tend sa cloche à bout de bras vers le lit et sonne. Un grand rond pâle traverse le mur et passe sur eux ; un tout petit en revient.
- Vérifié : la scène jouée des deux endroits d'où l'on peut sonner ; rien n'en reste à l'image.

### Du I au II : Ceux de la fenêtre ont un corps
- Cause : c'étaient des silhouettes noires.
- Correction : deux vraies personnes, vues de dos à la lueur du feu, qui soulèvent chaque planche des jambes et la clouent ensemble. Mêmes sons, même durée.

### III : Celui à l'oiseau, dans la chambre, bouge d'un seul mouvement
- Cause : ses gestes étaient des morceaux mis bout à bout, et l'on voyait les raccords.
- Correction : chaque scène est peinte d'un trait, du premier pas au dernier ; sa marche reprend du bon pied. Il ne coupe plus jamais un mur, même quand il se faufile contre un lit.
- Vérifié : aucun saut d'une image à l'autre, de tous les départs ; mêmes instants qu'avant pour ce qui compte.

### II : Parti sans sa lanterne, le corbeau la lui rapporte
- Cause : pour que l'échelle soit vraie, il faut poser la lanterne ; en sortant sans elle, le jeu faisait faire demi-tour dans le noir pour aller la chercher.
- Correction : devant la porte il voit sa main vide. Le corbeau arrive de la gauche, la vraie lanterne au bec, se pose sur la porte et la lui tend ; sa main s'ouvre vers elle, et l'image s'éteint là. Même chose au bout de la cour.
- Vérifié : d'où qu'on l'ait laissée, elle revient ; aucune attente sans fin ; il vient de la gauche, posé, la main tendue, puis le noir.

### II : La lampe de la fenêtre est une lanterne
- Cause : une bougie qui ne ressemblait à rien de connu.
- Correction : une petite lanterne à anneau, sa bougie derrière les vitres ; la vieille la prend par l'anneau, la lève et la repose.

### II : Le chapeau de la cour a une ombre qui sert
- Correction : l'ombre du chapeau passe sur les fenêtres et coiffe les voisins, chacun à son tour ; ils s'en aperçoivent.

### III : Un seul sol au dortoir
- Cause : trois sols différents dans la même salle.
- Correction : un plancher gris d'un bout à l'autre, de la pierre seulement au seuil, au pied du mur du fond et sous le poêle. Les pas y sonnent le bois. Les salles suivantes restent en pierre.

### III : Recouché, on attend qu'il soit parti
- Cause : on se levait alors qu'il était encore à deux pas ; il passait à travers nous et nous poussait. Dans un recoin, il n'avait pas la place de tendre la main : l'image devenait noire sans qu'on ait rien vu.
- Correction : on reste au lit tant qu'il n'est pas à trois ou quatre mètres. Coincés, on recule d'un pas et il nous touche toujours avant le noir.
- Vérifié : vingt-quatre reprises, de tout le seuil et de douze recoins : sa main à chaque fois, personne ne change de place d'un coup, jamais l'un dans l'autre.

### III : Le mur au-dessus du petit lit a de vrais bords
- Cause : dans la pénombre, l'enduit clair et la pierre avaient presque la même couleur ; il ne restait de leur limite qu'un bord déchiré, qu'on prenait pour un défaut d'affichage.
- Correction : l'enduit va d'un bout à l'autre de la cloison, entre une plinthe et une corniche, et s'arrête au passage sur des pierres d'angle ; dans les coins il est tombé par plaques, et l'on voit les lattes dessous.
- Vérifié : le milieu reste un écran clair et vide, qui reçoit les ombres ; rien d'autre ne change dans la salle.

### Partout : La course des hommes à cloche
- Cause : de petits pas pressés qui ne pesaient rien, et un bruit compté par une minuterie, en retard sur les pieds.
- Correction : ils bondissent ; deux fois moins de pas, plus longs et plus lourds, à la même vitesse. Le bruit, la poussière et la secousse partent à l'image où le pied touche, qu'ils nous poursuivent ou qu'une scène les mène. Leur élan et leur arrêt sont peints aussi.
- Vérifié : dans vingt-quatre directions un pied posé ne bouge pas ; un bruit par pied, à toutes les vitesses ; les mêmes distances que l'ancienne course, demi-seconde par demi-seconde.

## Après la 1.2.2 (nuit du 29 au 30/12/2026)

Le créateur a rejoué les chapitres I à IV. Ses remarques, dans l'ordre du jeu.

### I : Au lavoir, ceux du drap veulent passer, comme nous
- Cause : pour qu'on croie à l'ombre sur l'eau, il fallait montrer un seau à deux malades couchés. Rien ne disait pourquoi un seau leur rendait la foi.
- Correction : deux nouvelles ombres, debout. Éclairées, elles vont à l'eau et montrent elles-mêmes ce qu'elles espèrent. Le seau attend maintenant plus loin, là où l'on voit à quoi il sert.
- Vérifié : jeu regardé image par image, essais du lieu réécrits, pieds qui ne glissent pas.

### I : Le pont sort de la rivière
- Cause : il se levait en traversant le sol de la berge.
- Correction : il remonte de l'eau, ruisselant, et se pose sur les deux bords.

### I : La dernière scène ne nous ramène plus en arrière
- Cause : elle partait trop tard ; on était déjà près des marches, à droite, et elle nous faisait revenir.
- Correction : elle nous prend un peu avant, et c'est elle qui nous mène, en avant, jusqu'au soleil.
- Vérifié : un essai qui pousse toujours à droite et mesure qu'on ne recule jamais.

### II : Les toits : un regard, un morceau d'échelle
- Cause : l'échelle devenait vraie sans qu'on voie pourquoi, et du premier coup.
- Correction : on voit maintenant qui la rend vraie, et combien il en manque. Il y a une étape de plus.
- Vérifié : essais du lieu, robot qui joue au hasard puis finit.

### II : Cour : la lanterne levée deux fois se voit deux fois
- Cause : la corde à la main, le second geste était caché.
- Correction : la corde passe dans l'autre main, le bras monte et redescend à chaque fois.

### II : La dernière place ne nous laisse plus tourner en rond
- Cause : il fallait rester vingt-sept secondes devant le mur peint avant qu'il se passe quelque chose.
- Correction : la scène part en quatre secondes au plus, montre tout le mur, puis nous rend la main avec quelque chose à faire.
- Vérifié : un essai mesure ces délais, avec et sans notre geste.

### III : L'entrée : plus de bruit d'écrasement quand on ne meurt pas
- Correction : la prise de la rampe a son propre son, étouffé.

### Partout : la cloche lance le souvenir, et on le regarde
- Le son part de la petite cloche, traverse la pièce et ouvre la marque du mur. La première fois, le héros se tourne vers le souvenir et ne bouge plus ; ensuite il redevient libre.

### Partout : vingt marques différentes
- Cause : la même cloche gravée au même endroit de chaque mur.
- Correction : une fente, une brique manquante, un accroc, une couture, une usure : chaque marque appartient à son décor.

### Partout : chaque marque ressemble un peu à son souvenir
- Demande (30/12) : « je veux qu'elles aient un rapport léger avec le souvenir ».
- Correction : les vingt marques sont redessinées. C'est toujours une blessure du mur, dans la pierre, le plâtre, la brique ou la planche ; mais sa forme rappelle ce qu'on va voir. Assez pour qu'on y repense après, pas assez pour qu'on le devine avant.
- Vérifié : chaque marque regardée dans son décor ; huit retouchées, parce qu'elles ressemblaient à autre chose ou en disaient trop.

## 1.2.2

### I : Ce qu'on pose tout contre un drap reste sous nos yeux
- Cause : le héros collé au drap, la chose montrée dessus se posait derrière et disparaissait. Un joueur neuf y a perdu sa chaise.
- Correction : elle tombe toujours devant, de près comme de loin.
- Vérifié : un essai automatique qui échouait avant.

### Partout : au pied d'une gravure, la cloche répond
- Cause : le souvenir était centré ailleurs que son signe ; en sonnant juste sous le signe, on pouvait ne rien obtenir. Un autre signe invitait à sonner alors qu'il ne pouvait pas encore répondre.
- Correction : au pied du signe, la cloche répond toujours. Un signe qui ne peut pas encore répondre a l'air fermé, puis se rouvre.
- Vérifié : un essai automatique qui échouait avant, tous les essais du jeu.

### Partout : un trait franc veut dire « c'est vrai »
- Cause : dans plusieurs lieux, une ombre à qui il manquait quelque chose s'entourait du même trait bleu net qu'une ombre réussie. Au puits, une chaise un peu mal placée avait l'air bonne.
- Correction : tant que ce n'est pas vrai, le trait est brisé et tremble ; il se calme à mesure qu'on s'approche, et devient franc quand l'ombre prend. Aucune énigme ne change.
- Vérifié : puits et lavoir regardés avant et après, essais de tous les lieux touchés, un essai qui surveille la règle, robot sur les sept chapitres.

### I : Au lavoir, la lueur ne trompe plus
- Cause : une ombre que personne ne regarde s'entourait d'un trait bleu franc, le même que celui d'une ombre devenue vraie. Un joueur neuf a cru avoir réussi et s'est obstiné.
- Correction : tant qu'il manque quelqu'un, le trait est pâle, brisé, et il tremble. L'énigme ne change pas.
- Vérifié : jeu regardé avant et après, essais du lieu, robot des deux côtés.

### II : La corde prend le drap quand on clique dessus
- Cause : seul le bas du mur répondait. Un clic sur la corde elle-même ne faisait rien, ou tendait le drap sur la corde d'à côté.
- Correction : toute la hauteur répond, sur les trois cordes.
- Vérifié : un essai automatique qui échouait avant, robot des deux côtés.

## Après la 1.1.0

### IV : Ce qui arrêtait encore les joueurs neufs (29/12/2026, 1.2.1)
- Cause : quatre joueurs neufs. Coulisses : deux ombres bonnes à l'oeil, refusées par le jeu. Scène : la troisième page ne disait jamais oui ; la trappe posait le chapeau au lieu de s'ouvrir ; après le noir, on reprenait la mauvaise lampe ; le dernier moment pouvait se gagner d'un coup, par hasard. Dessous : la petite maison ne réagissait pas à nous, un chapeau rouge en trop, et l'on partait sans savoir comment.
- Correction : le jeu juge les ronds comme l'oeil les voit, et l'on sent qu'on s'approche ; le machiniste montre trop grand, trop petit, ou qu'il en manque un ; une bonne idée trop tôt reçoit une réponse ; la petite maison nous remarque ; on monte à l'échelle avant de changer de chapitre.
- Vérifié : gestes des joueurs bloqués rejoués dans le jeu ; robot des deux côtés ; un quatrième joueur neuf a tout fini en 165 coups, plaisir 8 sur 10, clarté 6 sur 10.

### Partout : la main, les lampes et les souvenirs (1.2.1)
- Reprendre une lampe prend d'abord la nôtre ; deux lampes ne se posent plus l'une devant l'autre ; un clic dans le vide montre le sac si la chose y est ; la molette vers le haut fait monter la flamme ; un souvenir ne nous met plus en danger.

### IV : Le chapitre refait sur ses trois lieux (29/12/2026)
- Demande : le créateur y avait joué sans rien comprendre ; l'homme au chapeau à plume disparaissait avant qu'on sache qui il est.
- Cause : l'homme au chapeau à plume n'apparaissait qu'au début, démonté par l'énigme avant qu'on sache qui il est. Dix joueurs simulés ont raconté l'ancienne version : personne n'avait saisi l'histoire.
- Correction : il est le fil des trois lieux. On trouve d'abord ses traces, puis on le voit vivre sur scène, et il a enfin son moment. Nouvelles énigmes, nouveaux souvenirs (moins de 26 s), nouveaux gestes pour cinq personnages, nouveaux sons, passage du III au IV refait.
- Vérifié : robot des deux côtés et reprise à chaque étape ; un joueur neuf l'a fini seul, puis ce qui l'avait bloqué a été corrigé.

### IV : Chaque bonne idée mal faite reçoit une réponse
- Cause : une ombre bien placée trop tôt, un seul coup frappé, une seule lampe levée ne donnaient rien. Une moitié gagnée s'oubliait à l'image alors que le jeu la comptait.
- Correction : le lieu retient son souffle, hésite, montre ce qui manque ; ce qui est gagné reste visible jusqu'au bout.

### III : La forge et la salle des lampes
- Cause : cinq joueurs neufs. Chariot où l'on marchait sur place sans fin ; un géant qui refusait sans dire pourquoi ; une lumière qui arrivait en retard ; une salle où rien ne répondait à la main, un souvenir qui montrait la mauvaise piste, une fin qui attendait un geste sans le dire.
- Correction : chariot réparé (0 départ coincé sur 537, contre 44) ; le géant montre la hauteur qu'il attend et distingue ses refus ; la lumière naît à l'instant dans sa main ; les objets répondent ; le souvenir montre d'abord le geste utile ; la fin se rappelle à nous.
- Vérifié : un joueur neuf est sorti du dortoir et de la forge. Un autre est ensuite sorti de la salle des lampes, en 56 coups.

### I : Le puits et le lavoir disent « presque »
- Cause : un joueur neuf est resté bloqué au lavoir, avec la bonne idée, sans aucun signe.
- Correction : les malades répondent à toute ombre qui s'approche ; marques d'usure à la place des cibles invisibles ; le chien montre pourquoi l'échelle casse ; le clic prend le feu qu'on vise ; un répit quand on est sur la bonne voie.
- Vérifié : robot et essais. Pas encore rejoué par un joueur neuf.

### Partout : les gestes
- La molette règle toujours ce que la bulle montre ; on pose jusqu'à un pas plus loin ; la première pression sur la poche montre l'objet au lieu de le ranger.
- Le bord des ombres agrandies est plus net. Le troisième objet de chaque salle était peint comme un trou : corrigé.
- La pause ne reste plus ouverte après « Écran titre ». Le bruit d'une flamme ne continue plus sous le carton d'un chapitre.

### tous : Des gravures dans le mur à la place des plumes
- Demande : enlever la plume qui tombe, et chercher du côté d'une gravure dans le mur.
- Cause : la plume était un objet posé sur le mur. Elle frémissait, tombait, restait par terre : on regardait l'effet, pas le lieu.
- Correction : plus aucune plume ne marque un souvenir. À la place, un signe est creusé dans la matière même du mur, pierre, bois ou brique, avec ses joints et ses taches, et il est éclairé comme lui. Il ne bouge jamais. Quand le souvenir commence, l'encre des ombres remplit le creux, une seule fois. Vu en entier : le trait est comblé, pâle, à plat. Quitté avant la fin : l'encre se retire, il est comme avant. Trois motifs au choix, un seul réglage.
- Emplacements : revus un par un à l'image dans les douze lieux ; douze signes sur vingt ont changé de place (un pilier de bois, un mobile, un battant de porte, un poteau, une corde dorée n'étaient pas des murs). Sonner devant une gravure réveille toujours le souvenir de cette gravure.
- Vérifié : photos avant et après de chaque lieu, et un essai automatique (état, immobilité, vrai pan de mur, bon souvenir).

### II : Les souvenirs de la cour passaient pour déjà vus
- Cause : ils portaient le même nom de code que deux souvenirs de la maison du chapitre I. Vus là-bas, ils comptaient comme vus ici : la cour n'avait plus son signe.
- Correction : chaque souvenir a un nom à lui. Un essai automatique refuse deux noms pareils.

## Passage du chapitre I : les maisons disparaissent
- Demande : « il ya un bug quand la plume descend les maison disparaissent »
- Cause : le fond n'était plus dessiné dès que la vue était assez basse, alors que l'horizon était encore à l'écran.
- Correction : les maisons restent jusqu'à ce que le sol sorte de l'image.

## Passage du chapitre II : les objets qui s'empilent
- Demande : « j'aime bien le debut mais quand les objet s'empile c'est chelou et ca n'a pas trop de sens »
- Cause : les meubles tombaient du ciel sans personne pour les jeter.
- Correction : le début est gardé ; ensuite la vue recule, on regardait depuis une fenêtre, et une famille y cloue des planches. Nouveau son de marteau.

## Coulisses : la boule noire au mur
- Demande : « regarde le mur de projection il y a un bug d'ombre avec un boulle »
- Cause : le jeu dessinait un crâne rond vu de face même quand il n'y avait plus de tête sous le chapeau.
- Correction : sans tête, plus de crâne. Un essai automatique contrôle tous les regards.

## Scène du théâtre : le héros derrière la roue
- Demande : « je passe derniere le gouvernail »
- Cause : la roue, accrochée au mur, était comptée treize pixels trop en avant et se dessinait par-dessus le héros.
- Correction : elle est remise contre le mur, le héros est toujours devant.

## Chapitre II : la peur et la colère des gens contre le géant à cornes
- Demande : « il faut que sur le geant a corne on voit des messages des gens furieux qui on peur »
- Cause : on ne voyait que des mains noires et des traces de pierres, rien ne disait que la ville le rejetait.
- Correction : une grande croix rouge, sa tête à cornes barrée partout, une foule qui le chasse, d'autres qui s'enfuient. Le même tag se voit deux fois dans la rue qui y mène. Tout est dessiné, rien n'est écrit.

## Partout : la plume du corbeau, là où dort un souvenir
- Demande : « mettre quelque chose d'explicite sur le mur quand il y avait une animation à jouer mais pas trop abusé », puis « la plume du corbeau » et « elle tombe quand on joue la cloche »
- Cause : rien ne montrait où sonner la cloche.
- Correction : une plume est coincée dans une fente du mur, tout près de chaque souvenir. Elle frémit un peu quand on approche. Au coup de cloche elle se détache et tombe en se balançant. Le souvenir vu en entier, elle s'efface pour de bon ; quitté avant la fin, elle reste par terre.

## Version 1.1.0 : toutes les corrections réunies
Le chapitre III est refait entièrement. Les fiches ci-dessous complètent celles du dessus.

### Menu : Du son dès la première image
- Cause : Le programme avait le droit de jouer le son, mais le jeu attendait quand même un premier clic avant d'allumer le son. Tant qu'on ne cliquait pas, tout restait muet.
- Correction : Dans le programme, la musique part toute seule, en douceur, avec la première image. Dans un navigateur, qui interdit le son avant un geste, le jeu attend dans le noir avec une petite flamme : le premier clic ouvre l'image et le son ensemble.
- Vérifié : Une image ne montre pas un son : ici, le même écran sept secondes après le lancement sans rien toucher, muet avant, avec la musique après. Volume mesuré dans le programme sous Linux : avant, aucun son sans clic ; après, premier son environ 0,3 seconde après la première image. Dans un navigateur, le son arrive moins d'une demi-seconde après le clic, au lieu de deux à quatre secondes. Reste à entendre sur un vrai Windows.

### Menu : L'arrivée ne se coupe plus, et c'est la cloche qui ouvre le menu
- Cause : N'importe quel clic ou touche pendant l'arrivée faisait sauter l'image directement au menu. Une première correction gardait un raccourci (Échap tenue une seconde) : il est retiré, comme demandé.
- Correction : L'arrivée se joue toujours en entier, rien ne la coupe ni ne la presse. Ensuite le mur reste éteint et attend, avec « Appuyez sur Espace ». Le clic, Entrée et A n'y font rien. Espace (ou la touche choisie pour la cloche, ou Y à la manette) : le héros sonne sa vraie cloche, une onde part de lui et passe sur le mur, il sort sa lanterne, et le menu apparaît. La cloche est le seul son de ce moment : l'ancien bruit d'allumage a été retiré ici.
- Vérifié : Le même clic au même instant (0,7 seconde après le début) : avant il saute l'arrivée, après il ne change rien. Le geste, l'onde et la lanterne ont été regardés image par image. Des essais automatiques vérifient que rien ne raccourcit l'arrivée, que le mur attend sans fin, que seule la touche de la cloche continue, et qu'un seul son part.

### I : La première scène se joue en entier
- Cause : Après « Nouvelle partie », garder une seconde le clic, Espace ou une autre touche courante suffisait à couper la première scène.
- Correction : Plus rien ne la coupe : ni clic, ni touche, ni manette, tenus ou répétés. Le raccourci par Échap a été retiré aussi. Seule exception gardée, parce que tu l'avais demandée : Échap pour sortir d'un souvenir.
- Vérifié : Espace tenue au même instant : avant la scène est coupée, après elle continue. Un essai automatique la rejoue avec quatre touches, tenues puis répétées : elle dure exactement le même temps.

### Menu : Le menu suit la souris tout de suite
- Cause : L'ordinateur préparait les lumières et les ombres du menu au moment même où le menu s'allumait : l'image se figeait. Ensuite, sur une carte lente, le jeu mettait presque cinq secondes à s'alléger. Et la ligne sous une souris immobile restait éteinte.
- Correction : Tout est préparé avant la première image, pendant la petite flamme du chargement, et le jeu choisit tout de suite l'allure que l'ordinateur tient. La ligne sous la souris est allumée dès que le menu apparaît. En échange, la petite flamme du début dure un peu plus longtemps.
- Vérifié : Souris posée sur « Options » avant que le menu apparaisse : avant, « Nouvelle partie » reste allumée ; après, « Options » l'est (le pointeur est redessiné sur les deux images). Avant, l'image se figeait deux à trois secondes au moment où le menu s'allumait ; ce gel a disparu. Mesuré sous Linux sans carte graphique : les cinq secondes exactes n'ont pas pu être rejouées, à confirmer sur ton ordinateur. Dans la vidéo, la souris se pose sur « Options » avant que le menu apparaisse, puis se promène.

### I : Deux échelles différentes au fond du puits
- Cause : Le haut de l'échelle était peint dans le décor et le bas était un autre dessin, avec d'autres bois et d'autres barreaux.
- Correction : Il n'y a plus qu'un seul dessin d'échelle, le même avant, pendant et après sa chute.
- Vérifié : Le puits a été rejoué du début à la fin, et un essai automatique contrôle qu'il n'existe qu'une échelle.

### I : L'échelle tombait derrière le muret
- Cause : L'échelle glissait dans le plan du mur, derrière ce qui dépasse, et descendait comme un rideau.
- Correction : Il la décroche, elle vient vers nous, tombe de tout son poids devant le muret, rebondit d'un pied puis de l'autre et se pose. Le choc s'entend quand elle touche le sol.
- Vérifié : La chute a été regardée image par image, et le son mesuré : le choc arrive au moment du contact.

### I : La cloche traversée par le brasero
- Cause : Le brasero est plus large que la cloche. Le jeu décide pixel par pixel ce qui passe devant : le bord du brasero, plus près de nous, ressortait donc à travers le métal.
- Correction : Pendant le coup, la cloche passe devant ce qu'elle recouvre, et le brasero est caché tant qu'elle est posée dessus. Les gestes du monstre n'ont pas changé.
- Vérifié : Le coup a été relu image par image, et un essai automatique contrôle chaque pixel, de droite et de gauche. Regardé aussi avec une lampe posée au sol. Les images sont un peu éclaircies pour bien voir. À la fin du film, le coup est rejoué au ralenti.

### I : Une mort qui compte vraiment
- Cause : Après une capture, on se réveillait juste à côté, avec tout ce qu'on avait déjà posé, ouvert ou ramassé : se faire prendre ne coûtait rien.
- Correction : On se réveille maintenant à l'entrée de la salle, et la salle est remise à zéro : objets, portes, énigmes. Ce qu'on avait en arrivant est gardé. On reprend la main aussi vite qu'avant, et quitter le jeu ne permet pas d'y échapper.
- Vérifié : La même partie a été rejouée et filmée dans l'ancien jeu et dans le nouveau. Des essais automatiques meurent au début, au milieu et vers la fin de chaque lieu dangereux, vérifient que tout est revenu en place, puis finissent le lieu.

### II : La cour, plus juste avec la mort punitive
- Cause : Comme la salle recommence maintenant à son entrée, le gardien venait sentir ta lanterne au bout de 8 secondes si tu ne bougeais pas, et il te reprenait en boucle, toutes les 13 secondes. Et après le premier souvenir de la cour, il venait exactement à l'endroit où tu te tenais : même caché sous ta cape, tu étais pris.
- Correction : Tant que tu n'as pas quitté l'entrée, sa ronde s'arrête plus loin. Dès que tu avances, il reprend toute la ruelle comme avant. Après le souvenir, il s'arrête un peu avant toi : caché et immobile, il ne te trouve pas ; si tu cours, si.
- Vérifié : Un robot est resté 75 secondes sans bouger à l'entrée de 24 lieux du jeu, puis encore 75 secondes après une mort : la cour était la seule où l'on se faisait prendre. Un essai automatique le contrôle maintenant dans la cour.

### I : Les taches de lumière au sol dans le souvenir
- Cause : Deux losanges de lumière passaient sur le plancher deux fois de suite, sans rien à l'image pour les expliquer.
- Correction : Les taches sont enlevées, dans les deux souvenirs où elles passaient. Dans celui de la table, on entend maintenant deux petits bruits de fer venir de la rue, à travers les volets : l'enfant tourne la tête de ce côté, puis il saute de joie. Il n'y a plus de lumière sans rien qui l'éclaire.
- Vérifié : Les quatre souvenirs de la chambre ont été revus en entier : chaque lumière au sol vient d'une fenêtre, d'un feu ou d'une lampe qu'on voit. Le nouveau bruit a été mesuré, pas écouté. Le film d'après a le son.

### I : La coupure de son dans le souvenir de la porte
- Cause : Le jeu éteignait tout pendant près de cinq secondes pour faire un silence. Sans aucun bruit de fond, on croyait à une panne.
- Correction : Le son baisse doucement et revient doucement. Pendant le silence, la pièce respire encore, une poutre craque et on entend un souffle. La porte vue de côté, qui faisait un trait bleu et rouge, est maintenant en bois.
- Vérifié : Le son a été mesuré avant et après : avant il tombait à rien, maintenant il reste toujours un fond. Personne ne l'a encore écouté à l'oreille. L'autre silence total du chapitre a été adouci aussi.

### I : Les grands silences dérangent aussi à l'image
- Cause : Pendant les silences forts, le son se coupait mais l'image ne changeait pas : rien à l'écran ne faisait sentir que quelque chose n'allait pas.
- Correction : L'image se gorge lentement de couleur, les lumières brûlent, un grain de pellicule sort et les couleurs se décalent un peu. Quand le son revient, tout redevient net d'un coup. C'est rare : un seul silence par épisode au plus, et jamais de tremblement.
- Vérifié : Les six silences choisis ont été rejoués et regardés en vrai. Des essais automatiques contrôlent la montée lente et le retour net. Les réglages « moins d'éclairs » et « moins de secousses » l'adoucissent beaucoup. Le chapitre III recevra le sien quand il sera refait.

### I : Le corbeau repart avec le manteau seul
- Cause : La tête était rangée dans le même paquet que le manteau, et s'envolait avec lui.
- Correction : Le corbeau tire le manteau et n'emporte que lui. La tête bascule, tombe, rebondit une fois, roule un peu et reste par terre. On ne peut plus la ramasser et elle ne gêne pas le passage.
- Vérifié : La scène a été regardée image par image dans les deux cas où elle arrive, et des essais automatiques contrôlent la chute, la partie reprise et le passage libre.

### II : La tête coincée sous la fenêtre allumée
- Cause : On pouvait marcher sous le rebord de la fenêtre, alors qu'il est plus bas que la tête du héros : le rebord lui cachait la tête.
- Correction : Le héros passe maintenant devant le rebord, plus dessous. Le même réglage a été fait à trois autres endroits : près d'un soufflet au chapitre III, sur les toits, où une grosse poutre lui barrait le visage (c'est maintenant un fer très fin), et dans la cour, où le linge pendu lui cachait la tête (il passe devant).
- Vérifié : La même marche a été refaite avant et après, et les deux derniers endroits regardés en images. Un essai automatique mesure tous les rebords du décor des chapitres I à III, ces deux-là compris.

### I : Le monstre à la cloche fait peur
- Cause : Quand il te poursuivait, l'image pâlissait un peu et le son restait presque le même : on voyait le danger, on ne le ressentait pas.
- Correction : C'est la version A que tu as choisie, maintenant en jeu et en direct. Plus il est près et plus il te cherche, plus l'image devient grise : seuls les rouges restent, et les bords battent. Le monde s'étouffe comme sous l'eau, et on entend son coeur et son souffle, à l'endroit où il est. C'est au maximum pendant la poursuite, et ça revient lentement.
- Vérifié : Une poursuite filmée avant et une autre après, au même endroit, et comparées à ta vidéo choisie. Le son a été mesuré, pas écouté : pendant la course il est aussi étouffé que dans ta vidéo, et le coeur ressort entre deux coups. Tu as regardé le film et tu as répondu : « Cœur parfait ». Des essais automatiques contrôlent la montée, le maximum, le retour, et que rien ne reste après une capture ou dans un souvenir. Sans danger, l'image est exactement la même qu'avant.

### II : Le pilier noir qui coupait la cour en deux
- Cause : Le mât était posé juste à la limite entre le ciel clair et la maison sombre : il dessinait une grande barre noire en plein milieu.
- Correction : Il est décalé contre la maison et un peu raccourci : il se fond dans le mur. Le grand drap y tient maintenant par deux cordes, qui retombent avec lui.
- Vérifié : Même vue avant et après. Le chapitre a été rejoué par les essais automatiques et par un joueur automatique qui fait n'importe quoi : il a pu finir la cour 10 fois sur 10.

### I : Le « rrrrouuu » quand on est repéré
- Cause : Avant : un cri grave partait à l'instant où le monstre nous voyait.
- Correction : Après : le cri est supprimé, rien ne le remplace. C'est l'image qui prévient : le monstre se redresse et les couleurs s'en vont. L'image montre cet instant ; seul le son a changé.
- Vérifié : Un essai automatique vérifie qu'aucun cri ne part au moment du repérage. Contrôlé par la liste des sons joués, pas à l'oreille.

### I : Le bruit de la capture
- Cause : Avant : un choc de métal, une lampe qu'on étouffe et un objet qui tombe jouaient ensemble.
- Correction : Après : un très court vide, puis le son n° 1 choisi, seul. Plus aucun bruit de métal à cet instant. L'image montre la scène ; seul le son a changé.
- Vérifié : Le son livré est identique au n° 1 écouté et choisi. Le vide et la force du choc ont été mesurés, pas écoutés.

### III : L'écharpe coupée en deux dans le petit lit
- Cause : Une fois couché, l'écharpe était encore attachée derrière sa nuque : elle passait sous lui, et l'on n'en voyait que deux bouts séparés.
- Correction : Elle part maintenant de sous son menton et repose, d'un seul morceau et avec son poids, sur la couverture. Elle bouge à peine quand il respire.
- Vérifié : Regardé image par image dans le jeu, et un essai automatique compte les morceaux de l'écharpe sur chaque image.

### III : L'écharpe pendant qu'il se lève du petit lit
- Cause : Les deux bouts se recollaient d'un coup pendant qu'il se redressait, et l'écharpe changeait de place quand il était enfin debout.
- Correction : Elle glisse de la couverture, retombe derrière son épaule, tourne avec lui, et finit exactement là où la pose debout la prend. Sa cape aussi.
- Vérifié : Les cent images du lever ont été relues une par une, puis la scène rejouée dans le jeu.

### I : La même écharpe quand il est à terre, au tout début
- Cause : À plat ventre, l'écharpe tombait d'un côté et son bras la coupait en deux.
- Correction : Elle reste couchée le long de son dos, et le suit quand il se relève.
- Vérifié : Regardé image par image dans le jeu. Le même essai automatique surveille cette pose et le réveil.

### III : La petite cloche par terre, à côté de nous
- Cause : Après une capture, le jeu nous rendait la petite cloche tout seul : elle était déjà accrochée à nous, et l'on aurait dit une erreur d'habit.
- Correction : Où que l'on recommence, elle est posée au sol, tout près, avec sa petite lueur. Elle n'est plus dessinée sur nous, et il faut la ramasser. Le long regard qu'on lui donne ne se joue que la toute première fois. Si on l'oublie, on peut toujours revenir la chercher.
- Vérifié : Filmé dans le jeu, et des essais automatiques recommencent depuis chaque endroit du dortoir en vérifiant qu'elle est au sol, à portée, et que le lieu se finit.

### III : On ne traverse plus le mur de la chambre
- Cause : Quand le jeu nous faisait reculer tout seul, il ne regardait pas les murs : on se retrouvait derrière, en transparence. Le géant de l'autre côté pouvait aussi nous saisir à travers.
- Correction : Tout recul, toute marche forcée et toute main tendue cherche maintenant un vrai chemin. S'il n'y en a pas, on reste où l'on est, et le géant doit faire le tour.
- Vérifié : Filmé contre le même mur, dans la salle refaite. Un essai automatique pousse le héros et les géants contre les murs de la chambre et de la grande salle.

### III : Le chapitre de l'infiltration, plus gris et plus sourd
- Cause : Le dortoir était bleu et clair, avec un son normal : rien ne disait qu'il fallait se cacher.
- Correction : Tant qu'on se cache, l'image est à moitié grise et le son est voilé. Dès qu'on fait du bruit ou qu'un géant se réveille, ça devient presque tout gris et presque muet. Les ronds de bruit, les fenêtres et l'écharpe rouge restent bien visibles. Et tant qu'un géant se tient tout près, le gris ne retombe plus : il ne s'en va, en deux secondes, que quand il s'est recouché ou qu'on est loin.
- Vérifié : Le même trajet rejoué avant et après, au pas puis en courant, dans le dortoir refait. Des essais automatiques contrôlent que l'effet monte avec le danger, qu'il ne baisse pas pendant qu'une main se tend, qu'il reste entier jusqu'au noir quand on est pris, et qu'il s'efface dans un souvenir. Le son est mesuré, pas écouté.

### Entre les chapitres : Chaque chapitre a son nom et son passage
- Cause : Entre deux chapitres, on voyait toujours la même image, avec seulement un numéro. Elle ne disait rien de ce qu'on quittait ni de l'endroit où l'on arrivait.
- Correction : Chaque chapitre a maintenant son nom et sa petite scène à lui, qui part de la fin du chapitre d'avant et amène au suivant : le corbeau et la plume pour Éveil, la famille qui cloue ses planches pour Barricades, la grande muraille où la couleur s'en va pour Infiltration. Une nouvelle partie commence aussi par sa petite scène. Le menu Chapitres donne les noms, et cache ceux qu'on n'a pas encore atteints.
- Vérifié : Les images de chaque scène comparées une à une par un programme pour trouver ce qui saute, puis regardées de près. Le son est mesuré, pas écouté.

### III : Il touche vraiment la petite cloche
- Cause : Quand un géant avait un doute, sa main passait au-dessus de nous sans rien toucher, puis il repartait : on ne comprenait pas ce qu'il cherchait.
- Correction : Nouveau geste, dessiné image par image : il se plie en deux, tend un seul doigt, touche la petite cloche. Elle bouge, elle tinte. Il se fige, écoute, puis repart.
- Vérifié : Regardé image par image : le doigt et la petite cloche se touchent au pixel près. Le tintement est mesuré, pas écouté.

### III : Il nous prend sous sa cloche
- Cause : La capture n'était qu'une main tendue et un écran noir. Elle ne pesait rien.
- Correction : Nouvelle scène, propre au chapitre III : il empoigne sa grande cloche, la lève au bout de ses bras, l'abat sur nous et se laisse tomber dessus de tout son poids. L'écharpe disparaît dessous, puis le noir.
- Vérifié : Regardé image par image, et jouée partout où un géant peut nous attraper.

### III : La petite cloche dans la main
- Cause : La cloche était une image à part, collée par-dessus le personnage. Elle était trop grosse, elle flottait à côté de lui sans que sa main la touche, et de dos elle lui couvrait tout le manteau.
- Correction : Elle est maintenant peinte avec lui, dans chacune de ses images. Elle a la bonne taille, ses doigts passent dans l'anneau, elle pend au bout de son bras, se balance avec ses pas, et disparaît en partie derrière sa cape quand il se tourne. Elle prend la même lumière que lui.
- Vérifié : Les images ont été relues une par une, agrandies, dans les quatre directions, à l'arrêt et en marchant, puis comparées à l'ancien jeu au même endroit. Un essai automatique vérifie qu'on la voit dans sa main de tous les côtés, et jamais quand il ne l'a pas.

### III : La grand-mère qui pose son panier
- Cause : Le panier sortait d'un coup de sa robe, tournait dans le vide, et elle se tassait sur place au lieu de se pencher.
- Correction : Geste entièrement refait. Elle arrive à petits pas, le panier au bras, plie les genoux et le dos, le descend à deux mains, le lâche, puis se relève lentement, une main sur le genou, l'autre sur les reins. Le reste du souvenir garde ses durées.
- Vérifié : Relu image par image, puis dans le jeu. Un essai automatique vérifie que le panier ne saute jamais, qu'il touche le sol au moment du bruit et que les pieds posés ne glissent pas.

### tous : La plume du corbeau
- Cause : Rien ne montrait où sonner la cloche. On passait à côté des souvenirs sans le savoir.
- Correction : Une plume du corbeau est coincée dans le mur, tout près de chaque souvenir. Elle frémit un peu quand on approche. Au coup de cloche, elle se détache et tombe en se balançant. Une fois le souvenir vu en entier, elle s'efface ; si on le quitte avant la fin, elle reste par terre.
- Vérifié : Filmée dans le puits et le dortoir, trois essais automatiques, et les essais des quinze lieux touchés repassés

### III : La cloche muette après avoir repris la lampe
- Cause : Quand il reprend sa lampe, le jeu fait un grand silence pour ce moment. Ce silence durait jusqu'à 9 secondes et coupait aussi la cloche que tu fais sonner toi-même.
- Correction : Un silence voulu ne coupe plus jamais ta cloche. Elle sonne à chaque appui, dans toutes les salles du jeu.
- Vérifié : C'est un son, donc l'image ne peut pas le montrer : elle montre seulement le moment en question. Un essai automatique appuie sur la touche pendant ce silence et vérifie que le son part à chaque fois. Je ne peux pas écouter le son moi-même.

### III : La petite cloche restée collée au personnage
- Cause : Le jeu avait deux mémoires pour la même cloche : une pour l'image du personnage, une pour ce qu'il a vraiment. En reprenant la lampe, l'une disait oui et l'autre non. En plus, l'éteignoir qu'il pose par terre à ce moment-là ressemblait trop à sa cloche.
- Correction : Il n'y a plus qu'une seule mémoire. Si tu vois la cloche sur lui, il l'a, et la touche la met sur sa tête. S'il ne l'a plus, elle n'est plus dessinée sur lui. L'éteignoir est devenu un petit cône gris avec une anse : on ne peut plus les confondre.
- Vérifié : La scène a été rejouée avant et après, image par image : il reprend sa lampe, la pose, s'éloigne, appuie sur la touche. Avant, rien. Maintenant, la cloche est sur sa tête. Des essais automatiques vérifient qu'elle n'est jamais à deux endroits.

### III : En haut de l'échelle, le personnage glissait derrière le mur
- Cause : Non, ce n'était pas normal. Arrivé en haut, le jeu n'avait aucun geste pour quitter une échelle. Il gardait une seule image du personnage et la faisait descendre toute droite derrière le mur, comme une photo dans une fente.
- Correction : Il a maintenant un vrai geste. Ses mains trouvent le rebord, il se hisse, il passe une botte, et il se laisse descendre de l'autre côté. Le même geste servira à toutes les trappes du jeu.
- Vérifié : La montée a été rejouée avant et après, image par image, depuis le même endroit. Un essai automatique monte aussi l'échelle avec les vraies touches et vérifie qu'il arrive bien dehors.

### III : Le corbeau et la planchette se traversaient
- Cause : Le jeu posait le corbeau exactement sur la planchette, puis collait la planchette au milieu de son corps. Les deux images se mélangeaient, au sol comme en vol.
- Correction : Il se pose à côté. Il se penche, il l'attrape par le bout avec la pointe du bec, il la soulève, et elle pend sous lui quand il s'envole. Elle se balance un peu avec les coups d'ailes. La règle vaut pour tout ce qu'il ramasse dans le jeu.
- Vérifié : La scène a été rejouée avant et après, image par image, dans le même cadre : le corps du corbeau et la planchette ne se croisent plus. Depuis, la fin de ce lieu a été refaite, et il y fait ce même geste.

### III : Le géant fait le tour de celui qui se cache
- Cause : Caché sous la cape pile sur son chemin, on n'était « personne » pour lui, mais il butait quand même contre nous. Il marchait sur place sans fin, et on ne pouvait plus bouger sans être pris.
- Correction : Il nous touche une fois, ne trouve personne, puis fait le tour et reprend sa ronde. Il ne revient plus tâter le même endroit, sauf si on fait un bruit.
- Vérifié : Filmé avant et après au même endroit. Un essai automatique le refait à huit endroits, dans la forge et dans la salle des petites cloches : avant, il restait coincé 82 secondes.

### IV : La boule noire sur le mur de projection
- Cause : Quand l'ombre tourne la tête, le jeu dessine un crâne rond vu de face. Il le dessinait même quand il n'y avait plus de tête sous le chapeau.
- Correction : Sans tête, plus de crâne : il ne reste que le chapeau.
- Vérifié : La scène a été rejouée avant et après, et un essai automatique contrôle tous les regards possibles.

### I : Les maisons disparaissent quand la plume descend
- Cause : Le fond n'était plus dessiné dès que la vue était assez basse, alors que l'horizon était encore à l'écran.
- Correction : Les maisons restent dessinées jusqu'à ce que le sol sorte de l'image.
- Vérifié : Descente relue image par image.

### II : Les objets qui s'empilent tout seuls
- Cause : Les meubles tombaient du ciel sans personne pour les jeter.
- Correction : Le début est gardé. Ensuite la vue recule : on regardait depuis une fenêtre, et une famille y cloue des planches, l'une après l'autre. Un enfant fait signe avant la dernière.
- Vérifié : Chaque pose de planche relue image par image, avec un nouveau son de marteau.

### Coulisses : Le machiniste rentre sa lampe pour de bon
- Cause : Il regardait d'un côté pendant que son bras partait dans son dos vers la lampe, et cette lampe apparaissait et disparaissait d'une image à l'autre.
- Correction : Il se retourne vraiment, prend le mât à deux mains, plie les genoux et le rentre d'un cran en gardant un oeil en l'air, recommence, puis revient à sa roue. La lampe sort du plancher comme une encre qui monte et s'y renfonce de la même façon.
- Vérifié : Geste filmé dans le vrai décor et relu image par image, au même instant avant et après. Un essai automatique vérifie qu'il est tourné vers la lampe, que ses deux mains tiennent le mât et que la lampe ne surgit plus d'un coup.

### I : Des ombres qui coulent comme de l'encre
- Cause : Les ombres étaient des pantins de carton : des morceaux rigides qui pivotent, une tête qui se retourne seule, et des silhouettes qui apparaissaient en transparence, sans rien peser.
- Correction : L'ombre s'étire et ondule quand elle bouge vite, fond et se reforme quand elle se retourne ou change de geste, puis redevient nette dès qu'elle tient sa pose. Les souvenirs sortent du mur goutte à goutte et repartent bus par le sol. Fait pour toutes les ombres vivantes du jeu.
- Vérifié : Le même souvenir filmé au même instant, avant et maintenant, et relu image par image. Des essais automatiques vérifient que rien ne se déchire, que la tête et les mains tiennent au corps et qu'aucun point isolé ne clignote.

### I : Chapitre I : l'encre fait naître les souvenirs, et rend vraies tes ombres
- Cause : Un souvenir apparaissait en transparence. Et quand ton ombre devenait assez juste pour servir, rien ne le montrait vraiment : son contour s'allumait un peu plus fort.
- Correction : En haut : les silhouettes sortent du mur en encre. En bas : quand ton ombre est juste, l'encre monte dedans du pied à la tête, elle durcit, et un reflet court une fois sur son bord. Tant que tu cherches, rien ne bouge : aucun indice en plus.
- Vérifié : Relu image par image dans le puits, au lavoir et à la porte. Un essai automatique joue chaque énigme et vérifie que l'encre ne vient jamais avant la réussite. Le jeu n'attend rien : l'échelle porte au même instant qu'avant. Avec le réglage qui réduit les flashs, le reflet disparaît et le reste ne change pas.

### II : Chapitre II : la même encre sur les toits, dans la cour et sous l'arche
- Cause : Même raison qu'au chapitre I : des silhouettes en transparence, et une réussite qui se voyait à peine.
- Correction : En haut : la grande silhouette de la cour se forme sur le drap comme une tache qui coule. En bas : sous l'arche, l'encre remplit l'ombre que tu as composée quand elle est reconnue. L'échelle du drap, sur les toits, prend de la même façon.
- Vérifié : Relu image par image dans les trois lieux. Un essai automatique joue l'énigme de l'arche et vérifie que l'encre ne vient jamais avant la réussite.

### III : Chapitre III : l'encre dans le dortoir, et même sous la cloche
- Cause : Les silhouettes du mur apparaissaient en transparence. Et sous la cloche, où l'on voit par le son, l'ombre reconnue restait un simple trou noir.
- Correction : En haut : cinq silhouettes se forment ensemble sur le mur du dortoir. En bas : sous la cloche, le contour se remplit de bleu, du pied à la tête, tant que le bruit dure.
- Vérifié : Relu image par image, en vue normale et sous la cloche. Le premier essai ne montrait rien sous la cloche : c'est corrigé, et refilmé.

### IV : Coulisses : l'enfant coule sur le mur, et les deux ronds prennent du poids
- Cause : Les deux poids apparaissaient par-dessus les deux ombres, un peu à côté : on voyait double. Et une fois les ombres prises, le cerceau n'en avait plus du tout.
- Correction : En haut : l'enfant naît en encre. En bas : l'encre remplit le premier rond, puis l'autre un dixième de seconde après, ils durcissent là où ils sont, et seulement ensuite ils vont se pendre bien droits. Un seul reflet pour les deux. Le cerceau garde maintenant son ombre par terre, et celle du mur lui revient doucement, en coulures, une fois la toile en haut.
- Vérifié : Relu image par image, joué par un essai automatique qui mesure aussi le décalage entre les deux.

### Accueil : L'ombre du mur coule d'une ligne du menu à l'autre
- Cause : Quand on changeait de ligne, la première ombre disparaissait et la suivante apparaissait à sa place.
- Correction : C'est la même encre qui change de forme : elle s'affaisse, coule, se partage en deux quand il en faut deux, et se redresse en une autre silhouette. Le mur n'est jamais vide.
- Vérifié : Tout le menu filmé dans le vrai jeu et relu image par image, puis parcouru à toute vitesse par un essai automatique.

### IV : Le héros passe derrière la roue
- Cause : La roue est accrochée au mur, mais le jeu la croyait treize pixels trop en avant : elle était dessinée par-dessus le héros.
- Correction : La roue est remise à sa vraie place, contre le mur. Le héros est toujours devant.
- Vérifié : Héros placé à quatre endroits devant la roue, avant et après.

### Entre les chapitres : La scène attend ta cloche
- Cause : L'ancienne image partait toute seule au bout de quelques secondes, et n'importe quelle touche la coupait.
- Correction : La scène se joue toujours en entier : rien ne la coupe et rien ne l'accélère. À la fin, elle reste là, vivante, avec sa musique, aussi longtemps que tu veux. Après quatre secondes, une petite invitation apparaît dans un coin. Seule la touche de la cloche ouvre le chapitre : la vraie cloche sonne, son onde traverse l'image, et elle résonne encore quand le chapitre commence.
- Vérifié : Un essai automatique appuie sur toutes les autres touches pendant chaque scène et pendant une minute d'attente : rien ne bouge. Un appui donné avant la fin ne compte pas.

### II : Le géant à cornes : la peur et la colère des gens
- Cause : On ne voyait que des mains noires et des traces de pierres : rien ne disait que la ville avait peur de lui et le rejetait.
- Correction : Une grande croix rouge le barre, sa tête à cornes est barrée partout, une foule avec torches et fourches le chasse, d'autres s'enfuient. Dans la rue, on voit déjà ce tag deux fois, sur la ruine et sur la grande porte. Rien n'est écrit : tout est dessiné.
- Vérifié : Mur et rue regardés dans le vrai jeu, avant et après ; les neuf essais du lieu passent.

### Entre le III et le IV : On comprend qu'on entre dans un théâtre abandonné
- Cause : Rien ne reliait les deux chapitres : on passait de l'un à l'autre par une image de fin, sans savoir où l'on arrivait ni à quelle époque.
- Correction : Une scène les relie. On trouve une vieille affiche sur un mur, on entre dedans, et c'est la salle d'autrefois : pleine, allumée, tout le monde applaudit. Puis les bougies meurent une par une, la poussière passe, et la même salle est vide de lumière. On y entre avec la lampe, aujourd'hui. On n'est pas revenu dans le passé : on l'a seulement vu.
- Vérifié : Regardé image par image, siège par siège avant et après. Le son est mesuré : la salle s'entend pleine, puis se tait avec ses lumières. Pas écouté.

### I : Le gardien à la cloche : il ne le fait pas exprès
- Cause : La première fois qu'on le voyait, il dormait. La deuxième, il nous écrasait. Rien ne montrait ce qu'il fait quand on n'est pas là, ni ce qu'il fait après.
- Correction : Trois moments ajoutés, sans un mot. Avant : au lavoir, on le voit d'abord de loin, au bord d'un lit vide ; il remonte le drap, couvre une petite flamme de sa cloche et baisse la tête. Pendant : ses mains vont à notre lampe, pas à nous. Après : le rouge et le gris s'en vont, il cherche la lampe par terre, sa main tombe sur nous, il la retire d'un coup ; puis il remonte notre cape, avec le même geste que pour le drap. Ensuite on se réveille couché, la lampe à côté de soi. Aucun de ses anciens gestes n'a changé.
- Vérifié : La première fois, dix secondes entre la prise et le moment où on rejoue ; les fois suivantes, cinq secondes et demie. La scène du lit ne se voit qu'une fois par partie, même si on meurt pendant qu'elle se joue ou si on quitte le jeu : des essais automatiques le contrôlent. Tous les gestes ont été relus image par image dans la vraie salle. Les sons ont été mesurés, pas écoutés.
