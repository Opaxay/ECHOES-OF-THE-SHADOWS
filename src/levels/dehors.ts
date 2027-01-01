/**
 * DEHORS. Le dernier plan de l'épisode : une terrasse, une ville entière qui regarde, un soleil.
 * Le joueur marche, tout se joue autour de lui. Ce qu'il a fait au seuil change qui l'accompagne (docs/SPOILERS.md, Épilogue).
 */
import type { ItemId, MusicId, Pixels, Puppet, RGB } from '../core/types';
import type { Level, Script, World } from './api';
import { PUPPET_ANIMS, setAnim } from '../puppets/index';
import { chargerGens, guetteur, ville, type Guetteur, type Ville } from './dehors.gens';
import { DEHORS, PERCHOIR, PLAN, SOLEIL_ECRAN } from './dehors.room';
import { CONTACT } from '../puppets/contacts';
import { jusqua } from './puits.echos';
import { joue, pendant } from './seuil.echos';

const S = DEHORS.spawn, PAS = 1 / 60;
/** Ce que l'oiseau rapporte : la première chose que le joueur n'a pas gardée. */
const BUTIN: ItemId[] = ['cerfvolant', 'balle', 'manteau', 'branche'];
/** Un seul battement, comme une flamme dans un courant d'air : [seconde, éclat]. */
const VACILLE = [[0, 1], [.07, .62], [.16, .86], [.27, .4], [.42, .34], [.55, .7], [.66, .52], [.95, 1.06], [1.3, 1]] as const;
/** Derrière le parapet, passé la brèche. */
const GUET = { x: 431, y: PLAN.nord - 8 };
/** Entre leurs deux corps quand ils se tiennent la main, à l'échelle 1. */
const MAIN = 13;
const borne = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));

/** Bord gauche de ce qu'on voit quand il est en x. */
const vue = (x: number) => borne(x - 240, 0, PLAN.w - 480);

/** Ses jambes vont à `v` px/s, comme lui. */
const auPas = (p: Puppet, v: number) => { p.allure = v / (Math.abs(PUPPET_ANIMS[p.kind][p.anim]!.vitesse ?? 20) * p.scale); };
const arret = (p: Puppet, anim = 'debout') => { p.allure = 1; setAnim(p, anim, { fondu: .5 }); };
/** Il se retourne sur ses pieds. */
const volte = (p: Puppet) => { p.facing = -p.facing as 1 | -1; setAnim(p, 'se_retourne'); };

