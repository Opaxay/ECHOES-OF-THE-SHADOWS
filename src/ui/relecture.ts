/**
 * LA RELECTURE. On ne touche plus à rien : le livre s'ouvre seul, de la dernière page à la première, une lampe derrière lui (docs/SPOILERS_HISTOIRE.md §7 I, §9).
 * Le lieu demande par `flags.fond_livre` : -1, prépare-toi ; 1, commence. On y répond : 1.5, c'est parti ; 2, le livre est redescendu et le mur est revenu.
 * Le drapeau disparaît : le livre se referme aussitôt, et tout recommencera au prochain silence.
 */
import type { AudioEngine } from '../core/types';
import type { Faire } from './ailleurs';
import { blendOpaque, Buf, clamp, easeOut, ici, mix, noise, smooth, type Ouvrage, type Tache } from './gfx';
import { ContreJour, LUEURS, NUIT, type Page } from './contrejour';
import { Couture, eclairer, POSE, superposer, type Tissu, type Vue } from './couture';
import { PAGE_H, PAGE_W } from './ink';
import { faireCouverture, faireFeuille, INKS, plier } from './reliure';
import { drawnYet, SKETCH_IDS, sketch, sketchId } from './sketches';

/** `COTE` : la lampe éclaire les deux pages, à cette distance de la couture */
const GX = 240, TOP = 25, COTE = 46;
/** [s] le petit livre remonte ; le grand le suit ; la lampe passe derrière */
const APPEL = 1.25, MONTE = 1.7, LAMPE = { de: 1.1, a: 2.7 };
/** [s] à partir de la première page : le trait s'ouvre ; la feuille vient, s'arrête au bord, se pose ; on s'approche ; les yeux ; le livre redescend ; le mur, encore un peu */
const FIN = { ouvre: .9, ouvert: 3.2, vient: 3.6, bord: 6, pose: 6.5, tenue: 7, approche: 6.7, pres: 10.9, yeux: 10.7, nuit: 15.6, bas: 16, parti: 17.9, fini: 19.4 };
/** la nuit autour du livre : le mur s'y devine encore */
const VOILE = .95;
/** la première page du jeu est aussi celle qui tenait à celle qui manque */
const PREMIER = 'chien_balle';
/** une page par moment du voyage : la première de chaque ligne qu'on ait vraiment vue. Le livre s'y arrête `SOUFFLE` s, le temps de la reconnaître */
const COMPTENT = [['main_tenue', 'lutrin', 'les_rangs'], ['lampe_scene', 'coulisses_attente', 'etoiles'], ['geant_suie', 'veillee', 'voeu'], ['coups_porte', 'mere_porte'], ['laveuses', 'temoin', 'enfant_doigt']], SOUFFLE = 1.55;

/** Tout le livre, dans l'ordre de l'histoire. `vus` : ce qu'on a au carnet. Les autres pages ne manquent pas toutes : celles où il y avait quelqu'un sont là, blanches. */
export function pagesRelues(vus: readonly string[]): { id: string; vu: boolean }[] {
  const la = new Set(vus.map(sketchId)), ordre = SKETCH_IDS.filter(i => i !== PREMIER && i !== 'temoin'); ordre.splice(ordre.indexOf('echelle_cassee') + 1, 0, 'temoin');
  return [PREMIER, ...ordre.filter(i => la.has(i) || LUEURS[i])].map(id => ({ id, vu: la.has(id) }));
}
/** Les instants où chaque feuille quitte la gauche, et ce qu'elle met à tomber à droite : lent, puis de plus en plus vite, puis lent. `compte` : avant ce tour-là, on s'arrête un souffle. */
export function cadence(n: number, compte: (tour: number) => boolean): { de: number; dure: number }[] {
  let t = 0; return Array.from({ length: n }, (_, i) => { const j = n - 1 - i, g = i && j && compte(i) ? SOUFFLE : Math.max(.3, i ? .95 * .66 ** (i - 1) : 1.5, [.85, .6, .44][j] ?? 0) * (i && j > 2 ? .9 : 1); t += g; return { de: t, dure: clamp(i + 1 < n && compte(i + 1) ? .5 : g * 1.05, .34, .6) }; });
}

