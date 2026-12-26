/** LA MAISON, DE NUIT. Rien n'y a bougé. Ce qu'on y a laissé la première fois y est encore, là où on l'avait laissé. */
import type { DrawSprite, Light, Puppet } from '../core/types';
import { setAnim } from '../puppets/index';
import { OBJETS } from '../world/traces';
import type { Script } from './api';
import type { Lieu } from './foyer';
import { ciel, croisee, pas } from './foyer.dessins';
import { TROU, VUES } from './foyer.room';
import { GROUPES, ImageVille } from './murs.image';
import { PLAN as MURS } from './murs.room';
import { VILLE } from './murs.ville';
import { image } from './puits.dessins';
import { PORTE_X, empreinte } from './seuil.dessins';
import { pendant } from './seuil.echos';
import { HAUTEURS, PLAN as P, SEUIL } from './seuil.room';

const S = SEUIL.spawn, MUR = P.mur, T = P.trappe, V = S.volets!, BORD = { x: (T.x0 + T.x1) / 2, y: T.y1 + 10 }, G = MURS.gradins.ville;
/** Ce que le corbeau a pris, ou qui attend plus bas : jamais ici. */
const AILLEURS = ['balle', 'cerfvolant', 'manteau', 'chaise'];
/** Le petit théâtre, son lit, la niche : on y pose la main, et la maison se souvient de quelque chose, une fois. */
const SCENE = { y: P.theatre.y1 - 5, z: P.theatre.z + 7, x0: 193, x1: 224 }, TOUCHES = { theatre: { x: 208, y: P.theatre.y1 + 6, r: 24 }, lit: { x: P.lit.x1 + 4, y: 176, r: 22 }, niche: { x: P.niche.x, y: MUR + 16, r: 22 } } as const;
/** D'où sa lampe, tenue, dessine la bonne ombre au fond de la niche. */
const JUSTE = { x: 420, y: 190 };
export type Touche = keyof typeof TOUCHES;
/** Deux figures de carton noir sur leur tige. `n` : ce qui en dépasse encore du rideau. */
const carton = (l: string[], n = 9) => image(l[0]!.length, l.length, (x, z) => { const c = l[l.length - 1 - z]![x]; return x < n && c !== '.' ? { c: c === 'b' ? [120, 74, 60] : [26, 16, 34] } : null; });
const GRAND = ['..kkk..', '..kkk..', '...kk..', '.kkkkk.', 'kkkkkk.', 'k.kkk.k', 'k.kkk.k', '..kkkk.', '..kkkk.', '..k..k.', '...b...', '...b...'], PETIT = ['.kkk.', '.kkk.', '..k..', 'kkkk.', '.kk.k', '.kk..', '.k.k.', '..b..', '..b..'], TEND = ['.kkk.', '.kkk.', '..k.k', '.kkk.', 'k.k..', '.kk..', '.k.k.', '..b..', '..b..'];

