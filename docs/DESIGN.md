# ECHOES OF THE SHADOWS : bible du jeu (sans spoiler)

Jeu d'énigmes et d'exploration, vue de dessus 3/4, pixel art 16-bit très contrasté. Durée visée du jeu complet : 2 à 3 h, produit par épisodes de 20 min.
**Épisode 1 (ce dépôt) : 20 minutes, 3 grands lieux.** Il installe toutes les mécaniques, le style et le lore.

> ⚠️ `docs/SPOILERS.md` contient la vérité du monde, la fin et les solutions. À n'ouvrir que pour développer.

## Le monde en deux phrases
Le soleil s'est arrêté au ras de l'horizon il y a mille ans. Les habitants n'ont plus de corps, il ne reste d'eux que des ombres sur les murs. Toi, tu as un corps, et pas d'ombre.

## La règle unique
**Une ombre devient réelle si quelqu'un y croit.** Tout le jeu en découle :
1. **Théâtre** : avec des objets et une lumière, tu composes une silhouette. Un habitant qui y croit réagit.
2. **Regards** : chacun y voit ce que sa vie lui a appris à voir. L'écho de ta cloche montre cette vie.
3. **Matière** : l'ombre d'une échelle porte ton poids, tant qu'un témoin la regarde et y croit.

L'ombre dépend vraiment de la 3D : tourner l'objet, déplacer la lanterne, la poser, la lever, change la silhouette et sa taille (plus l'objet est près de la flamme, plus l'ombre est grande).

## Piliers
- **Zéro texte en jeu.** Aucun dialogue, aucune légende, aucun nom. Seuls les menus ont du texte (FR/EN). Les touches s'affichent en icône, une seule fois, à la première utilité.
- **Le monde valide.** Jamais de « bravo », de jauge ou de coche. L'habitant tourne la tête, retient son souffle, agit.
- **Difficile dès que la règle est comprise.** Seule la découverte est simple. Aucun indice, aucune aide si on bloque. Équitable : tout ce qu'il faut est visible ou audible.
- **L'idée se voit, jamais la réponse.** Avant d'exiger une idée neuve, le décor, un souvenir ou un geste manqué du héros la montre. Le monde montre ce qui manque, et qui manque ; ni l'objet, ni la place, ni le sens.
- **Adulte et frontal.** Mort, maladie, culpabilité, montrées sans détour, jamais gratuites. Pas de gore spectacle.
- **Tout par l'image et le son.** Le lore est dans le décor, les objets, les gestes, les sons.
- **Des choix qu'on sent.** Chaque lieu a au moins deux résolutions. Un silence, un regard, une note grave disent que l'instant compte, jamais ce qu'il change. Conséquences subtiles : confiance ou peur.

## Le joueur
Verbes : marcher, porter/poser/lever/voiler la lanterne, ramasser (sac de **4** objets), poser, tourner (16 crans), basculer (debout, envers, couché), sonner la cloche, ouvrir le carnet.
- **Courir** : aussi vite qu'un Veilleur lancé, pas plus : on garde l'écart, on ne le creuse pas. Le souffle tient moins de trois secondes, sans rien l'afficher ; il faut lâcher la touche et reprendre haleine. Et chaque pas s'entend presque deux fois plus loin. Impossible lanterne voilée ou levée.
- **Deux touches rapides, deux outils** : chacune en porte un, qu'on choisit dans le sac. Jamais l'un à la place de l'autre. Seule la lanterne se pose par terre, et **on ne continue pas sans elle** : au seuil, il se retourne, et là-bas sa flamme monte (`w.retient()`, `src/world/seuils.ts`).
- **Lanterne** : portée ~150 px. Posée, elle reste allumée et te laisse dans le noir. Voilée, elle n'éclaire presque plus et ne se voit plus.
- **Cloche** : réveille l'écho du lieu (scène du passé jouée par les ombres) et s'entend de loin.
- **Livre des souvenirs** : le héros y dessine seul des croquis de ce qu'il a vu. Aucun mot, aucune solution. À chaque nouveau dessin, un petit livre monte en bas à droite, avec la touche ; son signet dépasse tant que le dessin n'a pas été regardé. On l'ouvre aussi depuis la pause.
- **Sac** : ce qui ne sert plus à rien le quitte tout seul et tombe en cendre. Aucun objet ramassable ne reste sans usage.
- **Souvenirs** : on peut en sortir à tout moment, par la touche ou en s'en allant (pousser une seconde contre le bord de l'image). Le héros ne quitte jamais l'image pendant qu'il les regarde. La cloche les rejoue depuis le début.
- **Veilleurs** : géants aveugles, une cloche de bronze à la place de la tête. Ils sentent la lumière (chaleur) et le bruit, pas les ombres. S'ils t'atteignent, ils éteignent ta lanterne, avec une violence d'exécution. Tu te relèves à l'entrée de la salle, et tout y est à refaire.
- **Mourir** (pris, tombé, défait par le soleil) : la salle recommence de zéro à son entrée. Ce qu'on y a posé, ouvert, compris ou choisi est perdu ; ce qui vient d'avant reste acquis. On reprend la main quatre à cinq secondes après avoir été pris, sans revoir les scènes d'entrée ; pris, on se réveille couché, sa lampe à côté de soi. Le Veilleur du lavoir, lui, revient sur celui qu'il a pris : dix secondes en tout la première fois, cinq et demie ensuite, et jamais de noir vide. Quitter le jeu, lui, ne punit pas.

## Contrôles
| Action | Clavier / souris (touches physiques, AZERTY et QWERTY) | Manette |
|---|---|---|
| Bouger | ZQSD / WASD / flèches | stick gauche |
| Viser l'emplacement | souris | stick droit |
| Courir un peu (maintenu) | Maj | clic stick gauche |
| Prendre, poser, actionner | clic gauche | A |
| Première touche rapide (d'office la lanterne : la poser, la reprendre) | F | X |
| Seconde touche rapide (d'office la cloche : la mettre, l'ôter) | R | Y |
| Sonner la clochette | Espace | B, quand il n'y a rien à annuler |
| Voiler la lanterne (maintenu) | clic droit | LT |
| Lever la lanterne (maintenu) | Ctrl ou clic molette | RT |
| Tourner l'objet | molette, et rien d'autre | LB / RB |
| Retourner l'objet | T | clic stick droit |
| Emplacements du sac (la même touche range ; juste après une prise, elle montre d'abord l'objet tenu) | 1-4 | croix gauche/droite |
| Sac et carnet (deux pages : Q / E, LB / RB, ou la souris) | Tab | Select |
| Sortir d'un souvenir, ranger l'objet tenu | Échap | B |
| Pause | Échap | Start |

## Rythme de l'épisode 1
1. **Le Puits** (~5 min) : réveil, découverte, premier témoin, remonter.
2. **Le Lavoir** (~7 min) : draps tendus, eau noire, premier Veilleur, plusieurs lumières.
3. **Le Seuil** (~8 min) : la maison, la mère à la porte, tout combiner. Puis dehors.
