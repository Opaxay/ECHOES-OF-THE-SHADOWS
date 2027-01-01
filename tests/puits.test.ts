/** Le Puits joué de bout en bout par de vraies entrées, et les façons de s'y perdre : si ce test passe, on ne reste jamais au fond. */
import { describe, expect, it } from 'vitest';
import type { SaveData, SfxOpts, Silence } from '../src/core/types';
import { MODELS } from '../src/art/models/index';
import { createInput } from '../src/input/input';
import puits from '../src/levels/puits';
import { PUITS, PUITS_GEO as G } from '../src/levels/puits.room';
import { createWorld } from '../src/world/index';
import { quietAudio } from '../src/world/quiet';
import { Robot } from '../src/world/robot';

/** Ce qu'on entendrait : chaque son avec son instant et le silence qui pesait sur lui, `tu` = le silence en cours. */
function oreille() {
  const sons: { id: string; o: SfxOpts; t: number; tu: Silence | null }[] = [], o = { tu: null as Silence | null, retour: -1, t: 0, vent: 0, musique: '', sons, depuis: (n: number) => sons.slice(n).map(s => s.id) };
  const audio = { ...quietAudio(), sfx: (id: string, q: SfxOpts = {}) => { sons.push({ id, o: q, t: o.t, tu: o.tu }); }, hush: (s: Silence | null, back = -1) => { o.tu = s; if (!s) o.retour = back; }, music: (id: string) => { o.musique = id; }, loop: (k: string, _: string, q: SfxOpts | null) => { if (k === 'margelle') o.vent = q?.gain ?? 0; }, update: (dt: number) => { o.t += dt; } };
  return { o, audio };
}
function start(point: string) {
  const { o: son, audio } = oreille(), saves: SaveData[] = [], gone: string[] = [], input = createInput(), w = createWorld({ audio, input, models: MODELS, onSave: d => { saves.push(d); }, onGoto: l => { gone.push(l); } });
  w.enter(puits(), point); const r = new Robot({ world: w, input, step: () => { input.update(); w.step(); audio.update(1 / 60); } }); r.wait(1);
  const pousse = (y: number, f: () => boolean, s = 12) => { input.injectMove({ x: 0, y }); const ok = r.until(f, s); input.injectMove({ x: 0, y: 0 }); r.wait(.2); return ok; };
  return { w, r, input, son, saves, gone, pousse, chien: () => w.puppets.get('chien')!, monte: () => { r.walkTo(G.ladder.x, G.wallY + 10); return pousse(-1, () => w.player.z >= G.gallery.z - .1); }, sort: () => { pousse(-1, () => w.player.frozen, 3); return r.until(() => gone.length > 0, 12); } };
}
type Partie = ReturnType<typeof start>;
const compose = ({ r }: Partie) => { expect(r.pick('balle') && r.pick('chaise')).toBe(true); expect(r.putLantern(572, 298)).toBeLessThan(3); expect(r.place('chaise', 572, 262, 8)).not.toBeNull(); expect(r.place('balle', 542, 224)).not.toBeNull(); r.walkTo(600, 300); r.wait(7); };

