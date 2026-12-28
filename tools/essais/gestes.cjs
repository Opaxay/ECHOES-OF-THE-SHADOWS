/**
 * LA SYNTAXE DES GESTES du joueur neuf (lue par joueur.cjs ; expliquée par `jouer.cjs --aide`).
 * Mode d'emploi : `lire("haut 2 ; viser 300 200 ; clic")` rend la liste des gestes, en images de 1/60 s.
 */
const DIR = { haut: 'KeyW', bas: 'KeyS', gauche: 'KeyA', droite: 'KeyD', maj: 'ShiftLeft' };
const TOUCHES = { f: 'KeyF', espace: 'Space', t: 'KeyT', ctrl: 'ControlLeft', c: 'KeyC', tab: 'Tab', echap: 'Escape', entree: 'Enter', 1: 'Digit1', 2: 'Digit2', 3: 'Digit3', 4: 'Digit4' };
const AIDE = `LES GESTES (séparés par « ; », joués l'un après l'autre, 30 s de jeu au plus par coup)
  haut 2            marcher 2 secondes (haut, bas, gauche, droite)
  haut+droite 1.5   en biais
  maj+gauche 2      courir un peu (Maj tenue)
  viser 300 200     mettre la souris sur ce point de l'image « maintenant » (960x540)
  clic              clic gauche : prendre, poser, actionner      (clic 2 : le tenir 2 s)
  clicdroit 3       tenir le clic droit 3 s : voiler la lanterne
  molette +1        un cran de molette vers le bas (-2 : deux crans vers le haut) : tourner ce qu'on tient
  f                 poser ou reprendre la lanterne
  espace            sonner la cloche
  t                 retourner l'objet tenu
  ctrl 2  (ou c 2)  tenir : lever la lanterne
  1 2 3 4           prendre en main un emplacement du sac
  tab               le livre des souvenirs        echap   sortir d'un souvenir, ranger, pause
  entree            valider dans un menu
  attends 3         ne toucher à rien pendant 3 secondes
Une touche suivie d'un nombre est tenue ce nombre de secondes (ex : « f 0.1 », « espace 1 »).
Des touches tenues ensemble se lient par « + » (ex : « ctrl+haut 2 », « clicdroit+gauche 2 »).
Après chaque geste le jeu continue un quart de seconde, mains libres.`;

const faute = m => Object.assign(new Error(m), { joueur: true });
function lire(texte) {
  const gestes = [];
  for (const brut of texte.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').split(/[;\n]/)) {
    const [quoi, ...args] = brut.trim().split(/\s+/); if (!quoi) continue;
    const g = { touches: [], bouton: null, viser: null, molette: 0, tenu: 0 };
    if (quoi === 'viser') { const [x, y] = args.map(Number); if (!(x >= 0 && x <= 960 && y >= 0 && y <= 540)) throw faute('viser x y : un point de l\'image 960x540'); g.viser = [x, y]; }
    else if (quoi === 'molette') { const n = Number(args[0] ?? 1); if (!Number.isInteger(n) || !n || Math.abs(n) > 8) throw faute('molette +1 à +8, ou -1 à -8'); g.molette = n; }
    else if (quoi !== 'attends') {
      for (const k of quoi.split('+')) {
        if (k === 'clic') g.bouton = 'left'; else if (k === 'clicdroit') g.bouton = 'right';
        else if (Object.hasOwn(DIR, k)) g.touches.push(DIR[k]); else if (Object.hasOwn(TOUCHES, k)) g.touches.push(TOUCHES[k]);
        else throw faute(`geste inconnu : « ${k} » (voir --aide)`);
      }
    }
    if (g.touches.length || g.bouton || quoi === 'attends') {
      const marche = g.touches.some(k => Object.values(DIR).includes(k)), s = args[0] === undefined ? (marche || quoi === 'attends' ? 1 : 0.1) : Number(args[0]);
      if (!(s > 0 && s <= 30)) throw faute(`durée en secondes, de 0.02 à 30 : « ${brut.trim()} »`);
      g.tenu = Math.max(1, Math.round(s * 60));
    }
    g.images = g.tenu + (quoi === 'attends' ? 0 : 15); gestes.push(g);
  }
  if (!gestes.length) throw faute('aucun geste (voir --aide)');
  if (gestes.reduce((s, g) => s + g.images, 0) > 31 * 60) throw faute('30 s de jeu au plus par coup');
  return gestes;
}
module.exports = { lire, AIDE };
