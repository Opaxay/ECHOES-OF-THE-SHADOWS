/**
 * LE GUETTEUR D'ALLURES : regarde chaque pas de temps d'un lieu et signale tout ce qui ne bouge pas comme un corps.
 *   npx tsx tools/allures.ts clips [personnage…]                chaque geste, seul : pied posé qui dérive, pied sous le sol, saut dans la boucle
 *   npx tsx tools/allures.ts lavoir [tout|souvenirs|parcours]   le lieu joué en entier (parcours de tools/singe.ts) et chaque souvenir ; TEMOIN=nom : suit ce personnage pas à pas
 * Règles : glisse, allure (vitesse et pas ne vont pas ensemble), recule, saute (position), coupe (silhouette), surgit, s'efface, tremble, flotte, enfonce, carton (demi-tour par la tranche).
 * Une ligne par défaut : combien de fois, le pire, et la première fois (seconde depuis le début de la scène, place).
 */
import { MODELS } from '../src/art/models/index';
import { VIEW_H, VIEW_W, type DrawSprite, type Puppet, type PuppetKind, type SaveData } from '../src/core/types';
import { createInput } from '../src/input/input';
import type { EchoScene } from '../src/levels/api';
import { articulations, PUPPET_ANIMS, suit, tranche, updatePuppet, visibles } from '../src/puppets/index';
import { createWorld, type GameWorld } from '../src/world/index';
import { quietAudio } from '../src/world/quiet';
import { Robot } from '../src/world/robot';
import { bodies } from '../tests/world.kit';
import frise from '../src/levels/frise';
import { LIEUX as CONNUS, SOLUTION as SOLUTIONS } from './singe';

const DT = 1 / 60;
export const LIEUX: typeof CONNUS = { ...CONNUS, frise: { make: frise, bag: [] } }; // `rond` lit la liste des lieux de Vite : il ne se joue pas en Node seul
/** Les lieux que le singe finit sans aide. */
const SOLUTION: typeof SOLUTIONS = {
  ...SOLUTIONS,
  dehors: (r, w) => { r.until(() => !w.player.frozen, 14); r.walkTo(700, 236, { near: 6, seconds: 60 }); r.walkTo(990, 234, { near: 6, seconds: 60 }); r.wait(20); },
  frise: (r, w, input) => { r.until(() => { const q = w.puppets.get('nous'); input.injectMove({ x: q?.screenId === 'bas' && q.x < 700 ? -1 : 1, y: 0 }); return false; }, 120); },
};
export type Regle = 'glisse' | 'allure' | 'recule' | 'saute' | 'coupe' | 'surgit' | 'efface' | 'tremble' | 'flotte' | 'enfonce' | 'carton';
export interface Defaut { scene: string; qui: string; regle: Regle; geste: string; n: number; pire: number; unite: string; t: number; x: number; y: number; fin: number }
/** les pieds d'un corps, dans la liste de ses articulations, et la hauteur sous laquelle ils portent ; null : il n'en a pas, ou il n'est pas debout dessus */
const SANS_PIEDS = new Set<PuppetKind>(['balle', 'lampe', 'cerfvolant', 'gisant', 'souffrant', 'voisin', 'souffleuse', 'derniere', 'acteur', 'marcheur', 'vieille']), PORTES = new Set<PuppetKind>(['balle', 'lampe', 'cerfvolant']);
const pieds = (k: PuppetKind) => (k === 'chien' ? { l: [5, 7, 9, 11], sol: 1 } : SANS_PIEDS.has(k) ? null : { l: [10, 12], sol: 2.2 });
/** Le nez se retourne d'un coup : une tête de carton. */
const NEZ = 4, SEUIL = { corps: 7, nez: 10, saut: 4, glisse: 2.2, /** d'un geste à l'autre, les pieds se rapprochent un peu : c'est permis */ fondu: 3.5, alpha: .3 };

