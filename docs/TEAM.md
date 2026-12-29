# Règles d'équipe

Lire dans l'ordre : `docs/DESIGN.md`, `docs/SPOILERS.md`, `docs/ART.md`, `src/core/types.ts`, `src/levels/api.ts`.

## Propriété des fichiers (on n'écrit que chez soi)
| Équipe | Fichiers |
|---|---|
| rendu | `src/render/**`, `labs/render.html` |
| ombres (objets voxels + reconnaissance) | `src/art/models/**`, `src/art/voxsprite.ts`, `src/world/shadowmask.ts`, `src/world/templates.ts`, `tools/solve.ts`, `tests/shadow*.test.ts` |
| persos (héros, veilleur, corbeau) | `tools/chars/**`, `public/art/chars/**`, `src/art/chars.ts` |
| marionnettes (habitants-ombres) | `src/puppets/**`, `labs/puppets.html` |
| coeur | `src/world/**` (sauf ombres), `src/main.ts`, `index.html`, `src/levels/sandbox.ts`, `src/levels/registry.ts`, `tests/world*.test.ts` |
| interface | `src/input/**`, `src/ui/**`, `labs/ui.html` |
| audio | `src/audio/**`, `public/audio/sfx/**`, `public/audio/music/**`, `tools/audio/**` |
| niveau puits / lavoir / seuil+dehors | `tools/rooms/<id>.ts`, `public/art/rooms/<id>.*.png`, `src/levels/<id>.room.ts`, puis `src/levels/<id>.ts` |

Contrats partagés (`src/core/types.ts`, `src/levels/api.ts`, `tools/paint/kit.ts`) : ne pas les casser. Un **ajout optionnel** (champ facultatif, nouvel identifiant) est permis s'il est indispensable ; le signaler dans le rapport final.

## Points de jonction
- `src/render/index.ts` exporte `createRenderer(): Renderer`.
- `src/art/models/index.ts` exporte `MODELS: Record<ItemId | PropId, VoxelModel>`. `src/art/voxsprite.ts` exporte `voxelFrame(model, yaw, flip): Frame` (mis en cache) et `silhouette(model, yaw, flip)`.
- `src/world/shadowmask.ts` exporte `castMask(q: ShadowQuery): ShadowMask`, `matchShape(mask, shape, cell): ShapeMatch | null`, `bridgeCoverage(q, dir)`. `src/world/templates.ts` : gabarits et seuils.
- `src/art/chars.ts` exporte `loadChars(): Promise<{ hero: SpriteSet; veilleur: SpriteSet; corbeau: SpriteSet }>`.
- `src/puppets/index.ts` exporte `paintShade(ctx: OffscreenCanvasRenderingContext2D | CanvasRenderingContext2D, scene: Scene): void` : peint en 480x270 sur fond noir, R = noirceur de l'ombre, G = yeux, B = contour doré d'écho. Et `updatePuppet(p, dt)`, `PUPPET_ANIMS`, `drawPuppetIcon` pour le carnet.
- `src/input/input.ts` exporte `createInput(): Input`. `src/ui/index.ts` exporte `createUI(...)`.
- `src/audio/index.ts` exporte `createAudio(): AudioEngine`.
- `src/world/index.ts` exporte `createWorld(...)` ; `src/main.ts` assemble tout ; `window.__game` expose l'API de test : `ready`, `world`, `step(n)`, `hold(action, frames)`, `tap(action)`, `walkTo(x, y)`, `state()`, `load(level, checkpoint)`, `renderOnce()`.
- **La mort** (`src/world/reprise.ts`) : une photo de la partie est prise à l'entrée de chaque salle, et gardée avec la sauvegarde. Un lieu qui a sa propre capture appelle `w.reprise.inscrit()` dès que le joueur est pris (fermer le jeu n'y échappe pas), puis finit par `w.recommencer(); return;` ; dans son `init`, `w.revenu` dit qu'on revient d'une mort : tout se met en place d'un coup, sans longue entrée. `w.checkpoint('id', true)` ouvre une nouvelle salle au milieu d'un lieu. `tests/mort.test.ts` meurt à trois moments du chemin de chaque lieu dangereux et vérifie qu'il n'en reste rien.
- `tools/singe.ts` joue au hasard avec de vraies entrées et signale ce qui ne devrait jamais arriver (plantage, objet perdu, héros coincé, son en rafale, objet qui bouge seul). `npx tsx tools/singe.ts lavoir 1-4 6` : quatre parties de six minutes ; `FINIR=1` prouve ensuite que le lieu reste terminable. Version courte : `tests/singe.test.ts`.
- Si un module voisin n'existe pas encore, utiliser un bouchon local minimal et le retirer quand il arrive (vérifier avant de rendre).

## Qualité
- TypeScript strict, zéro dépendance d'exécution, commentaires en français, brefs, qui disent POURQUOI. Pas de code mort. `npx tsc --noEmit` doit passer pour vos fichiers.
- Interdit d'utiliser des images, sons, sprites sous droits. Tout est généré par notre code, ou CC0/MIT avec licence notée dans `docs/CREDITS.md`.
- **Regarder ce que vous produisez** : rendre en PNG et LIRE l'image, à taille réelle et agrandie, critiquer comme un directeur artistique exigeant, corriger, recommencer. Ne jamais rendre un premier jet. Si c'est laid, raide, illisible ou banal, c'est à refaire.
- Test navigateur : Playwright et Chromium sont déjà installés (`require('playwright')` depuis n'importe où, `chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] })`). Le rendu y est logiciel donc lent : avancer la simulation par pas (`step`) et ne rendre que l'image voulue. Prendre un port libre à soi pour Vite, arrêter ses serveurs à la fin.
- Machine partagée à 4 coeurs : commandes courtes (~1 min), pas de boucle d'attente, fichiers temporaires dans `/tmp/claude-0/s/199910938364/scratchpad/<équipe>/`.
- **Ne pas faire de commit git, ni toucher aux branches** : la direction s'en charge.
- Rapport final court, en français : ce qui est fait, vérifié comment, ce qui manque ou reste faible (honnêtement), ajouts aux contrats.

## Essais dans un vrai navigateur (`tools/essais/`, mode d'emploi en tête de chaque fichier)
- `node tools/essais/joueur.cjs <port> <lieu>` puis `node tools/essais/jouer.cjs <port> "<gestes>"` (`--aide`) : un joueur qui n'a rien lu, avec images et sons.
- `node tools/essais/parcours.cjs [1-7] [douce|dure]` : les chapitres d'un bout à l'autre par de vraies entrées, depuis le vrai menu ; un blocage accuse d'abord le robot. `--suite` : une seule partie, passages et générique compris ; `--reprise` : la page est fermée et rouverte par « Continuer » à chaque point enregistré. Les solutions des deux voies sont dans `tools/singe.ts`.
- `node tools/essais/immobile.cjs [lieu]` : 75 s sans rien toucher, avant et après une mort.
- `node tools/essais/film.cjs <lieu|passage:n> [--flane] [--lache=n] [--planches=n] [--ecart]` : la partie du robot en planches de six images, avec les bruits à côté ; `LISEZMOI.txt` est pour la direction, jamais pour les lecteurs.
