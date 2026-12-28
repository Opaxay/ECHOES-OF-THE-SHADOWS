/**
 * La part du parcours qui tourne DANS la page : les solutions déjà écrites (tools/singe.ts, tests/episode.kit.ts)
 * jouées par les vraies entrées du jeu construit. Mode d'emploi : assemblé et injecté par parcours.cjs, jamais seul.
 */
import { SOLUTION } from '../singe';
import { leLavoir, lePuits, pose, sortDeLaMaison, sortDuLavoir, sortDuPuits, type Partie } from '../../tests/episode.kit';
import { livreDe } from '../../src/levels/livre.depart';
import { STARTS } from '../../src/levels/episodes';
import { PUITS_GEO as G } from '../../src/levels/puits.room';

type Jeu = any; // eslint-disable-line -- l'API de test du jeu construit, vue de l'extérieur
const FIN = { fin: true };

/** La voie dure, là où elle est écrite ; ailleurs la solution est la même dans les deux voies. */
const DURE: Record<string, (p: Partie) => void> = {
  puits: p => { lePuits(p); p.r.pick('balle'); p.r.wait(3); sortDuPuits(p); },
  lavoir: p => { const { w, r } = p; if (!w.flags.lavoir_roue) leLavoir(p); r.place('seau', 836, 231, 0, 1); r.putLantern(836, 262); r.until(() => w.flags.lavoir_herse === 2, 14); r.wait(1.5); r.takeLantern(); r.pick('seau'); sortDuLavoir(p); },
  seuil: p => { const { w, r } = p; if (!w.flags.seuil_fuite) { r.use('volets'); r.wait(2); r.takeLantern(); pose(p, 'seau', { x: 658, y: 206 }, 8, 1); r.putLantern(662, 238); r.until(() => !!w.flags.seuil_fuite, 16); r.until(() => !w.player.frozen, 80); } r.use('porte'); r.until(() => w.flags.seuil === -1, 30); sortDeLaMaison(p); },
  dessous: p => {
    const { w, r, input } = p, au = (c: string) => w.checkpointId === c; r.stow();
    if (au('start')) { r.takeLantern(); r.putLantern(166, 248); r.until(() => au('pont'), 12); }
    if (!w.flags.dessous) { r.takeLantern(); if (w.player.pos.x < 420) r.walkTo(460, 200); r.putLantern(640, 232); r.wait(1.6); r.use('porte'); r.wait(.8); r.use('porte'); r.until(() => au('porte'), 20); }
    r.takeLantern(); r.walkTo(744, 184); input.injectMove({ x: 0, y: -1 }); r.until(() => w.player.frozen, 3); input.injectMove({ x: 0, y: 0 });
  },
};

/** La voie douce du chapitre I, celle de tests/episode.juste.test.ts (le singe, lui, ne la suit pas jusqu'au bout avec le vrai sac). */
export const DOUCE: Record<string, (p: Partie) => void> = {
  // la frise : on pousse vers la droite, sauf quand l'image va de l'autre côté (tests/frise.test.ts) ; le rond : on ne touche à rien
  frise: ({ w, r, input }) => { for (let i = 0; i < 330 * 4; i++) { const n = w.puppets.get('nous'); input.injectMove({ x: n && n.screenId === 'bas' && n.x < 700 ? -1 : 1, y: 0 }); r.wait(.25); } },
  rond: ({ r }) => { r.wait(600); },
  puits: p => { const { r } = p; lePuits(p); r.pick('balle'); r.place('balle', 236, 222); r.kindle('bougie'); r.wait(3); sortDuPuits(p); },
  lavoir: p => { const { w, r } = p; if (!w.flags.lavoir_roue) leLavoir(p); r.place('seau', 832, 231); r.kindle('B3'); r.until(() => w.flags.lavoir_herse === 1, 14); sortDuLavoir(p); },
  seuil: p => { const { w, r } = p; if (!w.flags.seuil) { r.use('volets'); r.wait(2); r.pick('pot'); pose(p, 'manteau'); pose(p, 'pot', undefined, 4); r.putLantern(716, 252); r.wait(8); for (const c of ['porte', 'porte_e', 'porte']) { r.use(c); r.wait(.9); } r.until(() => w.flags.seuil === 1, 6); } sortDeLaMaison(p); },
};