/** Ce qu'un pied posé dérive de lui-même quand le geste est joué juste : la cheville roule sur l'orteil. */
const naturel = new Map<string, number>();
const tire = (p: Puppet, o: { x: number; z: number }[], av: { x: number; z: number }[], /** ce qu'il avance sans que son x le dise */ fond = 0) => { const f = pieds(p.kind); if (!f) return 0; let m = Infinity; for (const k of f.l) { const a = o[k], b = av[k]; if (a && b && (a.z - p.z) / p.scale < f.sol && (b.z - p.z) / p.scale < f.sol) m = Math.min(m, Math.abs(a.x - b.x + fond)); } return m === Infinity ? 0 : m; };
function derive(kind: PuppetKind, anim: string, forme: number): number {
  const cle = `${kind}.${anim}.${forme}`, su = naturel.get(cle); if (su !== undefined) return su; const a = PUPPET_ANIMS[kind][anim]; if (!a) return 0;
  const p: Puppet = { kind, anim, forme, x: 200, z: 0, screenId: '', scale: 1, facing: 1, animTime: 0, alpha: 1, eyes: 0, dread: 0 }; let av = visibles(p), s = 0, m = 0;
  for (let i = 0; i < Math.min(12, a.duree * 2) * 60; i++) { p.x += (a.vitesse ?? 0) * DT; updatePuppet(p, DT); const o = visibles(p), v = tire(p, o, av); s = v > .1 ? s + v : 0; m = Math.max(m, s); av = o; }
  naturel.set(cle, m); return m;
}

interface Suivi { p: Puppet; sol: number; x: number; z: number; alpha: number; vu: boolean; o: { x: number; z: number }[]; facing: number; anim: string; t: number; forme: number; tire: number; calme: number; vx: number; mal: number; tours: number[]; relances: number[]; changes: number[]; sens: number; bascules: number[]; tourne: number; neuf: number; leve: number; creux: number; rebours: boolean }
interface Dessin { s: DrawSprite; x: number; y: number; z: number; a: number; vu: boolean; bascules: number[]; sens: number }

export class Guet {
  t = 0; defauts = new Map<string, Defaut>(); scene = 'entrée'; private debut = 0; private gens = new Map<string, Suivi>(); private dessins = new Map<DrawSprite, Dessin>(); private choses = new Map<number, { x: number; y: number; z: number; vu: boolean; m: string; la: boolean }>();
  private heros: { la: boolean; x: number; y: number; z: number; vu: boolean; clip: string; f: string; mal: number; rec: number; clips: number[]; tours: number[]; laps: number } | null = null; private gardes = new Map<string, { x: number; y: number; vu: boolean; mal: number; rec: number; f: number; tours: number[] }>(); private oiseau: { x: number; y: number; z: number; vu: boolean; clip: string; mal: number; f: number; voile: number } | null = null; private sac = ''; private neuf = 0; private avant = true;
  constructor(private w: GameWorld) {}
  /** Un autre moment : les secondes repartent. `vide` : on vient d'arriver, rien de ce qui est là n'a surgi. */
  titre(s: string, vide = false) { this.scene = s; this.debut = this.t; if (vide) { this.gens.clear(); this.dessins.clear(); this.choses.clear(); this.gardes.clear(); this.heros = null; this.oiseau = null; this.neuf = 0; } }
  liste() { return [...this.defauts.values()]; }
  private dis(regle: Regle, qui: string, geste: string, v: number, unite: string, x: number, y: number) {
    const cle = `${this.scene}|${qui}|${regle}|${geste}`, d = this.defauts.get(cle), t = this.t - this.debut;
    if (!d) this.defauts.set(cle, { scene: this.scene, qui, regle, geste, n: 1, pire: v, unite, t, x: Math.round(x), y: Math.round(y), fin: this.t }); else { if (this.t - d.fin > .6) d.n++; d.fin = this.t; if (v > d.pire) d.pire = v; }
  }
  private noir() { const w = this.w; return Math.max(w.post.fade, w.heroFade) > .8 || w.snuffing.dark > .8 || w.casque.k > .5; }
  private cadre(x: number, y: number, m = 6) { const c = this.w.camera.pos; return x > c.x - m && x < c.x + VIEW_W + m && y > c.y - m && y < c.y + VIEW_H + m; }

  /** À appeler après chaque pas du monde. */
  pas() {
    this.t += DT; this.neuf++; const ici = this.noir(), noir = ici || this.avant; this.avant = ici; this.marionnettes(noir); this.hero(noir); this.veilleurs(noir); this.corbeau(noir); this.objets(noir); this.petits(noir); // une image qui revient du noir ne fait rien surgir
  }