/** Tout ce qu'il faut pour le montrer : rien que des images et des nombres, cela peut se préparer ailleurs (ailleurs.ts). */
export interface Livre { pages: { id: string; vu: boolean }[]; images: Buf[]; tissu: Tissu; /** la première double page, dans le noir */ fond: Buf; /** le livre ouvert à la dernière, comme le carnet : c'est lui qu'on voit monter */ devant: Buf; tours: { de: number; dure: number }[]; /** s, à partir du livre qui monte */ arrive: number }
function* croquis(id: string): Ouvrage { if (!drawnYet(id, 0)) { sketch(id, 0); yield; } }
export function* relier(vus: readonly string[]): Ouvrage<Livre> {
  const pages = pagesRelues(vus), images: Buf[] = [], jour = new ContreJour(), papiers: Buf[] = [], n = pages.length, tours0 = Math.ceil((n - 1) / 2), une = pages[0]!.vu ? PREMIER : null;
  if (une) yield* croquis(une); const tissu = yield* superposer(une);
  // six papiers pour tout le livre : à cette allure, personne ne reconnaît une tache
  for (let i = 0; i < 6; i++) { papiers.push(yield* faireFeuille(i + 1, 1, true)); yield* jour.papier(i + 1); }
  if (n % 2 === 0) images[n] = jour.imprimer({ n: 2, id: null, dos: null, trace: 0, face: papiers[1]!, cache: () => false }, COTE, POSE.y);
  for (let i = 1; i < n; i++) {
    const p = pages[i]!, dos = pages[i % 2 ? i - 1 : i + 1], k = (i - 1) % 6; if (p.vu) yield* croquis(p.id); if (dos?.vu) yield* croquis(dos.id);
    const page: Page = { n: k + 1, id: p.id, dos: dos?.vu ? dos.id : null, trace: p.vu ? Infinity : 0, face: papiers[k]!, cache: () => false }; images[i] = jour.imprimer(page, i % 2 ? PAGE_W - COTE : COTE, POSE.y); yield;
  }
  // la première double page, telle que la couture la montrera : rien ne doit sauter quand elle prend le relais
  const fond = new Buf(); new Couture(tissu).peindre(fond, { ...POSE, bas: 0, lx: COTE, ly: POSE.y, feu: 1, ouvre: 0, feuille: null, voile: 0, jour: 0 }); images[0] = new Buf(PAGE_W, PAGE_H); for (let y = 0; y < PAGE_H; y++) images[0].px.set(fond.px.subarray((y + TOP) * 480 + GX, (y + TOP) * 480 + GX + PAGE_W), y * PAGE_W); yield;
  const devant = new Buf(); devant.blit(yield* faireCouverture(), GX - PAGE_W - 9, TOP - 7); for (const i of [2 * tours0 - 1, 2 * tours0]) if (i > 0) {
    const x = GX - (i % 2 ? PAGE_W : 0), p = pages[i]; devant.blit(papiers[p ? (i - 1) % 6 : 1]!, x, TOP); if (p?.vu) { const d = sketch(p.id, 0); for (let q = 0; q < d.n; q++) devant.set(x + d.x[q]!, TOP + d.y[q]!, INKS[d.tone[q]!]!); } yield;
  }
  const haltes = new Set(COMPTENT.map(l => l.find(id => pages.some(p => p.id === id && p.vu))).map(id => tours0 - Math.ceil(pages.findIndex(p => p.id === id) / 2))), tours = cadence(tours0, i => haltes.has(i)).map(q => ({ de: q.de + MONTE + .7, dure: q.dure })), d = tours.at(-1);
  return { pages, images, tissu, fond, devant, tours, arrive: d ? d.de + d.dure : MONTE + 1.5 };
}

export class Relecture {
  private demande = 0; private vus: readonly string[] = []; private livre: Livre & { cle: string; couture: Couture } | null = null; private chantier: { cle: string; tache: Tache<Livre> } | null = null;
  /** s depuis l'appel ; -1 : rien */
  private t = -1; private ferme = -1; private temps = 0; private image = new Buf(); private vue: Vue | null = null; private rodage = 0;
  constructor(private readonly audio: AudioEngine, /** le petit livre, en bas : il remonte ; puis il laisse la place */ private readonly petit: { appeler(): void; rendre(): void }, private readonly faire: Faire = (_, secours) => ici(secours())) {}
  /** le grand livre est à l'écran */
  get visible() { return this.t >= APPEL && this.t < APPEL + this.total && !(this.ferme >= .5); }
  private get total() { return this.livre ? this.livre.arrive + FIN.parti : Infinity; }

  /** À chaque image. Rend ce que le drapeau doit devenir. */
  suivre(drapeau: number, vus: readonly string[]): number {
    this.vus = vus; const avant = this.demande; this.demande = drapeau;
    if (!drapeau) { if (avant >= 1 && this.t >= 0 && this.ferme < 0) { if (this.visible) { this.ferme = 0; this.audio.sfx('journal_close', { gain: .5 }); } else { this.t = -1; this.petit.rendre(); } } return drapeau; }
    if (drapeau === 1) { this.t = 0; this.ferme = -1; this.petit.appeler(); return this.demande = 1.5; }
    return drapeau === 1.5 && this.livre && this.t >= APPEL + this.livre.arrive + FIN.fini ? this.demande = 2 : drapeau;
  }
  /** On a quitté le lieu : tout peut s'oublier. */
  oublier() { this.chantier?.tache.laisser(); this.t = this.ferme = -1; this.demande = 0; this.livre = this.chantier = this.vue = null; }

