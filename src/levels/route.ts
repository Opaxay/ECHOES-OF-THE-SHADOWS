/** LA ROUTE. Solution et vérité du lieu : docs/SPOILERS_HISTOIRE.md, épisode 6, lieu 1. Cotes : route.room.ts ; pays : plaine.ts ; gens : route.gens.ts. */
import type { DrawSprite, RGB, Rect, Vec2 } from '../core/types';
import type { Level, Script, World } from './api';
import { air, equipage, parDessus, soleil, versSoleil } from './plaine';
import { Clochette } from './plaine.cloche';
import { Humeur } from './route.geant';
import { aile, ASSIED, lisiere, PHALENE, Porteur, Vivant } from './route.gens';
import { chose, crete, foyer, type Pli, PLIS, pli, type PliId, rives, ROUTE, TAILLE, VIVANTS as V } from './route.room';
import { pendant } from './seuil.echos';

/** Tout finit dans la lumière, jamais dans le noir. */
const BLANC: RGB = [.93, .87, .76];
/** s de plein soleil avant de se défaire. Le champ nu demande plus, même en courant : 90 px/s. */
const SOLEIL = 3.5;
/** De lui à nous quand il nous couvre, px : la longueur de son bras et de sa hampe. */
const ECART = 37;
/** Comment il suit : `max` fois son pas naturel, jamais plus ; ce qu'il met à s'ébranler et à s'arrêter, px/s². */
const SUIT = { max: 1.18, elan: 110, frein: 90 };
const S = ROUTE.spawn, ARBRE = chose('tronc'), SEUIL = V.portes[1], lisse = (k: number) => k * k * (3 - 2 * k);
const dans = (r: Rect, p: Vec2, m = 0) => p.x > r.x - m && p.x < r.x + r.w + m && p.y > r.y - m && p.y < r.y + r.h + m;