  private marionnettes(noir: boolean) {
    const w = this.w, onde = w.post.echoWave;
    for (const [id, p] of w.puppets) {
      const e = w.room.screens.find(q => q.id === p.screenId), y = p.floor ? p.floor.y : (e?.y ?? -9999) - p.z, nom = id.replace(/^echo_/, '');
      const revele = !p.echo || w.ambience.echo > .35 || (onde > 0 && onde * 590 > Math.hypot(p.x - w.player.pos.x, y - w.player.pos.y) + 20), vu = !noir && p.alpha > .1 && revele && (p.floor !== undefined || (!!e && p.x > e.x0 && p.x < e.x1)) && this.cadre(p.x, y - 20);
      articulations(p); const o = visibles(p); let m = this.gens.get(id);
      if (!m) { if (vu && this.neuf > 6 && p.alpha > SEUIL.alpha) this.dis('surgit', nom, p.anim, p.alpha, 'd\'un coup', p.x, y); this.gens.set(id, (m = { p, sol: p.floor?.y ?? 0, x: p.x, z: p.z, alpha: p.alpha, vu, o, facing: p.facing, anim: p.anim, t: p.animTime, forme: p.forme ?? 0, tire: 0, calme: 0, vx: 0, mal: 0, tours: [], relances: [], changes: [], sens: 0, bascules: [], tourne: 9, neuf: 0, leve: 0, creux: 0, rebours: false })); continue; }
      const a = PUPPET_ANIMS[p.kind][p.anim], dx = p.x - m.x, dz = p.z - m.z, qui = `${nom} (${p.kind}${p.forme ? ' ' + p.forme : ''})`, deux = vu && m.vu, r = <T extends number>(l: T[], s: number) => { while (l.length && this.t - l[0]! > s) l.shift(); return l.length; }, geste = p.anim === m.anim ? p.anim : `${m.anim} > ${p.anim}`;
      m.neuf++; m.tourne += DT; if (p.facing !== m.facing) { m.tourne = 0; m.tours.push(this.t); } if (p.anim !== m.anim) m.changes.push(this.t); else if (p.animTime < m.t - .02) { if (p.allure !== 0 || !m.rebours) m.relances.push(this.t); m.rebours = true; } else if (p.animTime > m.t) m.rebours = false; // parcouru à la main (allure 0), un geste peut se rejouer à l'envers : seul le demi-tour compte
      if (process.env.TEMOIN === nom) console.log(`${this.scene} ${(this.t - this.debut).toFixed(2)} ${p.anim}@${p.animTime.toFixed(2)} x${p.x.toFixed(1)} z${p.z.toFixed(1)} v${(dx / DT).toFixed(0)} f${p.facing} a${p.alpha.toFixed(2)} al${(p.allure ?? 1).toFixed(2)}`);
      if (deux) {
        const loin = Math.hypot(dx, dz), ec = Math.max(.5, p.scale);
        if (loin > SEUIL.saut * ec) this.dis('saute', qui, geste, loin, 'px', p.x, y);
        else if (o.length === m.o.length) { let c = 0, n = 0, j = 0; o.forEach((q, k) => { const d = Math.hypot(q.x - m!.o[k]!.x - dx, q.z - m!.o[k]!.z - dz) / ec; if (k === NEZ && p.kind !== 'chien') n = Math.max(n, d); else if (d > c) { c = d; j = k; } }); if (c > SEUIL.corps || n > SEUIL.nez) this.dis('coupe', qui, geste, Math.max(c, n), `px (point ${c > SEUIL.corps ? j : NEZ})`, p.x, y); }
        const da = p.alpha - m.alpha; if (da > SEUIL.alpha) this.dis('surgit', qui, p.anim, da, 'd\'un coup', p.x, y); else if (da < -SEUIL.alpha) this.dis('efface', qui, p.anim, -da, 'd\'un coup', p.x, y);
        // ce qu'on porte suit la main qui le porte
        if (!PORTES.has(p.kind)) {
          const l = tranche(p); if (l < .9) this.dis('carton', qui, geste, 100 - l * 100, '% de large en moins', p.x, y);
          const fond = p.floor && m.p === p ? p.floor.y - m.sol : 0, va = Math.abs(fond) > Math.abs(dx) ? Math.hypot(dx, fond) * p.facing : dx; // une ombre couchée au sol marche aussi vers le fond
          m.vx += (va / DT - m.vx) * .18; const v = m.vx, rythme = p.anim === m.anim && p.animTime > m.t ? (p.animTime - m.t) / DT : p.allure ?? 1, cadence = (a?.vitesse ?? 0) * p.scale * rythme * p.facing, // certains lieux pressent le pas en avançant le geste eux-mêmes
             seul = !suit(p), ecart = Math.abs(v - cadence);
          // le pied posé, pour de vrai
          const f = tire(p, o, m.o, va - dx); if (m.tourne > .35 && f > .1) { m.tire += f; m.calme = 0; } else if (++m.calme > 3) m.tire = 0;
          const pied = m.tire / ec - derive(p.kind, p.anim, p.forme ?? 0) * 1.25 - (m.changes.length && this.t - m.changes[m.changes.length - 1]! < .5 ? SEUIL.fondu : 0); if (pied > SEUIL.glisse) this.dis('glisse', qui, p.anim, pied, 'px', p.x, y);
          if (a && !a.avance && seul && m.tourne > .35) {
            const mauvais = cadence === 0 ? Math.abs(v) > 6 * ec : ecart > Math.max(5 * ec, Math.abs(cadence) * .2); m.mal = mauvais ? m.mal + DT : 0;
            if (m.mal > .3) { if (cadence === 0) { if (!pieds(p.kind) || pied > SEUIL.glisse) this.dis('glisse', qui, p.anim, Math.abs(v), 'px/s sur place', p.x, y); } else if (v * cadence < 0 && Math.abs(v) > 5) this.dis('recule', qui, p.anim, Math.abs(v), 'px/s', p.x, y); else this.dis('allure', qui, p.anim, ecart / Math.abs(cadence) * 100, `% (va à ${v.toFixed(0)}, marche à ${cadence.toFixed(0)})`, p.x, y); }
          }
          const s = Math.abs(dx) > .12 ? Math.sign(dx) : 0; if (s && s === -m.sens) m.bascules.push(this.t); if (s) m.sens = s;
          if (r(m.tours, 1.2) >= 3) this.dis('tremble', qui, p.anim, m.tours.length, 'demi-tours en 1,2 s', p.x, y); if (r(m.bascules, 1) >= 5) this.dis('tremble', qui, p.anim, m.bascules.length, 'va-et-vient en 1 s', p.x, y); if (r(m.relances, 1.5) >= 4) this.dis('tremble', qui, p.anim, m.relances.length, 'relances en 1,5 s', p.x, y); if (r(m.changes, 1) >= 5) this.dis('tremble', qui, geste, m.changes.length, 'gestes en 1 s', p.x, y);
          const q = pieds(p.kind); if (q && a?.vitesse && p.z === 0 && m.neuf > 20) { const bas = Math.min(...q.l.map(k => o[k]!.z)) / ec; m.leve = bas > q.sol + 2 ? m.leve + DT : 0; if (m.leve > .5) this.dis('flotte', qui, p.anim, bas, 'px au-dessus du sol', p.x, y); m.creux = bas < -2.5 ? m.creux + DT : 0; if (m.creux > .3) this.dis('enfonce', qui, p.anim, -bas, 'px sous le sol', p.x, y); }
        }
      } else { m.tire = m.mal = m.vx = 0; }
      Object.assign(m, { p, sol: p.floor?.y ?? 0, x: p.x, z: p.z, alpha: p.alpha, vu, o, facing: p.facing, anim: p.anim, t: p.animTime, forme: p.forme ?? 0 });
    }
    for (const [id, m] of this.gens) if (!w.puppets.has(id)) { if (m.vu && !noir && m.alpha > SEUIL.alpha) this.dis('efface', id.replace(/^echo_/, ''), m.anim, m.alpha, 'd\'un coup', m.x, m.z); this.gens.delete(id); }
  }

