/**
 * LE DORTOIR. On nous prend, on nous borde. La chambre d'abord (dortoir.chevet.ts), puis une nef pleine de dormeurs, qu'on traverse en ne marchant que pendant que l'heure sonne.
 * Vérité et solutions du lieu : docs/SPOILERS_HISTOIRE.md, épisode 3, lieu 1. Cotes : dortoir.room.ts. Ce qu'entendent les dormeurs : dortoir.dormeurs.ts.
 */
import type { DrawSprite, Light, MusicId, SfxId, Vec2 } from '../core/types';
import { Bras } from './allee';
import type { Level, Script, Watcher, World } from './api';
import { Bloque } from './bloque';
import { Cape, CAPE } from './cape';
import { Chambre } from './dortoir.chevet';
import { Decouverte } from './dortoir.decouvre';
import { ChosesChambre } from './dortoir.choses';
import { CHAINE, chaine, chargerPieces, couple, gravure, type Pieces } from './dortoir.dessins';
import { Dormeurs, HEURE } from './dortoir.dormeurs';
import { SansCloche } from './dortoir.nu';
import { voeu } from './dortoir.echos';
import { Ronds } from './dortoir.ronds';
import { CHAINES, DORTOIR, DORTOIR_SPRITES as SPRITES, LITS, PIEGES, PLAN, PORTE_CLOSE, RAMPE_GEO, TACHES } from './dortoir.room';
import { atteint, avaler, marcher } from './geants';
import { Nuit } from './nuit';
import { PetiteCloche } from './petite_cloche';
import { pendant } from './seuil.echos';
import { chemin, CORPS, suivre } from './voie';

/** Ce que le coeur sait faire de plus que le contrat : le poser ailleurs d'un coup, sans que l'image ni les bottes ne croient qu'il y a marché. */
interface Coeur { hero: { teleport(at: Vec2): void }; reprise: { inscrit(): void; readonly salle: { checkpoint: string } | null; ouvre(point: string): void }; snuffing: { lever(vite?: boolean): Script }; leaveEcho(): void }

const S = DORTOIR.spawn, P = PLAN, PAS = 1 / 60;
/** Jusqu'où l'on est arrivé, pour qui quitte et revient. Pris dans la nef, on la recommence à son entrée : voir src/world/reprise.ts. */
const PALIERS = [{ id: 'jour', y: 942 }, { id: 'poele', y: 607 }, { id: 'parvis', y: 400 }] as const;
/** Ceux de la chambre. Tout autre point est dans la nef, ou vient d'une partie d'avant : on en a fini avec la chambre. */
const CHEZ_LUI = ['lit', 'leve', 'reveil', 'casque', 'chambre', 'veille'];
const COUVERTURE = SPRITES.couverture.at, PIED: Vec2 = { x: 134, y: 1126 }, SEUIL_PORTE = SPRITES.porte.at, AVANCE = 24;
const BRAS = CAPE.bras;
const borne = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v)), loin = (a: Vec2, b: Vec2) => Math.hypot(a.x - b.x, a.y - b.y);
/** Dans une tache de jour, on se voit bien assez. */
const jour = (q: Vec2) => (TACHES.some(o => Math.abs(q.x - o.x) < o.w / 2 && Math.abs(q.y - o.y) < o.h / 2) ? 1 : 0);
/** Le mur de la chambre arrête les bruits. */
const chambre = (q: Vec2) => q.y > P.cloison.y - P.cloison.ep && q.x < 488;
/** Écart d'un point à une chaîne tombée. */
const ecart = (q: Vec2, l: readonly Vec2[]) => Math.min(...l.slice(1).map((b, i) => { const a = l[i]!, dx = b.x - a.x, dy = b.y - a.y, k = borne(((q.x - a.x) * dx + (q.y - a.y) * dy) / (dx * dx + dy * dy), 0, 1); return loin(q, { x: a.x + dx * k, y: a.y + dy * k }); }));