export default function route(): Level {
  const salle = { ...ROUTE, art: { ...ROUTE.art, layers: ROUTE.art.layers!.map(l => ({ ...l })) }, shades: [...ROUTE.shades!], solids: [...ROUTE.solids] }, fonds = salle.art.layers;
  let w!: World, ici: Pli = PLIS[0], passe = false, gens: Record<'lampe1' | 'banc1' | 'lampe2' | 'geant', Vivant>, bancs: Vivant[] = [], portes: Porteur[] = [], abri: 'non' | 'vient' | 'dessous' | 'rejoint' | 'fini' = 'non', appel = 0, suit = { va: false, vx: 0, vy: 0, cote: 1 as 1 | -1, change: 0 }, humeur: Humeur, cloche: Clochette;
  const RIVE = rives(pli('arbre'), ARBRE.x)!, bords = lisiere(13, RIVE.s - RIVE.n - 2), bord: DrawSprite = { frame: bords[0]!, x: ARBRE.x, y: RIVE.n + 1, alpha: 0 };

  const son = (id: Parameters<World['audio']['sfx']>[0], at: Vec2, gain = 1, rate = 1) => { w.audio.sfx(id, { x: at.x, y: at.y, gain, rate }); };

  // ───── les plis ─────
  function entrer(id: PliId) {
    ici = pli(id); const n = PLIS.findIndex(p => p.id === id), cx = ici.x + ici.axe - 240;
    w.camera.bounds = { x: ici.x, y: ici.y, w: ici.w, h: ici.h }; Object.assign(w.ambience, air(ici.k)); w.ambience.disc = soleil(ici.k);
    fonds[0]!.x = -480 * n; fonds[1]!.x = -520 * n - 20 + cx * .08; fonds[2]!.x = -640 * n - 80 + cx * .3; w.camera.snap();
    if (id === 'arbre') w.crow({ x: salle.guet!.x, y: salle.guet!.y }, { z: salle.guet!.z ?? 0, perched: true, seconds: 90 });
  }
  /** Passer la crête : la lumière prend toute l'image, et la plaine recommence. */
  function* franchir(): Script {
    passe = w.player.frozen = true; w.post.fadeColor = BLANC; w.run(w.fade(1, .9)); yield* parDessus(w, .94, ici.x + ici.passe); const p = w.player, n = PLIS.findIndex(q => q.id === ici.id) + 1;
    if (n >= PLIS.length) { w.goto('attelage', 'start'); return; }
    const id = PLIS[n]!.id; p.pos = { ...S[id]! }; p.vel = { x: 0, y: 0 }; p.facing = 'n'; p.hasLantern = w.lantern.carried = w.lantern.lit = true; entrer(id); w.checkpoint(id, true); /* chaque pli est une salle : on ne refait que le sien */ yield .35; p.frozen = false; yield* w.fade(0, 1.4); passe = false;
  }

  // ───── le début ─────
  /** On voit d'abord d'où vient la lumière ; puis on redescend toute une ombre, et l'on est au bout. */
  function* arrivee(): Script {
    const p = w.player, vers = { x: 240, y: p.pos.y - 34 }, haut = { x: 380, y: 135 }; p.frozen = true; w.post.fade = 1; w.post.fadeColor = BLANC; w.camera.focus = { ...haut }; w.camera.snap(); yield .3; yield* w.fade(0, 2.2); yield 1.6;
    const f = w.camera.focus = { ...haut }; yield* pendant(4.6, k => { const q = lisse(k); f.x = haut.x + (vers.x - haut.x) * q; f.y = haut.y + (vers.y - haut.y) * q; }); yield .5; w.camera.focus = null; p.frozen = false; w.run(phalene());
  }
  /** Une phalène quitte l'ombre avant nous. */
  function* phalene(): Script {
    const s: DrawSprite = { frame: PHALENE[2]!, x: S.start!.x + 14, y: S.start!.y - 8, z: 1, alpha: 0 }, de = { x: s.x, y: s.y }, a = { x: 214, y: 372 }; w.extraSprites.push(s); let t = 0;
    const vole = (k: number) => { t += 1 / 60; s.frame = PHALENE[aile(t)]!; s.x = de.x + (a.x - de.x) * k + 5 * Math.sin(t * 3.1); s.y = de.y + (a.y - de.y) * k + 3 * Math.sin(t * 4.3); s.z = 1 + (14 + 5 * Math.sin(t * 5)) * lisse(Math.min(1, t / .7)); };
    // elle était posée dans l'herbe : on la voit quand elle remue, puis elle s'envole
    yield* pendant(1.1, k => { s.alpha = Math.min(1, k * 2); s.frame = PHALENE[k < .5 ? 2 : [2, 1, 0, 1, 2, 1, 0, 0][Math.floor((k - .5) * 15.9)]!]!; }); yield* pendant(1.2, () => vole(0)); yield* pendant(1.5, k => vole(k * .62)); yield* pendant(1.5, k => { vole(.62 + .38 * k); s.pale = k; }); w.burst('pale', { x: s.x, y: s.y, z: s.z ?? 0 }, 9); w.extraSprites.splice(w.extraSprites.indexOf(s), 1);
  }

  // ───── les ponts ─────
  /** Une ombre porte tant que quelqu'un la regarde ; et tant qu'on est dessus, il ne détourne pas les yeux. */
  function pont(id: string, tient: boolean, r: Rect, qui: readonly Vivant[]) { if (qui.length === 1) qui[0]!.cru = tient; if (tient && dans(r, w.player.pos, 12)) for (const v of qui) v.m.stay(2.5); w.setSolidShadow(id, tient, r, true); }
  function ponts() {
    for (const v of [gens.lampe1, gens.banc1]) { const r = rives(pli('faille'), v.at.x)!; pont(v.def.id, v.face, { x: v.at.x - 12 + (v === gens.banc1 ? -5 : 5), y: r.n - 6, w: 24, h: r.s - r.n + 14 }, [v]); }
    const r = rives(pli('arbre'), ARBRE.x)!, assis = bancs.filter(b => b.assis >= 1); const cru = assis.length > 2; bord.frame = bords[Math.floor(w.time * 7) % 3]!; bord.y = r.n + 1; bord.alpha = Math.max(0, Math.min(1, (bord.alpha ?? 0) + (cru ? .02 : -.05))); pont('arbre', cru, { x: ARBRE.x - 8, y: r.n - 6, w: 16, h: r.s - r.n + 14 }, assis);
    const l = gens.lampe2, q = rives(pli('arbre'), l.at.x)!; pont('lampe2', l.face, { x: l.at.x - 6, y: q.n - 6, w: 26, h: l.at.y + l.portee - q.n - 6 }, [l]);
  }

  // ───── le champ nu ─────
  /** Tant qu'il ne vient pas : il répond à notre lumière et à nos gestes. Déjà dans le noir en arrivant près de lui, c'est le même appel. */
  function attirer(dt: number) {
    const p = w.player, g = gens.geant, d = Math.hypot(p.pos.x - g.at.x, p.pos.y - g.at.y); humeur.update(dt); if (p.frozen) return;
    if (p.veiled && w.lantern.carried && w.lantern.lit && d < g.def.reach!) w.call('veil'); else if (d < 30 && w.input.pressed('use')) humeur.dit('touche');
  }
  function* couvrir(): Script {
    const p = w.player, g = gens.geant; abri = 'vient'; p.frozen = true; p.anim = 'veiled'; /* sa main reste sur la flamme : c'est pour cela qu'il vient */ yield () => g.face; yield .5;
    yield* venir({ x: p.pos.x - ECART, y: p.pos.y - 3 });
    if (g.cap < 0) g.joue('volte_voile', 1); else g.joue('voile'); yield 2.4; p.anim = null; p.helmet = true; yield .7; w.sunHurts = 0; abri = 'dessous'; suit = { va: false, vx: 0, vy: 0, cote: 1, change: 0 }; appel = 1.4; p.frozen = false;
  }
  /** Il vient à nous sur ses jambes : tant de pas, ni plus ni moins ; il s'ébranle au premier, et le dernier le pose. */
  function* venir(a: Vec2): Script {
    const g = gens.geant, de = { ...g.at }, l = Math.hypot(a.x - de.x, a.y - de.y), { nom, n, foulee, dure } = g.pour(l), e = .5 / (n + .4); if (l < 5) return; g.marche(foulee, nom);
    yield* pendant(dure * n + .35, k => { const s = k < e ? k * k / (2 * e * (1 - e)) : k < 1 - e ? (k - e / 2) / (1 - e) : 1 - (1 - k) ** 2 / (2 * e * (1 - e)); g.at.x = de.x + (a.x - de.x) * s; g.at.y = de.y + (a.y - de.y) * s; });
  }
  /** Il suit à son pas : il part après nous, allonge, reste un peu en arrière, et s'arrête sans se presser. Si l'on change de bord, il se retourne et passe derrière. */
  function dessous(dt: number) {
    const p = w.player.pos, g = gens.geant, q = suit, va = w.player.vel.x; q.change = Math.abs(va) > 20 && Math.sign(va) !== q.cote ? q.change + dt : 0; if (q.change > .3) { q.cote = -q.cote as 1 | -1; q.change = 0; }
    const x = p.x - ECART * q.cote - g.at.x, y = p.y - 4 - g.at.y, l = Math.hypot(x, y) || 1, but = l < (q.va ? 1.5 : 9) ? 0 : Math.min(SUIT.max * g.allant, Math.sqrt(2 * SUIT.frein * l)), ex = x / l * but - q.vx, ey = y / l * but - q.vy, k = Math.min(1, SUIT.elan * dt / (Math.hypot(ex, ey) || 1));
    q.vx += ex * k; q.vy += ey * k; if (!q.va && but) { q.va = true; g.marche(); } else if (q.va && !but && Math.hypot(q.vx, q.vy) < 12) { q.va = false; q.vx = q.vy = 0; g.joue('debout', q.cote); }
    g.at.x += q.vx * dt; g.at.y += q.vy * dt; if (g.cap !== q.cote && (Math.sign(q.vx) === q.cote || !q.va)) g.vers(q.cote);
    if (abri === 'rejoint') return;
    // chaque pas du géant dessine un peu de la plaine ; au loin, du bois qui claque dit où aller
    if ((appel -= dt) <= 0) { appel = 3.6; son('knock_loud', SEUIL, .5, .8); w.ping({ x: SEUIL.x, y: SEUIL.y, z: 30 }, .9, { reach: 760, speed: 460 }); }
    // le soleil n'existe plus : il en reste un point tiède, toujours au nord
    w.warm = { pos: { x: p.x, y: ici.y + 126, z: 34 }, r: 26, k: .8 };
    if (Math.abs(p.x - SEUIL.x) < 50 && p.y > SEUIL.y + 12 && p.y < SEUIL.y + 150) w.run(lever());
  }
  /** On y est. Il nous rejoint d'abord : c'est de près qu'il reprend sa cloche. */
  function* lever(): Script {
    const p = w.player, g = gens.geant; abri = 'rejoint'; p.frozen = true; let t = 0; yield () => { t += 1 / 60; return !suit.va || t > 3; };
    abri = 'fini'; if (suit.va) g.joue('debout'); yield .4; p.helmet = false; p.frozen = false; w.sunHurts = SOLEIL; w.warm = null; w.checkpoint('portes'); yield 1.2; g.joue('saluer');
  }

  // ───── les portes ─────
  function* frapper(i: number): Script { const p = w.player, q = V.portes[i]!; p.frozen = true; p.facing = 'n'; p.anim = 'knock'; yield .13; son('knock', q, .9, 1 - .06 * i); w.call('knock', { x: q.x, y: q.y }); w.hotspots.find(h => h.id === 'porte' + i)!.enabled = false; yield .45; p.anim = null; p.frozen = false; }
  /** La première qui s'ouvre : la lumière entre, et tout se tait. */
  function* ouvrir(at: Vec2): Script { son('door_open', at, .8, .8); if (portes.some(q => q.k > .5)) return; w.audio.hush?.({ depth: .9, fade: .7, keep: ['corps', 'door_open'] }); yield 3.6; w.audio.hush?.(null, 2.5); }

  return {
    id: 'route', room: salle, echoes: [], touchePrise: o => o === 'helmet', // ici la touche la lève sans la mettre (Clochette)
    init(world, point) {
      w = world; const loin = point === 'portes', f = (id: PliId) => foyer(pli(id)), a = salle.shades, p = w.player; p.hasLantern = p.hasBell = true; w.unload(true); w.sunHurts = SOLEIL; w.ownShadow = 1; w.crew = equipage(w); passe = false; abri = loin ? 'fini' : 'non';
      const hold = 12 + 4 * w.grace, tourne = w.grace < -.15 ? 1.8 : 2.8, commun = { hold, tourne }; // qui a peur de nous se retourne plus vite
      gens = {
        lampe1: new Vivant(w, { id: 'lampe1', at: V.lampe1, f: V.lampe1.f, foyer: f('faille'), call: 'raise', chose: 'lampe', geste: ['leve_lampe', 4], ...commun, onTurn: () => son('lantern_raise', V.lampe1, .4) }, a),
        banc1: new Vivant(w, { id: 'banc1', at: V.banc1, f: V.banc1.f, foyer: f('faille'), call: 'bell', chose: 'coussin', geste: ['montre_ombre', 2.4], ...commun }, a),
        lampe2: new Vivant(w, { id: 'lampe2', at: V.lampe2, f: V.lampe2.f, foyer: f('arbre'), call: 'raise', taille: TAILLE, face: -1, chose: 'lampe', geste: ['leve_lampe', 4], ...commun, reach: 260, onTurn: () => son('lantern_raise', V.lampe2, .4) }, a),
        geant: new Vivant(w, { id: 'geant', kind: 'eteigneur', at: loin ? { x: SEUIL.x - 66, y: SEUIL.y + 116 } : V.geant, foyer: f('champ'), call: 'veil', taille: .96, hold: 0, reach: 150, tourne: 1.6, onTurn: () => { if (abri === 'non') w.run(couvrir()); } }, a),
      };
      humeur = new Humeur(w, gens.geant); cloche = new Clochette(w, () => (ici.id === 'champ' ? [gens.geant.at] : []), () => passe || abri === 'vient' || abri === 'dessous' || abri === 'rejoint', () => { if (abri === 'non') humeur.dit('cloche'); });
      bancs = V.bancs.map((b, i) => new Vivant(w, { id: 'banc' + (i + 2), at: b, f: b.f, foyer: f('arbre'), call: 'bell', taille: TAILLE, chose: 'coussin', assis: true, muet: i !== 2, hold: hold + ASSIED - 1 + i * .3, tourne: tourne * (1 + [.16, 0, .3, .08, .4][i]!), reach: 330, }, a));
      portes = V.portes.map((q, i) => new Porteur(w, i, q, q.f, f('champ'), a, () => { w.run(ouvrir(q)); }));
      w.hotspots.push(...V.portes.map((q, i) => ({ id: 'porte' + i, x: q.x, y: q.y + 6, r: 15, enabled: true })));
      w.extraSprites.push(bord); entrer(loin ? 'champ' : (PLIS.find(q => q.id === point)?.id ?? 'start')); w.ambience.sunDir = versSoleil(foyer(ici), p.pos);
      w.audio.music('route', 4); w.audio.loop('vent', 'wind', { gain: .3 }); if (point === 'start' && !w.flags.route_vu) { w.flags.route_vu = 1; if (!w.revenu) w.run(arrivee()); }
    },
    update(_, dt) {
      const p = w.player.pos; // seuls bougent ceux du pli où l'on est
      for (const v of [...Object.values(gens), ...bancs]) if (dans(ici, v.at)) v.update(dt); if (ici.id === 'champ') for (const q of portes) q.update(dt); ponts();
      if (ici.id === 'champ' && abri === 'non' && !passe) attirer(dt); cloche.update(dt);
      if (abri === 'dessous' || abri === 'rejoint') dessous(dt);
      // ses rayons s'ouvrent en éventail : notre ombre aussi
      w.ambience.sunDir = versSoleil(foyer(ici), p);
      if (!passe && !w.player.frozen && Math.abs(p.x - ici.x - ici.passe) < ici.large + 4 && p.y < crete(ici, p.x) + (ici.id === 'champ' ? 8 : 14) && !w.retient()) w.run(franchir());
    },
    onCall(_, how) { if (ici.id === 'champ' && abri === 'non') humeur.dit(how); },
    onBook() { if (ici.id === 'champ' && abri === 'non') humeur.dit('livre'); },
    onUse(_, id) { if (id.startsWith('porte')) w.run(frapper(+id.slice(5))); },
  };
}
