/**
 * La part du parcours qui tourne DANS la page : les solutions déjà écrites (tools/singe.ts, tests/episode.kit.ts)
 * jouées par les vraies entrées du jeu construit. Mode d'emploi : assemblé et injecté par parcours.cjs, jamais seul.
 */
import { SOLUTION } from '../singe';
import { leLavoir, lePuits, pose, sortDeLaMaison, sortDuLavoir, sortDuPuits, type Partie } from '../../tests/episode.kit';
import { livreDe } from '../../src/levels/livre.depart';
import { LEVELS, STARTS } from '../../src/levels/episodes';
import { PUITS_GEO as G } from '../../src/levels/puits.room';

type Jeu = any; // eslint-disable-line -- l'API de test du jeu construit, vue de l'extérieur
const FIN = { fin: true };

/** La voie dure de ces lieux-ci ; les autres la tiennent de tools/singe.ts, qui reçoit la voie voulue. */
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

// ───── le menu, les passages : les vraies touches, comme un joueur ─────
const jeu = (): Jeu => (window as Jeu).__game, dors = (ms = 20) => new Promise(ok => setTimeout(ok, ms));
/** Avance le jeu jusqu'à `f`, en laissant le navigateur charger ce qu'il doit ; `geste` : ce qu'on fait toutes les demi-secondes. */
async function avance(f: () => boolean, secondes: number, geste?: () => void) {
  const g = jeu(); let vide = 0; g.manual = true;
  for (let k = 0; k < secondes * 2;) { if (f()) return true; if (g.phase === 'load') { if (++vide > 3000) return false; await dors(); continue; } g.step(28); if (!f() && g.phase !== 'load') geste?.(); if (++k % 8 === 0) await dors(0); }
  return f();
}
const enJeu = () => jeu().phase === 'play' && jeu().ui.screen === null;
/** Au titre : la cloche ouvre le menu, puis on choisit. `n` : un chapitre, de 0 à 6. Rend la main une fois en jeu, le passage joué. */
async function menu(choix: 'nouvelle' | 'continuer' | number) {
  const g = jeu(); g.manual = true; let cloches = 0; await avance(() => cloches >= 60, 40, () => { cloches++; g.tap('bell'); });
  const bouge = (a: string, n = 1) => { for (let i = 0; i < n; i++) { g.tap(a); g.step(20); } };
  if (typeof choix === 'number') { bouge('down'); bouge('confirm'); g.step(60); bouge('up', STARTS.length - 1 - choix); } bouge('confirm');
  if (!await avance(() => g.phase !== 'title', 8)) return 'le menu ne répond pas'; return passage();
}
/** Le passage entre deux chapitres : on le regarde, et on sonne ; un coup donné avant la fin ne compte pas. */
async function passage() { const g = jeu(); return await avance(enJeu, 300, () => { if (g.ui.screen === 'end') g.tap('bell'); }) ? null : `le passage ne finit pas (${g.phase}, ${g.ui.screen})`; }
/** Le générique, jusqu'au retour à l'accueil. */
async function generique() { const g = jeu(), t0 = performance.now(); let n = 0; const ok = await avance(() => g.phase === 'title', 900, () => { n++; }); return ok ? { secondes: Math.round(n / 2), reel: Math.round(performance.now() - t0) } : null; }

/** Ce qui est écrit dans le navigateur : ce que « Continuer » rouvrira. */
const ecrite = () => { try { return JSON.parse(localStorage.getItem('echoes.partie') ?? 'null'); } catch { return null; } };
/** Où l'on en est, pour comparer avant et après avoir quitté le jeu. */
function ou() { const w = jeu().world; return { lieu: w.level.id, point: w.checkpointId, sac: w.player.bag.filter(Boolean).sort(), choses: w.objects.filter((o: Jeu) => w.pickable(o)).map((o: Jeu) => o.model).sort(), tout: w.objects.map((o: Jeu) => o.model), lanterne: w.lantern.carried ? 'en main' : 'posée', heros: [Math.round(w.player.pos.x), Math.round(w.player.pos.y)], grace: Math.round(w.grace * 100) / 100, livre: w.journal.length }; }

/** Les choix qui prouvent que la voie demandée a vraiment été suivie, par chapitre. */
export const CHOIX: Record<'douce' | 'dure', readonly Record<string, number>[]> = {
  douce: [{ puits_ami: 1, lavoir_herse: 1, seuil: 1 }, { cour: 1, rue: 1 }, { fonderie: 1, souffrant: 1 }, { acteur: 1, salle: 1, dessous: 1 }, { derniere: 1, porte_fin: 1 }, { vieil_eteigneur: 1 }, { fond_cote: 0 }],
  dure: [{ lavoir_herse: 2, seuil: -1 }, { cour: -1, rue: -1 }, { fonderie: -1, souffrant: -1 }, { salle: -1, dessous: -1 }, { derniere: 2, porte_fin: -1 }, { vieil_eteigneur: -1 }, { fond_cote: 1 }],
};
const COUPE = { coupe: true };
/**
 * Joue depuis l'endroit où l'on est jusqu'à la fin du chapitre, sans rien arranger. `deja` : les points déjà coupés ;
 * à chaque nouveau point enregistré, on s'arrête en plein jeu pour que parcours.cjs ferme et rouvre la page. Sans `deja`, d'une traite.
 */
