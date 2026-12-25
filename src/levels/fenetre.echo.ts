/** LE SOUVENIR DE LA FENÊTRE (docs/SPOILERS_HISTOIRE.md, épisode 6, lieu 3). Une lampe, de l'herbe, des pas : personne ne s'y montre. */
import type { DrawSprite, SfxId, Vec2 } from '../core/types';
import type { EchoScene, Script, World } from './api';
import { COUCHEE, PAS } from './fenetre.dessins';
import { CADRE, PLACE, SOIR } from './fenetre.room';
import { pendant } from './seuil.echos';

/** Ce que le souvenir emprunte au lieu : 0..1 chacun. */
export interface Appui { flamme: number; feuille: number; chiffon: number; /** 1 : tout est là, comme aujourd'hui */ lanterne: number }
/** Il ne fuit pas sa peine de la même façon selon la porte de l'épisode 5 : on le presse, ou il espère. */
export const souvenir = (a: Appui, souffler: () => void): EchoScene => ({
  id: 'fenetre', at: { x: CADRE.x, y: CADRE.y + 44 }, r: 130,
  *play(w: World): Script {
    const presse = w.flags.porte_fin === -1, p = w.player.pos, cote = p.x < CADRE.x - 20 ? 1 : -1, la: Vec2 = { x: CADRE.x + cote * Math.abs(PLACE.x - CADRE.x), y: PLACE.y }, mis: DrawSprite[] = [], sud = SOIR.y + SOIR.h;
    const son = (id: SfxId, at: Vec2, gain = 1, rate = 1) => { w.audio.sfx(id, { x: at.x, y: at.y, gain, rate }); }, pose = (s: DrawSprite) => { mis.push(s); w.extraSprites.push(s); return s; };
    let lampe: ReturnType<World['ronde']> | null = null;
    try {
      // rien encore : le bois, dans le noir
      yield* pendant(1.3, k => { a.flamme = 1 - k; a.feuille = Math.min(a.feuille, 1 - k); a.chiffon = Math.min(a.chiffon, 1 - k); }); a.lanterne = 0; yield 1.4;
      let la_ = false; lampe = w.ronde({ id: 'lui', path: [{ x: CADRE.x + cote * 96, y: sud + 34 }, { x: CADRE.x + cote * 44, y: CADRE.y + 74 }, { x: CADRE.x + cote * 9, y: CADRE.y + 15 }], speed: presse ? 112 : 92, from: 0, loop: false, stay: true, bell: false, prints: true, relief: true, height: 20, radius: 230, intensity: 1, onEnd: () => { la_ = true; } });
      yield () => la_; yield presse ? .5 : 1.1; lampe.remove(); lampe = null; a.lanterne = 1; a.flamme = .7; son('lantern_put', CADRE, .8); yield* pendant(.3, k => { a.flamme = .7 + .3 * k; });
      yield 1.5; son('page_tourne', CADRE, .5, .9); yield* pendant(.6, k => { a.feuille = k; }); yield 1.6; yield* pendant(.5, k => { a.chiffon = k; }); yield 1.2;
      // quelqu'un s'assoit. L'herbe n'en dit pas plus, et cela dure
      const herbe = pose({ frame: COUCHEE[0]!, x: la.x, y: la.y - 13, alpha: 0 }); son('kneel', la, .5, .9); yield* pendant(1.1, k => { herbe.alpha = Math.min(1, k * 2); herbe.frame = COUCHEE[Math.floor(k * 2.99)]!; });
      yield 1.8; souffler(); for (const n of [3, 4, 5]) { yield presse ? 1.7 : 2.4; herbe.frame = COUCHEE[n]!; } yield 1.4; herbe.frame = COUCHEE[6]!; yield 2.2;
      // elle se relève ; et ce qui repart n'a plus de lumière
      son('kneel', la, .35, 1.1); yield* pendant(1.4, k => { herbe.frame = COUCHEE[Math.max(1, 6 - Math.floor(k * 6))]!; }); yield .5;
      let y = la.y + 13, x = la.x; const pente = cote * .22; for (let i = 0; y < sud + 6; i++) {
        const court = i % 2 === 1, d = court ? 9 : 14; x += pente * d; y += d; const at = { x: Math.round(x + (court ? 4 : -4)), y: Math.round(y) }; pose({ frame: PAS, x: at.x, y: at.y - 2 }); son('step_dirt', at, court ? .3 : .42, court ? .94 : .84);
        // au troisième pas il s'arrête : on ne saura pas s'il s'est retourné
        yield i === 2 ? (presse ? .7 : 2.2) : (court ? .37 : .61) * (presse ? .72 : 1);
      }
      yield 2.6; yield* pendant(1.6, k => { for (const s of mis) s.alpha = 1 - k; });
    } finally {
      lampe?.remove(); w.extraSprites = w.extraSprites.filter(s => !mis.includes(s)); a.flamme = a.feuille = a.chiffon = a.lanterne = 1;
    }
  },
});