  update(dt: number) {
    this.temps += dt; if (this.demande) this.preparer(this.demande < 1 ? 2.4 : 6);
    if (this.t < 0) return; if (this.ferme >= 0) { if ((this.ferme += dt) >= .5) { this.t = this.ferme = -1; this.vue = null; } return; }
    // il n'est pas prêt : le petit livre attend, ouvert
    const pret = !!this.livre && this.livre.cle === this.cle, avant = this.t; this.t = pret ? this.t + dt : Math.min(APPEL - .02, this.t + dt); if (!pret) return;
    const L = this.livre!, u = this.t - APPEL, passe = (a: number) => u >= a && avant - APPEL < a; if (passe(0)) { this.petit.rendre(); L.couture.remettre(); this.audio.sfx('journal_open', { gain: .7 }); }
    // les pages rapides n'ont pas toutes leur bruit : ce serait une crécelle
    L.tours.forEach((q, i) => { const vite = q.dure < .4; if (passe(q.de) && !(vite && i % 2)) this.audio.sfx('journal_page', { gain: vite ? .3 : .5, rate: .92 + (i % 5) * .04 }); });
    if (passe(L.arrive + FIN.vient + .2)) this.audio.sfx('journal_page', { gain: .42, rate: .72 }); if (passe(L.arrive + FIN.bas)) this.audio.sfx('journal_close', { gain: .4, rate: .9 });
  }
  private get cle() { return this.vus.join(); }

  private preparer(ms: number) {
    const { cle, vus } = this; if (this.livre?.cle === cle) { if (this.t < 0 && this.rodage > 0) this.roder(this.livre.couture); return; } if (this.chantier?.cle !== cle) { this.chantier?.tache.laisser(); this.chantier = { cle, tache: this.faire({ quoi: 'livre', vus: [...vus] }, () => relier(vus)) }; }
    const l = this.chantier.tache.avance(ms); if (!l) return; this.chantier = null; const buf = (q: Buf) => new Buf(q.w, q.h, q.px); this.livre = { ...l, cle, images: l.images.map(buf), fond: buf(l.fond), devant: buf(l.devant), couture: new Couture(l.tissu) }; this.rodage = 6;
  }
  /** Le moteur prend un instant la première fois qu'il passe par un calcul : que ce soit ici, pendant l'attente, et non quand la feuille vient ou que la lampe s'éteint. */
  private roder(c: Couture) { const k = --this.rodage % 3; c.peindre(this.image, { ...POSE, z: 1.5, bas: 0, lx: COTE, ly: POSE.y, feu: k ? .5 : 1, ouvre: k / 2, feuille: k < 2 ? { x: 9, y: 4, a: .1, fente: 0 } : null, voile: .5, jour: k ? .5 : 0 }); }

