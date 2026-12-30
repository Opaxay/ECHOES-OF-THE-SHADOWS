# ⚠️ SPOILERS : vérité du monde, fin, solutions ⚠️

À lire par toute personne qui développe. **Rien de ce fichier ne doit être dit en clair dans le jeu, le README, les commits ou les messages au créateur** (il veut jouer à l'aveugle).

## 1. La vérité
**La référence est `docs/SPOILERS_HISTOIRE.md` (histoire entière, validée). En cas de désaccord entre les deux fichiers, c'est elle qui a raison.** Ici, juste ce qu'il faut pour travailler sur l'épisode 1 :
- La cité est un peuple de montreurs d'ombres. À chaque mort on fait une **veillée** : ses affaires devant une lampe, son ombre une dernière fois au mur, on dit au revoir, un éteigneur couvre la lampe d'une cloche de bronze.
- Le « soleil » est une lampe laissée à une fenêtre par un père qui attend son fils. La ville la regarde et y croit : elle a grandi, la nuit ne tombe plus, personne ne peut partir.
- Chaque habitant-ombre est projeté par **un tas d'affaires réel**. Les **veilleurs** à tête de cloche sont les éteigneurs : ils essaient de finir la veillée.
- Le héros est l'ombre du père, relevée par son corbeau au fond du puits. Le fils est au fond du même puits depuis la première minute.
- Tout doit passer inaperçu la première fois et paraître évident la seconde. Celui qui devine vraiment peut finir le jeu depuis la première salle : `SPOILERS_HISTOIRE.md` §7, « Rester » (à brancher quand la fin existe).

### Indices déjà en place dans l'épisode 1 (jamais soulignés)
- Le `tas_puits` : silhouette quelconque vue de face ; sous **un seul** angle de lanterne, son ombre au mur est exactement le héros encapuchonné à la lanterne. Le joueur PEUT le découvrir dès la 2e minute. Aucune réaction du jeu, sauf : le corbeau croasse une fois, au loin.
- Le tas n'apparaît jamais dans le carnet... sauf qu'une page est arrachée.
- Près de chaque habitant, son tas : patère + châle + panier dans la maison pour la mère ; collier + os + couverture pour le chien ; linges et bougies pour les gisants.
- Le corbeau, rare (3 ou 4 fois en 20 min), porte presque toujours quelque chose.
- Le « soleil » vacille parfois comme une flamme, à peine. Et il éclaire du ras du sol.
- Une niche avec lampe et objets assemblés dans chaque foyer (autel de veillée).
- Quand un veilleur éteint quelque chose, il incline la tête ensuite, une seconde, comme un salut.

## 2. Histoire de l'épisode 1 : on remonte le dernier soir d'un enfant, à l'envers
Un enfant avait un chien, une balle, un cerf-volant. Il est tombé malade (mains noires). Sa mère l'a caché, puis elle a pris peur : elle a brûlé les draps, jeté ses jouets, l'a mis dehors et a tenu la porte pendant qu'il frappait. Il est passé par le lavoir, d'où on l'a chassé sans que personne ne se retourne. Il est descendu dans le puits chercher ses affaires, son chien derrière lui, et n'en est pas remonté.
Le joueur remonte : **puits → lavoir → maison**. Les onze faits du dernier soir, dans l'ordre et avec leurs causes : `SPOILERS_HISTOIRE.md` §2. Les détails semés (S1 à S22) : même fichier, §11.

## 3. Lieux, énigmes, solutions
Formules : lanterne L, objet O, mur au plan y=M. Agrandissement s = (Ly-M)/(Ly-Oy). Hauteur projetée = Lz + (Oz - Lz)·s.
Hauteur de flamme : posée ≈ 10, portée ≈ 18, levée ≈ 36.

### Lieu 1. Le Puits (`puits`, ~5 min)
Fond d'un puits immense : eau rase, vase, mur courbe suggéré, rond de lumière orangée très haut. Le puits a servi de décharge : jouets, meubles d'enfant, literie brûlée. Au pied du mur ouest, un petit squelette recroquevillé sous un manteau d'enfant, un cerf-volant cassé contre lui.
Objets : `balle` (dans l'eau), `chaise` (chaise d'enfant à dossier à barreaux : de face, son ombre EST une échelle), `manteau` (sur le corps), `cerfvolant`, `bougie` (prop fixe allumable). Aucun leurre : tout ce qui se ramasse au puits sert, ici ou plus loin, et tient dans le sac (retour de jeu du créateur).
1. **Réveil** : noir, gouttes. Le corbeau lâche la clochette sur le tas. Le héros se redresse. Lanterne éteinte à trois pas. Les objets ont une ombre, pas lui.
2. **Découverte (facile)** : l'ombre d'un chien couché, sans chien, garde le mur ouest, au-dessus du petit corps. Il grogne si on approche avec la lumière et repousse. Cloche → écho : l'enfant lance la balle, le chien court. Balle devant la lanterne → disque au mur → le chien se lève et suit le disque quand la lanterne ou la balle bouge.
3. **Énigme (dure)** : la sortie est une galerie en hauteur (z≈96) sur le mur est. L'échelle réelle est cassée : il ne reste que le haut (z 62 à 96). Il faut projeter la chaise, dossier face à la flamme, à la bonne échelle et au bon x, pour que l'ombre prolonge exactement l'échelle réelle ; ET qu'un témoin la regarde : le chien, attiré au pied de l'échelle par le disque de la balle, avec **la même lanterne**. Le chien connaît cette échelle (écho 2 : l'enfant y descend). L'ombre devient solide, on grimpe dans le noir. En haut, un crochet libère la vraie échelle.
   **Comment l'idée se montre** : l'enfant a tracé à la pierre blanche les barreaux manquants (décor ; l'écho 2 dit d'où ils viennent sans les montrer : il tombe, se met à genoux, tend la main vers les barreaux qui manquent, pleure, et le chien vient s'asseoir contre lui). La chaise est restée près du mur, de biais : en passant avec la lanterne, son ombre traverse le dessin sans jamais faire l'échelle. Ombre juste mais sans témoin : le héros se hisse d'un pas, elle cède ; la première fois l'image va jusqu'au chien, qui lève la tête (`ceder`). Le carnet garde la règle vécue avec la balle (croquis `temoin`).
4. **Choix** : redescendre prendre la lanterne et 4 objets. Reprendre la balle, elle sera très utile plus tard : le chien gémit, reste seul dans le noir (`weigh(-0.3)`). Ou laisser la balle devant la bougie allumée : il joue pour toujours (`weigh(+0.35)`). Le corbeau regarde depuis la margelle.

### Lieu 2. Le Lavoir (`lavoir`, ~7 min)
Longue salle voûtée, bassins, grands draps tendus sur des cordes (écrans translucides, on peut passer derrière), dalles de pierre où l'on lavait les malades, puis les morts. Un canal d'eau noire coupe la salle du nord au sud. Des ombres sans nom, les **gisants**, sont couchées dans les draps ; elles tournent la tête vers la lumière. Un **veilleur** fait sa ronde et traverse le canal à gué.
Objets : `chaise` (elle vient du puits), `seau`, sur la rive est (debout : une coupe ; à l'envers : une cloche). Aucun leurre. Braseros B1 (loin au sud-ouest), B2 (près des draps), B3 (rive est), allumables avec la lanterne.
Échos : (a) des laveuses donnent à boire aux mourants, qui tendent les mains ; (b) un éteigneur passe de lit en lit et couvre les bougies, chacun se fige de terreur ; l'enfant et le chien traversent, les adultes les montrent du doigt et les chassent.
1. **Comprendre le veilleur** : aveugle, attiré par le bruit d'abord, puis par la lumière la plus forte. Il éteint aussi les braseros. Il ignore les ombres.
2. **Le pont** : chaise au bord, lanterne basse derrière elle → l'ombre à barreaux s'allonge au sol et franchit le canal. Il faut que quelqu'un y croie : dans le drap voisin, deux ombres veulent passer, comme nous. Dans le noir elles restent assises ; B2 allumé, elles se lèvent, vont à l'eau, n'osent pas, reviennent. Quand l'ombre va d'une rive à l'autre, elles sortent du drap et passent, et c'est leur pas qui la rend vraie. Le veilleur viendra éteindre tout ça : lui offrir B1 comme leurre. Traverser sans lanterne pendant que le pont tient. Tomber = eau noire, retour berge.
   **Comment l'idée se montre** : une marelle à la craie va jusqu'au bord et reprend en face ; ceux du drap refont sans cesse le même essai devant l'eau. Ombre entière mais eux assis dans le noir : ils la sentent, la main va vers l'eau puis vers le brasero éteint, qui rougit (`sonder`, `cherche`).
3. **La roue** (rive est) baisse la vraie passerelle, à grand bruit : le veilleur arrive. Rester immobile dans le noir. Repartir chercher ses affaires.
4. **Choix, la herse** : sur le mur est, des mains d'ombre retiennent la chaîne. Une goutte tombe de la voûte ; ils la suivent des yeux, une main la manque : ils ont soif. Montrer la coupe à portée de leurs mains, à la bonne taille : elles lâchent pour boire (`+0.3`, précis, silencieux). Ou la cloche, énorme : elles lâchent de terreur (`-0.3`, facile, mais leurs cris attirent le veilleur).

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
- Un signe à l'écran seulement pour les silences qui comptent (demande du créateur : « un effet visuel perturbant genre saturé en silence ») : `brule`, en secondes. L'image s'y gorge lentement, les clairs fondent, le grain sort, puis elle revient d'un coup avec ce qui rompt le silence. Un par épisode au plus : les draps du lavoir, la fin de la rue barrée, le malade qu'on laisse dormir dans la chambre des lampes (il se rompt quand toutes les cloches se tournent), son dernier souffle à la salle, son vrai sommeil à l'atelier, le regard à la fenêtre (il se rompt sur le premier battement), les mains au fond (il se rompt quand la cloche tombe). Partout ailleurs, aucun signe. Ne jamais couper un son utile à l'énigme en cours. Changer de musique n'est pas un silence : fondus longs.

**Le héros ne respire pas et son coeur ne bat pas.** Dans ces silences on entend le tissu, les pas, l'anse. Rien d'autre. Les habitants, eux, soufflent, toussent, sanglotent. Personne ne doit le souligner (voir 1). Le battement du danger vient donc du veilleur, situé sur lui : un bronze sourd dans sa poitrine, jamais le coeur du héros. Quand la peur étouffe tout (src/world/peur.ts), le coeur et le souffle qu'on entend battre devant sont encore les siens (`coeur_bronze`, `souffle_bronze`), à sa place dans la salle ; `heart` reste gardé pour la fin de l'épisode 6 et l'épisode 7.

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