  private hero(noir: boolean) {
    const w = this.w, p = w.player, h = w.hero, vu = p.visible && !noir && this.cadre(p.pos.x, p.pos.y - p.z), m = this.heros, r = (l: number[], s: number) => { while (l.length && this.t - l[0]! > s) l.shift(); return l.length; };
    if (process.env.TEMOIN === 'heros') console.log(`${this.scene} ${(this.t - this.debut).toFixed(2)} ${h.clip}:${h.frame} ${p.pos.x.toFixed(1)},${p.pos.y.toFixed(1)},${p.z.toFixed(1)} ${p.facing} ${p.frozen ? 'gelé' : ''} jambes ${h.legs.length}`);
    if (!m) { this.heros = { la: p.visible, x: p.pos.x, y: p.pos.y, z: p.z, vu, clip: h.clip, f: p.facing, mal: 0, rec: 0, clips: [], tours: [], laps: w.laps }; return; }
    const dx = p.pos.x - m.x, dy = p.pos.y - m.y, d = Math.hypot(dx, dy), v = d / DT, saute = w.laps !== m.laps;
    if (h.clip !== m.clip) m.clips.push(this.t); if (p.facing !== m.f) m.tours.push(this.t);
    if (vu && m.vu && !saute) {
      if (Math.hypot(d, h.mode === 'walk' ? p.z - m.z : 0) > 5) this.dis('saute', 'héros', h.clip, d, 'px', p.pos.x, p.pos.y);
      else if (h.mode === 'walk') {
        m.mal = v > 10 && !h.legs.length && !h.clip.startsWith('snuffed') /* le coup l'a repoussé */ ? m.mal + DT : 0; if (m.mal > .15) this.dis('glisse', 'héros', h.clip, v, 'px/s sans jambes', p.pos.x, p.pos.y);
        const f = { n: [0, -1], s: [0, 1], e: [1, 0], w: [-1, 0] }[p.facing] as [number, number]; m.rec = v > 15 && h.legs.length && (f[0] * dx + f[1] * dy) / d < -.35 ? m.rec + DT : 0; if (m.rec > .15) this.dis('recule', 'héros', h.clip, v, 'px/s', p.pos.x, p.pos.y);
      }
      if (p.frozen && r(m.clips, 1) >= 7) this.dis('tremble', 'héros', h.clip, m.clips.length, 'gestes en 1 s', p.pos.x, p.pos.y); if (r(m.tours, 1) >= 5) this.dis('tremble', 'héros', h.clip, m.tours.length, 'demi-tours en 1 s', p.pos.x, p.pos.y);
    } else if (!saute && this.neuf > 6 && p.visible !== m.la && !noir && this.cadre(p.pos.x, p.pos.y - p.z) && h.mode !== 'plunge') this.dis(vu ? 'surgit' : 'efface', 'héros', h.clip, 1, 'd\'un coup', p.pos.x, p.pos.y);
    Object.assign(m, { la: p.visible, x: p.pos.x, y: p.pos.y, z: p.z, vu, clip: h.clip, f: p.facing, laps: w.laps });
  }

