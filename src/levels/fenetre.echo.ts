/** LE SOUVENIR DE LA FENÊTRE (docs/SPOILERS_HISTOIRE.md, épisode 6, lieu 3). Une lampe, de l'herbe, des pas : personne ne s'y montre. */
import type { DrawSprite, SfxId, Vec2 } from '../core/types';
import type { EchoScene, Script, World } from './api';
import { assis, pas, type Herbe } from './fenetre.herbe';
import { CADRE, PLACE, SOIR } from './fenetre.room';
import { pendant } from './seuil.echos';

/** Ce que le souvenir emprunte au lieu : 0..1 chacun. */
export interface Appui { flamme: number; feuille: number; chiffon: number; /** 1 : tout est là, comme aujourd'hui */ lanterne: number }
/** Il ne fuit pas sa peine de la même façon selon la porte de l'épisode 5 : on le presse, ou il espère. */
export const souvenir = (a: Appui, souffler: () => void): EchoScene => ({
  id: 'fenetre', at: { x: CADRE.x, y: CADRE.y + 44 }, r: 130,
  *play(w: World): Script {
    const presse = w.flags.porte_fin === -1, p = w.player.pos, cote = p.x < CADRE.x - 20 ? 1 : -1, la: Vec2 = { x: CADRE.x + cote * Math.abs(PLACE.x - CADRE.x), y: PLACE.y }, mis: DrawSprite[] = [], herbes: Herbe[] = [], sud = SOIR.y + SOIR.h;
    const son = (id: SfxId, at: Vec2, gain = 1, rate = 1) => { w.audio.sfx(id, { x: at.x, y: at.y, gain, rate }); }, pousse = (h: Herbe) => { herbes.push(h); mis.push(h.sprite); w.extraSprites.push(h.sprite); };
    // l'herbe vit pendant toute l'attente : elle se relève à son rythme, pas au nôtre
    let du = 0; function* laisse(s: number): Script { for (du += s; du > .008; du -= 1 / 60) { for (const h of herbes) h.update(1 / 60); yield 0; } }
    let lampe: ReturnType<World['ronde']> | null = null;
    try {
      // rien encore : le bois, dans le noir
      yield* pendant(1.3, k => { a.flamme = 1 - k; a.feuille = Math.min(a.feuille, 1 - k); a.chiffon = Math.min(a.chiffon, 1 - k); }); a.lanterne = 0; yield 1.4;
      let la_ = false; lampe = w.ronde({ id: 'lui', path: [{ x: CADRE.x + cote * 96, y: sud + 34 }, { x: CADRE.x + cote * 44, y: CADRE.y + 74 }, { x: CADRE.x + cote * 9, y: CADRE.y + 15 }], speed: presse ? 112 : 92, from: 0, loop: false, stay: true, bell: false, prints: true, relief: true, height: 20, radius: 230, intensity: 1, onEnd: () => { la_ = true; } });
      yield () => la_; yield presse ? .5 : 1.1; lampe.remove(); lampe = null; a.lanterne = 1; a.flamme = .7; son('lantern_put', CADRE, .8); yield* pendant(.3, k => { a.flamme = .7 + .3 * k; });
      yield 1.5; son('page_tourne', CADRE, .5, .9); yield* pendant(.6, k => { a.feuille = k; }); yield 1.6; yield* pendant(.5, k => { a.chiffon = k; }); yield 1.2;
      // quelqu'un s'assoit. L'herbe n'en dit pas plus, et cela dure
      const { herbe, pese } = assis(la, cote), T = presse ? 1.7 : 2.4; pousse(herbe); son('kneel', la, .5, .9); pese({ loinG: 1, loinD: 1 }); yield* laisse(.35); pese({ gauche: 1, droite: 1, jambeG: .8, jambeD: .8 }); yield* laisse(.35); pese({ main1: 1 }); yield* laisse(.4);
      yield* laisse(1.8); souffler(); yield* laisse(T);
      // sa main va plus loin devant ; son poids passe d'un côté ; il se ramasse sur lui-même ; il ne bouge plus
      pese({ main1: 0 }); yield* laisse(.45); pese({ main2: 1 }); yield* laisse(T - .45);
      pese({ main2: 0, gauche: .3, flanc: 1 }); yield* laisse(.3); pese({ main3: 1, loinG: 0, jambeG: 0 }); yield* laisse(.3); pese({ presG: 1 }); yield* laisse(T - .6);
      pese({ main3: 0, flanc: 0, gauche: 1, loinD: 0, jambeD: 0 }); yield* laisse(.3); pese({ presD: 1 }); yield* laisse(1.1); pese({ tasse: .9 }); yield* laisse(2.2);
      // il se relève : une main, les talons, puis plus rien ; les brins se redressent un à un, sans se presser. Ce qui repart n'a plus de lumière
      son('kneel', la, .35, 1.1); pese({ main4: 1 }); yield* laisse(.4); pese({ gauche: 0, droite: 0, tasse: 0 }); yield* laisse(.5); pese({ main4: 0 }); yield* laisse(.5); pese({ presG: 0, presD: 0 }); yield* laisse(.5);
      let y = la.y + 13, x = la.x; const pente = cote * .22, fuite = { x: -cote * .5, y: -.86 }; for (let i = 0; y < sud + 6; i++) {
        const court = i % 2 === 1, d = court ? 9 : 14; x += pente * d; y += d; const at = { x: Math.round(x + (court ? 6 : -6)), y: Math.round(y) }; pousse(pas(at, court ? 1 : -1, fuite, i + 2)); son('step_dirt', at, court ? .3 : .42, court ? .94 : .84);
        // au troisième pas il s'arrête : on ne saura pas s'il s'est retourné
        yield* laisse(i === 2 ? (presse ? .7 : 2.2) : (court ? .37 : .61) * (presse ? .72 : 1));
      }
      yield* laisse(2.6); yield* pendant(1.6, k => { for (const s of mis) s.alpha = 1 - k; });
    } finally {
      lampe?.remove(); w.extraSprites = w.extraSprites.filter(s => !mis.includes(s)); a.flamme = a.feuille = a.chiffon = a.lanterne = 1;
    }
  },
});
