/**
 * La part du FILM qui tourne DANS la page (film.cjs l'assemble et l'injecte, elle ne se lance pas seule).
 * Le robot joue par les vraies entrées ; à chaque pas de jeu, l'opérateur décide si l'image vaut d'être gardée.
 * Six images font une planche, envoyée aussitôt : une coupure ne perd que la dernière.
 */
import type { Vec2 } from '../../src/core/types';
import { STARTS } from '../../src/levels/episodes';
import { livreDe } from '../../src/levels/livre.depart';
import { LIEUX, SOLUTION } from '../singe';
import { BALADES, type Pas, type Tour } from './film.balades';
import { DOUCE, partie, relacher } from './parcours.page';

type Jeu = any; // eslint-disable-line -- l'API de test du jeu construit, vue de l'extérieur
const L = 480, H = 270, MARGE = 15, FIN = { fin: true };
export interface Reglage { /** 1 : cadence normale, 2 : deux fois plus lâche */ lache: number; flane: boolean; /** l'issue à filmer, quand le robot en connaît deux */ voie?: 'douce' | 'dure'; /** ne montre que les souvenirs à l'écart */ ecart?: boolean; /** pas plus de tant de planches : on ne garde que les images qui apprennent le plus */ planches?: number }

/** L'OPÉRATEUR : regarde le jeu avancer et ne garde que ce qui change. */
class Operateur {
  t = 0; private n = 0; private planche = 0; private images: { n: number; t: number; c: HTMLCanvasElement; v: Float32Array; /** ce qu'elle vaut pour un rappel : un souvenir plus qu'une marche, un fondu au noir rien */ vaut: number }[] = []; private avant: Float32Array | null = null;
  private prochaine = 0; private vif = 0; private etat = ''; private finPlanche = 0; private sons: Jeu[] = []; private boucles = new Map<string, string>(); private derniere = 0;
  private petit = document.createElement('canvas'); private noir = false;
  constructor(private g: Jeu, private lache: number, private oreille: () => Vec2, private scene: () => boolean, private signe: () => string, private max = 0) { this.petit.width = 96; this.petit.height = 54; this.ecouter(); }