export default function dortoir(): Level {
  const battants = PORTE_CLOSE.map(q => ({ ...q })), salle = { ...DORTOIR, solids: [...DORTOIR.solids, battants] }, nuit = new Nuit();
  let w!: World, geants!: Dormeurs, images: Pieces | null = null, ou: 'rampe' | 'nef' = 'nef', musique = '', occupe = false, t = 0;
  /** couché : le meuble est un obstacle, et le coeur l'en repousserait */
  let allonge: Vec2 | null = null;
  /** un geste fait pendant qu'on ne pouvait pas encore bouger compte dès qu'on le peut */
  let envie = false;
  /** `reste` avant le prochain coup, `depuis` le dernier, `couvert` : ce qu'il cache encore */
  const heure = { marche: false, reste: 3, depuis: 99, couvert: 0, elan: 0 };
  /** quand il s'aperçoit que le lit est vide */ let decouverte: Decouverte | null = null;
  let chevet: Chambre | null = null, sonneur: Watcher | null = null, barrage: Watcher | null = null;
  let palier = -1, attente = 0, gronde = 0, coiffe = 0, corbeau = false, ronds!: Ronds;
  /** on est sorti de la chambre pour de bon */ let sorti = false;
  /** notre premier coup à contretemps ne fait que les remuer */
  let prevenu = false;
  /** la porte : l'image montrée, 0 close, 12 ouverte */
  const porte = { k: 0, s: null as DrawSprite | null }; let bourdon: DrawSprite | null = null, cloche: PetiteCloche | null = null, choses: ChosesChambre | null = null;
  /** la couverture : sur nous, ou là où nous l'avons laissée */
  let laine: { id: 'couverture'; i: number; at: Vec2 } | null = null, tissu: DrawSprite | null = null;
  /** ce qui répond sans servir : la vieille cloche fendue qui chauffe la salle, et les bouts de chaîne qui pendent */
  let cape!: Cape, nu!: SansCloche, bloque!: Bloque, braise = 0, /** ce qu'on en voit : le feu monte, il ne saute pas */ lueur = 0, poele: Light | undefined; const trait: DrawSprite = { frame: gravure[0]!, x: P.poele.x, y: P.poele.y + 11 };
  const pend = CHAINES.map(at => ({ at, elan: 0, t: 0, tire: 0, s: { frame: chaine[CHAINE.repos]!, ...at } as DrawSprite }));
  const bols = PIEGES.filter(g => g.at).map(g => ({ at: { ...g.at! }, r: g.r, tombe: false, s: null as DrawSprite | null }));

  const jouer = (id: MusicId, fondu: number) => { if (musique !== id) { musique = id; w.audio.music(id, fondu); } };
  const son = (id: SfxId, at: Vec2, gain = 1, rate = 1) => { w.audio.sfx(id, { x: at.x, y: at.y, gain, rate }); };
  function draper(q: typeof laine) { w.extraSprites = w.extraSprites.filter(o => o !== tissu); laine = q; tissu = q && images ? { frame: images[q.id][q.i]!, ...q.at } : null; if (tissu) w.extraSprites.push(tissu); }
  const defaire = () => { draper({ id: 'couverture', i: 1, at: COUVERTURE }); };
  const placer = (at: Vec2, z = 0) => { const p = w.player; p.pos.x = at.x; p.pos.y = at.y; p.vel.x = p.vel.y = 0; p.z = z; };
  const coucher = (at: Vec2, z = 0) => { allonge = { ...at }; envie = false; placer(at, z); };
  const veut = () => Math.hypot(w.input.move.x, w.input.move.y) > .3 || w.input.pressed('use');

  // ───── l'heure ─────
  function sonner() {
    const p = w.player, B = P.bourdon; heure.depuis = 0; heure.elan = 1;
    if (ou === 'rampe') { w.audio.sfx('hour', { gain: .12 + .3 * borne((p.pos.x - 560) / 400, 0, 1) }); if (barrage?.state === 'dort') barrage.anim = 'salue'; return; }
    heure.couvert = HEURE.couvre + HEURE.marge; w.cover(heure.couvert); geants.saluer(HEURE.couvre); chevet?.saluer(HEURE.couvre); braise = Math.max(braise, .5); w.audio.sfx('hour', { gain: borne(1.15 - (p.pos.y - B.y) / 2200, .55, 1) });
    // elle part de sous la voûte : de là-haut, le poêle et les dormeurs ne cachent presque rien de l'allée
    w.ping({ x: B.x, y: B.y + 18, z: 420 }, 1, { reach: 2200, speed: 2300 }); w.ripple(P.flaque, .8);
    // les arcs s'en souviennent : un filet de poussière tombe de chaque clé en vue
    for (const y of P.arcs) if (Math.abs(y - p.pos.y) < 190) w.burst('dust', { x: P.axe + ((t * 37 + y) % 60) - 30, y: y - 6, z: 128 }, 3);
  }
  function compter(dt: number) {
    heure.depuis += dt; heure.couvert = Math.max(0, heure.couvert - dt); heure.elan = Math.max(0, heure.elan - dt / 4.5); if (!heure.marche || w.inEcho) return;
    heure.reste -= dt; if (sonneur) { if (heure.reste < HEURE.geste) { if (sonneur.anim !== 'sonneur_sonne') { sonneur.anim = 'sonneur_sonne'; sonneur.animTime = 0; } } else if (heure.depuis > 1.6 && sonneur.anim === 'sonneur_sonne') { sonneur.anim = 'sonneur_attend'; sonneur.animTime = 0; } }
    if (heure.reste <= 0) { heure.reste += HEURE.rythme; sonner(); }
  }

  // ───── être pris ─────
  /** En entier une fois ; ensuite on sait ce que c'est (`vite`). */
  function* saisir(v: Watcher, vite = false, emmene = false): Script { occupe = w.player.frozen = true; yield* avaler(w, v, vite, emmene); }
  /** Pris dans la nef, elle recommence à son entrée, d'où qu'on y soit revenu : une partie quittée à un palier, ou reprise d'avant les photos, ne ramène ni plus loin, ni à la chambre, ni au début. La chambre, elle, est faite : ce lit-là reste plein. `sansElle` : pris sans sa cloche, c'est dans la chambre qu'on la retrouve, et il nous tient déjà. */
  function* capture(v: Watcher, sansElle = false, /** il couvre, il n'écrase pas */ doux = false): Script {
    const { reprise } = w as unknown as Coeur, encore = w.revenu; if (!sansElle && reprise.salle?.checkpoint !== 'nef' && !chambre(w.player.pos)) reprise.ouvre('nef'); reprise.inscrit(); geants.tient = true; if (!sansElle && !doux && geants.juge?.prendre) { occupe = w.player.frozen = true; w.player.vel.x = w.player.vel.y = 0; yield* geants.juge.prendre(v); } yield* saisir(v, encore, doux);
    // la première fois, tout le réveil ; ensuite il se relève tout de suite
    (w as unknown as { recommencer(lever?: (q: Coeur) => Script): void }).recommencer(encore ? q => q.snuffing.lever(true) : undefined);
  }
  function border() { const p = w.player; ou = 'nef'; p.hasLantern = false; w.lantern.carried = true; p.facing = 's'; p.animSpeed = 1; p.anim = 'lit_dort'; coucher(COUVERTURE); draper(null); w.camera.snap(); w.audio.sfx('sheet_on', { gain: .5, rate: .8 }); }
  /** La première fois, on se lève quand on veut, et on le voit faire. Ensuite c'est l'affaire de deux secondes. Dans les deux cas, on reste couché tant qu'il est à moins de trois ou quatre mètres. */
  function* debout(vite = false): Script {
    const p = w.player, allure = vite ? 4.5 : 1; attente = 0; yield () => { if (!(chevet?.parti ?? true)) return false; attente += PAS; if (attente > 3 && attente - PAS <= 3) w.hint('move'); return vite || envie || attente > 14; };
    p.anim = 'lit_reveil'; p.animSpeed = allure; yield 2 / allure; son('sheet_off', p.pos, .3, .8); yield 2.8 / allure; son('sheet_off', p.pos, .55); yield 1.8 / allure; for (const q of [.3, .24]) { son('step_stone', S.leve!, q); yield .4 / allure; } yield .3 / allure;
    // l'image d'abord, la place au pas d'après : son lit et ses bottes n'ont pas la même ancre, et la même image sur l'autre ancre tressaute
    p.anim = 'idle'; p.animSpeed = 1; p.facing = 's'; yield 0; allonge = null; (w as unknown as Coeur).hero.teleport(S.leve!); p.anim = null; p.frozen = occupe = false; defaire(); w.sketch('borde');
  }

  // ───── la rampe ─────
  /** Sur la rampe, on ne meurt pas : il nous couvre, et nous porte au lit. */
  function* emmener(v: Watcher): Script { yield* saisir(v, false, true); yield* reveil(); }
  /** Pour eux, c'est du feu qu'on agite : il vient voir. */
  function* approcher(v: Watcher, /** il passe d'abord par là */ par: Vec2 | null = null): Script {
    const p = w.player; v.state = 'script'; son('watcher_alert', v.pos, .4, .8);
    if (par) yield* marcher(w, v, par, 62); else { v.cap = p.pos.x < v.pos.x ? Math.PI : 0; v.anim = 'listen'; yield 1; }
    // il vient droit sur nous ; un mur entre nous, il le contourne
    while ((loin(v.pos, p.pos) > BRAS + 4 || !atteint(w, v)) && !occupe) {
      const q = chemin(w, v.pos, p.pos, CORPS.heros - 1)?.[0]; if (!q) { v.anim = 'listen'; yield 0; continue; } const d = loin(v.pos, q), k = Math.min(1, 62 * PAS / Math.max(d, .01));
      v.anim = 'walk'; v.cap = Math.atan2(q.y - v.pos.y, q.x - v.pos.x); v.pos.x += (q.x - v.pos.x) * k; v.pos.y += (q.y - v.pos.y) * k; yield 0;
    }
    if (!occupe) yield* emmener(v);
  }
  function rampe(dt: number) {
    const p = w.player, v = barrage!; attente += dt; if (occupe) return;
    if (v.state === 'dort') { if (v.anim === 'salue' && heure.depuis > 4) v.anim = 'penche_ecoute'; /* le long du mur d'en face, on passe entre 18 et 21 */ if (loin(p.pos, v.pos) < 17 || attente > 75) w.run(approcher(v)); }
    // il y en avait un autre, dans le noir : le mur le cache encore, il sort de derrière le montant
    if (p.pos.x > 948 && v.id === 'barrage') { const q = RAMPE_GEO.portail; barrage = geant('bouche', { x: q.axe + q.r + 28, y: 172 }, Math.PI); barrage.anim = 'idle'; w.run(approcher(barrage, { x: q.axe, y: 172 })); }
  }
  const geant = (id: string, at: Vec2, cap: number): Watcher => { const v: Watcher = { id, pos: { ...at }, facing: Math.cos(cap) < 0 ? -1 : 1, state: 'dort', path: [{ ...at }], speed: 30, hearing: 1, heat: 0, target: null, anim: 'penche_ecoute', animTime: 0, standing: true, cap }; w.watchers.push(v); return v; };

  // ───── la chambre ─────
  /** Il finit de nous border, se relève, et passe de l'autre côté du mur. */
  function* reveil(): Script {
    const p = w.player; w.watchers.length = 0; barrage = null; w.audio.loop('vent', 'wind', null); placer(S.lit!); entrerNef(); occupe = p.frozen = true; border(); w.post.fade = 1; heure.marche = true; heure.reste = 3.6; w.checkpoint('reveil', true);
    chevet!.lancer(chevet!.border()); yield .9; w.run(w.fade(0, 2)); yield 1.1; son('sheet_on', p.pos, .35); yield 4.4; yield* debout();
  }

  // ───── la nef ─────
  function entrerNef() {
    const f = w.flags, p = w.player; ou = 'nef'; w.hotspots.push({ id: 'porte', x: SEUIL_PORTE.x, y: P.nord + 6, r: 34, enabled: !f.dortoir_porte, hint: true }, { id: 'poele', x: P.poele.x, y: P.poele.y + 10, r: 36, enabled: true }, ...CHAINES.map((q, i) => ({ id: `chaine${i}`, x: q.x, y: q.y + 2, r: 28, enabled: true })));
    geants.ajouter(...LITS.filter(l => l.dort).map(l => ({ id: l.id, ...l.place, cap: l.cote < 0 ? 0 : Math.PI }))); jouer('dortoir', 4); sonneur = geant('sonneur', { x: P.axe, y: 203 }, Math.PI / 2); sonneur.anim = 'sonneur_attend';
    // sans elle, rien ne le retient : dehors, il apprend ce qu'il en coûte (dortoir.nu.ts)
    const libre = () => !occupe && !p.frozen && !w.inEcho, tient = (oui: boolean) => { occupe = p.frozen = oui; }; cloche = new PetiteCloche(w, chambre(p.pos) ? 'chambre' : 'nef', { libre, tient, prise: () => { if (chevet?.fini) return; f.dortoir_cloche = 1; w.checkpoint('casque'); } });
    if (f.dortoir_lit !== 1) cloche.commencer(!f.dortoir_cloche, f.dortoir_cloche ? undefined : PIED);
    choses = new ChosesChambre(w, { tenir: () => { tient(true); p.vel.x = p.vel.y = 0; }, rendre: () => { p.anim = null; p.animSpeed = 1; tient(false); }, son });
    chevet = new Chambre(w, { heure, libre, tient, border, debout, drap: i => { draper({ id: 'couverture', i, at: COUVERTURE }); }, cloche: () => cloche! });
    decouverte = new Decouverte(w, chevet.oiseau, { heure, libre, drap: i => { draper({ id: 'couverture', i, at: COUVERTURE }); }, prendre: v => { w.run(capture(v, false, true)); } });
  }
  function* renverser(b: (typeof bols)[number]): Script {
    const p = w.player, a = Math.atan2(p.vel.y, p.vel.x), de = { ...b.at }; b.tombe = true; const cache = heure.couvert > 0; w.audio.sfx('item_drop', { ...b.at, of: 'cage', on: 'stone', gain: .9 }); if (!cache) geants.choc(b.at, 230, 2);
    yield* pendant(.45, k => { b.at.x = de.x + Math.cos(a) * 11 * k * (2 - k); b.at.y = de.y + Math.sin(a) * 8 * k * (2 - k); if (b.s && images) { b.s.frame = images.gamelle[1 + Math.min(2, Math.floor(k * 3))]!; b.s.x = Math.round(b.at.x); b.s.y = Math.round(b.at.y); } });
    w.audio.sfx('item_drop', { ...b.at, of: 'cage', on: 'stone', gain: .4, rate: 1.2 }); if (cache && heure.couvert <= 0) geants.choc(b.at, 160, 1);
  }
  function pieges(dt: number) {
    const p = w.player; gronde = Math.max(0, gronde - dt); if (p.frozen || Math.hypot(p.vel.x, p.vel.y) < 12) return;
    for (const b of bols) if (!b.tombe && loin(p.pos, b.at) < b.r) w.run(renverser(b));
    if (gronde <= 0 && PIEGES.some(g => g.trace && ecart(p.pos, g.trace) < g.r)) { gronde = .5; son('chain', p.pos, .7); if (heure.couvert <= 0) geants.choc(p.pos, 230, 1); }
  }
  /** Une poussée, une seule, à n'importe quelle heure : elle pèse, elle racle, elle s'ouvre. Rien de ce côté-ci ne s'en réveille. */
  function* pousser(): Script {
    const p = w.player, x0 = p.pos.x, y0 = p.pos.y, la = S.porte!; occupe = p.frozen = true; p.facing = 'n'; p.anim = 'walk'; yield* pendant(Math.max(.1, loin(p.pos, la) / 80), k => { p.pos.x = x0 + (la.x - x0) * k; p.pos.y = y0 + (la.y - y0) * k; }); p.anim = null; yield 0;
    p.anim = 'push_rotate'; w.cover(2.4); w.ping({ ...SEUIL_PORTE, z: 40 }, .6); yield .2; w.audio.sfx('bronze_push', { ...SEUIL_PORTE, takes: [3] }); w.burst('dust', { x: SEUIL_PORTE.x, y: P.nord + 4, z: 40 }, 8); w.run((function* (): Script { yield .8; w.burst('dust', { x: SEUIL_PORTE.x, y: P.nord + 4, z: 70 }, 6); })());
    // le bronze résiste, puis cède, puis finit tout seul
    yield* pendant(1.6, k => { const u = k * k * (3 - 2 * k); porte.k = 12 * u; p.pos.y = la.y - AVANCE * u; battants.forEach((q, i) => { q.y = PORTE_CLOSE[i]!.y - AVANCE * u - 2; }); }); ouvrir(); yield* sortir();
  }
  function ouvrir() { porte.k = 12; w.flags.dortoir_porte = 1; const i = salle.solids.indexOf(battants); if (i >= 0) salle.solids.splice(i, 1); const h = w.hotspots.find(q => q.id === 'porte'); if (h) h.enabled = false; }

  // ───── ce qui répond sans servir ─────
  /** Le vieux bronze fendu n'a plus sa voix : une note fausse, et les braises qui remontent. Alors on voit au travers ce qu'un petit y a gravé. */
  function repondre(gain: number) { braise = 1; son('bell_cracked', P.poele, gain, .8); w.burst('ember', { x: P.poele.x, y: P.poele.y + 12, z: 14 }, 9); }
  /** Sonné tout près, il fait plus : ce qu'on y a gravé passe avec la lueur, et se couche sur la dalle. Le grand et le petit glissent l'un vers l'autre, leurs mains se touchent, et la lueur retombe. Tout ici disait « sonne », et rien ne venait. */
  let jete = false;
  function* jeter(): Script {
    if (jete) return; jete = true; const at = { x: P.poele.x, y: P.poele.y + 62 }, s: DrawSprite = { frame: couple[0]!, x: at.x, y: at.y, alpha: 0 }; w.extraSprites.push(s);
    try {
      yield* pendant(.7, k => { braise = Math.max(braise, .9); s.alpha = .9 * k; }); yield* pendant(1.1, k => { braise = Math.max(braise, .9); s.frame = couple[Math.round(8 * k * k * (3 - 2 * k))]!; });
      for (const [g, r] of [[.2, 1.25], [.16, 1.9]] as const) { son('bell', at, g, r); yield .16; } yield* pendant(1.3, () => { braise = Math.max(braise, .75); }); yield* pendant(1.2, k => { s.alpha = .9 * (1 - k); });
    } finally { jete = false; w.extraSprites = w.extraSprites.filter(o => o !== s); }
  }
  function* toucher(id: string): Script {
    const p = w.player, q = id === 'poele' ? null : pend[+id.slice(-1)]!, at = q?.at ?? P.poele, dx = at.x - p.pos.x; occupe = true;
    yield* bloque.forcer('push_rotate', q || Math.abs(dx) < 16 ? (p.pos.y > at.y ? 'n' : 's') : dx > 0 ? 'e' : 'w', () => {
      if (q) { q.tire = .16; son('chain', at, .8, 1.1); w.burst('dust', { ...at, z: CHAINE.h }, 5); } else repondre(.55);
      // rien d'assez fort pour les éveiller : les plus proches remuent, et l'on sait ce que coûte un bruit
      if (heure.couvert <= 0) geants.choc(at, 150, 0);
    }, null, () => occupe); occupe = false;
  }
  function vivre(dt: number) {
    braise = Math.max(0, braise - dt / 3.4); lueur = Math.min(braise, lueur + dt * 4); const k = lueur * lueur * (3 - 2 * lueur); trait.frame = gravure[Math.round(5 * k)]!; if (poele) poele.intensity = .8 + .9 * k;
    for (const q of pend) { q.t += dt; if (q.tire > 0) { if ((q.tire -= dt) <= 0) { q.elan = 1; q.t = 0; } } else q.elan = Math.max(0, q.elan - dt / 3.5); q.s.frame = chaine[q.tire > 0 ? CHAINE.tiree : CHAINE.repos + Math.round(4 * q.elan * q.elan * Math.sin(q.t * 5.4))]!; }
  }

  /** Dans la nef sans elle. Tant qu'elle est par terre à deux pas, on le laisse la ramasser. */
  const seul = () => { const p = w.player, at = cloche?.at; return !p.hasHelmet && !!at && !!w.flags.dortoir_lit && !w.inEcho && p.pos.y < P.cloison.y - P.cloison.ep && (chambre(at) || loin(p.pos, at) > 60); };
  function nef(dt: number) {
    const p = w.player, f = w.flags, y = p.pos.y, dehors = y < P.cloison.y - P.cloison.ep; if (p.hasHelmet) pieges(dt);
    // le seuil compte aussi pendant un souvenir : on le passait sans que rien ne réponde, et l'on se retrouvait dans la nef sans elle. Le souvenir se dissipe, et la chambre reprend ses droits
    if (w.inEcho && !f.dortoir_lit && y < P.cloison.y - 13) (w as unknown as Coeur).leaveEcho();
    nu.update(dt, seul()); if (occupe || w.inEcho) return; cape.update(geants.tous); if (!p.hasHelmet) return;
    // la nef est une autre salle : pris avec elle, on y recommence ; pris sans elle, on recommence dans la chambre
    if (!f.dortoir_lit || !dehors) return; if (!sorti) { sorti = true; if ((w as unknown as Coeur).reprise.salle?.checkpoint !== 'nef' && palier < 0) w.checkpoint('nef', true); }
    // la première fois qu'on passe près d'un dormeur à découvert, et qu'on y voit, il se penche sur nous : la cape, l'immobilité, et il ne trouve rien
    if (!f.vu_cape && !p.helmet && heure.couvert <= 0 && geants.calme && !decouverte?.actif) { const v = geants.tous.filter(q => q.state === 'dort' && loin(q.pos, p.pos) < 124).sort((a, b) => loin(a.pos, p.pos) - loin(b.pos, p.pos))[0]; if (v) { w.run(effleurer(v)); return; } }
    // une étape n'est gagnée que si tout dort derrière nous : on ne traverse pas la nef de main en main
    const rang = PALIERS.filter(q => y < q.y).length - 1; if (rang > palier && geants.calme) { palier = rang; w.checkpoint(PALIERS[palier]!.id); if (rang === PALIERS.length - 1) w.prepare('fonderie'); }
    if (!corbeau && y < 642 && y > 482) { corbeau = true; w.crow(DORTOIR.guet!, { perched: true, z: DORTOIR.guet!.z, seconds: 60 }); }
    if (f.dortoir_porte && y < 168) w.run(sortir());
  }

  /** Pressées pendant qu'une scène le tient. Sa clochette tinte dans sa main, étouffée : personne ne l'entend. Sa cloche, demandée juste avant qu'il soit libre, il la met dès qu'il l'est. */
  function touches(dt: number) {
    const p = w.player; coiffe -= dt; if (w.inEcho || w.post.fade > .5) { coiffe = 0; return; } if (!p.frozen) { if (coiffe > 0) p.helmet = !p.helmet; coiffe = 0; return; }
    if (p.hasBell && w.input.pressed('bell')) son('bell', p.pos, .1, 1.9); if (p.hasHelmet && w.input.pressed('lantern')) coiffe = .6;
  }

  function* effleurer(v: Watcher): Script { const p = w.player; w.flags.vu_cape = 1; occupe = p.frozen = true; p.vel.x = p.vel.y = 0; yield* cape.montrer(v); yield* glisser(); p.frozen = occupe = false; w.hint('veil'); }
  /** Encore sous la cape, il s'éloigne de quatre pas : les ronds sous ses bottes sont tout petits, et rien ne remue. */
  function* glisser(): Script {
    const p = w.player, de = { ...p.pos }, but = { x: de.x, y: de.y - 36 }; if (de.y < 800) return; // plus loin, des choses traînent dans l'allée
    // il contourne ce qui le gêne ; pas de chemin, il reste où il est
    const route = chemin(w, de, but, CORPS.heros, 200); if (!route) return; const va = suivre(p, route, 36 / 4 / .42, c => { const x = Math.cos(c), y = Math.sin(c); p.facing = Math.abs(x) > Math.abs(y) ? (x > 0 ? 'e' : 'w') : y > 0 ? 's' : 'n'; }); p.anim = 'veilwalk'; p.animSpeed = 1;
    for (let i = 0; i < 4; i++) { son('step_stone', p.pos, .3); if (heure.couvert <= 0) ronds.pas(p.pos, 25); w.ping({ ...p.pos, z: 2 }, .1); for (let t = 0; t < .42; t += PAS) { if (va.next().done) { p.anim = null; return; } yield 0; } } p.anim = null;
  }

  function* sortir(): Script { const p = w.player; occupe = p.frozen = true; p.facing = 'n'; p.anim = 'walk'; p.animSpeed = 1; const y = p.pos.y; w.run(pendant(.9, k => { p.pos.y = y - 16 * k; })); w.goto('fonderie', 'start'); }

  // le géant qui repart longe l'enduit : les ombres attendent qu'il soit passé
  const souvenir = voeu(() => w.flags.dortoir_ouie || !w.player.helmet ? 72 : 0, jouer), scene = souvenir.play; souvenir.play = function* (m) { let t = 0; yield () => !chevet?.devant || (t += PAS) > 9; yield* scene.call(souvenir, m); };

  return {
    id: 'dortoir', room: salle, echoes: [souvenir],
    /** On s'y cache dès qu'on est debout, d'autant plus fort qu'on les réveille ; ce qu'un géant tout près en a fait monter ne redescend pas tant qu'il est là. Rien tant qu'on nous borde. */
    peur: { fond: .5, danger: () => (ou === 'rampe' || allonge || w.flags.dortoir_porte ? null : Math.max(geants.danger, nu.danger, chevet?.angoisse ?? 0, decouverte?.danger ?? 0)) },
    init(monde, point) {
      w = monde; const p = w.player, f = w.flags; geants = new Dormeurs(w, (a, b) => chambre(a) === chambre(b)); geants.juge = new Bras(w, geants); w.unload(true); poele = w.lights.find(l => l.id === 'poele'); bloque = new Bloque(w); w.extraSprites.push(trait, ...pend.map(q => q.s));
      cape = new Cape(w, { pris: v => { if (!occupe) { w.player.frozen = true; w.run(capture(v)); } }, rentre: v => { geants.rentrer(v); } }); ronds = new Ronds(w);
      nu = new SansCloche(w, geants, { tenir: () => { occupe = p.frozen = true; }, pris: v => capture(v, true) });
      const poser = (l: Pieces) => {
        if (w.level !== this) return; images = l; w.extraSprites.push(porte.s = { frame: l.porte[Math.round(porte.k)]!, ...SPRITES.porte.at }, bourdon = { frame: l.bourdon[4]!, ...SPRITES.bourdon.at }); for (const b of bols) w.extraSprites.push(b.s = { frame: l.gamelle[b.tombe ? 3 : 0]!, x: b.at.x, y: b.at.y }); draper(laine);
      }; void chargerPieces()?.then(poser);
      // un point d'avant, qui n'existe plus : qui avait déjà sa cloche a passé la chambre
      if (!(point in S) && f.dortoir_cloche) { point = 'nef'; w.player.pos = { ...S.nef! }; w.camera.snap(); }
      if (!(point in S) || point === 'start' || point === 'rampe') {
        ou = 'rampe'; p.facing = 'e'; barrage = geant('barrage', S.barrage!, Math.PI); w.audio.loop('vent', 'wind', { x: 760, y: 120, gain: .4 }); heure.marche = true; heure.reste = 4; jouer('silence', .5); return;
      }
      p.hasLantern = false; if (point === 'reveil' || point === 'lit') { p.frozen = true; w.run(reveil()); return; }
      if (point !== 'leve') f.dortoir_cloche = 1; if (point === 'veille') f.dortoir_lit ||= 1; else if (!CHEZ_LUI.includes(point)) f.dortoir_lit = 2; if (point === 'passage') f.dortoir_porte = 1;
      if (f.dortoir_porte) ouvrir(); palier = PALIERS.filter(q => S[point]!.y < q.y).length - 1; entrerNef(); heure.marche = true; p.facing = 'n';
    },
    update(_, dt) {
      t += dt; if (allonge) placer(allonge, w.player.z); envie ||= w.post.fade < .5 && veut(); compter(dt); if (ou === 'rampe') { rampe(dt); return; } touches(dt); ronds.update(dt); cloche?.update(dt); const p = w.player;
      bloque.update(dt); vivre(dt); nuit.update(w, dt, jour, cape.fondu);
      // tant qu'il cherche sa cloche par terre, la salle le laisse faire
      if (!chevet) return; const couvert = heure.couvert > 0 || (!!cloche?.at && !chevet.surOreiller) || seul(), v = geants.update(dt, couvert); if (v && !occupe) w.run(capture(v)); chevet.update(dt, couvert); decouverte?.update(dt, couvert); nef(dt); choses?.guetter(); if (!occupe && chambre(p.pos)) choses?.montrer();
      if (!images) return; const lache = heure.couvert > 0 && !w.flags.dortoir_porte && !occupe ? Math.max(0, Math.sin(t * 46)) * .9 : 0;
      porte.s!.frame = images.porte[borne(Math.round(porte.k + lache), 0, 12)]!; bourdon!.frame = images.bourdon[4 + Math.round(4 * heure.elan * Math.sin(heure.depuis * 3.9))]!;
      // le trait rouge sous le bronze s'élargit quand le coup le fait trembler
      const l = w.lights.find(q => q.id === 'sous_porte'); if (l) l.intensity = (.62 + .5 * borne(heure.couvert, 0, 1)) * (1 - .8 * porte.k / 12); // ouverte, il n'y a plus de trait
    },
    onUse(_, id) { if (occupe || w.inEcho) return; if (cloche?.utiliser(id) || chevet?.onUse(id)) return; if (id === 'porte') w.run(pousser()); else w.run(toucher(id)); },
    /** Notre clochette : pour eux, ce n'est qu'un bruit. */
    onBell(_, at) {
      if (w.player.helmet) w.flags.dortoir_ouie = 1; if (ou === 'rampe' || occupe) return; if (loin(at, P.poele) < 130) w.run((function* (): Script { yield .5; repondre(.7); yield* jeter(); })());
      if (heure.couvert > 0) return; if (chambre(at)) { chevet?.entendre(); return; }
      decouverte?.entendre(at); geants.choc(at, 260, prevenu ? 2 : 0); prevenu = true;
    },
    /** Un pas qu'on entend fait un rond ; sous l'heure, il n'en fait pas. */
    onStep(_, at, portee) { if (ou !== 'rampe' && heure.couvert <= 0 && !w.player.helmet) ronds.pas(at, portee); },
    onSignal(_, at) { if (ou === 'rampe' && !occupe && barrage?.state === 'dort' && loin(at, barrage.pos) < 380) w.run(approcher(barrage)); },
    onCaught(_, v) { if (occupe || w.player.frozen || cape.tient || !atteint(w, v)) return true; w.run(ou === 'rampe' ? emmener(v) : capture(v)); w.player.frozen = true; return true; },
  };
}