async function jouer(voie: 'douce' | 'dure', deja: string[] | null = null) {
  const g: Jeu = jeu(), lieux: string[] = [], trace: string[] = [], vus = new Set(deja ?? []), n = STARTS.filter((_, i) => LEVELS.indexOf(STARTS[i]!.level) <= LEVELS.indexOf(g.world.level.id)).length - 1;
  const w = g.world, input = g.input, r = g.robot, host = r.host, step0 = host.step.bind(host);
  let ici = '', images = 0, duLieu = 0, morts = 0, vuMorts = 0, cle = '', depuis = 0, coupe: Jeu = null;
  const fini = () => g.ui.screen === 'end' || g.ui.screen === 'credits', change = () => w.level.id !== ici || g.phase !== 'play' || fini();
  host.step = () => {
    if (change()) throw FIN;
    step0(); images++; if (++duLieu > 60 * 60 * 20) throw new Error('vingt minutes de jeu dans le même lieu');
    const m = w.reprise.salle?.morts ?? 0; if (m > vuMorts) { morts += m - vuMorts; vuMorts = m; throw new Error('mort'); } vuMorts = m;
    if (!deja) return; const c = `${w.level.id}/${w.checkpointId}`; if (c !== cle) { cle = c; depuis = 0; } depuis++;
    // un peu après l'enregistrement, en plein geste ; ou bien plus tard, si une scène tient le héros
    if (!vus.has(c) && (depuis > 90 && !w.player.frozen && !w.inEcho || depuis > 900) && !change()) { const s = ecrite(); if (s?.level === w.level.id && s.checkpoint === w.checkpointId) { coupe = { cle: c, ecrite: s, avant: ou() }; throw COUPE; } }
  };
  const libre = () => { for (let i = 0; i < 90 * 60 && (w.player.frozen || w.inEcho || w.inSnuff); i++) host.step(); };
  const relache = () => { relacher(input); }, p = partie(w, r, input, () => images / 60);
  let bloque: string | null = null; const etat = () => `héros ${Math.round(w.player.pos.x)},${Math.round(w.player.pos.y)}${w.player.frozen ? ' figé' : ''} ${w.player.anim ?? ''} sac ${w.player.bag.filter(Boolean).join('+') || 'vide'}`;
  while (!fini() && !bloque && !coupe) {
    for (let i = 0; i < 2000 && g.phase !== 'play'; i++) await dors(30);
    ici = w.level.id; lieux.push(ici); duLieu = 0; vuMorts = w.reprise.salle?.morts ?? 0; const debut = images; let essais = 0, point = '', raison = '';
    const aide = (voie === 'dure' ? DURE[ici] : DOUCE[ici]) || (/^(frise|rond)$/.test(ici) ? DOUCE[ici] : null);
    while (!change() && !coupe) {
      if (w.checkpointId !== point) { point = w.checkpointId; essais = 0; }
      if (essais++ >= 4) { bloque = `${ici}, point « ${point} » après 4 essais (${raison || 'la solution va au bout sans que le lieu finisse'}) ; héros ${Math.round(w.player.pos.x)},${Math.round(w.player.pos.y)}, repères ${JSON.stringify(w.flags).slice(0, 220)}`; break; }
      try {
        if (ici !== 'fond' || /^(start|pret)$/.test(point)) libre(); if (aide) aide(p); else { const s = SOLUTION[ici]; if (!s) { bloque = `${ici} : aucune solution écrite pour le robot`; break; } s(r, w, input, libre, voie); }
        relache(); libre(); r.wait(20); trace.push(`${ici}/${point} ${Math.round(images / 60)}s : va au bout ; ${etat()}`);
      } catch (e) { if (e === COUPE) { relache(); break; } trace.push(`${ici}/${point} ${Math.round(images / 60)}s : ${e === FIN ? 'la salle change' : e instanceof Error ? e.message : String(e)} ; ${etat()}`); if (e !== FIN) raison = e instanceof Error ? e.message : String(e); try { relache(); if (e !== FIN) r.wait(3); } catch (q) { if (q === COUPE) break; /* la salle change */ } }
    }
    lieux[lieux.length - 1] += ` ${Math.round((images - debut) / 60)}s`;
  }
  host.step = step0; const voulu = CHOIX[voie][n]!, autres = Object.entries(voulu).filter(([k, v]) => w.flags[k] !== v).map(([k]) => `${k} ${w.flags[k] ?? 'absent'}`);
  return { chapitre: n, fini: fini(), bloque, coupe, morts, images, lieux, trace, grace: Math.round(w.grace * 100) / 100, sac: w.player.bag.filter(Boolean), autres };
}
(window as Jeu).__parcours = { menu, passage, generique, jouer, ou, ecrite, charge: (de: Jeu) => jeu().load(de.level, de.checkpoint ?? 'start', { journal: livreDe(de.n ?? 0), bag: [0, 1, 2, 3].map(i => de.bag?.[i] ?? null), flags: de.flags ?? {}, grace: de.grace ?? 0 }) };