  private ecouter() {
    const a = this.g.world.deps.audio /* le moteur lui-même : le monde et les passages y parlent tous deux */, { sfx, loop, music, hush } = a; let musique = 'silence', tu = false;
    const note = (genre: string, id: string, o?: Jeu) => { const e = this.oreille(); this.sons.push({ genre, id, t: this.t, dx: o?.x === undefined ? 0 : o.x - e.x, dy: o?.y === undefined ? 0 : o.y - e.y, gain: o?.gain ?? 1 }); };
    a.sfx = (id: string, o: Jeu) => { note('son', id, o); sfx.call(a, id, o); };
    a.loop = (k: string, id: string, o: Jeu) => { if (o && (o.gain ?? 1) > .06) this.boucles.set(k, id); else this.boucles.delete(k); loop.call(a, k, id, o); };
    a.music = (id: string, f: number) => { if (id !== musique) { musique = id; note('musique', id); } music.call(a, id, f); };
    a.hush = (s: Jeu, b: Jeu) => { if (!!s !== tu) { tu = !!s; note('silence', s ? 'oui' : 'non'); } hush?.call(a, s, b); };
  }
  /** Après chaque pas de jeu. */
  pas() {
    this.t += 1 / 60; if (Math.round(this.t * 60) % 6) return;
    // quelque chose vient de changer : on regarde le geste, puis ce qu'il a fait, pendant trois secondes
    const e = this.signe(); if (e !== this.etat) { this.etat = e; if (this.t > this.vif && this.t - this.derniere > .5 * this.lache) this.prochaine = Math.min(this.prochaine, this.t + .35); this.vif = this.t + 3; }
    if (this.t < this.prochaine) return; const scene = this.scene(), vite = scene || this.t < this.vif; this.regarder(vite ? (scene ? .006 : .012) : .03, scene ? Math.min(1, 4.5 / this.lache) : vite ? 1 : 2.5);
  }
  /** Garde l'image si elle a assez changé ; sinon repasse un peu plus tard. */
  regarder(seuil: number, pas: number) {
    const url = document.createElement('canvas'); url.width = L; url.height = H; this.g.renderOnce(); const x = url.getContext('2d')!; x.imageSmoothingEnabled = true; x.imageSmoothingQuality = 'high'; for (const id of ['game', 'ui']) x.drawImage(document.getElementById(id) as HTMLCanvasElement, 0, 0, L, H);
    const p = this.petit.getContext('2d', { willReadFrequently: true })!; p.drawImage(url, 0, 0, 96, 54); const d = p.getImageData(0, 0, 96, 54).data, v = new Float32Array(96 * 54); let somme = 0;
    for (let i = 0; i < v.length; i++) { v[i] = d[i * 4]! * .35 + d[i * 4 + 1]! * .5 + d[i * 4 + 2]! * .15; somme += v[i]!; }
    // un écran noir ne se montre qu'une fois ; une flamme qui tremble n'est pas un changement
    let change = 0; if (this.avant) for (let i = 0; i < v.length; i++) { const a = this.avant[i]!, q = Math.abs(v[i]! - a); if (q > 5 + .22 * Math.max(a, v[i]!)) change++; }
    if (this.avant && change / v.length < seuil) { this.prochaine = this.t + (pas <= 1 ? .5 : 1) * Math.min(2, this.lache); return; }
    if (somme / v.length < 4 && (!this.avant || this.noir)) { this.prochaine = this.t + .4; return; } this.noir = somme / v.length < 4;
    this.avant = v; this.images.push({ n: ++this.n, t: this.t, c: url, v, vaut: somme / v.length < 10 ? 0 : this.g.world.inEcho ? 2 : 1 }); this.derniere = this.t; this.prochaine = this.t + pas * this.lache; if (this.images.length === 6 && !this.max) { this.ranger(this.images); this.images = []; }
  }
  private ranger(im: typeof this.images) {
    const fin = im[im.length - 1]!.t, c = document.createElement('canvas'), l = Math.ceil(im.length / 3); c.width = 3 * L + 4 * 6; c.height = l * (H + MARGE) + 6; const x = c.getContext('2d')!; x.fillStyle = '#26262a'; x.fillRect(0, 0, c.width, c.height); x.font = '11px sans-serif'; x.fillStyle = '#8f8f98';
    im.forEach((q, i) => { const px = 6 + (i % 3) * (L + 6), py = Math.floor(i / 3) * (H + MARGE); x.fillText(String(q.n), px + 2, py + 11); x.drawImage(q.c, px, py + MARGE); });
    const r = new XMLHttpRequest(), n = ++this.planche; r.open('POST', `/planche`, false); r.send(JSON.stringify({ n, png: c.toDataURL('image/png').split(',')[1], images: im.map(q => ({ n: q.n, t: q.t })), depuis: this.finPlanche, sons: this.sons.filter(s => s.t <= fin), continus: [...this.boucles.values()] }));
    this.finPlanche = fin; this.sons = this.sons.filter(s => s.t > this.finPlanche);
  }
  /** Trop d'images pour un rappel : on ôte une à une celle qui ressemble le plus à ses voisines, ou qui les suit de trop près. */
  private trier() {
    const im = this.images, ecart = (a: Float32Array, b: Float32Array) => { let s = 0; for (let i = 0; i < a.length; i++) s += Math.min(40, Math.abs(a[i]! - b[i]!)); return s / a.length; };
    while (im.length > this.max * 6) { let pire = 1, note = Infinity; if (!im[0]!.vaut) { im.shift(); continue; } if (!im[im.length - 1]!.vaut) { im.pop(); continue; } for (let i = 1; i < im.length - 1; i++) { const q = im[i]!, p = im[i - 1]!, s = im[i + 1]!, k = Math.min(ecart(p.v, q.v), ecart(q.v, s.v)) * Math.sqrt(Math.min(40, s.t - p.t)) * q.vaut; if (k < note) { note = k; pire = i; } } im.splice(pire, 1); }
    im.forEach((q, i) => { q.n = i + 1; }); this.n = im.length;
  }
  /** Fin de la prise. */
  finir() { if (this.noir) { this.images.pop(); this.n--; } if (this.max) this.trier(); for (let i = 0; i < this.images.length; i += 6) this.ranger(this.images.slice(i, i + 6)); this.images = []; return { planches: this.planche, images: this.n, duree: Math.round(this.t) }; }
}