  private veilleurs(noir: boolean) {
    const w = this.w, la = new Set<string>();
    for (const v of w.watchers) {
      la.add(v.id); const vu = !noir && this.cadre(v.pos.x, v.pos.y - 24, 10), m = this.gardes.get(v.id), l = w.watcherAI.look(v), qui = `veilleur ${v.id}`; if (!m) { if (vu && this.neuf > 6) this.dis('surgit', qui, v.anim, 1, 'd\'un coup', v.pos.x, v.pos.y); this.gardes.set(v.id, { x: v.pos.x, y: v.pos.y, vu, mal: 0, rec: 0, f: v.facing, tours: [] }); continue; }
      const dx = v.pos.x - m.x, dy = v.pos.y - m.y, d = Math.hypot(dx, dy), marche = l.cycle !== null || /^(go|part|fond)/.test(l.clip);
      if (process.env.TEMOIN === v.id) console.log(`${this.scene} ${(this.t - this.debut).toFixed(2)} ${v.state} ${v.anim} ${l.clip} ${v.pos.x.toFixed(1)},${v.pos.y.toFixed(1)} v${(d / DT).toFixed(0)} cap${l.cap.toFixed(2)} ${l.legs.map(q => Math.hypot(q.at.x - v.pos.x, q.at.y - v.pos.y).toFixed(0)).join('/')}`);
      if (v.facing !== m.f) m.tours.push(this.t); while (m.tours.length && this.t - m.tours[0]! > 1.5) m.tours.shift();
      if (vu && m.vu) {
        if (d > 5) this.dis('saute', qui, `${v.state}, ${l.clip}`, d, 'px', v.pos.x, v.pos.y); else {
          m.mal = d / DT > 9 && !marche ? m.mal + DT : 0; if (m.mal > .15) this.dis('glisse', qui, `${v.state}, ${l.clip}`, d / DT, 'px/s sans marcher', v.pos.x, v.pos.y);
          m.rec = d / DT > 10 && marche && (Math.cos(l.cap) * dx + Math.sin(l.cap) * dy) / d < -.3 ? m.rec + DT : 0; if (m.rec > .3) this.dis('recule', qui, `${v.state}, ${l.clip}`, d / DT, 'px/s', v.pos.x, v.pos.y);
          const jambe = Math.max(0, ...l.legs.map(q => Math.hypot(q.at.x - v.pos.x, (q.at.y - v.pos.y) * 1.3))); if (jambe > 34) this.dis('coupe', qui, `${v.state}, ${l.clip}`, jambe, 'px entre un pied et le corps', v.pos.x, v.pos.y);
        } if (m.tours.length >= 3) this.dis('tremble', qui, `${v.state}, ${l.clip}`, m.tours.length, 'demi-tours en 1,5 s', v.pos.x, v.pos.y);
      }
      Object.assign(m, { x: v.pos.x, y: v.pos.y, vu, f: v.facing });
    }
    for (const [id, m] of this.gardes) if (!la.has(id)) { if (m.vu && !noir) this.dis('efface', `veilleur ${id}`, '', 1, 'd\'un coup', m.x, m.y); this.gardes.delete(id); }
  }