export class Dedans {
  volets = false; trappe = false;
  private mere: Puppet | null = null; private ville: ImageVille | null = null; private jour: Light | null = null; private absent: Light | null = null; private dessus: DrawSprite[] = []; private vue = 0; private signal = 9; private part = false; private traces: DrawSprite[] = [];
  constructor(private readonly l: Lieu) {}
  private get w() { return this.l.w; }
  /** `ou` : en passant la porte, ou plus tard, si l'on reprend sa partie. */
  entrer(ou: 'dedans' | 'volets' | 'trappe') {
    const w = this.w, f = w.flags, p = w.player; w.ownShadow = 1; w.camera.bounds = { ...VUES.dedans }; w.audio.place?.('foyer/maison'); this.l.prendre(true);
    // chez lui, la lumière se tient comme la première fois : le décor peint n'y fait pas d'ombre, seuls les meubles
    w.carriedSun = { ...w.carriedSun!, relief: false };
    p.pos = ou === 'dedans' ? { x: PORTE_X, y: MUR + 30 } : ou === 'volets' ? { x: V.x - 4, y: MUR + 24 } : { ...BORD }; p.vel = { x: 0, y: 0 }; p.facing = ou === 'dedans' ? 's' : 'n';
    for (const [id, z] of [['patere', 0], ['panier', 0], ['tas_niche', P.niche.z0]] as const) w.addObject(id, { ...S[id]!, z }, 0, 0, { pickable: false });
    // `reste_seuil` : ce qui traînait quand on est parti ; le dernier relevé de chaque chose est le bon
    const reste = new Map<string, readonly number[]>(), t = w.traces.data.reste_seuil ?? []; for (let i = 0; i + 5 < t.length; i += 6) reste.set(OBJETS[t[i]!] ?? '', t.slice(i + 1, i + 6));
    if (!t.length) { reste.set('pot', [S.pot!.x, S.pot!.y, HAUTEURS.pot, 5, 0]); reste.set('bois_cerf', f.seuil_bois ? [500, 190, 0, 1, 0] : [S.bois_cerf!.x, S.bois_cerf!.y, HAUTEURS.bois_cerf, 0, 0]); }
    for (const [id, [x, y, z, yaw, flip]] of reste) if (OBJETS.includes(id as never) && !AILLEURS.includes(id)) w.addObject(id as 'pot', { x: x!, y: y!, z: z! }, yaw!, flip as 0, { pickable: false });
    this.traces = pas(w.traces.data.pas_seuil); w.extraSprites.push(...this.traces);
    // la troisième place : ce que notre lampe n'éclaire pas
    w.lights.push(this.absent = { id: 'absent', pos: { x: P.place.x, y: P.place.y - 4, z: 12 }, radius: 56, color: [-1, -.86, -.62], intensity: 0, flicker: 0, castsShadow: false }, this.jour = { id: 'ville', pos: { x: 818, y: MUR + 12, z: 62 }, radius: 120, color: [1, .64, .28], intensity: 0, flicker: .06, castsShadow: false });
    w.hotspots.push({ id: 'volets', x: V.x, y: V.y - 2, r: 32, enabled: true, hint: true }, { id: 'trappe', x: BORD.x, y: BORD.y - 6, r: 30, enabled: true, hint: true }, ...(Object.keys(TOUCHES) as Touche[]).map(id => ({ id, ...TOUCHES[id], enabled: true })));
    if ((f.seuil ?? 0) < 0) this.suie(); const table = P.place.x + 17;
    this.mere = w.puppet('mere', { kind: 'mere', x: ou === 'dedans' ? PORTE_X - 38 : table, screenId: 'mur', anim: 'marche', facing: -1, alpha: ou === 'dedans' ? 0 : 1, eyes: .5, coule: ou === 'dedans' });
    if (ou === 'dedans') w.run(this.rentrer(table)); else this.asseoir(); if (ou !== 'dedans') this.rouvrir(); if (ou === 'trappe') this.trou(); this.ville = new ImageVille(w);
  }
  /** Elle ne nous regarde pas. Elle va où elle allait toujours. */
  private *rentrer(table: number): Script {
    // elle s'arrête avant l'âtre, là où le mur la montre encore : devant la suie, on ne la verrait plus
    const w = this.w, m = this.mere!, but = (w.flags.seuil ?? 0) < 0 ? [P.atre.x1 + 40, table] : [table]; yield 1.1; w.run(pendant(1, k => { m.alpha = k; })); let foulee = 0;
    for (const x of but) { setAnim(m, 'marche'); m.allure = 1.4; while (m.x > x) { m.x -= 29 / 60; if ((foulee -= 1 / 60) < 0) { foulee = .44; this.l.son('step_cloth', { x: m.x, y: MUR }, .3, 1.1); } yield 0; } m.allure = 1; if (x !== table) { setAnim(m, 'debout'); m.lookAt = { x: x - 40, z: 26 }; yield 1.6; this.l.son('mother_breath', { x: m.x, y: MUR }, .6, .85); yield 2.4; m.lookAt = undefined; } }
    this.asseoir();
  }
  private asseoir() { const m = this.mere!; m.facing = -1; setAnim(m, 'caresse'); this.regarde(P.place.x, 24); }
  /** Assise, elle lève les yeux vers ce qu'on touche ; ailleurs dans son histoire, elle a mieux à faire. */
  private regarde(x: number, z: number) { const m = this.mere!; if (m.anim === 'caresse') m.lookAt = { x, z }; }
  /** Ce qui est resté d'elle au fond du foyer, le jour où elle a fui. */
  private suie() {
    const w = this.w, q = w.puppet('suie', { kind: 'mere', x: S.mere_atre!.x - 6, z: 8, screenId: 'mur', anim: 'glisse_au_sol', facing: 1, scale: .78, alpha: 1, eyes: 0, dread: .8 }); q.animTime = 4.9; const r = typeof createImageBitmap === 'undefined' ? null : empreinte(q); w.removePuppet('suie'); if (r) w.extraSprites.push(r);
  }