/** Un lieu joué depuis son propre départ, avec ce qu'on y apporte d'ordinaire. */
async function lieu(id: string, o: Reglage) {
  const g: Jeu = (window as Jeu).__game, fiche = LIEUX[id]!, rang = STARTS.filter(e => ORDRE.indexOf(e.level) <= ORDRE.indexOf(id)).length - 1, avec = BALADES[id] ?? {}; const w = g.world, input = g.input, r = g.robot, host = r.host, step0 = host.step.bind(host);
  await g.load(id, 'start', { bag: avec.sac ?? fiche.bag, flags: { ...avec.flags }, journal: livreDe(rang) });
  const notes: string[] = [], croit = () => [...w.beliefs.solids.values()].filter((s: Jeu) => s.on).length;
  const signe = () => `${Object.entries(w.flags).join()}|${w.checkpointId}|${w.player.bag.join()}|${w.lantern.carried}${w.lantern.lit}|${w.lamps.map((l: Jeu) => `${l.carried}${l.notch}`).join()}|${w.objects.length}|${[...w.puppets.keys()].join()}|${croit()}|${w.watchers.map((v: Jeu) => v.state).join()}|${w.braziers.map((b: Jeu) => b.lit).join()}`;
  const op = new Operateur(g, o.lache / (avec.serre ?? 1), () => w.player.pos, () => w.player.frozen || w.inEcho || w.inSnuff, signe, o.planches);
  let duLieu = 0, morts = 0; const m0 = w.reprise.salle?.morts ?? 0; let vus = m0; const fini = () => g.ui.screen === 'end', change = () => w.level.id !== id || g.phase !== 'play' || fini();
  host.step = () => { if (change()) throw FIN; step0(); op.pas(); if (++duLieu > 60 * 60 * 25) throw new Error('vingt-cinq minutes dans le même lieu'); const m = w.reprise.salle?.morts ?? 0; if (m > vus) { morts += m - vus; vus = m; throw new Error('mort'); } vus = m; };
  const libre = () => { for (let i = 0; i < 90 * 60 && (w.player.frozen || w.inEcho || w.inSnuff); i++) host.step(); };
  let occupe = false; const joue = (l: readonly Pas[]) => { occupe = true; try { for (const [quoi, a = 0, b = 0] of l) {
    if (quoi === 'va') r.walkTo(a, b, { near: 4, seconds: 14 }); else if (quoi === 'attend') r.wait(a); else if (quoi === 'leve') { r.press('raise', true); r.wait(a || 1.6); r.press('raise', false); r.wait(.3); }
    else if (quoi === 'sonne') { const e = w.level.echoes.length; r.ring(); r.wait(1); const ici = w.echoId; libre(); r.wait(.8); notes.push(`sonné en ${Math.round(w.player.pos.x)},${Math.round(w.player.pos.y)} : ${ici ?? `rien (${e} dans le lieu)`}`); }
    else if (quoi === 'ramasse') { for (let k = 0; k < 6; k++) { const q = w.objects.find((v: Jeu) => w.pickable(v)); if (!q || !w.player.bag.includes(null)) break; if (!r.pick(q.uid)) r.walkTo(q.pos.x + (k % 2 ? 34 : -34), q.pos.y + 26, { near: 4, seconds: 5 }); } r.stow(); }
    else r.takeLantern(); libre();
  } } finally { occupe = false; } };
  const p = partie(w, r, input, () => op.t), suite: Tour = avec; let raison = '', bloque: string | null = null; const deja = new Set<string>();
  // ce qu'un joueur prend le temps de regarder à chaque étape, que la solution sauterait
  const etape = () => { if (occupe) return; const k = suite.etape?.(w); if (k && !deja.has(k)) { deja.add(k); const l = suite.arrets?.[k] ?? suite.arrets?.['*']; if (l) joue(l); } };
  const essaie = (f: () => void) => { try { f(); return true; } catch (e) { if (e !== FIN) { raison = e instanceof Error ? `${e.message}` : String(e); notes.push(`incident à ${op.t.toFixed(0)} s : ${raison}`); } try { relacher(input); if (e !== FIN) r.wait(3); } catch { /* la salle change */ } return false; } };
  // la main du robot est trop vive pour l'oeil : après chaque prise et chaque pose, le temps de voir ce qui a changé
  const reel = { use: r.use, pick: r.pick, place: r.place, putLantern: r.putLantern, takeLantern: r.takeLantern }, pause = avec.pause ?? .6; for (const [k, f] of Object.entries(reel)) r[k] = (...a: unknown[]) => { etape(); const av = signe(), q = (f as (...a: unknown[]) => unknown).apply(r, a); if (k !== 'use' && signe() !== av) r.wait(pause); return q; };
  essaie(() => { libre(); r.wait(1.5); });
  if (o.ecart) { for (const l of avec.ecart ?? []) essaie(() => { joue(l); }); }
  else {
    if (o.flane) essaie(() => { joue(avec.balade ?? []); });
    let point = '', essais = 0;
    while (!change()) {
      if (w.checkpointId !== point) { point = w.checkpointId; essais = 0; } if (essais++ >= 4) { bloque = `${id}, point « ${point} » (${raison || 'la solution va au bout sans que le lieu finisse'})`; break; }
      essaie(() => { libre(); etape(); const suivi = () => { libre(); etape(); }; const f = DOUCE[id]; if (f) f(p); else SOLUTION[id]!(r, w, input, suivi, o.voie); relacher(input); libre(); r.wait(20); });
    }
  }
  host.step = step0; Object.assign(r, reel); const fin = op.finir(); return { ...fin, morts, bloque, notes, note: avec.note, souvenirs: Object.keys(w.flags).filter(k => k.startsWith('echo_')) };
}
const ORDRE = ['puits', 'lavoir', 'seuil', 'dehors', 'toits', 'cour', 'arche', 'dortoir', 'fonderie', 'lampes', 'coulisses', 'salle', 'dessous', 'grenier', 'atelier', 'porte', 'route', 'attelage', 'fenetre', 'murs', 'foyer', 'fond', 'frise', 'rond'];