  private corbeau(noir: boolean) {
    const k = this.w.crowBird, m = this.oiseau, vu = k.alive && !noir && this.cadre(k.x, k.y - k.z, 0); if (process.env.TEMOIN === 'corbeau' && k.alive) console.log(`${this.scene} ${(this.t - this.debut).toFixed(2)} ${k.state} ${k.clip} ${k.x.toFixed(1)},${k.y.toFixed(1)},${k.z.toFixed(1)} ${k.facing} ${k.carrying ?? ''}`);
    if (m) {
      const d = Math.hypot(k.x - m.x, k.y - m.y, k.z - m.z), sol = /idle|look|stare|drop/.test(k.clip);
      if (vu && m.vu) { if (d > 9) this.dis('saute', 'corbeau', k.clip, d, 'px', k.x, k.y); m.mal = (sol && d / DT > 6) || (k.clip === 'fly' && d / DT < 25) ? m.mal + DT : 0; if (m.mal > .2) this.dis('glisse', 'corbeau', k.clip, d / DT, sol ? 'px/s, posé' : 'px/s, il bat des ailes sur place', k.x, k.y); if (k.facing !== m.f && k.state !== 'sit' && k.clip === m.clip) this.dis('recule', 'corbeau', k.clip, 1, 'demi-tour en vol', k.x, k.y); }
      else if (vu !== m.vu && (vu ? k.voile : m.voile) > .5 && !noir && this.neuf > 6 && this.cadre(k.x, k.y - k.z, -14)) this.dis(vu ? 'surgit' : 'efface', 'corbeau', k.clip, 1, 'd\'un coup', k.x, k.y);
    }
    this.oiseau = { x: k.x, y: k.y, z: k.z, vu, clip: k.clip, mal: m?.mal ?? 0, f: k.facing, voile: k.voile };
  }

  private objets(noir: boolean) {
    const w = this.w, sac = JSON.stringify([w.player.bag, w.hand.item, w.hand.flights.length, w.hand.holding?.pose]), main = sac !== this.sac || !!w.hand.holding; this.sac = sac; const la = new Set<number>();
    for (const o of w.objects) {
      // ce que le corbeau vient de lâcher est peint par lui tant qu'il tombe : l'objet prend sa place à la fin, il ne surgit pas
      const lache = w.crowBird.chute?.o === o, la0 = o.visible || lache; la.add(o.uid); const vu = !noir && la0 && this.cadre(o.pos.x, o.pos.y - o.pos.z, -4), m = this.choses.get(o.uid);
      // le même objet, remis à la même place par le lieu, ne surgit pas
      const meme = m ? undefined : [...this.choses].find(([uid, q]) => q.m === o.model && !w.object(uid) && Math.hypot(q.x - o.pos.x, q.y - o.pos.y) < 4); if (meme) this.choses.delete(meme[0]);
      if (!m) { if (vu && !meme && this.neuf > 6 && !main && !lache && !w.lifts.has(o.uid)) this.dis('surgit', `objet ${o.model}`, '', 1, 'd\'un coup', o.pos.x, o.pos.y); }
      else if (vu && m.vu) { const d = Math.hypot(o.pos.x - m.x, o.pos.y - m.y, o.pos.z - m.z); if (d > 6 && !main) this.dis('saute', `objet ${o.model}`, '', d, 'px', o.pos.x, o.pos.y); }
      else if (la0 !== m.la && !noir && this.cadre(o.pos.x, o.pos.y - o.pos.z, -12) && this.neuf > 6 && !main) this.dis(vu ? 'surgit' : 'efface', `objet ${o.model}`, '', 1, 'd\'un coup', o.pos.x, o.pos.y);
      this.choses.set(o.uid, { ...o.pos, vu, m: o.model, la: la0 });
    }
    for (const [uid, m] of this.choses) if (!la.has(uid)) { if (m.vu && !noir && !main) this.dis('efface', `objet ${m.m}`, '', 1, 'd\'un coup', m.x, m.y); this.choses.delete(uid); }
  }

