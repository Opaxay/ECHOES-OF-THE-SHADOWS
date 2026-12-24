/**
 * LE PUITS. Réveil, premier témoin, remonter. Aucun mot : la règle du jeu s'apprend en regardant un chien.
 * La vérité du lieu est dans docs/SPOILERS.md §3 ; rien ici ne doit la souligner.
 */
import type { DrawSprite, PlacedObject, Rect, RGB, Vec2 } from '../core/types';
import type { Level, Script, World } from './api';
import { Chien, type Disque } from './puits.chien';
import { CLOCHETTE, echelle } from './puits.dessins';
import { ECHO_BALLE, ECHO_ECHELLE, pendant } from './puits.echos';
import { PUITS, PUITS_GEO as G } from './puits.room';
import { Silences } from './puits.silences';

const S = PUITS.spawn, MUR = G.wallY, PAS = 1 / 60;
const BARREAUX: Rect = { x: G.ladder.x - G.ladder.half, y: 0, w: G.ladder.half * 2, h: G.ladder.z0 };
/** Là où l'on cherche l'échelle d'ombre : un peu plus large que l'échelle, pour voir ce qui la salit. */
const CADRE: Rect = { x: BARREAUX.x - 28, y: 0, w: BARREAUX.w + 56, h: G.ladder.z0 + 2 };
const GALERIE: Rect = { x: G.gallery.x - G.gallery.half, y: 180, w: G.gallery.half * 2, h: MUR - 180 };
const OBJETS = ['balle', 'chaise', 'branche', 'cage', 'manteau', 'cerfvolant'] as const;
const GARDES: readonly string[] = ['manteau', 'cerfvolant'];
const POSE: Partial<Record<(typeof OBJETS)[number], [yaw: number, flip: 0 | 1 | 2]>> = { chaise: [3, 0], branche: [14, 0], cage: [1, 0], manteau: [0, 2], cerfvolant: [0, 2] };
const serre = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));

