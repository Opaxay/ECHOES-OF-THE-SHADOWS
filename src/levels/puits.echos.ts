/** LES DEUX SOUVENIRS DU PUITS (docs/SPOILERS.md §2) : la balle, puis l'échelle. Ils se rejouent à volonté. */
import type { DrawSprite, Puppet, SfxId } from '../core/types';
import type { EchoScene, Script, World } from './api';
import { attache, CONTACT, PUPPET_ANIMS, setAnim } from '../puppets/index';
import { Balle, SUR_TERRE } from './balle';
import { ECHELLE_OMBRE } from './puits.dessins';
import { PUITS, PUITS_GEO as G } from './puits.room';

const S = PUITS.spawn, MUR = G.wallY, PAS = 1 / 60;

export function* pendant(s: number, f: (k: number) => void): Script { for (let t = 0; t < s; t += PAS) { f(t / s); yield 0; } f(1); }
/** Montre un petit dessin le temps d'une scène, et le retire même si elle est coupée. */
function* avec(w: World, s: DrawSprite, jeu: Script): Script { w.extraSprites.push(s); try { yield* jeu; } finally { w.extraSprites = w.extraSprites.filter(q => q !== s); } }
/** Montre la scène sans jamais perdre le héros de vue. */
const cadrer = (w: World, x: number) => { const p = w.player.pos; w.camera.focus = { x: Math.max(p.x - 185, Math.min(p.x + 185, x)), y: Math.min(200, p.y - 20) }; };

/** Attend l'image où le geste en cours arrive à `nom` ; sans nom, sa fin. */
export function* jusqua(p: Puppet, nom?: string): Script { const a = PUPPET_ANIMS[p.kind][p.anim]!; if (!nom) { while (p.animTime < a.duree - 1e-6) yield 0; return; } const t = a.evts!.find(e => e.nom === nom)!.t; while (p.animTime + PAS < t) yield 0; }
/** Change de geste, éventuellement en cours de route ; `cap` : en se retournant. */
const joue = (p: Puppet, anim: string, depuis = 0, cap = p.facing) => { p.facing = cap; p.anim = anim; p.animTime = depuis; p.allure = 1; };
/** Une allure tenue jusqu'à x, sans glisser : elle quitte la patte `de` et arrive sur la patte `a` (parts du cycle), à la vitesse `fin` (px/s) que le geste suivant attend. La foulée s'allonge d'un rien pour tomber juste. */
function* file(p: Puppet, x: number, anim: string, o: { v: number; de: number; a: number; depart?: number; fin?: number; suivi?: () => void }): Script {
  const g = PUPPET_ANIMS[p.kind][anim]!, d = Math.abs(x - p.x) / (g.vitesse! * p.scale * g.duree), nat = g.vitesse! * p.scale * d / (Math.round(d - o.a + o.de) + o.a - o.de); p.allure = 1; setAnim(p, anim, { depuis: g.duree * o.de, fondu: .1 }); let v = o.depart ?? o.v;
  for (;;) { const reste = Math.abs(x - p.x), but = reste < 18 ? Math.max(o.fin ?? o.v, o.v * reste / 18) : o.v; v += Math.max(-200 * PAS, Math.min(200 * PAS, but - v)); if (reste <= v * PAS) break; p.x += p.facing * v * PAS; p.allure = v / nat; o.suivi?.(); yield 0; }
  p.x = x; p.allure = 1;
}

