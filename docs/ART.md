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