export default function dehors(): Level {
  let w!: World, juste = true, vent = .4, musique = '', soleil = 1, allure = 34, vu = false, vacille = false, passe = false, corbeau = 0, clair = 0, guet: Guetteur | null = null, planche: Pixels | null = null, gens: Ville | null = null, cache = false, tenu = false;
  let ici: object | null = null;
  const souffler = (gain: number) => { w.audio.loop('vent', 'wind', { gain }); };
  const jouer = (id: MusicId, fondu: number) => { if (musique !== id) { musique = id; w.audio.music(id, fondu); } };
  /** Assis par terre, il pousse sur ses mains et se relève. */
  function* debout(e: Puppet): Script { joue(e, 'reveil_sourit', 2.3); e.allure = .8; yield 1.6; arret(e); }

  /** Il va jusque-là de lui-même, à petits pas. */
  function* marcher(x: number, y: number, v: number): Script {
    const p = w.player, x0 = p.pos.x, y0 = p.pos.y, d = Math.hypot(x - x0, y - y0); if (d < 1) return; p.facing = Math.abs(x - x0) > Math.abs(y - y0) ? (x < x0 ? 'w' : 'e') : y < y0 ? 'n' : 's';
    for (let s = 0, pas = 6; s < d;) { s = Math.min(d, s + v * PAS); p.pos.x = x0 + (x - x0) * s / d; p.pos.y = y0 + (y - y0) * s / d; if (s > pas) { pas += 12; w.audio.sfx('step_stone', { x: p.pos.x, y: p.pos.y, gain: .5 }); } yield 0; }
  }

  // ───── ceux qui partent ─────
  /** Toutes les ombres de la ville fuient le soleil. Ces deux-là marchent la tête vers lui. */
  function* ensemble(): Script {
    const at = S.adieu!, E = .7, couche = (h: number) => ({ y: at.y, dx: h * E * .1, dy: -h * E, nord: PLAN.nord + 4 }); // à leur taille vraie : allongées plus court que ça, les têtes s'écrasaient
    const m = w.puppet('mere', { kind: 'mere', x: at.x, screenId: '', anim: 'debout', facing: 1, alpha: 0, scale: E, floor: couche(56) }), e = w.puppet('enfant', { kind: 'enfant', x: at.x + MAIN * E, screenId: '', anim: 'debout', facing: 1, alpha: 0, scale: E, floor: couche(32) });
    w.run(pendant(2.2, k => { m.alpha = e.alpha = k; })); e.lookAt = { x: m.x, z: 40 }; yield 3; e.lookAt = undefined; joue(m, 'marche_main'); joue(e, 'marche_main'); const but = S.breche!.x - 9; let v = 0; // là où rien, au pied du parapet, ne se confond avec sa tête
    // ils suivent les petits pas noirs, à l'endroit cette fois ; ils n'attendent personne
    while (m.x < but) { v = Math.max(2, Math.min(17, v + 12 * PAS, 3 + (but - m.x) * 1.4)); m.x += v * PAS; e.x = m.x + MAIN * E; auPas(m, v); auPas(e, v); yield 0; }
    arret(m); arret(e); yield 1.4;
    // il se retourne. Une fois.
    volte(e); e.lookAt = { x: w.player.pos.x, z: 34 }; yield 2.6; w.audio.sfx('child_laugh', { x: e.x, y: 220, gain: .34, rate: .94 }); yield 1.5; e.lookAt = undefined; volte(e); yield 1.3;
    w.audio.sfx('mother_voice', { x: m.x, y: 220, gain: .4, rate: 1.05, takes: [1, 2] });
    // elle le regarde partir, puis elle lève la tête. La brèche est ouverte : elle s'allonge un peu, et ce n'est plus que du jour
    w.run(rester(e)); m.lookAt = { x: GUET.x, z: 18 }; yield 3.4; m.lookAt = { x: m.x + 26, z: 110 }; yield 1.6;
    yield* pendant(5, k => { m.alpha = 1 - k * k * (3 - 2 * k); m.floor!.nord = PLAN.nord + 1; m.floor!.dy = -(56 * E + 3 * k); if (Math.random() < .16) w.burst('ember', { x: m.x - 5 + Math.random() * 10, y: 214 + Math.random() * 30, z: 2 }, 1); });
    w.removePuppet('mere');
  }
  /** Lui se glisse sous le parapet et ressort derrière. Il n'en bougera plus : il regarde de notre côté. */
  function* rester(e: Puppet): Script {
    yield .5; joue(e, 'marche'); const x0 = e.x, y0 = e.floor!.y, pied = PLAN.nord + 30; let v = 4; while (e.x < GUET.x) { v = Math.min(22, v + 30 * PAS); e.x += v * PAS; auPas(e, v); e.floor!.y = y0 + (pied - y0) * borne((e.x - x0) / (GUET.x - x0), 0, 1); yield 0; }
    arret(e); yield .5; joue(e, 'marche'); auPas(e, 24); w.audio.sfx('step_cloth', { x: e.x, y: PLAN.nord, gain: .5, rate: 1.2 }); // il entre sous la pierre en marchant : glissé, il partait comme un tiroir
    yield* pendant(1.3, k => { e.floor!.y = pied - 31 * k; e.alpha = borne((1 - k) * 8, 0, 1); }); w.removePuppet('enfant');
    yield .25; guet = guetteur(planche, GUET.x, GUET.y); w.extraSprites.push(guet.d);
  }

  // ───── celui qui attendait ─────
  /** La porte est ouverte. Il n'y a plus personne pour lui dire d'entrer. */
  function* seul(): Script {
    // la tête vers le haut, comme les deux autres : couchée vers nous, son ombre n'est plus celle d'un enfant
    const at = S.attente!, E = .94, e = w.puppet('enfant', { kind: 'enfant', x: at.x, screenId: '', anim: 'assis', facing: -1, alpha: 0, scale: E, floor: { y: at.y, dx: 0, dy: -32 * E * 1.1, nord: PLAN.nord + 3 } });
    // ce qui brûle dans la maison éclaire encore son seuil
    const feu = { id: 'maison', pos: { x: 92, y: 282, z: 14 }, radius: 112, color: [1.2, .56, .2] as RGB, intensity: 0, flicker: .7, castsShadow: false }; w.lights.push(feu); w.run(pendant(3, k => { feu.intensity = .42 * k; }));
    w.run(pendant(1.6, k => { e.alpha = k; }));
    yield 2.6; w.audio.sfx('child_cough', { ...at, gain: .4 }); yield 1.6; yield* debout(e); e.lookAt = { x: w.player.pos.x, z: 30 }; yield 2.4; e.lookAt = undefined;
    // il attend que le passage soit libre. Il est bien élevé.
    e.lookAt = { x: S.porte!.x, z: 30 }; yield () => w.player.pos.x > at.x + 34; e.lookAt = undefined;
    // il contourne le battant et s'arrête sur le seuil, là où sa main l'atteint
    joue(e, 'marche'); const de = e.x, but = PLAN.battant.x0 - CONTACT.porteEnfant * E, pied = at.y + 5; let v = 3; while (e.x > but) { v = Math.max(3, Math.min(18, v + 26 * PAS, 3 + (e.x - but) * 2)); e.x = Math.max(but, e.x - v * PAS); e.floor!.y = at.y + (pied - at.y) * (de - e.x) / (de - but); auPas(e, v); yield 0; }
    arret(e); yield 2.2; w.audio.sfx('child_call', { x: e.x, y: 246, gain: .5 }); yield 2.4; volte(e); yield* jusqua(e);
    // on ne lui a jamais ouvert : devant une porte ouverte, il frappe. Les mêmes coups qu'autrefois, jusqu'au dernier
    joue(e, 'frappe_porte'); yield 23; joue(e, 'paume_assis'); yield 6; setAnim(e, 'assis', { fondu: .6 }); yield 4; for (;;) { w.audio.sfx('child_cough', { x: e.x, y: 246, gain: .3 }); yield 9; }
  }

  // ───── ceux qui n'ont pas ouvert ─────
  /** De quel côté d'elle il se tient, si elle le cache. */
  let abri = 1, tourne = 0, contourne = false;
  /** Il passe de l'autre côté d'elle, derrière ses jupes : il se tourne, il marche, il se retourne. */
  function* contourner(m: Puppet, e: Puppet): Script {
    contourne = true; const s = abri as 1 | -1, but = m.x + 14 * s, vers = (c: 1 | -1) => { if (e.facing === c) return 0; volte(e); return .8; };
    yield vers(s); joue(e, 'marche'); let v = 2; while (e.x !== but) { const d = Math.abs(but - e.x); v = Math.max(2, Math.min(20, v + 34 * PAS, 2 + d * 3)); e.x += s * Math.min(d, v * PAS); auPas(e, v); yield 0; }
    arret(e); yield .3; yield vers(-s as 1 | -1); setAnim(e, 'mains_dos', { fondu: .5 }); contourne = false;
  }
  function voisins(dt: number) {
    const m = w.puppets.get('voisine')!, e = w.puppets.get('petit')!, x = w.player.pos.x, d = Math.abs(x - m.x), z = 22, vus = d < 190 ? .9 : .35; m.eyes += (vus - m.eyes) * Math.min(1, dt * 2);
    m.lookAt = d < 230 ? { x, z } : undefined; if (!passe) e.lookAt = m.lookAt;
    if (juste) {
      e.eyes = m.eyes; if (d < 230 && Math.abs(x - m.x) > 5) { m.facing = x < m.x ? -1 : 1; const c = x < e.x ? -1 : 1; tourne -= dt; if (!passe && tourne <= 0 && c !== e.facing && Math.abs(x - e.x) > 12) { e.facing = c; tourne = 1.4; } }
      // on passe : il cherche la main de sa mère derrière lui. Il se met d'abord dos à elle
      if (!tenu && d < 26) { tenu = passe = true; e.lookAt = undefined; e.facing = 1; w.run((function* (): Script { yield .5; joue(e, 'donne_main'); yield 3; joue(e, 'debout'); passe = false; })()); }
      return;
    }
    if (!cache && d < 118) { cache = true; w.audio.sfx('mother_breath', { x: m.x, y: PLAN.nord, gain: .7, rate: 1.1 }); m.dread = .25; joue(m, 'cache'); joue(e, 'mains_dos'); }
    if (!cache) { if (d < 230) m.facing = e.facing = x < m.x ? -1 : 1; e.eyes = m.eyes; return; }
    // elle se met entre nous et lui, de quelque côté qu'on soit ; il fait le tour par derrière ses jupes
    if (abri > 0 ? x > m.x + 16 : x < m.x - 16) { abri = -abri; m.facing = -m.facing as 1 | -1; }
    e.eyes += ((Math.abs(e.x - m.x) < 9 ? 0 : vus) - e.eyes) * Math.min(1, dt * 12); if (!contourne && Math.abs(m.x + 14 * abri - e.x) > 3) w.run(contourner(m, e));
  }

  /** Ils étaient là tous les trois avant qu'on sorte. La tête nous suit ; quand on passe devant lui, l'homme au chapeau baisse la sienne. */
  function passants(dt: number) {
    const x = w.player.pos.x; for (const id of ['vieille', 'homme', 'femme']) { const q = w.puppets.get(id)!, d = Math.abs(x - q.x); q.eyes += ((d < 200 ? .9 : 0) - q.eyes) * Math.min(1, dt * 1.6); q.lookAt = d < 240 ? { x: q.x + borne((x - q.x) * .5, -46, 46), z: 30 } : undefined; if (id === 'homme' && d < 46 && q.anim !== 'baisse_tete') joue(q, 'baisse_tete'); }
  }

  // ───── le soleil ─────
  /** Une fois. Tout s'arrête : le vent, la ville, la musique, et lui. Puis tout reprend, et personne n'en parlera. Il n'a pas encore atteint la brèche : c'est d'ici que la scène l'y mène, sans jamais le faire revenir sur ses pas. */
  function* vaciller(): Script {
    const p = w.player, b = S.belvedere!; p.frozen = true; p.facing = 'e'; jouer('silence', .9); w.audio.loop('vent', 'wind', null); w.audio.loop('ville', 'crowd', null); yield .9; p.facing = 'n'; yield .8; w.audio.sfx('lantern_snuff', { gain: .5, rate: .5 }); w.camera.shake(1.4, .5); w.input.rumble(.25, .1, 420);
    for (let i = 1; i < VACILLE.length; i++) { const [t0, k0] = VACILLE[i - 1]!, [t1, k1] = VACILLE[i]!; yield* pendant(t1 - t0, k => { soleil = k0 + (k1 - k0) * k; }); }
    yield .9; souffler(vent); yield .4; envol(); jouer('ciel', 5); yield .7;
    // il va jusqu'à la brèche, il s'approche du vide, il respire, et il lève les yeux ; il ne les garde pas levés
    yield* marcher(b.x, p.pos.y, 26); yield* marcher(p.pos.x, Math.min(p.pos.y, Math.max(PLAN.nord + 10, p.pos.y - 14)), 15); p.facing = 'n'; yield .7;
    // la tenue de la tête est dans le geste même : arrêter l'image en plus le changeait en statue
    p.anim = 'look_up'; p.animSpeed = .6; yield 1.5; jouer('silence', 2.4); p.animSpeed = -.6; yield 1.4; p.anim = null; p.animSpeed = 1; yield .5;
    w.endEpisode({ level: 'toits', checkpoint: 'start' }, { x: Math.round(SOLEIL_ECRAN.x - vue(p.pos.x) * DEHORS.art.layers!.find(l => l.sun)!.vitesse), y: SOLEIL_ECRAN.y });
  }
  /** Ce qu'il a emporté de la maison ; sinon, une chose qu'on n'a pas gardée. */
  function objet(): ItemId { return w.flags.seuil_paquet ? 'manteau' : BUTIN.find(i => !w.kept(i) && !(i === 'balle' && w.flags.puits_chien === 1)) ?? 'cerfvolant'; }
  /** Il était là depuis un moment, sur l'arbre aux lampes. */
  function poser() { corbeau = 1; w.crow(S.corbeau_arbre!, { carrying: objet(), z: PERCHOIR, seconds: 1e4 }); }
  function envol() { if (corbeau !== 1) return; corbeau = 2; w.crow(S.corbeau_arbre!, { carrying: objet(), z: PERCHOIR, perched: true, seconds: .05 }); w.audio.sfx('crow', { ...S.corbeau_arbre!, gain: .7 }); w.sketch('corbeau'); }

  return {
    id: 'dehors', room: DEHORS, echoes: [],
    init(monde, point) {
      w = monde; const p = w.player; juste = (w.flags.seuil ?? 1) >= 0; p.facing = 'n'; p.frozen = true; if (point === 'porte') p.pos.y = S.porte!.y + 4; w.unload(true); w.audio.hush?.({ depth: .4, fade: .9, keep: ['corps'] }); jouer('silence', .1); vent = juste ? .4 : .55; souffler(1.3); w.checkpoint(point);
      w.puppet('petit', { kind: 'enfant', x: 597, screenId: 'facade', anim: 'debout', facing: -1, eyes: .35, scale: .94 }); w.puppet('voisine', { kind: 'mere', x: 582, screenId: 'facade', anim: 'debout', facing: -1, eyes: .35, scale: .9, fil: 130 }); // elle après lui : c'est derrière ses jupes qu'il passe, et un fil de jour les sépare
      w.puppet('vieille', { kind: 'voisin', forme: 18, x: 653, screenId: 'facade', anim: 'ecoute', animTime: 5, facing: -1, eyes: 0, scale: .96 }); w.puppet('homme', { kind: 'voisin', forme: 13, x: 682, screenId: 'facade', anim: 'ecoute', facing: 1, eyes: 0, scale: .96 }); w.puppet('femme', { kind: 'voisin', forme: 10, x: 20, screenId: 'pilier', anim: 'ecoute', animTime: 3, facing: 1, eyes: 0, scale: .96 });
      gens = null; const entree = {}; ici = entree; void chargerGens()?.then(p => { if (ici === entree && w.level.id === 'dehors') { planche = p; gens = ville(p); w.extraSprites.push(...gens.sprites); } });
      w.run((function* (): Script {
        // mille ans de nuit, puis ça : les yeux mettent du temps à voir la ville
        // Et presque pas un bruit : le vent hurlait à la porte, il retombe, on n'entend que son manteau pris par l'air et ses propres pas. Il se relève avec la ville qui sort du blanc. Jamais coupé net : on croirait le son en panne.
        clair = 1; w.run((function* (): Script { yield .25; w.audio.sfx('cape', { ...S.porte!, gain: .8, rate: .8 }); yield .85; w.audio.sfx('step_cloth', { ...S.porte!, gain: 1.3, rate: .75 }); })()); w.run(w.fade(0, .5)); yield* pendant(1.8, k => { clair = Math.min(1, 1.25 - .56 * k); }); w.audio.hush?.(null, 3.5); // il passe le seuil quand on commence à le voir
        if (point === 'porte') w.run((function* (): Script { yield .5; yield* marcher(p.pos.x, S.porte!.y - 14, 15); })()); yield* pendant(2.2, k => { clair = Math.min(1, .69 - .69 * k); }); clair = 0;
        w.audio.sfx('step_cloth', { ...S.porte!, rate: .8 }); w.run(pendant(5, k => { souffler(1.3 - (1.3 - vent) * k); }));
        w.run(juste ? ensemble() : seul()); yield juste ? 2.4 : 3.8; p.frozen = false; jouer('ciel', juste ? 6 : 14); w.audio.loop('ville', 'crowd', { gain: juste ? .16 : .07 });
      })());
    },
    update(_, dt) {
      const p = w.player, x = p.pos.x, a = w.ambience, r = DEHORS.ambience; voisins(dt); passants(dt); gens?.avance(x, vue(x), borne((x - S.porte!.x) / (S.belvedere!.x - 60 - S.porte!.x), 0, 1), dt); if (clair > 0) w.post.flash = clair;
      a.sunColor = r.sunColor.map(c => c * soleil) as RGB; const s = .45 + .55 * Math.min(1, soleil); a.ambient = r.ambient.map(c => c * s) as RGB; a.ambientGround = r.ambientGround.map(c => c * s) as RGB;
      // le vent de la plaine de face : on n'avance pas ici comme dans une cave. Freiner l'élan garde les pas justes.
      const pres = Math.abs(x - 590) < 90 ? 20 : x > S.belvedere!.x - 60 ? 18 : 26; allure += (pres - allure) * Math.min(1, dt * 1.5); const v = Math.hypot(p.vel.x, p.vel.y); if (v > allure) { p.vel.x *= allure / v; p.vel.y *= allure / v; }
      guet?.avance(x, dt);
      if (!vu && x > 250) { vu = true; w.sketch('cite_soleil'); }
      if (!corbeau && x > 726) poser();
      if (!vacille && x > S.halte!.x && !w.retient('e')) { vacille = true; w.run(vaciller()); }
    },
    onPuppetEvent(_, id, ev) { const q = w.puppets.get(id); if (!q) return; if (ev === 'coup') w.audio.sfx('knock', { x: q.x, y: 246, gain: .55, rate: 1.2 }); else if (ev === 'toux') w.audio.sfx('child_cough', { x: q.x, y: 246, gain: .5 }); },
  };
}