/** Le jeu, le rire, puis la toux. À la fin, le chien est exactement là où on le trouve aujourd'hui. */
export const ECHO_BALLE: EchoScene = {
  id: 'balle', at: { x: 214, y: 262 }, r: 210, gravure: { x: 304, y: G.wallY, z: 58, m: 'rebonds' }, sketches: ['chien_balle'],
  play(w) {
    return (function* (): Script {
      const e = w.puppet('echo_enfant', { kind: 'enfant', x: 220, screenId: 'mur', anim: 'taquine', animTime: 1.5, facing: 1, alpha: 0, fin: true }), c = w.puppet('echo_chien', { kind: 'chien', x: 258, screenId: 'mur', anim: 'joue', animTime: 1.5, facing: -1, alpha: 0, fin: true });
      const son = (id: 'child_laugh' | 'child_cough' | 'dog_happy' | 'dog_whine', x: number, gain = 1) => { w.audio.sfx(id, { x, y: MUR, gain }); };
      // une seule balle, une seule chute : il l'a dans la main, il la lance, elle ne suit plus que son élan ; dans la gueule, c'est le chien qui la dessine
      const o = new Balle(w, MUR, 'dirt', SUR_TERRE), b = S.balle!; let tour = 0;
      const vit = function* (): Script { while (o.ombre.alpha && !o.posee) { const x = o.x; o.vole(); if (!o.z && (tour += Math.abs(o.x - x)) > 6) { tour = 0; w.audio.sfx('item_rotate', { x: o.x, y: MUR, of: 'balle', on: 'dirt', gain: Math.min(.42, .1 + Math.abs(o.vx) * .011), rate: .85 + Math.abs(o.vx) * .012 }); } yield 0; } };
      const lache = (p: Puppet, point: string, vz: number, but: number) => { const m = attache(p, point)!, z = m.z - CONTACT.balle; p.forme = 0; o.part(m.x, z, o.elan(m.x, z, vz, but), vz); w.run(vit()); };
      const prend = () => { c.forme = 1; o.cache(); };
      const oeil = (p: Puppet, q: () => { x: number; z: number } | null | undefined, s = 99): Script => (function* () { for (let t = 0; t < s; t += PAS) { const v = q(); if (!v) break; p.lookAt = { x: v.x, z: v.z }; yield 0; } p.lookAt = undefined; })();
      const tete = (p: Puppet) => attache(p, 'tete')!;

      e.charge = true; o.prend(e); w.run(vit()); son('child_laugh', e.x); w.run(pendant(1.5, k => { e.alpha = c.alpha = o.ombre.alpha = Math.max(.01, Math.min(1, k * 2.4)); cadrer(w, 262); })); yield 1.1; joue(c, 'guette'); let suit = true; w.run(oeil(c, () => suit ? { x: o.x, z: o.z + 3 } : null)); yield .6;
      // il lance. Le chien la regarde passer au-dessus de lui, puis fonce : quand il plongera, elle sera là
      joue(e, 'lance_loin'); yield* jusqua(e, 'lache');
      const galop = PUPPET_ANIMS.chien.court!, brusque = PUPPET_ANIMS.chien.volte_part!, freine = PUPPET_ANIMS.chien.freine_happe!, croc = freine.evts!.find(q => q.nom === 'croc')!.t, REGARDE = .24, FOULEES = 2 * galop.duree, vite = galop.vitesse!;
      const d = o.ou(); o.lache(o.elan(d.x, d.z, 46, c.x + brusque.avance!(9) + vite * FOULEES + freine.avance!(croc) + 15.3, Math.round((REGARDE + brusque.duree + FOULEES + croc) / PAS)), 46);
      yield REGARDE; suit = false; yield 0; w.run(oeil(e, () => o.ombre.alpha ? o : null)); joue(c, 'volte_part', 0, 1); yield* jusqua(c); w.run((function* () { yield* jusqua(e); e.charge = false; joue(e, 'suit_balle'); })());
      joue(c, 'court', .8 * galop.duree); for (let t = 0; t < FOULEES - 1e-6; t += PAS) { c.x += vite * PAS; cadrer(w, c.x); yield 0; }
      joue(c, 'freine_happe'); w.run((function* () { yield* jusqua(c, 'freine'); w.burst('dust', { x: c.x + 18, y: MUR + 4, z: 1 }, 4); })()); yield* jusqua(c, 'croc'); prend(); son('dog_happy', c.x); joue(e, 'rit_souffle'); son('child_laugh', e.x, .8); w.run(oeil(e, () => c.forme ? tete(c) : null)); yield* jusqua(c);
      // il la rapporte, il la pose, il recule : encore
      joue(c, 'volte', 0, -1); yield* jusqua(c); const pose = e.x + 19.7 + 31.2; w.run((function* () { yield* jusqua(e); joue(e, 'debout'); })()); yield* file(c, pose, 'trotte_vif', { v: 74, de: .21, a: 0, depart: 26, fin: 50, suivi: () => { cadrer(w, c.x); } });
      joue(c, 'pose_balle'); yield* jusqua(c, 'lache'); lache(c, 'bouche', 0, e.x + 19.7); w.run((function* () { yield* jusqua(c); joue(c, 'joue'); yield* jusqua(c, 'aboie'); son('dog_happy', c.x, .8); })()); yield .5;
      // il se baisse pour la reprendre. Pas cette fois.
      joue(e, 'tend_tousse'); yield 1.5; joue(c, 'assied'); w.run(oeil(c, () => c.anim === 'reprend_balle' ? null : tete(e))); yield* jusqua(e);
      // plus la force : il longe le mur, il se couche. Le chien reprend la balle, au cas où.
      joue(e, 'se_retourne', 0, -1); w.run((function* () { yield* jusqua(c); joue(c, 'attend_assis'); })()); yield* jusqua(e); joue(e, 'rentre'); w.run((function* () { yield* jusqua(e); joue(e, 's_allonge'); e.allure = 1.6; })()); w.run(pendant(2, () => { cadrer(w, 230); })); yield 1.4;
      joue(c, 'reprend_balle'); c.lookAt = undefined; yield* jusqua(c, 'croc'); prend(); yield* jusqua(c); yield* file(c, 232.4, 'trotte', { v: 34, de: .25, a: .75, depart: 14, fin: 14 }); joue(c, 'debout'); yield .45; joue(c, 'offre_balle'); yield* jusqua(c, 'lache');
      // posée sur lui, elle tient un instant. Puis il respire, et elle s'en va vers l'eau. Le chien la regarde ; il ne court pas après.
      const m = attache(c, 'bouche')!; c.forme = 0; o.relief = { x: m.x - 1, z: 8, l: 8 }; o.part(m.x, m.z - CONTACT.balle, 0, 0); w.run(vit()); yield .6; o.vx = o.elan(o.x, o.z, 0, b.x); w.run(oeil(c, () => o, 1.4)); yield 1;
      joue(c, 'gemit', 2.2); son('dog_whine', c.x); yield 1.25;
      joue(c, 'enjambe'); yield* jusqua(c); joue(c, 'volte', 0, 1); yield* jusqua(c); joue(c, 'se_couche'); w.run((function* () { yield* jusqua(c); joue(c, 'couche'); })());
      yield* pendant(1.9, k => { o.ombre.alpha = Math.min(1, (1 - k) * 3); e.alpha = 1 - k; });
      if (w.objects.some(o => o.model === 'balle' && o.pos.x === b.x && o.pos.y === b.y)) { w.burst('splash', { ...b, z: 2 }, 5); w.audio.sfx('drip', { ...b, gain: 1, rate: .7 }); } yield .5;
    })();
  },
};

