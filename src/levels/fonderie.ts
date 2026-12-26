/**
 * LA FONDERIE. Un bruit est une lampe, et des aveugles croient à ses ombres. Deux géants tiennent une porte et attendent leur petit.
 * Vérité et solutions du lieu : docs/SPOILERS_HISTOIRE.md, épisode 3, lieu 2 ; cotes dans docs/SOLUTIONS.md. Géométrie : fonderie.room.ts.
 *
 * L'idée se montre toute seule avant d'être demandée : deux gouttes tombent l'une après l'autre devant la même poche, et son trou noir saute d'un endroit du mur à l'autre.
 */
import type { DrawSprite, Flip, Frame, ItemId, MusicId, PlacedObject, SfxId, Vec2, Vec3 } from '../core/types';
import type { Level, Script, Watcher, World } from './api';
import { Cape, emporter } from './cape';
import { veillee } from './fonderie.echos';
import { FONDERIE, FONDERIE_GEO as G, FONDERIE_SPRITES as SPRITES, OREILLE, pocheOmbre, PORTE_FERMEE } from './fonderie.room';
import { Porte } from './fonderie.porte';
import { Nuit } from './nuit';
import { pendant } from './seuil.echos';

/** l'image de la poche au repos */
const MI = (SPRITES.poche.frames - 1) / 2;
const S = FONDERIE.spawn, P = G.porte, C = G.chariot, MUR = { x: P.x0, y: 0, w: P.x1 - P.x0, h: 148 };
/**
 * Réglages. ouie : distance où un géant endormi entend la cloche, 70 px : on ne sonne pas à leurs pieds. petit, ancien : hauteur de l'ombre, px. calme : s sans un geste ;
 * sursis : temps laissé pour finir le sien ; ecart : ce que l'ombre lue peut s'écarter de celle qu'on attend (un géant endormi en fait une aussi).
 */
const K = { ouie: 27, eveille: 92, allure: 40, petit: 94, ancien: 100, presque: .6, calme: 5, sursis: .9, ecart: 16, ecoute: 2.5, bruit: 230 };
/** Les deux gouttes : sur le seau, puis dans la flaque ; un souffle entre les deux, un plus long après. */
const GOUTTES = { cycle: 4.4, seconde: 1.7 };
const RONDES: [Vec2[], Vec2[]] = [[{ x: 692, y: 226 }, { x: 590, y: 240 }, { x: 640, y: 172 }], [{ x: 888, y: 226 }, { x: 990, y: 240 }, { x: 940, y: 172 }]];
const borne = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v)), loin = (a: Vec2, b: Vec2) => Math.hypot(a.x - b.x, a.y - b.y);
/** Où tombe sur le mur l'ombre d'une chose, pour un bruit parti de là. */
const projete = (o: Vec2, bruit: Vec2) => bruit.x + (o.x - bruit.x) * (bruit.y - G.wallY) / Math.max(4, bruit.y - o.y);
const caisse = (y: number): Vec2[] => { const { x, y: h } = C.demi; return [{ x: C.x - x, y: y - h }, { x: C.x + x, y: y - h }, { x: C.x + x, y: y + h }, { x: C.x - x, y: y + h }]; };

// ───────────── objets posés, gardés d'une reprise à l'autre ─────────────
const GARDE: ItemId[] = ['habit', 'seau'];
const case_ = (m: ItemId) => 'fonderie_pose_' + m;
const range = (o: PlacedObject) => 1 + Math.round(o.pos.x) + Math.round(o.pos.y) * 2048 + Math.round(o.pos.z) * 2 ** 21 + o.yaw * 2 ** 28 + o.flip * 2 ** 32;
const sors = (v: number) => { const n = v - 1; return { x: n % 2048, y: Math.floor(n / 2048) % 1024, z: Math.floor(n / 2 ** 21) % 128, yaw: Math.floor(n / 2 ** 28) % 16, flip: Math.floor(n / 2 ** 32) as Flip }; };