/** Ce que les solutions des essais attendent autour du robot. `duree` : s de jeu écoulées. */
export function partie(w: Partie['w'], r: Partie['r'], input: Partie['input'], duree: () => number): Partie {
  const pousse = (y: number, f: () => boolean, s = 12) => { input.injectMove({ x: 0, y }); const ok = r.until(f, s); input.injectMove({ x: 0, y: 0 }); r.wait(.2); return ok; };
  return { w, r, input, son: { tu: null }, saves: [], route: [], temps: {}, arrive: () => {}, reprend: () => {}, duree, sac: () => w.player.bag.filter(Boolean), pousse,
    monte: () => { r.walkTo(G.ladder.x, G.wallY + 10); return pousse(-1, () => w.player.z >= G.gallery.z - .1); } } as unknown as Partie;
}
export const relacher = (input: Jeu) => { input.injectMove({ x: 0, y: 0 }); input.injectAim(null); for (const a of ['use', 'veil', 'raise', 'sprint', 'bell', 'lantern', 'cancel']) input.inject(a, false); };

/** Joue un chapitre (n de 0 à 6) ; rend ce qui s'est passé, sans rien arranger. */
async function chapitre(n: number, voie: 'douce' | 'dure') {
  const g: Jeu = (window as Jeu).__game, depart = STARTS[n]!, lieux: string[] = [];
  await g.load(depart.level, depart.checkpoint, { journal: livreDe(n) });
  const w = g.world, input = g.input, r = g.robot, host = r.host, step0 = host.step.bind(host);
  let ici = '', images = 0, duLieu = 0, morts = 0, vuMorts = 0;
  const fini = () => g.ui.screen === 'end', change = () => w.level.id !== ici || g.phase !== 'play' || fini();
  host.step = () => {
    if (change()) throw FIN;
    step0(); images++; if (++duLieu > 60 * 60 * 20) throw new Error('vingt minutes de jeu dans le même lieu');
    const m = w.reprise.salle?.morts ?? 0; if (m > vuMorts) { morts += m - vuMorts; vuMorts = m; throw new Error('mort'); } vuMorts = m;
  };
  const libre = () => { for (let i = 0; i < 90 * 60 && (w.player.frozen || w.inEcho || w.inSnuff); i++) host.step(); };
  const relache = () => { relacher(input); }, p = partie(w, r, input, () => images / 60);
  let bloque: string | null = null;
  while (!fini() && !bloque) {
    for (let i = 0; i < 2000 && g.phase !== 'play'; i++) await new Promise(ok => setTimeout(ok, 30));
    ici = w.level.id; lieux.push(ici); duLieu = 0; vuMorts = w.reprise.salle?.morts ?? 0; const debut = images; let essais = 0, point = '', raison = '';
    const aide = (voie === 'dure' ? DURE[ici] : DOUCE[ici]) || null;
    while (!change()) {
      if (w.checkpointId !== point) { point = w.checkpointId; essais = 0; }
      if (essais++ >= 4) { bloque = `${ici}, point « ${point} » après 4 essais (${raison || 'la solution va au bout sans que le lieu finisse'}) ; héros ${Math.round(w.player.pos.x)},${Math.round(w.player.pos.y)}, repères ${JSON.stringify(w.flags).slice(0, 220)}`; break; }
      try {
        libre(); if (aide) aide(p); else { const s = SOLUTION[ici]; if (!s) { bloque = `${ici} : aucune solution écrite pour le robot`; break; } s(r, w, input, libre); }
        relache(); libre(); r.wait(20);
      } catch (e) { if (e !== FIN) raison = e instanceof Error ? e.message : String(e); try { relache(); if (e !== FIN) r.wait(3); } catch { /* la salle change */ } }
    }
    lieux[lieux.length - 1] += ` ${Math.round((images - debut) / 60)}s`;
  }
  host.step = step0;
  const choix = Object.fromEntries(Object.entries(w.flags).filter(([k]) => /^(puits_ami|lavoir_herse|seuil|cour|rue|fonderie|souffrant|acteur|salle|dessous|vieil_eteigneur)$/.test(k)));
  return { fini: fini(), bloque, morts, duree: Math.round(images / 60), lieux, grace: Math.round(w.grace * 100) / 100, choix };
}
(window as Jeu).__parcours = { chapitre, differe: (n: number) => Object.keys(DURE).length > 0 && [0, 3].includes(n) };