describe('le puits', { timeout: 60_000 }, () => {
  it('le réveil se joue en entier : aucun appui, gardé ou répété, ne le coupe ni ne le presse', () => {
    const duree = (geste: (r: Partie['r'], i: number) => void) => { const { w, r } = start('start'); let i = 0; for (; w.player.frozen && i < 3600; i++) { geste(r, i); r.wait(1 / 60); } return i; };
    const nue = duree(() => {}); expect(nue).toBeGreaterThan(300); expect(nue).toBeLessThan(3600);
    for (const a of ['cancel', 'use', 'confirm', 'bell'] as const) { expect(duree((r, i) => { if (i === 30) r.press(a, true); }), a).toBe(nue); expect(duree((r, i) => r.press(a, i % 20 < 8)), a).toBe(nue); }
  });
  it('le réveil fini, le gardien repousse, la balle l\'apprivoise', () => {
    const { w, r, saves, chien } = start('start'); expect(w.player.frozen).toBe(true); expect(r.until(() => !w.player.frozen, 60)).toBe(true); expect(saves.at(-1)?.checkpoint).toBe('reveil'); expect(r.find('balle')).toBeNull(); expect(r.takeLantern()).toBe(true); r.wait(.2); expect(r.find('balle')).not.toBeNull();
    r.walkTo(256, 258); for (let i = 0; i < 200 && !w.player.frozen; i++) r.walkTo(214, 236, { seconds: .05 }); expect(chien().scale).toBeGreaterThan(1.7); r.until(() => !w.player.frozen, 3); expect(Math.hypot(w.player.pos.x - 192, w.player.pos.y - 204)).toBeGreaterThan(90);
    expect(r.echo(30)).toBe(true); r.pick('balle'); r.putLantern(300, 272); r.walkTo(330, 228); expect(r.until(() => !!w.flags.puits_ami, 8)).toBe(true); expect(saves.at(-1)?.checkpoint).toBe('ami');
    r.wait(4); expect(Math.abs(chien().x - 345)).toBeLessThan(32);
  });
  it('l\'échelle d\'ombre ne porte que sous le regard du chien ; en haut, la vraie descend ; la balle laissée devant la bougie', () => {
    const p = start('ami'), { w, r, saves, gone, chien } = p; compose(p); expect(r.state().solids).toContain('echelle'); expect(p.monte()).toBe(true);
    p.pousse(-1, () => false, 1); r.until(() => !w.player.frozen, 6); r.wait(.5); expect(gone).toHaveLength(0); expect(w.rappel).toBe(1);                                        // sans lanterne, il n'entre pas dans le noir
    expect(r.use('crochet')).toBe(true); expect(r.until(() => saves.at(-1)?.checkpoint === 'remonte' && !w.player.frozen, 8)).toBe(true); p.pousse(1, () => w.player.z < .1);
    expect(r.takeLantern() && r.pick('balle')).toBe(true); expect(r.place('balle', 236, 222)).not.toBeNull(); expect(r.kindle('bougie')).toBe(true); r.wait(3); expect(Math.abs(chien().x - 236)).toBeLessThan(32);
    expect(p.monte()).toBe(true); expect(p.sort()).toBe(true); expect(gone).toEqual(['lavoir']); expect(w.grace).toBeCloseTo(.35); expect(w.flags.puits_chien).toBe(1);
    expect(p.son.sons.map(q => q.id)).toEqual(expect.arrayContaining(['grip', 'touch', 'chain', 'step_wood', 'plank_fall', 'brazier_light'])); // chaque geste du lieu s'entend
  });
  it('sans le chien, l\'échelle d\'ombre casse, et chaque fois on voit pourquoi : il gémit vers elle, dans la même image que nous', () => {
    const { w, r, input, son, chien } = start('ami'); expect(r.pick('balle') && r.pick('chaise')).toBe(true); r.putLantern(572, 298); expect(r.place('chaise', 572, 262, 8)).not.toBeNull(); r.wait(3); expect(r.state().solids).not.toContain('echelle');
    for (const fois of [1, 2, 3]) {
      r.walkTo(G.ladder.x, G.wallY + 10); const n = son.sons.length; input.injectMove({ x: 0, y: -1 }); expect(r.until(() => w.player.frozen, 3), `essai ${fois}`).toBe(true); input.injectMove({ x: 0, y: 0 }); let gemit = 0, ensemble = 0;
      for (let i = 0; i < 600 && w.player.frozen; i++) { r.step(1); if (chien().anim === 'gemit' && chien().facing === 1 && (chien().lookAt?.x ?? 0) > chien().x) gemit++; { const x = w.cameraPos.x; if (chien().x > x && chien().x < x + 480 && w.player.pos.x > x && w.player.pos.x < x + 480) ensemble++; } }
      expect(son.depuis(n)).toEqual(expect.arrayContaining(['belief_break', 'dog_whine'])); for (let i = 0; i < 90; i++) { r.step(1); if (chien().anim === 'gemit') gemit++; } expect(gemit, `essai ${fois}`).toBeGreaterThan(45); expect(ensemble).toBeGreaterThan(60); expect(chien().x).toBeGreaterThan(400); expect(chien().x).toBeLessThan(430); expect(w.player.frozen).toBe(false);
    }
    r.wait(14); expect(chien().x).toBeLessThan(230); expect(r.state().solids).not.toContain('echelle');
  });
  it('il n\'y a qu\'une échelle : la même en haut, dans sa chute et au sol ; elle tombe devant la corniche, et le choc s\'entend quand elle touche', () => {
    const p = start('ami'), { w, r, son } = p; compose(p); const la = () => w.extraSprites.filter(q => q.x === G.ladder.x && q.frame.surface.albedo.w === 32); expect(la()).toHaveLength(1); const seule = la()[0]!, haut = seule.z ?? 0; expect(haut).toBe(G.gallery.z); expect(seule.y).toBeLessThan(G.wallY);
    expect(p.monte()).toBe(true); expect(r.use('crochet')).toBe(true); let sol = -1, avant = haut, saute = 0; const n = son.sons.length;
    for (let i = 0; i < 300; i++) {
      r.step(1); const z = seule.z ?? 0; expect(la()).toEqual([seule]); if (z < haut && seule.y !== undefined) expect(seule.y, 'devant la corniche').toBeGreaterThan(G.wallY + 5);
      if (sol < 0 && z === 0) sol = son.t; if (sol >= 0) saute = Math.max(saute, z); expect(avant - z).toBeLessThan(9); avant = z;
    }
    expect(sol).toBeGreaterThan(0); expect(saute).toBeGreaterThan(0); expect(saute).toBeLessThan(5); expect(seule.z).toBe(0); // un rebond, un seul, et elle ne bouge plus
    const choc = son.sons.slice(n).filter(q => q.id === 'plank_fall'); expect(choc).toHaveLength(1); expect(Math.abs(choc[0]!.t - sol)).toBeLessThan(.04); expect(w.player.frozen).toBe(false); expect(p.saves.at(-1)?.checkpoint).toBe('remonte');
    const q = start('remonte'), posee = q.w.extraSprites.find(e => e.x === G.ladder.x && e.frame.surface.albedo.w === 32)!; expect(posee.z).toBe(0); expect(posee.y).toBe(seule.y); expect(posee.frame).toBe(seule.frame); // reprise : la même, au même endroit
  });
  it('presque juste suffit : l\'ombre tire la chaise à elle, et tout ce qui se ramasse tient dans le sac', () => {
    for (const [dx, dy] of [[5, 0], [-5, 2], [4, -6], [-3, 5]] as const) {
      const p = start('ami'), { r, w } = p; expect(r.pick('balle') && r.pick('chaise')).toBe(true); r.putLantern(572, 298); const c = r.place('chaise', 572 + dx, 262 + dy, 8)!; expect(c).not.toBeNull(); r.place('balle', 542, 224); r.walkTo(600, 300); r.wait(7);
      const m = w.findShape('echelle', 'mur', { x: 520, y: 0, w: 104, h: 70 }, { loose: true })!; expect(Math.abs(m.x - G.ladder.x)).toBeLessThan(3.5); expect(r.state().solids).toContain('echelle');
    }
    expect(start('ami').w.objects.filter(o => ['balle', 'chaise', 'manteau', 'cerfvolant', 'branche', 'cage'].includes(o.model))).toHaveLength(4);
  });
  it('le chien ne quitte pas des yeux une balle posée, même quand le sol coupe son ombre', () => {
    for (const [x, y] of [[309, 240], [300, 222], [350, 250]] as const) {
      const p = start('ami'), { r, chien } = p; r.pick('balle'); r.putLantern(330, 290); expect(r.place('balle', x, y)).not.toBeNull(); r.wait(4); const mur = 330 + (x - 330) * (290 - G.wallY) / (290 - y); let loin = 0;
      for (let i = 0; i < 240; i++) { r.step(1); loin = Math.max(loin, Math.abs(chien().x - mur)); expect(['rentre', 'gemit', 'tourne_en_rond']).not.toContain(chien().anim); } expect(loin).toBeLessThan(48);
    }
  });
  it('une fois en place, la chaise ne bouge plus et ne fait plus de bruit', () => {
    for (const [dx, dy] of [[0, 0], [3, 2], [-3, -2], [2, -3]] as const) {
      const { r, w, son } = start('ami'); r.pick('balle'); r.pick('chaise'); r.putLantern(572, 298); const c = r.place('chaise', 572 + dx, 262 + dy, 8)!; r.place('balle', 542, 224); r.walkTo(600, 300); r.wait(1.5);
      const la = { ...w.object(c.uid)!.pos }, n = son.sons.length; for (let i = 0; i < 600; i++) { r.step(1); const p = w.object(c.uid)!.pos; expect(Math.hypot(p.x - la.x, p.y - la.y), `${dx} ${dy} image ${i}`).toBeLessThan(.05); }
      expect(son.sons.slice(n).filter(s => s.o.of === 'chaise')).toHaveLength(0); expect(r.state().solids, `${dx} ${dy}`).toContain('echelle');
    }
  });
  it('la chaise encore en main : l\'ombre frémit, mais ne porte personne', () => {
    const p = start('ami'), { r, w } = p; r.pick('balle'); r.pick('chaise'); r.putLantern(572, 298); r.place('balle', 542, 224); r.walkTo(600, 292); for (let k = 0; k < 4 && w.hand.item !== 'chaise'; k++) r.tap('slotNext'); w.hand.pose[w.player.slot] = { yaw: 8, flip: 0 }; r.aim(572, 262); r.wait(5);
    expect(w.held?.model).toBe('chaise'); expect(r.state().solids).not.toContain('echelle'); expect(w.beliefs.scene().some(g => g.amount > .3 && g.rect.x === G.ladder.x - G.ladder.half)).toBe(true);
  });
  it('la balle emportée : il suit jusqu\'au pied de l\'échelle, s\'y dresse, et reste', () => {
    const p = start('remonte'); expect(p.r.pick('balle')).toBe(true); expect(p.monte()).toBe(true); expect(p.sort()).toBe(true); expect(p.w.grace).toBeCloseTo(-.3); expect(p.chien().anim).toBe('appelle'); expect(Math.abs(p.chien().x - G.ladder.x)).toBeLessThan(30);
  });
  it('sans chien, la même ombre n\'est qu\'une ombre', () => {
    const p = start('ami'), { r, w } = p; r.pick('chaise'); r.putLantern(572, 298); r.place('chaise', 572, 262, 8); r.wait(6); expect(r.state().solids).not.toContain('echelle');
    // il se hisse d'un pas, elle cède ; la première fois l'image va jusqu'à celui qui manque, et encore ensuite, en plus court
    for (const [fois, montre] of [[1, true], [2, true]] as const) {
      r.walkTo(G.ladder.x, G.wallY + 10); r.wait(1); let haut = 0, vers = false, tenu = 0; p.input.injectMove({ x: 0, y: -1 });
      for (let i = 0; i < 90 && !w.player.frozen; i++) r.step(1); p.input.injectMove({ x: 0, y: 0 }); expect(w.player.frozen, `essai ${fois}`).toBe(true);
      while (w.player.frozen && tenu++ < 360) { r.step(1); haut = Math.max(haut, w.player.z); if (w.camera.focus) vers = true; }
      expect(haut).toBeGreaterThan(6); expect(haut).toBeLessThan(10); expect(w.player.z).toBe(0); expect(w.player.frozen).toBe(false); expect(vers).toBe(montre); expect(w.camera.focus).toBeNull(); expect(r.state().solids).not.toContain('echelle');
    }
    expect(G.ladder.x - p.chien().x).toBeGreaterThan(140); // il accourt, mais il ne va pas jusqu'à elle
  });
  it('la chaise là où l\'enfant l\'a laissée : son ombre passe sur le mur, elle ne fait pas une échelle', () => {
    const p = start('ami'), { r, w } = p; r.takeLantern(); let vue = 0; expect(w.objects.find(o => o.model === 'chaise')!.pos).toMatchObject(PUITS.spawn.chaise!);
    for (let x = 470; x <= 600; x += 10) { r.walkTo(x, 252, { near: 3 }); r.wait(.3); const m = w.findShape('echelle', 'mur', { x: 470, y: 0, w: 200, h: 100 }, { loose: true }); if (m) vue = Math.max(vue, m.score); expect(r.state().solids).not.toContain('echelle'); }
    expect(vue).toBeGreaterThan(.5);
  });
  it('la flamme meurt en pleine montée : on tombe, on se relève, on recommence', () => {
    const p = start('ami'), { r, w } = p; compose(p); r.walkTo(G.ladder.x, G.wallY + 10); p.pousse(-1, () => w.player.z > 40); w.lantern.lit = false; r.wait(2); expect(w.player.z).toBe(0); expect(w.player.frozen).toBe(false); w.lantern.lit = true; r.wait(4); expect(p.monte()).toBe(true);
  });
  it('la lanterne abandonnée contre le corps, chez le gardien, se reprend toujours', () => {
    const { r, w } = start('reveil'); r.takeLantern(); r.wait(.5); r.walkTo(246, 262); r.press('veil', true); r.walkTo(222, 236, { seconds: 5, veiled: true }); r.press('veil', false); r.tap('lantern'); r.wait(3); expect(w.lantern.carried).toBe(false);
    for (let i = 0; i < 3 && !w.lantern.carried; i++) { r.until(() => !w.player.frozen, 3); r.takeLantern(); } expect(w.lantern.carried).toBe(true);
  });
  it('si l\'on s\'attarde près de l\'enfant, le monde recule sans disparaître ; une seule goutte en sortant ; le manteau s\'entend', () => {
    const { w, r, son } = start('ami'), zone = PUITS.silences![0]!; expect(son.tu).toBeNull();
    r.walkTo(200, 238); r.wait(1.6); expect(son.tu).toMatchObject({ depth: zone.depth, fade: zone.fade }); expect(zone.depth).toBeLessThan(.7); expect(zone.fade).toBeGreaterThan(3); expect(son.tu!.keep).toEqual(expect.arrayContaining(['corps', 'dog_growl', 'dog_whine', 'belief_rise']));
    const n = son.sons.length; expect(r.pick('manteau')).toBe(true); r.wait(5); expect(son.depuis(n)).toEqual(expect.arrayContaining(['item_take', 'cape', 'dog_whine'])); expect(son.sons.slice(n).find(q => q.id === 'item_take')!.o.of).toBe('manteau'); expect(son.tu).not.toBeNull();
    const m = son.sons.length; r.walkTo(200, 290); expect(son.tu).toBeNull(); expect(son.retour).toBe(zone.back);
    const goutte = son.sons.slice(m).filter(q => q.id === 'drip' && q.o.x === PUITS.spawn.corps!.x); expect(goutte).toHaveLength(1); expect(goutte[0]!.tu).toBeNull();
    r.walkTo(200, 238); r.wait(1); expect(son.tu).toBeNull(); expect(w.flags.silence_enfant).toBe(1);                 // une fois par partie
  });
  it('un simple passage n\'éteint rien et ne le dépense pas ; la cloche, elle, rouvre tout', () => {
    const { w, r, son } = start('ami'); r.walkTo(222, 240); expect(son.tu).toBeNull(); r.walkTo(260, 262); expect(son.tu).toBeNull(); expect(w.flags.silence_enfant).toBeFalsy(); r.walkTo(200, 238); r.wait(1.6); expect(son.tu).not.toBeNull();
    const n = son.sons.length; r.ring(); expect(r.until(() => w.inEcho, 2)).toBe(true); expect(son.tu).toBeNull(); expect(son.sons.slice(n).every(q => q.id !== 'bell' || !q.tu || q.tu.keep!.includes('bell'))).toBe(true); r.until(() => !w.inEcho, 40); r.wait(6); expect(son.tu).toBeNull();
  });
  it('le gardien ne change de taille qu\'en bougeant : ni figé après son bond, ni en grondant quand on s\'éloigne', () => {
    const { w, r, input, chien } = start('reveil'), pas = (x: number, y: number) => { const c = chien(), avant = c.scale; input.injectMove({ x, y }); r.step(1); if (c.scale < avant - .001) { expect(['bondit', 'apaise']).toContain(c.anim); if (c.anim === 'bondit') expect(c.animTime).toBeGreaterThan(1); } };
    r.takeLantern(); r.walkTo(330, 250); let grand = 1, n = 0; for (; n < 900 && chien().anim !== 'grogne'; n++) pas(-1, -.18); for (; n < 960 && chien().anim === 'grogne' && chien().scale < 1.2; n++) pas(0, 0);
    grand = chien().scale; expect(grand).toBeGreaterThan(1.1); for (let i = 0; i < 420; i++) pas(i < 90 ? 1 : 0, 0); expect(chien().scale).toBeCloseTo(1, 1); expect(['se_couche', 'couche']).toContain(chien().anim);
    for (let i = 0; i < 500 && !w.player.frozen; i++) pas(-1, -.18); expect(w.player.frozen).toBe(true); for (let i = 0; i < 130; i++) pas(0, 0); expect(chien().scale).toBeLessThan(1.6);
  });
  it('dans la galerie, il entre du même pas, sans s\'arrêter au bord ; lâcher la direction l\'y retient', () => {
    const p = start('remonte'), { w, r, input } = p; expect(r.takeLantern() || w.lantern.carried).toBe(true); expect(p.monte()).toBe(true); r.wait(1); expect(w.player.frozen).toBe(false);
    input.injectMove({ x: 0, y: -1 }); r.step(2); for (let i = 0; i < 60; i++) { const y = w.player.pos.y; r.step(1); expect(y - w.player.pos.y, `image ${i}`).toBeGreaterThan(.1); } expect(w.player.frozen).toBe(true); expect(w.lantern.lit).toBe(false);
  });
  it('le gardien s\'entend toujours, même contre le corps', () => {
    const { w, r, son } = start('reveil'); r.takeLantern(); r.wait(.5); r.walkTo(256, 258); for (let i = 0; i < 200 && !w.player.frozen; i++) { r.walkTo(214, 236, { seconds: .05 }); expect(son.tu).toBeNull(); }
    r.wait(1); expect(son.sons.map(q => q.id)).toEqual(expect.arrayContaining(['dog_growl', 'dog_bark', 'cape', 'land'])); r.wait(3); expect(son.tu).toBeNull();
  });
  it('la balle prise au chien : une plainte, et le monde continue ; le vent monte avec les barreaux', () => {
    const p = start('ami'), { r, w, son } = p; compose(p); p.monte(); r.use('crochet'); r.wait(4); p.pousse(1, () => w.player.z < .1); r.wait(1); expect(son.sons.map(q => q.id)).toEqual(expect.arrayContaining(['chain', 'step_wood', 'plank_fall']));
    const n = son.sons.length; expect(r.pick('balle')).toBe(true); r.walkTo(520, 262); r.wait(8); expect(son.sons.slice(n).filter(q => q.id === 'dog_whine')).toHaveLength(1); expect(son.tu).toBeNull(); expect(son.musique).not.toBe('silence'); expect(son.vent).toBe(0); expect(r.takeLantern()).toBe(true);
    r.walkTo(G.ladder.x, G.wallY + 10); p.pousse(-1, () => w.player.z > 6); const bas = son.vent; expect(bas).toBeGreaterThan(.25); p.monte(); expect(son.vent).toBeGreaterThan(bas); expect(p.sort()).toBe(true); expect(son.tu).toBeNull();
  });
  it('les gouttes se voient toutes, mais s\'entendent à peine', () => {
    const { r, son } = start('ami'), n = son.sons.length; r.wait(60); const gouttes = son.sons.slice(n).filter(q => q.id === 'drip').length; expect(gouttes).toBeGreaterThan(1); expect(gouttes).toBeLessThan(9);
  });
  it('la balle du souvenir s\'entend rouler', () => {
    const { r, w, son } = start('ami'), n = son.sons.length; expect(r.echo()).toBe(true); expect(w.flags.echo_balle).toBe(1); expect(son.sons.slice(n).filter(q => q.id === 'item_rotate' && q.o.of === 'balle').length).toBeGreaterThan(4);
  });
});
