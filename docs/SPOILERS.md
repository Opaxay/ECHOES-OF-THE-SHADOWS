# ⚠️ SPOILERS : vérité du monde, fin, solutions ⚠️

À lire par toute personne qui développe. **Rien de ce fichier ne doit être dit en clair dans le jeu, le README, les commits ou les messages au créateur** (il veut jouer à l'aveugle).

## 1. La vérité
La cité est un peuple de **montreurs d'ombres**. Quand quelqu'un meurt, on fait sa **veillée** : on assemble ses affaires devant une lampe pour que sa silhouette apparaisse une dernière fois au mur. La famille dit adieu. Puis un **éteigneur** vient couvrir la lampe avec un éteignoir (une cloche de bronze) : l'ombre s'en va, le mort aussi. C'est doux, c'est la fin normale des choses.

Une peste a vidé la ville en quelques semaines. Il est resté une seule personne vivante : le dernier montreur, **le Passeur**. Il a fait la veillée de **toute la ville** : pour chaque habitant, un petit tas d'affaires, une lampe. Puis, n'ayant pas la force de les laisser partir, il a **posé la plus grande lampe de la cité au bout de la plaine et ne l'a jamais reprise**. Ce n'est pas le soleil qui s'est arrêté. C'est une lanterne que quelqu'un a posée.

Donc :
- Chaque habitant-ombre est projeté par **un tas d'objets réel**, quelque part dans l'axe de la lumière. Le joueur ne le remarque pas.
- Les **veilleurs** à tête de cloche sont les éteigneurs. Leur tête est un éteignoir. Ils essaient depuis mille ans de finir la veillée. Ce ne sont pas des monstres.
- Le Passeur est mort seul. Personne pour sa veillée. **Son corbeau** a rassemblé ses affaires, une par une, pendant mille ans, au fond du puits où tombait un peu de lumière. **Première image du jeu : le corbeau lâche le dernier objet sur un tas, et le héros se lève à côté.** Le héros n'a pas d'ombre parce qu'il **est** une ombre : celle que projette ce tas. C'est lui qui a posé le soleil.
- Fin (épisodes futurs) : retour au puits, on pose sa lanterne au bon endroit, le tas projette le héros au mur. Tout ce que le joueur a fait aux autres pendant deux heures, un corbeau le lui a fait avant la première image. Dernier geste possible : aller reprendre la lampe posée au bout de la plaine. Tout le monde s'en va, lui aussi. La nuit tombe, avec des étoiles.

### Indices à semer dans l'épisode 1 (jamais soulignés)
- Le `tas_puits` : silhouette quelconque vue de face ; sous **un seul** angle de lanterne, son ombre au mur est exactement le héros encapuchonné à la lanterne. Le joueur PEUT le découvrir dès la 2e minute. Aucune réaction du jeu, sauf : le corbeau croasse une fois, au loin.
- Le tas n'apparaît jamais dans le carnet... sauf qu'une page est arrachée.
- Près de chaque habitant, son tas : patère + châle + panier dans la maison pour la mère ; collier + os + couverture pour le chien ; linges et bougies pour les gisants.
- Le corbeau, rare (3 ou 4 fois en 20 min), porte presque toujours quelque chose.
- Le « soleil » vacille parfois comme une flamme, à peine. Et il éclaire du ras du sol.
- Une niche avec lampe et objets assemblés dans chaque foyer (autel de veillée).
- Quand un veilleur éteint quelque chose, il incline la tête ensuite, une seconde, comme un salut.

## 2. Histoire de l'épisode 1 : on remonte le dernier soir d'un enfant, à l'envers
Un enfant avait un chien, une balle, un cerf-volant. Il est tombé malade (mains noires). Les éteigneurs emportaient les malades. Sa mère l'a caché, puis elle a eu peur d'être contaminée. Elle a jeté ses affaires dans le puits. Elle l'a mis dehors et a tenu la porte pendant qu'il frappait. Il est allé au lavoir, où l'on mourait ; on l'a chassé. Il est descendu dans le puits avec son chien, retrouver ses affaires. Il y est mort. Le chien est resté.
Le joueur remonte : **puits → lavoir → maison**. Avec les affaires de l'enfant mort, il fera sans le savoir la veillée que la mère n'a jamais faite.

## 3. Lieux, énigmes, solutions
Formules : lanterne L, objet O, mur au plan y=M. Agrandissement s = (Ly-M)/(Ly-Oy). Hauteur projetée = Lz + (Oz - Lz)·s.
Hauteur de flamme : posée ≈ 10, portée ≈ 18, levée ≈ 36.

### Lieu 1. Le Puits (`puits`, ~5 min)
Fond d'un puits immense : eau rase, vase, mur courbe suggéré, rond de lumière orangée très haut. Le puits a servi de décharge : jouets, meubles d'enfant, literie brûlée. Au pied du mur ouest, un petit squelette recroquevillé sous un manteau d'enfant, un cerf-volant cassé contre lui.
Objets : `balle` (dans l'eau), `chaise` (chaise d'enfant à dossier à barreaux : de face, son ombre EST une échelle), `manteau` (sur le corps), `cerfvolant`, `bougie` (prop fixe allumable). Aucun leurre : tout ce qui se ramasse au puits sert, ici ou plus loin, et tient dans le sac (retour de jeu du créateur).
1. **Réveil** : noir, gouttes. Le corbeau lâche la clochette sur le tas. Le héros se redresse. Lanterne éteinte à trois pas. Les objets ont une ombre, pas lui.
2. **Découverte (facile)** : l'ombre d'un chien couché, sans chien, garde le mur ouest, au-dessus du petit corps. Il grogne si on approche avec la lumière et repousse. Cloche → écho : l'enfant lance la balle, le chien court. Balle devant la lanterne → disque au mur → le chien se lève et suit le disque quand la lanterne ou la balle bouge.
3. **Énigme (dure)** : la sortie est une galerie en hauteur (z≈96) sur le mur est. L'échelle réelle est cassée : il ne reste que le haut (z 62 à 96). Il faut projeter la chaise, dossier face à la flamme, à la bonne échelle et au bon x, pour que l'ombre prolonge exactement l'échelle réelle ; ET qu'un témoin la regarde : le chien, attiré au pied de l'échelle par le disque de la balle, avec **la même lanterne**. Le chien connaît cette échelle (écho 2 : l'enfant y descend). L'ombre devient solide, on grimpe dans le noir. En haut, un crochet libère la vraie échelle.
   **Comment l'idée se montre** : l'enfant a tracé à la pierre blanche les barreaux manquants (décor, puis on le voit faire dans l'écho 2 : il monte, ça ne tient pas, le chien ne regardait que lui). La chaise est restée près du mur, de biais : en passant avec la lanterne, son ombre traverse le dessin sans jamais faire l'échelle. Ombre juste mais sans témoin : le héros se hisse d'un pas, elle cède ; la première fois l'image va jusqu'au chien, qui lève la tête (`ceder`). Le carnet garde la règle vécue avec la balle (croquis `temoin`).
4. **Choix** : redescendre prendre la lanterne et 4 objets. Reprendre la balle, elle sera très utile plus tard : le chien gémit, reste seul dans le noir (`weigh(-0.3)`). Ou laisser la balle devant la bougie allumée : il joue pour toujours (`weigh(+0.35)`). Le corbeau regarde depuis la margelle.

### Lieu 2. Le Lavoir (`lavoir`, ~7 min)
Longue salle voûtée, bassins, grands draps tendus sur des cordes (écrans translucides, on peut passer derrière), dalles de pierre où l'on lavait les malades, puis les morts. Un canal d'eau noire coupe la salle du nord au sud. Des ombres sans nom, les **gisants**, sont couchées dans les draps ; elles tournent la tête vers la lumière. Un **veilleur** fait sa ronde et traverse le canal à gué.
Objets : `seau` (debout : une coupe ; à l'envers : une cloche). Aucun leurre. Braseros B1 (loin au sud-ouest), B2 (près des draps), B3 (rive est), allumables avec la lanterne.
Échos : (a) des laveuses donnent à boire aux mourants, qui tendent les mains ; (b) un éteigneur passe de lit en lit et couvre les bougies, chacun se fige de terreur ; l'enfant et le chien traversent, les adultes les montrent du doigt et les chassent.
1. **Comprendre le veilleur** : aveugle, attiré par le bruit d'abord, puis par la lumière la plus forte. Il éteint aussi les braseros. Il ignore les ombres.
2. **Le pont** : chaise au bord, lanterne basse derrière elle → l'ombre à barreaux s'allonge au sol et franchit le canal. Il faut un témoin : les gisants du drap voisin regardent vers la coupe (seau debout devant B2). Le veilleur viendra éteindre tout ça : lui offrir B1 comme leurre. Traverser sans lanterne pendant que le pont tient. Tomber = eau noire, retour berge.
   **Comment l'idée se montre** : une marelle à la craie va jusqu'au bord et reprend en face. Ombre entière mais sans témoin : le héros y pose la main, elle s'enfonce ; la première fois, si le veilleur est loin, l'image va aux gisants, qui tendent une main vide (`sonder`).
3. **La roue** (rive est) baisse la vraie passerelle, à grand bruit : le veilleur arrive. Rester immobile dans le noir. Repartir chercher ses affaires.
4. **Choix, la herse** : sur le mur est, des mains d'ombre retiennent la chaîne. Montrer la coupe à portée de leurs mains, à la bonne taille : elles lâchent pour boire (`+0.3`, précis, silencieux). Ou la cloche, énorme : elles lâchent de terreur (`-0.3`, facile, mais leurs cris attirent le veilleur).

### Lieu 3. Le Seuil (`seuil`, ~8 min)
On sort par la trappe de la cave dans une maison : à l'ouest la chambre d'enfant (petit lit défait, théâtre d'ombres en papier, dessins de cerf-volant), au centre la table mise pour trois, l'âtre, la niche de veillée, à l'est la porte d'entrée. Une fenêtre à volets laisse entrer une lame de soleil qui noie les ombres près de la porte : il faut fermer les volets. La mère, ombre immense, est plaquée contre la porte. On croit qu'elle attend. **Elle tient la porte fermée.**
Objets sur place : `pot` (tête possible si la balle est restée au puits, mieux caché), `bois_cerf` (trophée). Aucun leurre : règle du créateur, un objet qu'on peut ramasser sert toujours à quelque chose. Patère et panier sont fixes. Appuis : table (z 22), tabouret, seau renversé, chaise.
Échos (dans n'importe quel ordre) : E1 table (l'enfant tousse, mains noires, la mère recule), E2 lit (elle le veille ; la cloche des éteigneurs passe dehors ; elle le cache), E3 âtre (elle brûle les draps, jette ses jouets), E4 porte (elle le pousse dehors, il frappe à hauteur d'enfant, trois coups, puis trois coups, puis deux, puis un ; elle tient la porte).
- **Résolution juste** (`+0.4`) : composer l'enfant SUR la porte, à sa taille (28 à 38 px, elle en fait 56), pieds au sol : `manteau` + tête ronde (`balle` ou `pot`) au-dessus. Le cerf-volant l'aide à le reconnaître (seuil plus tolérant). Elle se fige, caresse l'ombre, pleure, mais tient. Il manque **les coups** : frapper à la porte (action au bas de la porte). Cette fois, elle ouvre.
- **Résolution cruelle** (`-0.4`) : la cloche (seau renversé, ombre > 80 px) ou le démon (manteau + bois de cerf, > 80 px) dans son champ : elle s'arrache à la porte, hurle, s'enfuit dans l'âtre. On ouvre soi-même. La lumière la brûle.
- Réactions intermédiaires : manteau sans tête → elle détourne le visage, tremble. Mauvaise taille → elle hésite. Coups sans silhouette → elle pousse plus fort et sanglote.

### Épilogue : Dehors (`dehors`, ~1 min 30)
La porte s'ouvre sur la lumière. Juste : la mère et la petite ombre s'allongent au sol, main dans la main, vers le soleil, et s'effacent. Cruel : plus rien sur le mur, une trace. On marche sur une terrasse : la cité en gradins, des milliers d'ombres sur les façades, toutes tournées vers le héros. Le soleil énorme, au ras de la plaine, vacille une fois comme une flamme. Le corbeau passe, quelque chose au bec. Titre.

## 4. L'ombre du héros (détail que presque personne ne doit remarquer)
`heroShadow.strength` = 0 pendant tout le puits, puis monte lentement avec |grace| jusqu'à 0,16 au maximum à la fin de l'épisode. Visible seulement près d'une lumière forte. grace < 0 : teinte rouge sombre, deux pointes à la capuche. grace > 0 : teinte pâle, épaules qui s'évasent comme des ailes. Jamais d'effet, de son ou d'indice.
Autres effets, tout aussi discrets : grace < 0 → les ombres ont un léger mouvement de recul quand on approche, seuils de peur -10 %, seuils de confiance +8 %. grace > 0 → elles se penchent vers nous, l'inverse ; les veilleurs sentent la lumière 10 % plus loin.

## 5. Les silences (demande du créateur : « des zones de silence où tous les sons se coupent pour faire ressentir des émotions »)
Outil : `Silence`, `SilenceZone` (types.ts). Un silence ne vaut que s'il est rare et si quelque chose sonnait juste avant. Règles :
- Retour de jeu du créateur : trop de coupures, sans raison sensible. Donc un par lieu, deux dans la maison, toujours avec une cause qu'on voit.
- **Retrait** partiel (`depth` .4 à .6, `fade` 1,5 à 4) : le monde recule sans disparaître. C'est la forme normale. Jamais sur un simple passage : il faut s'être arrêté là (`after`).
- **Coupure** ou silence total : seulement un choc visible (la capture, la porte du souvenir, la lumière du dehors).
- `keep: ['corps']`, pour que le joueur sache que le son marche. On revient en douceur, ou par un son précis.
- Aucun signe à l'écran. Ne jamais couper un son utile à l'énigme en cours. Changer de musique n'est pas un silence : fondus longs.

**Le héros ne respire pas et son coeur ne bat pas.** Dans ces silences on entend le tissu, les pas, l'anse. Rien d'autre. Les habitants, eux, soufflent, toussent, sanglotent. Personne ne doit le souligner (voir 1). Le battement du danger vient donc du veilleur, situé sur lui : un bronze sourd dans sa poitrine, jamais le coeur du héros.

| Lieu | Où, quand | Forme | Ce qui rouvre |
|---|---|---|---|
| Puits | arrêté à deux pas du petit corps sous le manteau (1,4 s) | retrait partiel, 4 s | s'éloigner, en 5 s |
| Lavoir | arrêté entre les draps (1,5 s), quand toutes les têtes se tournent | retrait partiel, `corps` + murmures très bas | sortir des draps |
| Seuil | écho de la porte : trois coups, trois, deux, un. Puis rien | total, amené en 1,2 s | son sanglot |
| Seuil | elle le reconnaît et ne pousse plus ; jusqu'à la porte | retrait partiel, `corps` + `knock` | la porte |
| Dehors | la porte s'ouvre sur la lumière | total, court | le vent, qui se lève en 3,5 s |
| Partout | capture : la lanterne éteinte | total, 2 s | le monde revient seul |

## Ce que la partie retient des objets
Dès que la chambre est jouée (porte ouverte ou fuite), le sac se vide (`World.unload`) et chaque objet qu'il contenait laisse un drapeau `garde_<objet>`. L'épilogue lit `w.kept(objet)`, jamais le sac : ce que le corbeau rapporte est donc le même qu'avant. Un prochain épisode qui veut savoir ce que le joueur avait gardé lit ces drapeaux.