  // ───── ce qu'on touche ─────
  toucher(id: Touche) { const m = { theatre: this.jouer, lit: this.border, niche: this.porter }[id]; this.w.run(m.call(this)); }
  /** Deux figures montent sur la scène. La grande s'en va. La petite tend la main vers le rideau, puis plus rien. */
  private *jouer(): Script {
    const w = this.w, p = w.player, l = this.l; l.occupe = p.frozen = true; yield* l.aller(P.theatre.x0 + 24, P.theatre.y1 + 12); p.facing = 'n'; p.anim = 'push_rotate'; yield .35; l.son('touch', p.pos, .7);
    const g: DrawSprite = { frame: carton(GRAND), x: 204, y: SCENE.y, z: SCENE.z - 12 }, e: DrawSprite = { frame: carton(PETIT), x: 213, y: SCENE.y, z: SCENE.z - 9 }; const tic = (r = 1) => l.son('item_rotate', { x: g.x, y: MUR }, .22, r); w.extraSprites.push(g, e);
    yield* pendant(.4, k => { g.z = SCENE.z - Math.round(12 * (1 - k)); e.z = SCENE.z - Math.round(9 * (1 - k)); }); tic(); p.anim = null; yield .9; e.x = 207; g.x = 212; tic(1.1); yield .5;
    for (let x = 212; x < SCENE.x1 + 4; x++) { g.x = x; g.z = SCENE.z + (x & 1); g.frame = carton(GRAND, SCENE.x1 + 4 - x); if (x % 3 === 0) tic(.9 + .02 * (x % 5)); yield .11; } g.alpha = 0; yield .5; e.frame = carton(TEND); tic(1.3); yield 1.9; e.frame = carton(PETIT); yield .7;
    yield* pendant(.6, k => { e.z = SCENE.z - Math.round(9 * k); }); w.extraSprites = w.extraSprites.filter(q => q !== g && q !== e); l.occupe = p.frozen = false;
  }
  /** La main sur la couverture : elle fredonne ; au mur, il se couche, tire la couverture, et s'endort. */
  private *border(): Script {
    const w = this.w, p = w.player, l = this.l, m = this.mere!; l.occupe = p.frozen = true; yield* l.aller(P.lit.x1 + 9, 178); p.facing = 'w'; p.anim = 'kneel'; yield .7; l.son('sheet_off', { x: 70, y: 176 }, .35, .8);
    const q = w.puppet('dormeur', { kind: 'enfant', x: 74, z: P.lit.z, screenId: 'mur', anim: 's_allonge', animTime: .7, facing: -1, alpha: 0, eyes: 0, coule: 'sol' }); l.son('mother_hum', { x: m.x, y: MUR }, .8); this.regarde(90, 24); yield* pendant(.6, k => { q.alpha = k; }); yield .6; l.son('sheet_off', { x: 70, y: 176 }, .25, .7); yield 4.4;
    yield* pendant(1.8, k => { q.alpha = 1 - k; }); w.removePuppet('dormeur'); this.regarde(P.place.x, 24); p.anim = 'rise'; yield .7; p.anim = null; l.occupe = p.frozen = false;
  }
  /** Les figures de la niche : il recule d'un pas, sa lampe à la main, et leur ombre se met en place toute seule. Elle la voit aussi. */
  private *porter(): Script {
    const w = this.w, p = w.player, l = this.l, m = this.mere!; l.occupe = p.frozen = true; yield* l.aller(JUSTE.x, JUSTE.y); p.facing = 'n'; yield .8;
    this.regarde(P.niche.x, P.niche.z0 + 18); l.son('mother_breath', { x: m.x, y: MUR }, .45, .85); yield 1.1; l.son('child_laugh', { x: P.niche.x, y: MUR }, .22, .94); yield 2; this.regarde(P.place.x, 24); yield .4; l.occupe = p.frozen = false;
  }

