# Direction artistique

**Référence validée par le créateur** : 16-bit riche (SNES/GBA) avec les CONTRASTES du 8-bit moderne : noirs indigo profonds, lumières ambre brûlantes, lisière turquoise quand une ombre prend vie. Voir `docs/ref/`.

- Résolution interne **480 x 270**, affichage au multiple entier. Pixels nets, jamais de rotation de sprite à l'écran, jamais de demi-pixel.
- Héros ~34 px de haut. Mère ~56 px sur le mur. Veilleur ~84 px. Porte ~70 px.
- **Palette maîtresse** (les rampes vont de l'ombre froide à la lumière chaude) :
  - pierre : `0d0b1e 1c1636 35244f 5a3560 8f4a5c c9704f f0a659 ffe0a0`
  - pierre neutre (albédo) : `2a2740 4a4664 6f6882 978a98 c0b0a4 e6d6b8`
  - étoffe du héros : `101430 1e2a5c 33479a 5f7cc8 a8b8e0 f0f0ff`, écharpe `5c1430 a02438 e04440 ff8a58`
  - bois : `1e1220 3a2030 60343a 8a5040 b87850 e0a870`
  - mousse : `12283a 1c4448 2f6650 62904e a8b850`
  - métal/bronze : `1c2030 38404c 5c6a68 8c9484 c8bc88 fff0b0`
  - lisière de croyance / regards des ombres : `38b8d8 7ae0e8 c8f4f4`
  - soleil figé : `ff8a4a ffb45a ffe0a0`
- **L'albédo n'est pas éclairé** : tons moyens saturés et variés, pas d'ombre portée peinte, pas de dégradé de lumière. Un léger ombrage de forme (occlusion dans les joints, arête claire) est voulu. La lumière vient du moteur.
- Matières lisibles : joints, fissures, usure, taches, mousse, flaques. Jamais de répétition visible de tuile. Le sol doit se distinguer nettement du mur (échelle et motif des dalles différents, plinthe).
- Chaque lieu raconte : ce qui traîne, ce qui manque, ce qui a été fermé. Pas de décor gratuit.
- Les ombres-habitants sont des **aplats** indigo quasi noirs, contour net, articulés comme des marionnettes de papier. Seuls les yeux luisent, parfois.
- Personnages réels (héros, veilleur, corbeau) : 16-bit détaillé, contour sombre sélectif, animations fluides (≥ 8 images de marche), cape et tissu qui traînent.

## Le modèle d'animation : le Veilleur
**Validé par le créateur** (« superclean, garde comme exemple pour les prochains monstres »). Toute nouvelle créature part d'ici, et doit tenir la comparaison image contre image avec lui avant d'entrer dans le jeu.

Ce qui fait qu'il marche au lieu de glisser :
1. **Un pied posé ne bouge plus.** Il garde sa place au sol, au pixel, tant qu'il porte. C'est le corps qui passe au-dessus, et la jambe dessinée est celle qui relie les deux (`src/world/feet.ts`). Le corps et les jambes sont donc des images séparées : 8 directions pour le corps, 16 pour les jambes.
2. **Il pèse.** Les deux pieds se partagent un instant le poids (64 % du cycle en appui). Le corps tombe vite sur la jambe, puis se hisse lentement : la vitesse suit le pas, sa moyenne ne change pas (`linger`, `src/art/stride.ts`).
3. **Une allure par humeur**, avec sa foulée à elle : `walk` (ronde), `grope` (il tâtonne, petits pas), `charge` (longues foulées, penché), `wade` (dans l'eau). Marche : 16 images. Jamais la même marche accélérée.
4. **Il se tourne pour de vrai** : un tour complet compte 32 images, et ce sont ses pieds qui le ramènent. À l'arrêt, il ramène le pied resté derrière : un bruit sourd, sans secousse.
5. **Ce qu'il porte vit après lui** : la cloche est un poids au bout d'un ressort (ce que le cou accélère, elle le contredit), l'étoffe est simulée. Les deux arrivent en retard sur le corps. L'étoffe s'arrête au-dessus des chevilles : un pas qu'on ne voit pas est un pas qui glisse.

Ce qui fait que ses gestes frappent :
1. **Annoncer.** Avant de foncer, il se dresse une demi-seconde. Le joueur comprend, et peut encore agir.
2. **Élan long, chute courte.** Coup de cloche à 20 images par seconde : 0,4 s d'élan, 0,1 s de chute, puis plus d'une seconde pour se relever.
3. **Tout tombe sur la même image** : le son, la secousse, la poussière et l'effet dans le jeu, à 0,5 s exactement. L'instant est écrit dans le clip (`events`), jamais réglé à l'oreille à côté.
4. **Viser juste.** Il se place à la bonne distance et rattrape les derniers pixels pendant l'élan : le bronze tombe sur la flamme, pas à côté.
5. **Le contact est mis en scène** (`src/world/snuff.ts`) : arrêt sur image, bascule, choc, puis le noir et le silence.

Pour en faire un autre :
- Modèle en volume cuit en pixels par `tools/chars` (`veilleur.ts` et `veilleur_clips.ts` servent de gabarit), 16-bit détaillé, contour sombre sélectif, silhouette reconnaissable en noir pur.
- Il lui faut au moins : sommeil, réveil, repos, écoute, marche, tâtonnement, course, arrêt, tour sur place, alerte, coup, et ce qu'il fait après le coup. Et un trait à lui, dans le corps, qu'aucun autre n'a.
- Un bruit de pas par appui, posé par l'image du pied qui touche. Peu de tremblements : de près seulement, espacés quand il court.
- `tests/world.steps.test.ts` mesure le glissement sur les pixels livrés. Une créature qui marche passe ce test dans toutes les directions.