export default function puits(): Level {
  let chien!: Chien, silences!: Silences, w!: World, musique = '', compose = 0, solide = false, nord = 0, intro = false, tenue = 0, partir = false, vacille = 12, vu = 0, voit = false, arrete = () => {};
  /** secondes pendant lesquelles un geste se laisse encore souffler : après la première morsure, au pied de l'échelle */
  let cloche = 0, lever = 7, agite = false, visee: Vec2 | null = null;
  /** objets posés par le joueur : autour d'eux, la musique devient celle du théâtre */
  const poses = new Set<number>(), vraie: DrawSprite = { frame: echelle(98), x: G.ladder.x, y: MUR - 3, z: 98 };
  const jouer = (id: 'puits' | 'theatre' | 'echo' | 'silence', fondu: number) => { if (musique !== id) { musique = id; w.audio.music(id, fondu); } };

  /** Ces objets peuvent désormais se prendre. */
  function rendre(ids: readonly string[]) { for (const o of w.objects.filter(q => ids.includes(q.model))) { w.removeObject(o.uid); w.addObject(o.model, o.pos, o.yaw, o.flip); } }

  // ───── ce que voit le témoin ─────
  /** Ombre de la balle au mur : posée, tenue, ou promenée au bout du regard. On calcule où elle devrait tomber, puis on regarde si elle y est vraiment. */
  function disque(): Disque | null {
    const vise = w.aimed, balles: PlacedObject[] = w.objects.filter(o => o.model === 'balle'); for (const o of [w.held, vise]) if (o?.model === 'balle') balles.push(o);
    // en main et sous le regard, elle fait deux ronds : il suit celui qu'on vient de bouger
    const p = w.player; if (!vise || Math.hypot(p.vel.x, p.vel.y) > 20) agite = false; else if (visee && Math.hypot(vise.pos.x - visee.x, vise.pos.y - visee.y) > .8) agite = true; visee = vise && { ...vise.pos };
    let mieux: Disque | null = null, prix = Infinity;
    for (const b of balles) for (const l of w.allLights()) {
      if (!l.castsShadow || l.intensity < .3 || b.pos.y > l.pos.y - 5 || l.pos.y < MUR + 8) continue;
      const k = (l.pos.y - MUR) / (l.pos.y - b.pos.y), r = 5 * k, x = l.pos.x + (b.pos.x - l.pos.x) * k, z = l.pos.z + (b.pos.z + 5 - l.pos.z) * k;
      if (r > 42 || z + r < 4 || z - r > 140 || x < G.butL.x1 + 4 || x > G.butR.x0 - 4) continue;
      // arrondi : un cadre qui glisse à chaque pas serait une question nouvelle, donc chère
      const x0 = Math.floor((x - r - 5) / 8) * 8, x1 = Math.ceil((x + r + 5) / 8) * 8, h = Math.ceil((z + r + 5) / 8) * 8;
      const m = w.findShape('disque', 'mur', { x: x0, y: 0, w: x1 - x0, h }, { strict: w.threshold(1, 'confiance'), aimed: b === vise });
      // un rond d'une autre provenance (le tas, un pot) n'est pas sa balle
      if (!m || Math.abs(m.x - x) > r * .5 + 2) continue;
      const vrai = b !== vise, cout = Math.abs(m.x - chien.p.x) + (vrai === agite ? 300 : 0); if (cout < prix) { prix = cout; mieux = { vrai, x: m.x, z: m.z + m.heightPx - m.widthPx / 2, r: m.widthPx / 2 }; }
    }
    return mieux;
  }
  /** 1 et plus : l'ombre prolonge vraiment l'échelle cassée. `aimed` compte aussi l'objet qu'on s'apprête à poser. */
  function echelleOmbre(aimed: boolean): number {
    if (w.flags.puits_echelle) return 0;
    const m = w.findShape('echelle', 'mur', CADRE, { loose: true, aimed, fit: { x0: BARREAUX.x, x1: BARREAUX.x + BARREAUX.w, top: G.ladder.z0 } }); return m ? m.score / w.threshold(.6, 'confiance') : 0;
  }
  /** Le tas, sous sa seule lumière juste : personne n'en dit rien. Un cri, au loin, une fois. */
  function guetter() {
    const f = w.allLights().find(l => l.id === 'lanterne'), t = S.tas_puits!;
    if (w.flags.puits_vu || !f || Math.hypot(f.pos.x - t.x - 24, f.pos.y - t.y - 36) > 12 || !w.findShape('passeur', 'mur', { x: 336, y: 0, w: 64, h: 48 })) { vu = 0; return; }
    if ((vu += PAS) < 1.4) return; w.flags.puits_vu = 1; w.audio.sfx('crow', { x: 420, y: -200, gain: .35, rate: .92 });
  }

  // ───── réveil ─────
  function* jusque(f: () => boolean, s: number): Script { for (let t = 0; t < s && !f(); t += PAS) yield 0; }
  function* reveil(): Script {
    const p = w.player, t = S.tas_puits!, haut = 20, tinte: DrawSprite = { frame: CLOCHETTE, x: 0, y: 0, z: 0, alpha: 0 };
    jouer('silence', .1); p.frozen = true; p.anim = 'wake'; p.animSpeed = 0; w.camera.focus = { x: 368, y: 60 }; w.camera.snap();
    yield 1.1; w.audio.sfx('drip', { x: 330, y: 250, gain: .9 }); yield 1.5; w.audio.sfx('drip', { x: 420, y: 270, gain: .7, rate: .85 }); yield 1.1; w.audio.sfx('drip', { ...S.hero!, gain: 1, rate: 1.1 }); yield .5;
    // du jour lointain jusqu'au fond
    w.run(w.fade(0, 4.5)); yield 2.2; yield* pendant(5.5, k => { w.camera.focus = { x: 368, y: 60 + 146 * k * k * (3 - 2 * k) }; }); yield .8;
    w.crow({ x: t.x + 4, y: t.y + 1 }, { z: haut, seconds: 5.2 }); w.extraSprites.push(tinte);
    const porte = () => { const c = w.crowAt; if (c) Object.assign(tinte, { x: Math.round(c.x + c.facing * 6), y: c.y + 2, z: Math.round(c.z + 4), alpha: 1 }); };
    yield* jusque(() => { porte(); const c = w.crowAt; return !c || (c.z <= haut + .5 && Math.abs(c.x - t.x - 4) < 1); }, 5); yield* pendant(1.5, porte);
    const z0 = tinte.z!; yield* pendant(.22, k => { tinte.z = z0 - 8 * k * k; }); w.audio.sfx('bell', { ...t, gain: .22, rate: 1.7 }); w.extraSprites = w.extraSprites.filter(q => q !== tinte);
    // il regarde ce qu'il a fait. Il s'en va. Plus rien.
    yield* jusque(() => !w.crowAlive, 9); yield 2.8;
    p.animSpeed = 1; yield 6.7; p.anim = 'look_up'; yield 1.5; p.anim = null; yield .4;
  }
  function debout() {
    const p = w.player; intro = false; p.frozen = false; p.anim = null; p.animSpeed = 1; p.facing = 's'; w.camera.focus = null; w.extraSprites = [vraie]; jouer('puits', 7); w.checkpoint('reveil');
  }
  /** Garder une touche enfoncée noircit l'image, puis saute au réveil. La relâcher rend la scène. */
  function passer(dt: number) {
    const tient = (['use', 'confirm', 'cancel', 'bell', 'lantern'] as const).some(a => w.input.held(a)); tenue = tient ? tenue + dt : Math.max(0, tenue - dt * 3);
    w.post.vignette = .35 + tenue * .6; if (tenue < 1) return;
    intro = false; arrete(); w.run((function* (): Script { yield* w.fade(1, .25); w.post.vignette = .35; debout(); w.camera.snap(); yield* w.fade(0, 1); })());
  }

  // ───── la vraie échelle ─────
  function poserEchelle(z: number) { const q = Math.round(z / 2) * 2; vraie.frame = echelle(q); vraie.z = q; vraie.y = q > 90 ? MUR - 3 : MUR + 1; }
  function* liberer(): Script {
    const at = { x: G.ladder.x, y: MUR }; w.flags.puits_echelle = 1; w.audio.sfx('chain', { x: S.crochet!.x, y: MUR }); yield .5;
    for (let z = 98, v = 0, cran = 0; z > 0; yield 0) { v += 150 * PAS; z = Math.max(0, z - v * PAS); if ((cran += v * PAS) > 13) { cran = 0; w.audio.sfx('wheel', { ...at, gain: .25, rate: 1.6 }); } poserEchelle(z); }
    w.audio.sfx('gate', at); w.camera.shake(5, .5); w.input.rumble(.6, .3, 220); w.burst('dust', { x: at.x, y: MUR + 6, z: 1 }, 18); yield* pendant(.24, k => { poserEchelle(3 * Math.sin(k * Math.PI)); });
    w.setLadder('vraie', true, BARREAUX, 'mur'); w.checkpoint('remonte'); yield 1.6; w.crow(S.corbeau!, { z: G.butR.z1, seconds: 1e4 });
  }

  // ───── partir ─────
  /** Ce qu'on laisse derrière soi, vu d'en haut. */
  function* adieu(): Script {
    const p = w.player, prise = p.bag.includes('balle'), bougie = w.braziers[0]!.lit, pas = (gain: number) => { w.audio.sfx('step_stone', { ...p.pos, gain }); };
    p.frozen = true; p.facing = 'n'; pas(.8); yield .45; p.visible = false; w.lantern.lit = false; pas(.5); yield .5; pas(.25); yield .6;
    // la flamme partie, il ne reste que ce qu'on lui a laissé
    const joue = !prise && bougie && chien.joue; w.camera.focus = { x: chien.p.x + (joue ? 20 : 0), y: 178 }; jouer('silence', 1.5); yield 2.2;
    w.flags.puits_chien = joue ? 1 : prise ? -1 : 0;
    if (joue) { w.weigh(.35); yield 3.6; } else { w.weigh(prise ? (bougie ? -.2 : -.3) : bougie ? .1 : -.1); yield 1; chien.hurler(); yield 3.6; }
    w.goto('lavoir', 'start');
  }
  function sortie(dt: number) {
    const p = w.player; if (partir || p.z < G.gallery.z - 1 || p.frozen) { nord = 0; return; }
    // on n'y entre pas en finissant de grimper : il faut le vouloir
    nord = p.pos.y < GALERIE.y + 3 && w.input.move.y < -.4 ? nord + dt : 0; if (nord < .35) return; nord = 0;
    if (p.hasLantern && w.lantern.lit) { partir = true; w.run(adieu()); return; }
    // sans flamme, ce noir-là ne se traverse pas
    w.run((function* (): Script { p.frozen = true; p.anim = 'look_up'; yield .9; p.anim = null; p.facing = 's'; p.vel = { x: 0, y: 90 }; w.audio.sfx('cape', p.pos); w.audio.sfx('step_stone', { ...p.pos, gain: .6, delay: .14 }); yield .3; p.frozen = false; })());
  }

  function ambiance(dt: number) {
    // le mur est la scène : tant qu'on est devant, l'image le garde entier ; elle ne descend qu'avec nous vers le sud
    w.camera.bounds = { x: 0, y: 0, w: PUITS.art.w, h: serre(367 + (w.player.pos.y - 330) * 1.1, 367, PUITS.art.h) };
    const l = w.lantern, autour = (o: PlacedObject) => poses.has(o.uid) && Math.hypot(o.pos.x - l.pos.x, o.pos.y - l.pos.y) < 120;
    if (!intro && !partir && !w.player.frozen) {
      compose = serre(compose + (!l.carried && l.lit && (w.held !== null || w.objects.some(autour)) ? dt : -dt * .4), 0, 4);
      if (w.inEcho) jouer('echo', 1.2); else if (silences.muet) jouer('silence', .05); else { w.camera.focus = null; if (compose > (musique === 'theatre' ? .1 : 1.6)) jouer('theatre', 3); else jouer('puits', musique === 'silence' ? 9 : 4); }
    }
    // tout là-haut, la lumière hésite parfois, à peine, comme ferait une flamme
    vacille -= dt; if (vacille < -.5) vacille = 14 + 20 * Math.abs(Math.sin(w.time));
    const k = vacille < 0 ? 1 - .16 * Math.sin(-vacille * 2 * Math.PI) ** 2 : 1, a = w.ambience, r = PUITS.ambience; a.sunColor = r.sunColor.map(c => c * k) as RGB; a.shafts.forEach((s, i) => { s.strength = r.shafts[i]!.strength * k; });
  }

  return {
    id: 'puits', room: PUITS, echoes: [ECHO_BALLE, ECHO_ECHELLE],
    init(monde, point) {
      w = monde; const p = w.player, f = w.flags; if (point === 'remonte') f.puits_echelle = f.puits_ami = 1; if (point === 'ami') f.puits_ami = 1;
      const ami = !!f.puits_ami, debut = point !== 'ami' && point !== 'remonte';
      for (const id of OBJETS) if (!p.bag.includes(id)) w.addObject(id, { ...S[id]!, z: 0 }, ...(POSE[id] ?? [0, 0]), { pickable: ami });
      w.addObject('tas_puits', { ...S.tas_puits!, z: 0 }); w.braziers.push({ id: 'bougie', model: 'bougie', pos: { ...S.bougie! }, lit: false, radius: 112 });
      silences = new Silences(w); if (!ami) silences.garder();
      chien = new Chien(w, {
        foyer: S.chien!.x, echelle: G.ladder.x, x: S.chien!.x, ami,
        onChasse: () => { cloche = 9; },
        // il ne garde plus rien contre nous : on peut toucher à ce qu'il gardait
        onAmi: () => { f.puits_ami = 1; silences.ouvrir(); rendre(GARDES); w.checkpoint('ami'); },
      });
      w.hotspots.push({ id: 'crochet', x: 590, y: MUR - 6, r: 26, enabled: false, hint: true });
      w.setLadder('reste', true, { x: BARREAUX.x, y: G.ladder.z0, w: BARREAUX.w, h: G.gallery.z - G.ladder.z0 }, 'mur'); w.setPlatform('galerie', true, GALERIE, G.gallery.z);
      w.extraSprites.push(vraie); if (f.puits_echelle) { poserEchelle(0); w.setLadder('vraie', true, BARREAUX, 'mur'); w.crow(S.corbeau!, { z: G.butR.z1, perched: true, seconds: 1e4 }); }
      voit = !debut; if (debut) { p.hasLantern = false; Object.assign(w.lantern, { lit: false, carried: false, pos: { ...S.lantern!, z: 0 } }); }
      if (point === 'start') { intro = true; arrete = w.run((function* (): Script { yield* reveil(); debout(); })()); } else jouer('puits', 3);
    },
    update(_, dt) {
      const p = w.player, d = disque(), note = echelleOmbre(false) / (solide ? .8 : 1), presque = Math.max(note, w.aimed ? Math.min(.95, echelleOmbre(true)) : 0), libre = !!w.flags.puits_echelle, perdue = libre && p.bag.includes('balle'), pied = Math.hypot(p.pos.x - G.ladder.x, p.pos.y - MUR); if (intro) passer(dt);
      chien.update(dt, { disque: d, echelle: presque, depart: perdue && (p.z > 8 || pied < 60), perdue });
      if (d) w.setBelief('balle', chien.joue ? .75 : chien.etat === 'eveil' ? .4 : 0, { x: d.x - d.r - 1, y: Math.max(0, d.z - d.r - 1), w: d.r * 2 + 2, h: d.r + 1 + Math.min(d.r + 1, d.z) }); else w.setBelief('balle', 0, CADRE);
      // la lanterne d'abord : rien d'autre ne s'offre à la main tant qu'on est dans le noir
      if (p.hasLantern && !voit) { voit = true; rendre(OBJETS.filter(id => !GARDES.includes(id))); }
      // la lisière frémit à l'approche ; elle ne tient que par le regard du chien
      solide = note >= 1 && chien.croit >= (solide ? .35 : 1); w.setSolidShadow('echelle', solide, BARREAUX, false, 'mur');
      w.setBelief('presque', solide || libre ? 0 : chien.croit > 0 ? .25 + .5 * chien.croit : presque > .35 ? Math.min(1, presque) * (.13 + .07 * Math.sin(w.time * 7)) : 0, BARREAUX);
      w.hotspots[0]!.enabled = !libre && p.z >= G.gallery.z - 1;
      if (!p.frozen && !w.inEcho) { if (cloche > 0) { cloche -= dt; if (!w.flags.echo_balle) w.hint('bell'); } else if (lever > 0 && !libre && p.hasLantern && pied < 50) { lever -= dt; w.hint('raise'); } }
      sortie(dt); guetter(); silences.update(dt); ambiance(dt);
    },
    onUse(_, id) { if (id === 'crochet') w.run(liberer()); },
    onPick(_, o) {
      poses.delete(o.uid); if (!GARDES.includes(o.model)) return;
      // la toile glisse longtemps sur ce qu'elle couvrait
      w.audio.sfx('cape', { ...S.corps!, gain: 1.3, rate: .6, delay: .2 }); chien.tressaillir();
    },
    onPlace(_, o) { poses.add(o.uid); },
    onPuppetEvent(_, id, ev) {
      if (id === 'chien') { chien.bruit(ev); if (ev === 'gemit') silences.plainte(); return; } const at: Vec2 = { x: w.puppets.get(id)?.x ?? 0, y: MUR };
      if (ev === 'toux') w.audio.sfx('child_cough', { ...at, gain: .7 }); else if (ev === 'aboie') w.audio.sfx('dog_happy', { ...at, gain: .6 });
    },
  };
}