/** L'échelle entière, l'enfant qui descend rejoindre son chien, l'échelle qui lâche. À genoux dessous, il regarde là-haut, et il pleure. */
export const ECHO_ECHELLE: EchoScene = {
  id: 'echelle', at: { x: 566, y: 262 }, r: 210, gravure: { x: 520, y: G.wallY, z: 58, m: 'barreaux' }, sketches: ['enfant_echelle', 'echelle_cassee'],
  play(w) {
    const x = G.ladder.x, bas: DrawSprite = { frame: ECHELLE_OMBRE, x, y: MUR + .5, z: 0, alpha: 0 };
    return avec(w, bas, (function* (): Script {
      const c = w.puppet('echo_chien', { kind: 'chien', x: x - 36, screenId: 'mur', anim: 'regarde_haut', facing: 1, alpha: 0, fin: true }), e = w.puppet('echo_enfant', { kind: 'enfant', x: x + 5, z: 69, screenId: 'mur', anim: 'descend_barreau', facing: 1, alpha: 0, allure: 0, fin: true });
      const son = (id: 'dog_bark' | 'dog_whine' | 'child_cough' | 'step_wood' | 'step_cloth' | 'knock' | 'plank_fall' | 'child_sob', gain = 1, rate = 1, takes?: number[]) => { w.audio.sfx(id, { x, y: MUR, gain, rate, takes }); };
      let suit = true; w.run((function* () { while (suit) { const t = attache(e, 'tete')!; c.lookAt = { x: t.x, z: t.z }; yield 0; } c.lookAt = undefined; })());
      yield* pendant(1.2, k => { bas.alpha = c.alpha = Math.min(1, k * 2); cadrer(w, x - 40); }); son('dog_bark', .6, 1.15); w.run(pendant(.5, k => { e.alpha = k; }));
      /** `n` barreaux de plus */
      const descend = function* (n: number, allure: number): Script { joue(e, 'descend_barreau'); e.allure = allure; const T = PUPPET_ANIMS.enfant.descend_barreau!, pose = T.evts![0]!.t; for (let i = 0; i < n; i++) { while (e.animTime < i * T.duree + pose) yield 0; son('step_wood', .5, 1.15); while (e.animTime < (i + 1) * T.duree - 1e-6) yield 0; } };
      yield* descend(2, 1.25); joue(e, 'tousse_barreau'); yield* jusqua(e); yield* descend(2, 1.05);
      // un craquement, une seconde où rien ne bouge. Deux secousses tenues trois images (plus vite, l'œil ne voit que du flou) ; il tient les montants, il bouge avec eux
      joue(e, 'fige_barreau'); son('knock', 1, .6); w.camera.shake(1.5, .15); w.run(pendant(.2, k => { const d = k < 1 && k * 4 % 2 < 1 ? 1 : 0; bas.x = x + d; e.x = x + 5 + d; })); yield* jusqua(e);
      suit = false; w.audio.sfx('fond_craque' as SfxId, { x, y: MUR, gain: 1.6, takes: [5] }); joue(e, 'tombe_assis'); joue(c, 'bondit_arriere'); w.run(pendant(.3, k => { bas.z = -20 * k * k; bas.alpha = 1 - k * k; }));
      yield* jusqua(e, 'sol'); w.camera.shake(3, .3); w.burst('dust', { x, y: MUR + 6, z: 2 }, 14); son('plank_fall', .7, 1.1); yield* jusqua(e, 'assis'); son('step_cloth', .8, .7); yield .5;
      // le chien d'abord, à pas comptés. Puis il se met à genoux, il tend la main vers là-haut, où il n'y a plus rien
      joue(c, 'approche_renifle'); yield* jusqua(e); joue(e, 'pleure_genoux'); w.run((function* () { while (e.anim === 'pleure_genoux') { cadrer(w, x - 20); yield 0; } })()); yield* jusqua(e, 'genoux'); son('step_cloth', .6, .8); yield* jusqua(e, 'pleure'); son('child_sob', 1, 1, [2]); w.run((function* () { yield* jusqua(e, 'mains'); son('child_sob', .8, 1, [3]); yield* jusqua(e, 'encore'); son('child_sob', .85, 1, [1]); })());
      // le chien vient s'asseoir contre lui, et lui parle à sa façon
      w.run((function* () {
        yield .9; yield* file(c, e.x - 29, 'marche', { v: 15, de: .1, a: .6, depart: 6 }); joue(c, 'assied'); yield* jusqua(c); joue(c, 'attend_assis'); son('dog_whine', .6);
        while (c.alpha > .01) { const t = attache(e, 'tete')!; c.lookAt = { x: t.x, z: t.z }; yield 0; }
      })());
      // une larme de temps en temps, qui brille en tombant
      w.run((function* () { yield .5; for (let n = 0; e.alpha > .9; n++, yield .5 + n * 7 % 5 * .1) { const t = attache(e, 'tete')!; w.burst('larme', { x: t.x + 4, y: MUR + 3, z: t.z - 1 }, 1); } })());
      yield* jusqua(e, 'encore'); yield 1.5; yield* pendant(2.4, k => { e.alpha = c.alpha = Math.min(1, (1 - k) * 1.5); }); yield .3;
    })());
  },
};
