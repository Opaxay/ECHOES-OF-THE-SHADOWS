/** LE SOUVENIR DE LA FENÊTRE (docs/SPOILERS_HISTOIRE.md, épisode 6, lieu 3). Une lampe, de l'herbe, des pas : personne ne s'y montre. */
import type { DrawSprite, SfxId, Vec2, Vec3 } from '../core/types';
import type { EchoScene, Script, World } from './api';
import { COURT, LONG_CHIFFON, PLIEE } from './fenetre.dessins';
import { assis, pas, type Herbe } from './fenetre.herbe';
import { CADRE, PLACE, SOIR } from './fenetre.room';
import { pendant } from './seuil.echos';

/** Où est chaque chose aujourd'hui : le dessous de la lampe et de la feuille, le nœud du chiffon. */
export const ICI = { lampe: { x: CADRE.x, y: CADRE.y + 2, z: CADRE.appui }, page: { x: CADRE.x, y: CADRE.y + 3, z: CADRE.appui - 1 }, noeud: { x: CADRE.x - 14, y: CADRE.y + 5, z: CADRE.haut + 1 } } as const satisfies Record<string, Vec3>;
/** Ce que le souvenir emprunte au lieu : ce qu'on en voit, 0..1 chacun ; et où, quand quelqu'un qu'on ne voit pas le tient. */
export interface Appui {
  flamme: number; lanterne: number; feuille: number; chiffon: number;
  lampe: Vec3 | null; /** `pli` : image de `PLIEE`, ou au-delà, ouverte */ page: Vec3 & { pli: number } | null; /** `d` : de quel côté il traîne ; `long` : ce qui en est déroulé */ noeud: Vec3 & { vent: number; long: number; d: 1 | -1 } | null;
}
const lisse = (k: number) => k * k * (3 - 2 * k), mel = (a: number, b: number, k: number) => a + (b - a) * k, borne = (v: number, a = 0, b = 1) => Math.max(a, Math.min(b, v));
/** Il boite : ce que dure le pas long sur les deux. Le dessous de la lampe au bout de son bras, px. */
const LONG = .61, BRAS = 14;
/** Il ne fuit pas sa peine de la même façon selon la porte de l'épisode 5 : on le presse, ou il espère. */
export const souvenir = (a: Appui, souffler: () => void): EchoScene => ({
  id: 'fenetre', at: { x: CADRE.x, y: CADRE.y + 44 }, r: 130, plume: { x: CADRE.x + CADRE.demi, y: CADRE.y + 3, z: 70, a: .62 },
  *play(w: World): Script {
    const presse = w.flags.porte_fin === -1, p = w.player.pos, cote = p.x < CADRE.x - 20 ? 1 : -1, la: Vec2 = { x: CADRE.x + cote * Math.abs(PLACE.x - CADRE.x), y: PLACE.y }, mis: DrawSprite[] = [], herbes: Herbe[] = [], sud = SOIR.y + SOIR.h, fuite = { x: -cote * .5, y: -.86 };
    const son = (id: SfxId, at: Vec2, gain = 1, rate = 1) => { w.audio.sfx(id, { x: at.x, y: at.y, gain, rate }); }, pousse = (h: Herbe) => { herbes.push(h); mis.push(h.sprite); w.extraSprites.push(h.sprite); };
    // l'herbe vit pendant toute l'attente : elle se relève à son rythme, pas au nôtre
    let fini = false, du = 0; function* laisse(s: number): Script { for (du += s; du > .008; du -= 1 / 60) { for (const h of herbes) h.update(1 / 60); yield 0; } }
    /** 0..1 sur `s` secondes ; l'herbe continue */
    function* geste(s: number, f: (k: number, t: number) => void): Script { for (let t = 0; t < s; t += 1 / 60) { f(t / s, t); yield* laisse(1 / 60); } f(1, s); }
    try {
      // rien encore : le bois, dans le noir. Chaque chose s'en est allée quand l'onde de la cloche l'a touchée (fenetre.ts)
      yield 1.2; a.flamme = a.lanterne = a.feuille = a.chiffon = 0; yield 1;
      yield* venir();
      // quelqu'un s'assoit. L'herbe n'en dit pas plus, et cela dure
      const { herbe, pese } = assis(la, cote), T = presse ? 1.7 : 2.4; pousse(herbe); son('kneel', la, .5, .9); pese({ loinG: 1, loinD: 1 }); yield* laisse(.35); pese({ gauche: 1, droite: 1, jambeG: .8, jambeD: .8 }); yield* laisse(.35); pese({ main1: 1 }); yield* laisse(.4);
      yield* laisse(1.8); souffler(); yield* laisse(T);
      // sa main va plus loin devant ; son poids passe d'un côté ; il se ramasse sur lui-même ; il ne bouge plus
      pese({ main1: 0 }); yield* laisse(.45); pese({ main2: 1 }); yield* laisse(T - .45);
      pese({ main2: 0, gauche: .3, flanc: 1 }); yield* laisse(.3); pese({ main3: 1, loinG: 0, jambeG: 0 }); yield* laisse(.3); pese({ presG: 1 }); yield* laisse(T - .6);
      pese({ main3: 0, flanc: 0, gauche: 1, loinD: 0, jambeD: 0 }); yield* laisse(.3); pese({ presD: 1 }); yield* laisse(1.1); pese({ tasse: .9 }); yield* laisse(2.2);
      // il se relève : une main, les talons, puis plus rien ; les brins se redressent un à un, sans se presser. Ce qui repart n'a plus de lumière
      son('kneel', la, .35, 1.1); pese({ main4: 1 }); yield* laisse(.4); pese({ gauche: 0, droite: 0, tasse: 0 }); yield* laisse(.5); pese({ main4: 0 }); yield* laisse(.5); pese({ presG: 0, presD: 0 }); yield* laisse(.5);
      let y = la.y + 13, x = la.x; const pente = cote * .22; for (let i = 0; y < sud + 6; i++) {
        const court = i % 2 === 1, d = court ? 9 : 14; x += pente * d; y += d; const at = { x: Math.round(x + (court ? 6 : -6)), y: Math.round(y) }; pousse(pas(at, court ? 1 : -1, fuite, i + 2)); son('step_dirt', at, court ? .3 : .42, court ? .94 : .84);
        // au troisième pas il s'arrête : on ne saura pas s'il s'est retourné
        yield* laisse(i === 2 ? (presse ? .7 : 2.2) : (court ? .37 : .61) * (presse ? .72 : 1));
      }
      yield* laisse(2.6); yield* pendant(1.6, k => { for (const s of mis) s.alpha = 1 - k; });
      fini = true;
    } finally {
      w.extraSprites = w.extraSprites.filter(s => !mis.includes(s)); if (a.lampe) a.flamme = a.lanterne = 0; if (a.page) a.feuille = 0; if (a.noeud) a.chiffon = 0; a.lampe = a.page = a.noeud = null; if (fini) a.flamme = a.lanterne = a.feuille = a.chiffon = 1;
    }

    /** Il vient du sud, la lampe au bout du bras : elle se balance à son pas. Dans l'autre main, la page pliée et le chiffon. */
    function* venir(): Script {
      const T = presse ? .5 : .62, vite = presse ? 78 : 60, route = [{ x: CADRE.x + cote * 90, y: sud + 4 }, { x: CADRE.x + cote * 42, y: CADRE.y + 72 }, { x: CADRE.x + cote * 5, y: CADRE.y + 17 }], bouts = [0, 0, 0];
      for (let i = 1; i < 3; i++) bouts[i] = bouts[i - 1]! + Math.hypot(route[i]!.x - route[i - 1]!.x, route[i]!.y - route[i - 1]!.y);
      const L = bouts[2]!; let s = 0, u = 0, elan = 1, corps = route[0]!, dir = { x: -cote * .4, y: -.92 }, n = 0;
      const lampe: Vec3 = { x: 0, y: 0, z: 0 }, page = { x: 0, y: 0, z: 0, pli: 0 }, noeud = { x: 0, y: 0, z: 0, vent: 0, long: COURT, d: cote as 1 | -1 };
      // au bout du bras, elle part en avant puis en arrière, et monte un peu à chaque bout ; il ne reste d'elle, arrêté, qu'un balancement qui meurt
      const porter = (dt: number) => {
        const av = u; u = (u + dt / T) % 1; const long = u < LONG, i = s < bouts[1]! ? 0 : 1, q = route[i]!, r = route[i + 1]!, l = bouts[i + 1]! - bouts[i]!, d = { x: (r.x - q.x) / l, y: (r.y - q.y) / l }, frein = Math.min(1, (L - s) / 16), marche = s < L - .3;
        if (marche) s = Math.min(L, s + vite * dt * Math.max(.25, frein) * (1 - .3 * Math.cos(4 * Math.PI * (long ? u / LONG / 2 : .5 + (u - LONG) / (1 - LONG) / 2)))); elan += ((marche ? frein : 0) - elan) * (1 - Math.exp(-(marche ? 9 : 2.6) * dt));
        const k = (s - bouts[i]!) / l; corps = { x: q.x + (r.x - q.x) * k, y: q.y + (r.y - q.y) * k }; const c = 1 - Math.exp(-7 * dt); dir = { x: dir.x + (d.x - dir.x) * c, y: dir.y + (d.y - dir.y) * c };
        const f = 2 * Math.PI * u, b = Math.sin(f) * elan, haut = Math.abs(Math.sin(f + .5)) * 1.8 * elan, droite = { x: -dir.y, y: dir.x };
        Object.assign(lampe, { x: corps.x + droite.x * 6 + dir.x * b * 5, y: corps.y + droite.y * 6 + dir.y * b * 4, z: BRAS + haut + b * b * 1.6 }); Object.assign(page, { x: corps.x - droite.x * 6 - dir.x * b * 2.4, y: corps.y - droite.y * 6 - dir.y * b * 2, z: BRAS + 1 + haut * .6 });
        Object.assign(noeud, { x: page.x - droite.x * 3, y: page.y - .5, z: page.z + 7, vent: borne(.1 + .3 * elan + .14 * b) });
        // un pied se pose : le court sonne plus haut et moins fort
        if (marche && (u < av || (av < LONG && !long))) { const court = u >= LONG, m = court ? 1 : -1, at = { x: Math.round(corps.x + droite.x * m * 5), y: Math.round(corps.y + droite.y * m * 5) }; pousse(pas(at, -m, fuite, 40 + n++, true, .74)); son('step_dirt', at, court ? .32 : .46, court ? .94 : .84); if (herbes.length > 1) herbes.at(-2)!.quitte(); }
      };
      porter(0); a.lampe = lampe; a.page = page; a.noeud = noeud; a.lanterne = a.feuille = a.chiffon = 1; a.flamme = .8;
      while (s < L - .3) { porter(1 / 60); yield* laisse(1 / 60); } herbes.at(-1)?.quitte(); yield* geste(presse ? .2 : .5, () => porter(1 / 60));
      // il la lève, passe au-dessus de l'appui, et la pose
      const A = { ...lampe }, B = ICI.lampe;
      yield* geste(presse ? .85 : 1.15, k => { const e = lisse(k), m = lisse(borne(k / .62)), bas = lisse(borne((k - .68) / .32)); Object.assign(lampe, { x: mel(A.x, B.x, e), y: mel(A.y, B.y, lisse(borne((k - .2) / .6))), z: mel(mel(A.z, B.z + 5, m), B.z, bas) }); noeud.vent *= .96; });
      a.lampe = null; son('lantern_put', CADRE, .8); yield* geste(.3, k => { a.flamme = .8 + .2 * k; });
      // la page, qu'il ouvre devant la flamme : un pli, l'autre, et le dessin est là
      const E = { ...page }, F = ICI.page; let sonne = 0; yield* geste(presse ? .5 : 1, (_, t) => { page.z = E.z + .7 * Math.sin(t * 3.1); noeud.z = page.z + 7; }); E.z = page.z;
      yield* geste(1.15, k => {
        const m = lisse(borne(k / .55)), o = borne((k - .3) / .5); Object.assign(page, { x: mel(E.x, F.x, m), y: mel(E.y, F.y + 5, m), z: mel(E.z, F.z + 2, m), pli: Math.floor(o * PLIEE.length + 1e-6) }); if (o > sonne * .5) { son('page_tourne', CADRE, sonne ? .5 : .3, sonne ? .9 : 1.2); sonne++; }
      });
      const G = { ...page }; yield* geste(.4, k => { Object.assign(page, { y: mel(G.y, F.y, lisse(k)), z: mel(G.z, F.z, lisse(k)) }); }); a.page = null;
      // le chiffon : de sa main à la traverse, deux coups pour serrer, et il se déroule
      const D = { ...noeud }, H = ICI.noeud; yield* geste(presse ? .6 : 1.3, (_, t) => { noeud.z = D.z - .7 * Math.sin(t * 3.1); noeud.vent = .03 + .03 * Math.sin(t * 2.3); }); D.z = noeud.z;
      yield* geste(1, k => { const e = lisse(k); Object.assign(noeud, { x: mel(D.x, H.x, e), y: mel(D.y, H.y, e), z: mel(D.z, H.z, lisse(borne(k / .85))), vent: .03 + .3 * Math.sin(k * Math.PI), d: k > .1 ? 1 : cote }); });
      son('chiffon', CADRE, .3, 1.3); yield* geste(.5, k => { noeud.z = H.z + 1.5 * Math.abs(Math.sin(k * Math.PI * 2)); }); son('chiffon', CADRE, .45, .9);
      yield* geste(1.2, (k, t) => { noeud.long = mel(COURT, LONG_CHIFFON, borne(t / .28) ** 1.6); noeud.vent = Math.max(0, .26 * Math.exp(-t * 2.6) * Math.sin(t * 7)); }); a.noeud = null; yield* laisse(.5);
    }
  },
});