  /** Les petits dessins d'un lieu. Un dessin refait à chaque pas est le même s'il est au même endroit. */
  private petits(noir: boolean) {
    const w = this.w, la = new Set(w.extraSprites), perdus = [...this.dessins.values()].filter(d => !la.has(d.s)), neufs: DrawSprite[] = [];
    const vu = (s: DrawSprite) => !noir && (s.alpha ?? 1) > .1 && this.cadre(s.x, s.y - (s.z ?? 0), 0), nom = (s: DrawSprite) => { const f = s.frame?.surface?.albedo; return `dessin ${f ? `${f.w}x${f.h}` : '?'}`; };
    const suivre = (d: Dessin, s: DrawSprite) => {
      const z = s.z ?? 0, a = s.alpha ?? 1, v = vu(s), dx = s.x - d.x, e = Math.hypot(dx, s.y - d.y, z - d.z);
      if (v && d.vu) { if (e > 6) this.dis('saute', nom(s), '', e, 'px', s.x, s.y); if (a - d.a > .4) this.dis('surgit', nom(s), '', a - d.a, 'd\'un coup', s.x, s.y); else if (d.a - a > .4) this.dis('efface', nom(s), '', d.a - a, 'd\'un coup', s.x, s.y); const q = Math.abs(dx) > .3 ? Math.sign(dx) : 0; if (q && q === -d.sens) d.bascules.push(this.t); if (q) d.sens = q; while (d.bascules.length && this.t - d.bascules[0]! > 1) d.bascules.shift(); if (d.bascules.length >= 6) this.dis('tremble', nom(s), '', d.bascules.length, 'va-et-vient en 1 s', s.x, s.y); }
      else if (v !== d.vu && !noir && this.neuf > 6 && this.cadre(s.x, s.y - z, -10) && Math.abs(a - d.a) > .4) this.dis(v ? 'surgit' : 'efface', nom(s), '', Math.abs(a - d.a), 'd\'un coup', s.x, s.y);
      this.dessins.delete(d.s); this.dessins.set(s, { ...d, s, x: s.x, y: s.y, z, a, vu: v });
    };
    for (const s of w.extraSprites) { const d = this.dessins.get(s); if (d) suivre(d, s); else neufs.push(s); }
    for (const s of neufs) {
      let k = -1, m = 8; perdus.forEach((d, i) => { const e = Math.hypot(d.x - s.x, d.y - s.y, d.z - (s.z ?? 0)); if (e < m) { m = e; k = i; } }); if (k >= 0) { suivre(perdus.splice(k, 1)[0]!, s); continue; }
      if (vu(s) && this.neuf > 6 && (s.alpha ?? 1) > SEUIL.alpha) this.dis('surgit', nom(s), '', s.alpha ?? 1, 'd\'un coup', s.x, s.y); this.dessins.set(s, { s, x: s.x, y: s.y, z: s.z ?? 0, a: s.alpha ?? 1, vu: vu(s), bascules: [], sens: 0 });
    }
    for (const d of perdus) { if (d.vu && !noir && d.a > .4) this.dis('efface', nom(d.s), '', d.a, 'd\'un coup', d.x, d.y); this.dessins.delete(d.s); }
  }
}

// ───────────── jouer un lieu ─────────────
export interface Partie { w: GameWorld; r: Robot; g: Guet; input: ReturnType<typeof createInput>; fini: () => boolean; libre: () => void }
export function partie(lieu: string, point = 'start', etat: Partial<SaveData> = {}): Partie {
  const ici = LIEUX[lieu]!, input = createInput(); let fini = false; const w = createWorld({ audio: quietAudio(), input, models: MODELS, chars: bodies(), neuf: () => ici.make(), onGoto: () => { fini = true; }, onEnd: () => { fini = true; } }), g = new Guet(w);
  w.enter(ici.make(), point, { bag: [...ici.bag], grace: 0, flags: {}, journal: [], playSeconds: 0, ...etat }); g.titre(`${point}, entrée`, true);
  let c = w.checkpointId, scene = ''; const r = new Robot({ world: w, input, step: () => { if (fini) return; input.update(); w.step(); const e = (w as unknown as { echoOf: { scene: EchoScene } | null }).echoOf?.scene.id ?? ''; if (e !== scene) { if (e) g.titre(`souvenir ${e}`); else g.titre(`${w.checkpointId}, après ${scene}`); scene = e; } else if (w.checkpointId !== c) { c = w.checkpointId; g.titre(c); } g.pas(); } });
  return { w, r, g, input, fini: () => fini, libre: () => { for (let i = 0; i < 90 * 60 && (w.player.frozen || w.inEcho || w.inSnuff) && !fini; i++) r.step(); } };
}
/** Du début à la sortie, comme un joueur qui sait. */
export function parcours(lieu: string): Partie {
  const p = partie(lieu); if (lieu !== 'frise') p.libre(); p.r.wait(1); const vus = new Set<string>(); for (let k = 0; k < 3 && !p.fini(); k++) { if (!vus.has(p.w.checkpointId)) { vus.add(p.w.checkpointId); k = 0; } /* trois essais par reprise */ try { SOLUTION[lieu]?.(p.r, p.w, p.input, p.libre); } catch (e) { console.log(`  (${lieu}, essai ${k + 1} : ${(e as Error).message})`); } p.libre(); } return p;
}
/** Un souvenir, du coup de cloche à la fin, dans un lieu tout neuf. */
export function souvenir(lieu: string, id: string): Partie {
  const p = partie(lieu), { w, r, g } = p, e = w.level.echoes.find(q => q.id === id)!; p.libre(); r.wait(.5); for (const v of w.watchers) { v.state = 'script'; v.pos = { x: -400, y: 320 }; } w.hero.teleport(e.at); w.camera.snap(); r.wait(.5); g.defauts.clear(); g.titre(`souvenir ${id}`, true);
  w.playEcho(e); r.until(() => !w.inEcho, 150); if (w.inEcho) console.log(`  (${lieu} : le souvenir ${id} ne finit pas)`); r.wait(2); return p;
}