  // ───── les volets ─────
  private rouvrir() { this.volets = true; this.l.piece('volets', 1); this.w.hotspots.find(h => h.id === 'volets')!.enabled = false; }
  *ouvrir(courant = false): Script {
    const w = this.w, p = w.player, l = this.l; if (this.volets) return; l.occupe = p.frozen = true;
    if (!courant) { yield* l.aller(V.x - 4, MUR + 17); p.facing = 'n'; p.anim = 'push_rotate'; yield .2; }
    // d'abord la barre qui cède, puis les deux battants qui partent ; ils rebondissent contre le mur
    l.son('shutter_open', V, courant ? 1 : .9, courant ? .9 : 1); yield* pendant(.16, k => l.piece('volets', .1 * k)); yield* pendant(courant ? .3 : .46, k => l.piece('volets', .1 + .9 * k * k)); this.rouvrir(); w.burst('dust', { x: V.x, y: MUR + 3, z: 66 }, 6); yield* pendant(.24, k => l.piece('volets', 1 - .09 * Math.sin(k * Math.PI))); yield .1; p.anim = null; if (courant) p.facing = 'e'; yield courant ? 1.2 : 1.7;
    yield* this.regarder(); if (!this.trappe) w.checkpoint('volets'); l.occupe = p.frozen = false;
  }
  /** Vu de tout en bas : la seule qui restait noire. Toute la ville attendait ça ; et personne ne souffle. */
  private *regarder(): Script {
    const w = this.w, v = this.ville!, l = this.l, part = (w.flags.rue ?? 0) < 0 ? .72 : 1; w.audio.hush?.({ depth: 1, fade: 1.2, keep: ['corps', 'heart', 'shutter_open'] }); yield* w.fade(1, .8); const avant = { ...w.camera.bounds }; w.camera.focus = null;
    for (let i = 0; i < GROUPES; i++) v.heure[i] = i < 11 || (i * 61 % 100) / 100 < part ? -9 : Infinity; Object.assign(v.etat, { grille: 0, air: part }); this.vue = 1; w.camera.bounds = { x: G.x, y: G.y + VILLE.h - 270, w: 480, h: 270 }; w.camera.focus = { x: G.x + 240, y: G.y + VILLE.h - 135 }; w.camera.snap(); yield .5; yield* w.fade(0, 1.4);
    yield 1.8; const [, volets, lueur] = this.dessus; if (volets) volets.alpha = 1; w.audio.sfx('shutter_open', { gain: .22, rate: 1.05 }); yield .35; l.coeur = 0; yield* pendant(1.1, k => { if (lueur) lueur.alpha = k; }); yield 6.5; yield* w.fade(1, 1.1); this.vue = 0; v.montrer(false); w.extraSprites = w.extraSprites.filter(s => !this.dessus.includes(s)); this.dessus = []; w.camera.bounds = avant; w.camera.focus = { x: P.place.x, y: 176 }; w.camera.snap(); l.coeur = 1; yield .3; yield* w.fade(0, 1.3); yield 2.6; w.camera.focus = null; w.audio.hush?.(null, 3);
  }