/** Le passage qui mène au chapitre n (0 : la toute première scène), ouvert comme le jeu l'ouvre à la fin du chapitre d'avant ; on sonne quand il attend. */
async function passage(n: number, o: Reglage) {
  const g: Jeu = (window as Jeu).__game, avant = ORDRE[ORDRE.indexOf(STARTS[n]!.level) - 1] ?? 'puits'; await g.load(avant, 'start', { journal: livreDe(Math.max(0, n - 1)) }); const w = g.world;
  let debut = true; const op = new Operateur(g, Math.min(o.lache, 1.5), () => ({ x: 240, y: 135 }), () => true, () => '', o.planches); if (n) w.deps.onEnd(STARTS[n], undefined); else g.ui.endCard({ episode: 0, next: true, couvert: true });
  const e = () => g.ui.entracte ?? g.ui.passage; let tenu = 0, sonne = false;
  for (let i = 0; i < 60 * 150; i++) {
    if (g.phase !== 'play' || g.ui.screen !== 'end') { if (!debut) break; }
    debut = false; g.step(1); op.pas(); if (e()?.attend || sonne) tenu++; if (tenu === 60 * 6) { g.tap('bell'); sonne = true; }
    if (tenu > 60 * 6 + 128) break; // l'onde a passé, il fait presque noir : la suite est au chapitre
  }
  return { ...op.finir(), morts: 0, bloque: tenu ? null : 'le passage n’a pas attendu la cloche', notes: [], souvenirs: [] };
}
(window as Jeu).__film = { lieu, passage };
