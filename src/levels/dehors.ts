/**
 * DEHORS. Le dernier plan de l'épisode : une terrasse, une ville entière qui regarde, un soleil.
 * Le joueur marche, tout se joue autour de lui. Ce qu'il a fait au seuil change qui l'accompagne (docs/SPOILERS.md, Épilogue).
 */
import type { DrawSprite, Frame, ItemId, MusicId, Puppet, RGB } from '../core/types';
import type { Level, Script, World } from './api';
import { guetteur } from './dehors.dessins';
import { chargerGens, ville, type Ville } from './dehors.gens';
import { DEHORS, PERCHOIR, PLAN } from './dehors.room';
import { joue, pendant } from './seuil.echos';

const S = DEHORS.spawn, PAS = 1 / 60;
/** Ce que l'oiseau rapporte : la première chose que le joueur n'a pas gardée. */
const BUTIN: ItemId[] = ['cerfvolant', 'balle', 'manteau', 'branche'];
/** Un seul battement, comme une flamme dans un courant d'air : [seconde, éclat]. */
const VACILLE = [[0, 1], [.07, .62], [.16, .86], [.27, .4], [.42, .34], [.55, .7], [.66, .52], [.95, 1.06], [1.3, 1]] as const;
/** Derrière le parapet, passé la brèche : on n'en voit que la tête et les épaules. */
const GUET = { x: 424, y: PLAN.nord - 8 };
const borne = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));