  // ───── la trappe ─────
  private trou() { this.trappe = true; this.l.piece('trappe', 1); if (!this.w.room.solids.includes(TROU)) this.w.room.solids.push(TROU); }
  *lever(): Script {
    const w = this.w, p = w.player, l = this.l; l.occupe = p.frozen = true; yield* l.aller(BORD.x, BORD.y - 3); p.facing = 'n'; p.anim = 'pick'; p.animSpeed = .55; yield .62; l.son('gate', BORD, .5, .8);
    // sa main sous le bord : elle colle, puis elle vient avec lui ; il la pousse, et passé la verticale elle tombe toute seule de l'autre côté
    yield* pendant(.4, k => l.piece('trappe', .19 * k * k)); p.animSpeed = 1; p.anim = 'push_rotate'; yield* pendant(.42, k => l.piece('trappe', .19 + .37 * k)); yield* pendant(.4, k => l.piece('trappe', .56 + .44 * k * k * k));
    this.trou(); l.son('beam', BORD, .9, .8); w.burst('dust', { x: BORD.x, y: T.y0 - 18, z: 2 }, 12); w.camera.shake(1, .2); yield .25; p.anim = null; yield .6;
    if (!this.volets) yield* this.ouvrir(true); l.occupe = p.frozen = true; w.checkpoint('trappe');
    // il attendait qu'on ouvre : il descend le premier ; on s'écarte, pour voir où
    w.camera.focus = { x: 290, y: 190 }; yield* l.aller(BORD.x - 38, BORD.y - 3, 40); p.facing = 'e'; yield .7; w.crow({ x: BORD.x, y: (T.y0 + T.y1) / 2 }, { z: 0, vanish: true }); yield () => !w.crowAlive; l.son('crow_wings', BORD, .5, .75); yield 1; l.son('crow', BORD, .3, .8); yield .8; w.camera.focus = null; l.occupe = p.frozen = false;
  }
  /** Sans la lampe, il n'y a rien à descendre chercher. */
  private *refuser(): Script { const w = this.w, p = w.player, q = w.lantern.pos; this.l.occupe = p.frozen = true; p.facing = Math.abs(q.x - p.pos.x) > Math.abs(q.y - p.pos.y) ? (q.x > p.pos.x ? 'e' : 'w') : q.y > p.pos.y ? 's' : 'n'; w.camera.focus = { x: (q.x + p.pos.x) / 2, y: (q.y + p.pos.y) / 2 }; yield 1.6; w.camera.focus = null; this.l.occupe = p.frozen = false; }
  descendre() {
    const w = this.w, l = this.l, p = w.player; if (this.part) return; if (!w.lantern.carried) { w.run(this.refuser()); return; } this.part = true;
    w.run((function* (): Script { l.occupe = p.frozen = true; yield* l.aller(BORD.x, BORD.y - 2); p.facing = 'n'; p.anim = 'climb'; w.run(w.fade(1, 1.7)); const y = p.pos.y; for (let i = 0; i < 4; i++) { l.son('grip', BORD, .5 - i * .08, .9 - i * .05); const a = i; yield* pendant(.42, k => { p.pos.y = y - (a + k) * 2.5; }); } w.goto('fond', 'start'); })());
  }
  /** Lever deux fois à cette fenêtre : cette fois, c'est à nous qu'on répond. */
  signe(x: number, y: number) { if (this.volets && !this.l.occupe && x > 740 && y < 230) { this.signal = -.7; } }
  update(dt: number) {
    const w = this.w, p = w.player, m = w.input.move; if (this.vue) { const v = this.ville!; v.update(dt, G.x + 240, 0, .1); if (!this.dessus.length && v.image) { const c = croisee(v.image); this.dessus = [ciel(v.image, 270 - VILLE.h), c.volets, c.lueur]; } for (const s of this.dessus) if (!w.extraSprites.includes(s)) w.extraSprites.push(s); }
    const a = this.absent!, q = w.lantern.carried ? p.pos : w.lantern.pos; a.intensity = .74 * Math.max(.15, 1 - Math.hypot(q.x - a.pos.x, q.y - a.pos.y) / 420);
    this.signal += dt; const s = this.signal, creux = s > 0 && s < 1.8 ? Math.max(Math.exp(-(((s - .4) / .17) ** 2)), Math.exp(-(((s - 1.2) / .17) ** 2))) : 0; this.jour!.intensity += ((this.volets ? .75 * (1 - .8 * creux) : 0) - this.jour!.intensity) * Math.min(1, dt * 14);
    if (this.trappe && !this.l.occupe && Math.abs(p.pos.x - BORD.x) < 17 && p.pos.y > T.y1 - 2 && p.pos.y < T.y1 + 12 && m.y < -.3) this.descendre();
  }
}