const POIDS: Record<Regle, number> = { recule: 10, saute: 9, glisse: 8, surgit: 7, efface: 6, coupe: 6, tremble: 6, flotte: 5, enfonce: 5, carton: 5, allure: 3 };
export const dire = (l: Defaut[]) => l.sort((a, b) => POIDS[b.regle] - POIDS[a.regle] || b.pire - a.pire).map(d => `${d.regle.padEnd(8)} ${d.scene} | ${d.qui} | ${d.geste || '-'} | ${d.pire.toFixed(d.pire < 10 ? 1 : 0)} ${d.unite} | ${d.n} fois | à ${d.t.toFixed(1)} s en ${d.x},${d.y}`).join('\n');

/** Chaque geste, seul : ce qu'aucun lieu ne peut rattraper. */
function clips(l: PuppetKind[]) {
  for (const k of l) for (const [n, a] of Object.entries(PUPPET_ANIMS[k])) {
    const f = pieds(k), p: Puppet = { kind: k, anim: n, x: 200, z: 0, screenId: '', scale: 1, facing: 1, animTime: 0, alpha: 1, eyes: 0, dread: 0 }; let av = visibles(p), bas = 9, coupe = 0, quand = 0;
    for (let i = 0; i < a.duree * 130; i++) { p.x += (a.vitesse ?? 0) * DT; updatePuppet(p, DT); const o = visibles(p); o.forEach((q, j) => { const d = Math.hypot(q.x - av[j]!.x - (a.vitesse ?? 0) * DT, q.z - av[j]!.z); if (j !== NEZ && d > coupe) { coupe = d; quand = p.animTime; } }); if (f) bas = Math.min(bas, ...f.l.map(j => o[j]!.z - p.z)); av = o; }
    const d = f ? derive(k, n, 0) : 0; if (d > 3 || bas < -1.5 || coupe > 6.5) console.log(`${k}.${n} : ${d > 3 ? `pied posé qui dérive ${d.toFixed(1)} px  ` : ''}${bas < -1.5 ? `pied ${(-bas).toFixed(1)} px sous le sol  ` : ''}${coupe > 6.5 ? `saut ${coupe.toFixed(1)} px à ${quand.toFixed(2)} s` : ''}`);
  }
}

if (process.argv[1]?.endsWith('allures.ts')) {
  const [, , lieu = 'lavoir', quoi = 'tout', ...reste] = process.argv;
  if (lieu === 'clips') clips((process.argv.length > 3 ? [quoi, ...reste] : Object.keys(PUPPET_ANIMS)) as PuppetKind[]);
  else {
    const l: Defaut[] = []; if (quoi === 'tout' || quoi === 'parcours') { const p = parcours(lieu); console.log(`== ${lieu}, parcours : ${p.g.t.toFixed(0)} s de jeu, ${p.fini() ? 'fini' : 'PAS FINI en ' + p.w.checkpointId}`); l.push(...p.g.liste()); }
    if (quoi !== 'parcours') for (const e of LIEUX[lieu]!.make().echoes) if (quoi === 'tout' || quoi === 'souvenirs' || quoi === e.id) { const p = souvenir(lieu, e.id); console.log(`== ${lieu}, souvenir ${e.id} : ${p.g.t.toFixed(0)} s`); l.push(...p.g.liste()); }
    console.log(dire(l));
  }
}