export default function dehors(): Level {
  let w!: World, juste = true, vent = .4, musique = '', soleil = 1, allure = 34, vu = false, vacille = false, passe = false, corbeau = 0, clair = 0, vues: [Frame, Frame], guet: DrawSprite | null = null, gens: Ville | null = null;
  let ici: object | null = null;
  const souffler = (gain: number) => { w.audio.loop('vent', 'wind', { gain }); };
  const jouer = (id: MusicId, fondu: number) => { if (musique !== id) { musique = id; w.audio.music(id, fondu); } };
  const allonger = (p: Puppet, long: number, biais: number) => { p.floor = { ...p.floor!, dx: biais, dy: long }; };

  // ───── ceux qui partent ─────
  /** Toutes les ombres de la ville fuient le soleil. Ces deux-là marchent la tête vers lui. */
  function* ensemble(): Script {
    const at = S.adieu!, sol = (long: number) => ({ y: at.y, dx: 5, dy: -long, nord: PLAN.nord + 4 });
    const m = w.puppet('mere', { kind: 'mere', x: at.x, screenId: '', anim: 'marche_main', facing: 1, alpha: 0, floor: sol(43) }), e = w.puppet('enfant', { kind: 'enfant', x: at.x + 13, screenId: '', anim: 'marche_main', facing: 1, alpha: 0, floor: sol(25) });
    w.run(pendant(2.2, k => { m.alpha = e.alpha = k; })); joue(m, 'debout'); joue(e, 'debout'); e.lookAt = { x: m.x, z: 46 }; yield 3; e.lookAt = undefined; joue(m, 'marche_main'); joue(e, 'marche_main'); const but = S.breche!.x + 4; let v = 0;
    // ils suivent les petits pas noirs, à l'endroit cette fois ; ils n'attendent personne
    while (m.x < but) { v = Math.min(17, v + 12 * PAS); m.x += v * PAS; e.x = m.x + 13; yield 0; }
    joue(m, 'debout'); joue(e, 'debout'); yield 1.4;
    // il se retourne. Une fois.
    e.facing = -1; e.lookAt = { x: w.player.pos.x, z: 34 }; yield 2.1; w.audio.sfx('child_laugh', { x: e.x, y: 220, gain: .34, rate: .94 }); yield 1.5; e.facing = 1; e.lookAt = undefined; yield .8;
    w.audio.sfx('mother_voice', { x: m.x, y: 220, gain: .4, rate: 1.05, takes: [1, 2] });
    // il lui lâche la main. La brèche est ouverte : elle s'allonge, seule, jusqu'à n'être plus que du jour
    joue(m, 'debout'); w.run(rester(e));
    yield* pendant(5.5, k => { const q = k * k; m.floor!.y = at.y - 34 * q; m.alpha = 1 - borne((k - .35) / .65, 0, 1); allonger(m, -43 - 60 * q, 5 + 8 * q); if (Math.random() < .1) w.burst('ember', { x: m.x + Math.random() * 8, y: 214, z: 2 + 20 * q }, 1); });
    w.removePuppet('mere');
  }
  /** Lui se glisse derrière le parapet. Il n'en bougera plus : il regarde de notre côté. */
  function* rester(e: Puppet): Script {
    yield .7; joue(e, 'marche'); const x0 = e.x, y0 = e.floor!.y; while (e.x < GUET.x - 14) { e.x += 19 * PAS; const k = (e.x - x0) / (GUET.x - 14 - x0); e.floor!.y = y0 - 22 * k; e.alpha = 1 - borne((k - .7) / .3, 0, 1); yield 0; }
    w.removePuppet('enfant'); yield .5; const d = guet = { frame: vues[0], ...GUET, z: -16 }; w.extraSprites.push(d); yield* pendant(.6, k => { d.z = Math.round(-16 * (1 - k * (2 - k))); });
  }

  // ───── celui qui attendait ─────
  /** La porte est ouverte. Il n'y a plus personne pour lui dire d'entrer. */
  function* seul(): Script {
    const at = S.attente!, e = w.puppet('enfant', { kind: 'enfant', x: at.x, screenId: '', anim: 'assis', facing: -1, alpha: 0, floor: { y: at.y, dx: -4, dy: 41, nord: PLAN.nord + 3 } });
    // ce qui brûle dans la maison éclaire encore son seuil
    const feu = { id: 'maison', pos: { x: 104, y: 252, z: 16 }, radius: 95, color: [1.2, .56, .2] as RGB, intensity: 0, flicker: .7, castsShadow: false }; w.lights.push(feu); w.run(pendant(3, k => { feu.intensity = .42 * k; }));
    w.run(pendant(1.6, k => { e.alpha = k; }));
    yield 2.6; w.audio.sfx('child_cough', { ...at, gain: .4 }); yield 1.8; joue(e, 'debout'); e.lookAt = { x: w.player.pos.x, z: 30 }; yield 2.4; e.lookAt = undefined;
    // il attend que le passage soit libre. Il est bien élevé.
    e.lookAt = { x: S.porte!.x, z: 30 }; yield () => w.player.pos.x > at.x + 34; e.lookAt = undefined;
    joue(e, 'marche'); while (e.x > S.porte!.x + 27) { e.x -= 19.9 * PAS; e.floor!.y = Math.min(216, e.floor!.y + 4 * PAS); yield 0; }
    joue(e, 'debout'); yield 2.6; w.audio.sfx('child_call', { x: e.x, y: 246, gain: .5 }); yield 3.4;
    // on ne lui a jamais ouvert : devant une porte ouverte, il frappe
    joue(e, 'frappe_porte'); yield 10.6; joue(e, 'assis'); yield 6; for (;;) { w.audio.sfx('child_cough', { x: e.x, y: 246, gain: .3 }); yield 9; }
  }

  // ───── ceux qui n'ont pas ouvert ─────
  function voisins(dt: number) {
    const m = w.puppets.get('voisine')!, e = w.puppets.get('petit')!, x = w.player.pos.x, d = Math.abs(x - m.x), z = 22; m.eyes += ((d < 190 ? .9 : .35) - m.eyes) * Math.min(1, dt * 2); e.eyes = m.eyes;
    if (d < 230) { m.lookAt = { x, z }; const face = x < m.x ? -1 : 1; if (m.anim !== 'cache') m.facing = face; }
    if (juste) { e.lookAt = d < 230 ? { x, z } : undefined; e.facing = x < e.x ? -1 : 1; if (!passe && d < 26) { passe = true; w.run((function* (): Script { joue(e, 'donne_main'); yield 3; joue(e, 'debout'); })()); } }
    else if (!passe && d < 118) { passe = true; w.audio.sfx('mother_breath', { x: m.x, y: PLAN.nord, gain: .7, rate: 1.1 }); m.facing = -1; m.dread = .25; joue(m, 'cache'); e.facing = -1; joue(e, 'se_cache'); w.run(pendant(.35, k => { e.x = 597 - 5 * k; })); }
  }

  /** Ils étaient là tous les trois avant qu'on sorte. La tête nous suit ; quand on passe devant lui, l'homme au chapeau baisse la sienne. */
  function passants(dt: number) {
    const x = w.player.pos.x; for (const id of ['vieille', 'homme', 'femme']) { const q = w.puppets.get(id)!, d = Math.abs(x - q.x); q.eyes += ((d < 200 ? .9 : 0) - q.eyes) * Math.min(1, dt * 1.6); q.lookAt = d < 240 ? { x: q.x + borne((x - q.x) * .5, -46, 46), z: 30 } : undefined; if (id === 'homme' && d < 46 && q.anim !== 'baisse_tete') joue(q, 'baisse_tete'); }
  }

  // ───── le soleil ─────
  /** Une fois. Tout s'arrête : le vent, la ville, la musique. Puis tout reprend, et personne n'en parlera. */
  function* vaciller(): Script {
    const p = w.player; jouer('silence', .9); w.audio.loop('vent', 'wind', null); w.audio.loop('ville', 'crowd', null); yield 1.7; w.audio.sfx('lantern_snuff', { gain: .5, rate: .5 }); w.camera.shake(1.4, .5); w.input.rumble(.25, .1, 420);
    for (let i = 1; i < VACILLE.length; i++) { const [t0, k0] = VACILLE[i - 1]!, [t1, k1] = VACILLE[i]!; yield* pendant(t1 - t0, k => { soleil = k0 + (k1 - k0) * k; }); }
    yield 2.2; souffler(vent); yield .5; envol(); jouer('ciel', 5); p.frozen = true; p.facing = 'n'; yield 1.6; p.anim = 'look_up'; yield 5.2; jouer('silence', 1.6); yield 1.5; w.endEpisode({ level: 'toits', checkpoint: 'start' });
  }
  /** Ce qu'il a emporté de la maison ; sinon, une chose qu'on n'a pas gardée. */
  function objet(): ItemId { return w.flags.seuil_paquet ? 'manteau' : BUTIN.find(i => !w.kept(i) && !(i === 'balle' && w.flags.puits_chien === 1)) ?? 'cerfvolant'; }
  /** Il était là depuis un moment, sur l'arbre aux lampes. */
  function poser() { corbeau = 1; w.crow(S.corbeau_arbre!, { carrying: objet(), z: PERCHOIR, seconds: 1e4 }); }
  function envol() { if (corbeau !== 1) return; corbeau = 2; w.crow(S.corbeau_arbre!, { carrying: objet(), z: PERCHOIR, perched: true, seconds: .05 }); w.audio.sfx('crow', { ...S.corbeau_arbre!, gain: .7 }); w.sketch('corbeau'); }

  return {
    id: 'dehors', room: DEHORS, echoes: [],
    init(monde, point) {
      w = monde; const p = w.player; juste = (w.flags.seuil ?? 1) >= 0; p.facing = 'n'; p.frozen = true; w.unload(true); w.audio.hush?.({ depth: 1, fade: 0 }); jouer('silence', .1); vent = juste ? .4 : .55; souffler(1.3); w.checkpoint(point); if (juste) vues = [guetteur(-1), guetteur(1)];
      w.puppet('voisine', { kind: 'mere', x: 582, screenId: 'facade', anim: 'debout', facing: -1, eyes: .35, scale: .9 }); w.puppet('petit', { kind: 'enfant', x: 597, screenId: 'facade', anim: 'debout', facing: -1, eyes: .35, scale: .94 });
      w.puppet('vieille', { kind: 'voisin', forme: 14, x: 651, screenId: 'facade', anim: 'accoude', animTime: 4, facing: -1, eyes: 0, scale: .92 }); w.puppet('homme', { kind: 'voisin', forme: 13, x: 682, screenId: 'facade', anim: 'ecoute', facing: 1, eyes: 0, scale: .96 }); w.puppet('femme', { kind: 'voisin', forme: 10, x: 20, screenId: 'pilier', anim: 'ecoute', animTime: 3, facing: 1, eyes: 0, scale: .96 });
      gens = null; const entree = {}; ici = entree; void chargerGens()?.then(p => { if (ici === entree && w.level.id === 'dehors') { gens = ville(p); w.extraSprites.push(...gens.sprites); } });
      w.run((function* (): Script {
        // mille ans de nuit, puis ça : les yeux mettent du temps à voir la ville
        // Et presque pas un bruit : le vent hurlait à la porte, il n'y a plus de vent. Il se lève avec la ville qui sort du blanc.
        clair = 1; w.run(w.fade(0, .5)); yield* pendant(1.8, k => { clair = Math.min(1, 1.25 - .56 * k); }); w.audio.hush?.(null, 3.5); yield* pendant(2.2, k => { clair = Math.min(1, .69 - .69 * k); }); clair = 0;
        w.audio.sfx('step_cloth', { ...S.porte!, rate: .8 }); w.run(pendant(5, k => { souffler(1.3 - (1.3 - vent) * k); }));
        w.run(juste ? ensemble() : seul()); yield juste ? 2.4 : 3.8; p.frozen = false; jouer('ciel', juste ? 6 : 14); w.audio.loop('ville', 'crowd', { gain: juste ? .16 : .07 });
      })());
    },
    update(_, dt) {
      const p = w.player, x = p.pos.x, a = w.ambience, r = DEHORS.ambience; voisins(dt); passants(dt); gens?.avance(x, borne(x - 240, 0, PLAN.w - 480), borne((x - S.porte!.x) / (S.belvedere!.x - 60 - S.porte!.x), 0, 1), dt); if (clair > 0) w.post.flash = clair;
      a.sunColor = r.sunColor.map(c => c * soleil) as RGB; const s = .45 + .55 * Math.min(1, soleil); a.ambient = r.ambient.map(c => c * s) as RGB; a.ambientGround = r.ambientGround.map(c => c * s) as RGB;
      // le vent de la plaine de face : on n'avance pas ici comme dans une cave. Freiner l'élan garde les pas justes.
      const pres = Math.abs(x - 590) < 90 ? 20 : x > S.belvedere!.x - 60 ? 18 : 26; allure += (pres - allure) * Math.min(1, dt * 1.5); const v = Math.hypot(p.vel.x, p.vel.y); if (v > allure) { p.vel.x *= allure / v; p.vel.y *= allure / v; }
      if (guet) guet.frame = vues[x < GUET.x ? 0 : 1];
      if (!vu && x > 250) { vu = true; w.sketch('cite_soleil'); }
      if (!corbeau && x > 726) poser();
      if (!vacille && x > S.belvedere!.x - 8) { vacille = true; w.run(vaciller()); }
    },
    onPuppetEvent(_, id, ev) { const q = w.puppets.get(id); if (!q) return; if (ev === 'coup') w.audio.sfx('knock', { x: q.x, y: 246, gain: .55, rate: 1.2 }); else if (ev === 'toux') w.audio.sfx('child_cough', { x: q.x, y: 246, gain: .5 }); },
  };
}