/** Images animées du décor. Hors navigateur (tests), le lieu se joue sans elles. */
async function bande(id: keyof typeof SPRITES): Promise<Frame[]> {
  const q = SPRITES[id];
  const [albedo, geo, mat] = await Promise.all((['albedo', 'geo', 'mat'] as const).map(async part => {
    const r = await fetch(`${import.meta.env.BASE_URL}${q.file}.${part}.png`); if (!r.ok) throw new Error(`Image introuvable : ${q.file}`);
    const b = await createImageBitmap(await r.blob(), { premultiplyAlpha: 'none', colorSpaceConversion: 'none' }), c = new OffscreenCanvas(b.width, b.height).getContext('2d', { willReadFrequently: true })!; c.drawImage(b, 0, 0); b.close(); return c;
  }));
  const cut = (c: OffscreenCanvasRenderingContext2D, i: number) => ({ w: q.w, h: q.h, data: c.getImageData(i * q.w, 0, q.w, q.h).data });
  return Array.from({ length: q.frames }, (_, i) => ({ surface: { albedo: cut(albedo!, i), geo: cut(geo!, i), mat: cut(mat!, i) }, ax: q.ax, ay: q.ay }));
}

export default function fonderie(): Level {
  const cadre = caisse(C.crans[C.depart]!), salle = { ...FONDERIE, solids: [...FONDERIE.solids, cadre], occluders: [...FONDERIE.occluders] }, plein = salle.solids.length;
  const poche = pocheOmbre(0), poches = Array.from({ length: SPRITES.poche.frames }, (_, i) => pocheOmbre((i - MI) * SPRITES.poche.pas)); salle.occluders.push(...poche);
  /** tient : la porte est fermée, on peut essayer. epreuve : l'un d'eux vient. ouverte, chasse : les deux issues. */
  let w!: World, etape: 'tient' | 'epreuve' | 'ouverte' | 'chasse' = 'tient', t = 0, cran: number = C.depart, musique = '', occupe = false, sorti = false, encore = false, /** l'appui qui vient de lancer la scène : il ne compte pas deux fois */ appui = false;
  let ouest!: Watcher, est!: Watcher, chariot!: PlacedObject, cape!: Cape; const nuit = new Nuit(1.9, false);
  /** ce qu'on guette après un coup de cloche */
  const guet = { reste: 0, agi: false, de: { x: 0, y: 0 } as Vec2 };
  /** les cinq secondes */
  const calme = { t: 0, bruit: { x: 0, y: 0 } as Vec2, ancre: { x: 0, y: 0 } as Vec2, figure: '', echo: 0, ombre: { x: 0, y: 0, w: 0, h: 0 }, fin: null as (() => void) | null };
  const porte = { k: 0, image: null as Porte | null }, balance = { i: MI, elan: 0, ample: 0, images: null as Frame[] | null, s: null as DrawSprite | null };
  /** ce que les deux feux de la porte donnent en plus, 0..1, et vers quoi ils vont */
  const tirage = { k: 0, vers: 0 }, goutte = { t: GOUTTES.cycle - 1.2, a: false, b: false }; let sonne: { s: number; f: () => void }[] = [], jour = 1; const feux = new Map<string, { i: number; r: number }>();

  const jouer = (id: MusicId, fondu: number) => { if (musique !== id) { musique = id; w.audio.music(id, fondu); } };
  const son = (id: SfxId, at: Vec2, gain = 1, rate = 1) => { w.audio.sfx(id, { x: at.x, y: at.y, gain, rate }); };
  const geants = () => [ouest, est], chose = (m: ItemId) => w.objects.find(o => o.model === m) ?? null, dansTemps = (s: number, f: () => void) => { sonne.push({ s, f }); };
  const placer = (at: Vec2) => { const p = w.player; p.pos.x = at.x; p.pos.y = at.y; p.vel.x = p.vel.y = 0; p.z = 0; };
  const poste = (v: Watcher): Vec2 => { const o = S[v === ouest ? 'geant_o' : 'geant_e']!; return { x: o.x + (v === ouest ? -1 : 1) * P.course * porte.k, y: o.y }; };
  const pose = (v: Watcher, anim: string) => { v.anim = anim; v.animTime = 0; }, vers = (v: Watcher, x: number) => { v.cap = x < v.pos.x ? Math.PI : 0; };
  /** Chaque objet, exactement où il est : le déplacer d'un rien, c'est bouger. */
  const figure = () => GARDE.map(m => { const o = chose(m); return o ? range(o) : 0; }).join();
  function noter() { for (const m of GARDE) { const o = chose(m); if (o) w.flags[case_(m)] = range(o); else delete w.flags[case_(m)]; } w.flags.fonderie_cran = cran; }
  const reprise = (id: string) => { noter(); w.checkpoint(id); };

  // ───── les géants ─────
  const naitre = (id: 'geant_o' | 'geant_e'): Watcher => { const at = S[id]!, v: Watcher = { id, pos: { ...at }, facing: id === 'geant_o' ? 1 : -1, state: 'dort', path: [{ ...at }], speed: K.allure, hearing: K.ouie, heat: 0, target: null, anim: 'dort_debout', animTime: id === 'geant_o' ? 0 : 2.3, standing: true, cap: Math.PI / 2 }; w.watchers.push(v); return v; };
  function* rendormir(v: Watcher): Script { v.path = [poste(v)]; v.state = 'retour'; v.hearing = 1; yield () => v.state === 'dort'; v.cap = Math.PI / 2; pose(v, 'dort_debout'); if (etape === 'tient') v.hearing = K.ouie; }
  /** Rien de reconnu. Presque : il se penche. Du bruit : ils remuent, l'un après l'autre, du plus proche au plus loin. */
  function reagir(presque: boolean, x: number) {
    const l = geants().filter(v => v.state === 'dort' && v.anim === 'dort_debout').sort((a, b) => Math.abs(a.pos.x - x) - Math.abs(b.pos.x - x)); if (!l.length) return;
    if (!presque) { l.forEach((v, i) => dansTemps(i * .7, () => { if (v.state === 'dort' && v.anim === 'dort_debout') { pose(v, 'remue'); dansTemps(2.2, () => { if (v.anim === 'remue') pose(v, 'dort_debout'); }); } })); return; }
    const v = l[0]!; vers(v, x); pose(v, 'penche_ecoute'); son('breath_giant', v.pos, .8); dansTemps(3.4, () => { if (v.anim === 'penche_ecoute' && v.state === 'dort' && etape === 'tient') { v.cap = Math.PI / 2; pose(v, 'dort_debout'); } });
  }

  // ───── ce que le coup de cloche a dessiné ─────
  /** Tout le mur d'abord, puis autour de la figure seule : l'ombre basse d'une pierre la relie parfois à celle du chariot, et les deux ne feraient qu'une tache. */
  function petit(h: PlacedObject, o: { maxH: number; loose?: boolean }) {
    const q = { sound: true, ...o }, tout = w.findShape('petit_cloche', 'porte', MUR, q); if (tout && Math.abs(tout.x - projete(h.pos, tout.light.pos)) <= K.ecart) return tout;
    const x = projete(h.pos, guet.de), x0 = Math.max(P.x0, x - 40), x1 = Math.min(P.x1, x + 40), pres = x1 - x0 < 40 ? null : w.findShape('petit_cloche', 'porte', { ...MUR, x: x0, w: x1 - x0 }, q); return pres && Math.abs(pres.x - x) <= K.ecart ? pres : null;
  }
  function lire(dt: number) {
    if (guet.reste <= 0) return; guet.reste -= dt; if (etape !== 'tient' || occupe) { guet.reste = 0; return; }
    const libres = geants().every(v => (v.state === 'dort' && v.anim !== 'reveil_debout') || v.state === 'retour'), h = chose('habit');
    // le petit, d'abord : si les deux ombres sont au mur, c'est lui qu'ils cherchent
    if (h) {
      const m = petit(h, { maxH: K.petit }); if (m && libres) { guet.reste = 0; commencer(m.light.pos, m.x, m.heightPx, m.widthPx); return; }
    }
    const a = w.findShape('ancien', 'porte', MUR, { sound: true, minH: K.ancien }); if (a && Math.abs(a.x - projete(chariot.pos, a.light.pos)) <= K.ecart * 1.5) { guet.reste = 0; w.run(obeir(a.light.pos)); return; }
    if (guet.agi || guet.reste > .9) return; guet.agi = true; if (w.player.pos.x < 560) return;
    const q = h ? petit(h, { maxH: K.petit * 1.3, loose: true }) : null, presque = !!q && q.score >= K.presque; reagir(presque, q ? q.x : w.player.pos.x);
  }

  // ───── la première issue ─────
  function commencer(bruit: Vec3, x: number, h: number, l: number) {
    etape = 'epreuve'; sonne = []; calme.t = 0; calme.bruit = { x: bruit.x, y: bruit.y }; calme.ancre = { ...w.player.pos }; calme.figure = figure(); calme.echo = .7; calme.ombre = { x: x - l / 2 - 2, y: 0, w: l + 4, h: h + 2 };
    w.audio.hush?.({ depth: 1, fade: .9, keep: ['watcher_step', 'watcher_toll', 'choice_low', 'breath_giant', 'bell', 'helm_on', 'helm_off'] }); calme.fin = w.run(approcher(x));
  }
  /** Il va vers l'ombre. Il ne sait pas que nous sommes là. */
  function* approcher(x: number): Script {
    const v = Math.abs(ouest.pos.x - x) <= Math.abs(est.pos.x - x) ? ouest : est, autre = v === ouest ? est : ouest, cote = v === ouest ? -1 : 1; for (const g of geants()) { g.hearing = 1; if (g.state === 'dort') { vers(g, x); pose(g, 'penche_ecoute'); } } son('breath_giant', v.pos, .9); yield 1;
    v.path = [{ x: borne(x + cote * 33, P.x0 + 14, P.x1 - 14), y: 163 }]; v.state = 'retour'; yield () => v.state === 'dort'; vers(v, x); pose(v, 'dort_debout'); tirage.vers = 1; yield .35;
    pose(v, 'penche_ecoute'); yield 1.5; son('watcher_toll', v.pos, .16, .62); yield () => calme.t >= K.calme && v.animTime > 2.6;
    // c'est lui
    const p = w.player; etape = 'ouverte'; occupe = p.frozen = true; calme.fin = null; w.setBelief('petit', 1, calme.ombre, false, { reelle: true }); pose(v, 'salue'); yield 1.9; w.flags.fonderie = 1; w.weigh(.3); yield 1.3; vers(autre, x); pose(autre, 'salue'); yield 2.2; w.setBelief('petit', 0, calme.ombre); w.run(liberer(.8)); yield 2.2; autre.state = 'script'; pose(autre, 'idle'); // il attend l'autre : à se rendormir, il partirait la tête encore basse
    // ils ouvrent eux-mêmes ce qu'ils tenaient fermé depuis mille ans
    yield* rendormir(v); w.audio.hush?.(null, 2.5); w.unload(); yield* tirer(3.6); tirage.vers = .3; reprise('ouverte');
  }
  function* liberer(s: number): Script { yield s; occupe = w.player.frozen = false; }
  /** Les cinq secondes. Le bronze chante encore : l'ombre reste au mur tant que rien ne bouge. */
  function tenir(dt: number) {
    if (etape !== 'epreuve' && !(etape === 'ouverte' && occupe)) return;
    if ((calme.echo -= dt) <= 0) { calme.echo = 1.1; w.ping({ ...calme.bruit, z: OREILLE }, .55); }
    if (etape !== 'epreuve') return; const p = w.player; calme.t += dt; if (calme.t < K.sursis) calme.ancre = { ...p.pos }; else if (loin(p.pos, calme.ancre) > 2.5 || figure() !== calme.figure) { rompre(); return; }
    w.setBelief('petit', borne(calme.t / K.calme, 0, 1), calme.ombre);
  }
  /** Un geste. Il s'arrête net, tourne la tête vers nous, et rentre : on peut recommencer. */
  function rompre() { if (etape !== 'epreuve') return; calme.fin?.(); calme.fin = null; etape = 'tient'; tirage.vers = 0; w.setBelief('petit', 0, calme.ombre); w.audio.hush?.(null, .5); for (const v of geants()) w.run(renoncer(v)); }
  function* renoncer(v: Watcher): Script {
    const parti = loin(v.pos, poste(v)) > 4, p = w.player.pos; v.state = 'script'; v.cap = Math.atan2(p.y - v.pos.y, p.x - v.pos.x); pose(v, 'listen'); if (parti) son('watcher_alert', v.pos, .35, .8); yield parti ? 1.5 : 1; if (v.state === 'script' && etape === 'tient') yield* rendormir(v);
  }

  // ───── l'autre ─────
  /** On ne s'approche pas de celui-là : on obéit. Ils ouvrent d'un coup, et viennent où il a sonné. */
  function* obeir(bruit: Vec3): Script {
    etape = 'chasse'; sonne = []; jouer('veilleur', .8); for (const v of geants()) { v.state = 'script'; v.cap = Math.PI / 2; pose(v, 'reveil_debout'); } yield .4; for (const v of geants()) son('watcher_toll', v.pos, .9); yield .6; for (const v of geants()) empoigner(v); yield .3;
    w.flags.fonderie = -1; w.weigh(-.3); w.camera.shake(3, .6); w.unload(); yield* tirer(1); lacher(); w.noise(bruit, 520); reprise('chasse');
  }
  function lacher() { geants().forEach((v, i) => { v.path = RONDES[i]!.map(q => ({ ...q })); v.hearing = K.eveille; v.speed = 30; v.state = 'ronde'; pose(v, 'listen'); }); }

  // ───── la porte ─────
  /** Il se tourne vers son jambage et prend l'anneau. */
  function empoigner(v: Watcher) { v.state = 'script'; v.cap = v === ouest ? Math.PI : 0; if (v.anim !== 'empoigne') pose(v, 'empoigne'); }
  /** Chacun son battant, la main dans l'anneau : rien ne bouge avant qu'elle se soit refermée. */
  function* tirer(s: number): Script {
    const vite = s < 2, prise = vite ? .4 : .3; for (const h of w.hotspots) if (h.id.startsWith('chariot')) h.enabled = false; for (const v of geants()) empoigner(v); son(vite ? 'gate' : 'bronze_push', { x: P.cx, y: G.wallY }, 1, vite ? 1.15 : .82); son('chain', { x: P.cx, y: G.wallY }, vite ? .9 : .4, .8);
    let pas = 0; yield* pendant(s, k => { const u = Math.max(0, (k - prise) / (1 - prise)); porte.k = vite ? u ** 1.5 : u * u * (3 - 2 * u); for (const v of geants()) { if (u > 0 && v.anim !== 'ouvre') pose(v, 'ouvre'); v.pos = poste(v); } if (porte.k > .55) degager(); if (Math.floor(u * 3.99) > pas) { pas = Math.floor(u * 3.99); son('watcher_step', (pas % 2 ? ouest : est).pos, vite ? 1 : .7); w.burst('dust', { x: P.cx + (pas % 2 ? -1 : 1) * P.course * porte.k, y: G.wallY + 4, z: 3 }, 5); } });
    porte.k = 1; degager(); if (vite) { w.camera.shake(4, .35); son('beam', { x: P.cx, y: G.wallY }, 1, .8); } if (etape !== 'ouverte') return;
    for (const v of geants()) { v.path = [poste(v)]; v.hearing = 1; v.cap = Math.PI / 2; v.state = 'dort'; pose(v, 'dort_debout'); }
  }
  function degager() { const i = salle.solids.indexOf(PORTE_FERMEE); if (i >= 0) salle.solids.splice(i, 1); }

  // ───── le chariot ─────
  const sens = { chariot_s: -1, chariot_n: 1 } as const;
  /** Les prises de part et d'autre : on pousse, on ne tire pas. */
  function prises() { for (const h of w.hotspots) if (h.id in sens) { const d = sens[h.id as keyof typeof sens]; h.x = C.x; h.y = C.crans[cran]! - d * 15; h.enabled = etape === 'tient' && !!C.crans[cran + d]; } }
  function rouler(y: number) { chariot.pos.y = y; const n = caisse(y); cadre.forEach((q, i) => { q.y = n[i]!.y; }); }
  /** Les géants cherchent leur chemin d'après le nombre d'obstacles : des bornes au loin disent que le chariot a changé de place. */
  function borner() { while (salle.solids.length > plein && salle.solids.at(-1)![0]!.x < -900) salle.solids.pop(); for (let i = 0; i < cran; i++) salle.solids.push([{ x: -990, y: -990 }, { x: -980, y: -990 }, { x: -980, y: -980 }]); }
  function* pousser(d: -1 | 1): Script {
    const p = w.player, fond = C.demi.x + 7; occupe = p.frozen = true; p.facing = d < 0 ? 'n' : 's'; encore = true;
    // un geste en attend un autre : un appui donné pendant que ça roule compte, le suivant part dès que celui-ci finit (voir update)
    while (encore) {
      encore = false; const y0 = C.crans[cran]!, y1 = C.crans[cran + d]; if (y1 === undefined) break; const by = y0 - d * 18, cote = Math.abs(p.pos.x - C.x) > C.demi.x ? Math.sign(p.pos.x - C.x) : 0;
      // pris par le côté, il fait le tour du coin
      if (cote) yield* aller({ x: C.x + cote * fond, y: by }); yield* aller({ x: borne(p.pos.x, C.x - 11, C.x + 11), y: by }); p.facing = d < 0 ? 'n' : 's'; p.anim = 'push_rotate';
      const devant = [...w.objects.filter(o => o !== chariot).map(o => o.pos), ...w.watchers.map(v => v.pos)].some(q => Math.abs(q.x - C.x) < C.demi.x + 9 && (q.y - y0) * d > 0 && Math.abs(q.y - y0) < Math.abs(y1 - y0) + C.demi.y + 9);
      if (devant) { son('beam', chariot.pos, .35, 1.1); yield* pendant(.5, k => { const a = 2 * d * Math.sin(k * Math.PI); rouler(y0 + a); p.pos.y = by + a; }); encore = false; break; }
      son('wheel', chariot.pos, .9, .8); w.noise(chariot.pos, K.bruit); yield* pendant(1.15, k => { const a = (y1 - y0) * k * k * (3 - 2 * k); rouler(y0 + a); p.pos.y = by + a; });
      cran += d; rouler(y1); borner(); son('beam', chariot.pos, .45, .9); w.camera.shake(1, .2); w.flags.fonderie_cran = cran; yield .12;
    }
    p.anim = null; occupe = p.frozen = encore = false; prises();
  }
  /** Quelques pas menés par une scène. */
  function* aller(b: Vec2): Script { const p = w.player, a = { ...p.pos }, d = loin(a, b); if (d < 1) return; if (d > 6) { p.anim = 'walk'; p.facing = Math.abs(b.x - a.x) > Math.abs(b.y - a.y) ? (b.x > a.x ? 'e' : 'w') : b.y > a.y ? 's' : 'n'; } yield* pendant(Math.max(.1, d / 90), k => { p.pos.x = a.x + (b.x - a.x) * k; p.pos.y = a.y + (b.y - a.y) * k; }); }

  // ───── être pris ─────
  /** Il ne nous veut pas de mal : il nous reporte plus loin, là où l'on ne gêne pas. */
  function* prendre(v: Watcher): Script {
    const p = w.player, z = etape === 'chasse' ? 'chasse' : 'goutte'; yield* emporter(w, v);
    guet.reste = 0; sonne = []; for (const g of geants()) g.state = 'script'; placer(S[z]!); p.anim = null; p.facing = 'e'; w.camera.snap(); yield .1;
    for (const g of geants()) { if (etape === 'chasse') { g.pos = { ...RONDES[g === ouest ? 0 : 1][0]! }; continue; } g.pos = poste(g); g.path = [poste(g)]; g.cap = Math.PI / 2; g.state = 'dort'; g.hearing = K.ouie; pose(g, 'dort_debout'); } if (etape === 'chasse') lacher();
    w.run(w.fade(0, 1)); p.anim = 'rise'; yield .85; p.anim = null; occupe = p.frozen = false;
  }

  // ───── les gouttes, la poche ─────
  function goutter(dt: number) {
    if (w.inEcho || etape === 'epreuve' || (etape === 'ouverte' && occupe)) return; const g = goutte, A = G.goutte, B = G.goutte2, h = 150, chute = Math.sqrt(2 * h / 520), seau = w.objects.find(o => o.model === 'seau' && loin(o.pos, A) < 7), p = w.player.pos, pres = Math.abs(p.x - A.x) < 340;
    g.t += dt; if (g.t >= GOUTTES.cycle) { g.t -= GOUTTES.cycle; g.a = g.b = false; }
    if (!g.a) { g.a = true; if (pres) { w.burst('drop', { x: A.x, y: A.y, z: h }, 1); dansTemps(chute - .02, () => { balance.elan = 1; if (seau) { son('spoon', A, .8, .72); w.ping({ x: A.x, y: A.y, z: 17 }, .55); } else { son('drip', A, .9); w.ping({ x: A.x, y: A.y, z: 2 }, .5); } }); } }
    if (!g.b && g.t >= GOUTTES.seconde) { g.b = true; if (pres) { w.burst('drop', { x: B.x, y: B.y, z: h }, 1); dansTemps(chute - .02, () => { son('drip', B, 1, .9); w.ripple(B, .7); w.ping({ x: B.x, y: B.y, z: 2 }, .5); }); } }
  }
  /** La poche tourne au bout de sa chaîne ; ce qu'elle arrête bouge avec elle. */
  function balancer(dt: number) {
    // la goutte la relance sans à-coup : l'élan se donne d'un coup, l'ampleur le rejoint
    balance.elan = Math.max(0, balance.elan - dt / 6); balance.ample += (balance.elan - balance.ample) * Math.min(1, dt * 1.6); const i = borne(MI + Math.round((3.5 + 4.5 * balance.ample) * Math.sin(t * 1.25)), 0, 2 * MI); if (i !== balance.i) { balance.i = i; poche.forEach((o, n) => Object.assign(o, poches[i]![n])); }
    if (balance.s) balance.s.frame = balance.images![i]!;
  }
  /** Les feux d'aujourd'hui : baissés par un souvenir, ravivés près de la porte quand quelqu'un s'y penche. */
  function feu(k = jour) { jour = k; for (const l of w.lights) { const q = feux.get(l.id); if (!q) continue; const plus = l.id === 'braise2' || l.id === 'braise3' ? tirage.k : 0; l.intensity = q.i * jour * (1 + .45 * plus); l.radius = q.r * (1 + .4 * plus); } }

  return {
    id: 'fonderie', room: salle, echoes: [veillee({ feux: k => feu(k), musique: (id, f) => jouer(id, f), silence: (q, back) => { w.audio.hush?.(q, back); } })],
    init(monde, point) {
      w = monde; const p = w.player, f = w.flags; p.hasLantern = false; p.hasHelmet = true; if (!(point in S)) point = 'start';
      if (point === 'start' || point === 'dortoir') for (const k of Object.keys(f)) if (k.startsWith('fonderie')) delete f[k];
      for (const l of w.lights) feux.set(l.id, { i: l.intensity, r: l.radius });
      if (point === 'ouverte') f.fonderie = 1; if (point === 'chasse') f.fonderie = -1; const issue = f.fonderie ?? 0; etape = issue > 0 ? 'ouverte' : issue < 0 ? 'chasse' : 'tient';
      // la même règle qu'au dortoir : voilé et immobile, il n'y a personne
      cape = new Cape(w, { pris: v => { if (!occupe) { occupe = w.player.frozen = true; w.run(prendre(v)); } }, rentre: v => { if (etape === 'chasse') v.state = 'retour'; else w.run(rendormir(v)); } });
      ouest = naitre('geant_o'); est = naitre('geant_e'); cran = borne(f.fonderie_cran ?? C.depart, 0, C.crans.length - 1); chariot = w.addObject('chariot', { x: C.x, y: C.crans[cran]!, z: 0 }, 0, 0, { pickable: false }); rouler(C.crans[cran]!); borner();
      w.addObject('tas_fondeur', { ...G.adieu.tas, z: 0 }, 0, 0, { pickable: false });
      // la robe vient du dortoir, dans le sac ; le seau est sous sa goutte
      for (const m of GARDE) { if (p.bag.includes(m)) continue; const v = f[case_(m)], q = v ? sors(v) : m === 'seau' ? { ...S.seau!, z: 0, yaw: 0, flip: 1 as Flip } : { x: 112, y: 186, z: 0, yaw: 0, flip: 0 as Flip }; w.addObject(m, { x: q.x, y: q.y, z: q.z }, q.yaw, q.flip, { pickable: !issue }); }
      for (const id of ['chariot_s', 'chariot_n']) w.hotspots.push({ id, x: C.x, y: C.crans[cran]!, r: 38, enabled: false, hint: true }); prises();
      if (issue > 0) { tirage.k = tirage.vers = .3; feu(); } if (issue) { porte.k = 1; degager(); w.unload(true); for (const v of geants()) { v.pos = poste(v); v.path = [poste(v)]; v.hearing = 1; } if (issue < 0) lacher(); }
      p.facing = point === 'start' || point === 'dortoir' || point === 'chasse' ? 'e' : 'n'; jouer(issue < 0 ? 'veilleur' : 'fonderie', 4); if (etape === 'tient') w.crow({ x: 378, y: 152 }, { perched: true, z: 93, seconds: 90 });
      if (typeof createImageBitmap === 'function') for (const id of ['porte', 'poche'] as const) void bande(id).then(images => { if (w.level !== this) return; if (id === 'porte') porte.image = new Porte(w, images[0]!); else { balance.images = images; w.extraSprites.push(balance.s = { frame: images[balance.i]!, ...SPRITES.poche.at }); } });
    },
    update(_, dt) {
      t += dt; const p = w.player; for (const q of [...sonne]) if ((q.s -= dt) <= 0) { sonne.splice(sonne.indexOf(q), 1); q.f(); }
      // même quand une scène le tient, il choisit comment il la voit
      if (occupe && p.frozen && p.anim === null && !w.inEcho && w.input.pressed('lantern')) p.helmet = !p.helmet;
      if (occupe && !appui && w.input.pressed('use')) encore = true; appui = false;
      if (Math.abs(tirage.k - tirage.vers) > .001) { tirage.k += borne(tirage.vers - tirage.k, -dt / 2.2, dt / 2.2); feu(); }
      goutter(dt); balancer(dt); lire(dt); tenir(dt); nuit.update(w, dt, undefined, cape.fondu); if (!occupe && (etape === 'tient' || etape === 'chasse')) cape.update(geants());
      porte.image?.ouvrir(porte.k);
      if (etape === 'tient' && !occupe && !w.flags.fonderie_porte && p.pos.x > 640 && geants().every(v => v.state === 'dort')) { w.flags.fonderie_porte = 1; reprise('porte'); }
      if (!sorti && porte.k >= 1 && !occupe && p.pos.y < G.wallY + 1 && Math.abs(p.pos.x - P.cx) < P.course) { sorti = true; w.run(sortir()); }
    },
    onUse(_, id) { if (occupe) encore = true; else if (!w.inEcho && etape === 'tient' && id in sens) { appui = true; w.run(pousser(sens[id as keyof typeof sens])); } },
    onBell() { if (etape === 'epreuve') rompre(); else if (etape === 'tient' && !occupe) { guet.reste = K.ecoute; guet.agi = false; guet.de = { ...w.player.pos }; } },
    onCaught(_, v) { if (occupe || w.player.frozen || etape === 'ouverte' || etape === 'epreuve' || cape.tient) return true; occupe = w.player.frozen = true; w.run(prendre(v)); return true; },
  };
  function* sortir(): Script { const p = w.player, y = p.pos.y; occupe = p.frozen = true; p.facing = 'n'; p.anim = 'walk'; w.run(pendant(.9, k => { p.pos.y = y - 22 * k; })); w.goto('lampes', 'start'); }
}