  /** Le tampon est vide : le monde est dessous. `calme` : rien ne tremble. */
  draw(b: Buf, calme: boolean) {
    const L = this.livre; if (!L || !this.visible) return; const u = this.t - APPEL, v = u - L.arrive;
    if (this.ferme >= 0) { const k = this.ferme / .5, o = this.vue; if (o) L.couture.peindre(b, { ...o, feu: o.feu * (1 - k * .6), bas: o.bas + k * k * 290, voile: o.voile * (1 - k), jour: Math.max(o.jour, k) }); else this.feuilleter(b, L, u, k, calme); return; }
    if (v < 0) { this.vue = null; this.feuilleter(b, L, u, 0, calme); return; }
    // ───── la première page ─────
    const F = FIN, ouvre = smooth(F.ouvre, F.ouvert, v), pose = smooth(F.pose, F.tenue, v), vient = clamp((v - F.vient) / (F.bord - F.vient)), loin = (1 - vient) ** 2.6, pres = smooth(F.approche, F.pres, v), doux = pres * pres * (3 - 2 * pres), y = v - F.yeux, bas = clamp((v - F.bas) / (F.parti - F.bas)), lueur = smooth(.2, 2.6, v);
    L.couture.effacer(L.pages[0]!.vu ? PREMIER : null, smooth(F.ouvre, F.ouvre + .8, v), Math.round(24 * smooth(mix(F.ouvre, F.ouvert, .7), F.ouvert, v)) / 24); L.couture.regard(paupiere(y), paupiere(y - .16));
    const souffle = calme ? 0 : Math.sin(v * 1.5) * .025 * smooth(F.yeux, F.yeux + 3, v), feu = (1 + souffle + mix(this.basse(calme), this.tremble(calme), smooth(0, .8, v))) * (1 - smooth(F.nuit, F.bas + 1.1, v)) * (1 - .12 * smooth(F.yeux + 2, F.yeux + 4, v));
    // elle arrive de côté, s'arrête à trois points de la couture, puis se pose
    const feuille = v < F.vient ? null : { x: 3 * (1 - pose) + loin * 196, y: 1.4 * (1 - pose) + loin * 62, a: pose >= 1 ? 0 : .012 * (1 - pose) + loin * .2, fente: pose < 1 ? pose : 1 - .9 * smooth(F.tenue, F.tenue + 1.8, v) };
    this.vue = { x: POSE.x + 96 * doux, y: POSE.y + 8 * doux, z: 1 + doux, bas: Math.round(bas * bas * 300), lx: COTE + (108 - COTE) * lueur, ly: POSE.y + 8 * lueur, feu, ouvre, feuille, voile: VOILE * (1 - smooth(.1, 1, bas)), jour: smooth(F.bas + .3, F.bas + 1.3, v) }; L.couture.peindre(b, this.vue);
  }
  private tremble(calme: boolean) { return calme ? 0 : (noise(this.temps * 5.5, 2, 9) - .5) * .09; }
  /** pages imprimées d'avance : on peut les assombrir, pas les éclairer */
  private basse(calme: boolean) { return Math.min(0, this.tremble(calme) - .04); }
  /** Le livre monte, ses pages retournent d'où elles viennent. `k` : on le referme, 0..1. */
  private feuilleter(b: Buf, L: Livre, u: number, k: number, calme: boolean) {
    const m = clamp(u / MONTE), dy = Math.round((1 - easeOut(m)) * 250 + k * k * 290), voile = VOILE * smooth(0, .9, m) * (1 - k), nuit = ((Math.round(255 * voile) << 24) | (NUIT & 0xffffff)) >>> 0, allume = smooth(LAMPE.de, LAMPE.a, u), feu = allume * (1 - k * .6) * (1 + this.basse(calme)), { px } = b, y0 = TOP + dy;
    // le livre, tel que la pièce l'éclaire encore ; puis dans le noir. Autour, la nuit laisse deviner le mur
    const jour = Math.max(1 - smooth(LAMPE.de - .2, LAMPE.a - .4, u), k), teinte = eclairer(jour), sous = (j: number) => { const c = L.devant.px[j]!; return c >>> 24 === 255 ? teinte(c) : 0; };
    for (let y = 0, i = 0; y < 270; y++) { const s = (y - dy) * 480; for (let x = 0; x < 480; x++, i++) px[i] = s >= 0 && (jour > 0 ? sous(s + x) : L.fond.px[s + x]!) || nuit; }
    const n = L.tours.length, vol = L.tours.map((q, i) => ({ s: n - i, t: (u - q.de) / q.dure })).filter(q => q.t > 0 && q.t < 1), faits = L.tours.filter(q => u >= q.de + q.dure).length, partis = faits + vol.length, gauche = 2 * (n - partis) - 1, droite = 2 * (n - faits);
    if (feu > 0) {
      const G = gauche > 0 ? L.images[gauche] : null, D = L.images[droite]; if (G) b.blit(G, GX - PAGE_W, y0); if (D) b.blit(D, GX, y0);
      vol.sort((p, q) => Math.abs(q.t - .5) - Math.abs(p.t - .5)); for (const q of vol) plier(b, GX, L.images[2 * q.s - 2]!, L.images[2 * q.s - 1]!, y0, 1 - q.t);
    }
    const q = Math.round(256 * (1 - clamp(feu))); if (q > 3) for (let y = Math.max(0, y0 - 26); y < Math.min(270, y0 + PAGE_H + 6); y++) for (let i = y * 480 + GX - PAGE_W; i < y * 480 + GX + PAGE_W; i++) if (px[i]! >>> 24 === 255) px[i] = blendOpaque(px[i]!, jour > 0 && i >= dy * 480 && sous(i - dy * 480) || NUIT, q);
  }
}
/** Il lutte encore un peu : elle tombe à moitié, remonte, puis ne remonte plus. */
const paupiere = (t: number) => t <= 0 ? 0 : t < .75 ? .6 * smooth(0, .75, t) : t < 1.35 ? .6 - .32 * smooth(.75, 1.35, t) : .28 + .72 * smooth(1.5, 2.7, t);
