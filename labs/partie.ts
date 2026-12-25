/** Parties de démonstration pour les essais du générique : des trajets plausibles, au format de src/world/traces.ts (une position toutes les 4 s). */
import { hash } from '../src/ui/gfx';

type P = [number, number];
/** On va d'un point à l'autre, on hésite autour de chacun, on revient parfois sur ses pas. `soin` : temps passé à chercher. */
function marche(graine: number, soin: number, etapes: P[]): number[] {
  const l: number[] = []; let n = 0; const h = () => hash(n++, graine, 17), note = (x: number, y: number) => { l.push(Math.round(x), Math.round(y)); };
  etapes.forEach(([x, y], i) => {
    const av = etapes[i - 1]; if (av) { const d = Math.hypot(x - av[0], y - av[1]); for (let s = 1; s < d / 150; s++) { const k = s * 150 / d; note(av[0] + (x - av[0]) * k + (h() - .5) * 30, av[1] + (y - av[1]) * k + (h() - .5) * 18); } }
    note(x, y); for (let k = Math.floor(h() * soin); k > 0; k--) note(x + (h() - .5) * 90, y + (h() - .5) * 46); if (av && h() < .22) { note((x + av[0]) / 2, (y + av[1]) / 2 + 12); note(x + 6, y + 4); }
  }); return l;
}
const LIEUX: Record<string, P[]> = {
  puits: [[352, 238], [300, 262], [214, 226], [198, 222], [250, 290], [420, 300], [540, 268], [470, 240], [600, 280], [408, 252], [556, 224]],
  lavoir: [[62, 178], [180, 220], [320, 300], [460, 260], [380, 340], [560, 360], [700, 300], [640, 220], [820, 260], [900, 200], [950, 150]],
  seuil: [[309, 290], [240, 260], [120, 230], [180, 190], [360, 240], [480, 200], [620, 250], [560, 180], [715, 175]],
  dehors: [[96, 248], [240, 220], [420, 240], [520, 200], [640, 230], [800, 210], [960, 230], [1040, 180]],
  toits: [[24, 344], [89, 312], [247, 312], [376, 312], [460, 240], [600, 260], [680, 160], [560, 120], [740, 90]],
  cour: [[40, 278], [162, 240], [300, 262], [420, 262], [560, 250], [700, 230], [620, 270], [480, 220], [661, 135]],
  arche: [[52, 374], [240, 350], [420, 300], [600, 340], [780, 300], [1000, 284], [1044, 254], [1200, 330], [1340, 380], [1458, 384], [1400, 330], [1462, 262]],
  dortoir: [[530, 208], [700, 220], [884, 222], [960, 236], [1046, 198], [240, 1500], [180, 1200], [300, 900], [220, 600], [360, 300], [240, 170]],
  fonderie: [[72, 168], [200, 260], [360, 220], [520, 340], [700, 300], [860, 400], [780, 200], [980, 220]],
  lampes: [[30, 346], [200, 330], [360, 240], [520, 300], [440, 180], [640, 220]],
  coulisses: [[60, 220], [240, 180], [420, 260], [380, 140], [600, 200]], salle: [[60, 300], [320, 260], [560, 320], [300, 340], [720, 240], [520, 200]], dessous: [[80, 120], [280, 200], [460, 160], [640, 220]],
  grenier: [[60, 300], [300, 220], [520, 280], [760, 200], [640, 140], [980, 240]], atelier: [[80, 220], [220, 180], [320, 240], [180, 260], [360, 160]], porte: [[60, 260], [260, 200], [420, 260], [340, 160], [520, 120]],
  route: [[80, 480], [320, 420], [260, 320], [520, 260], [700, 180], [460, 160]], attelage: [[700, 700], [540, 600], [560, 460], [420, 300], [520, 120]], fenetre: [[300, 400], [340, 260], [310, 120]],
  murs: [[1600, 120], [1200, 150], [900, 110], [500, 160], [60, 260]], maison: [[80, 260], [240, 230], [300, 160], [140, 150], [420, 170]],
};
const partie = (graine: number, soin: number, lieux: string[]) => Object.fromEntries(lieux.map((n, i) => ['pas_' + n, marche(graine + i * 13, soin, LIEUX[n]!)]));
/** Quelqu'un qui a tout vu, et beaucoup cherché. */
export const PARTIE_ENTIERE: Record<string, number[]> = { ...partie(3, 9, Object.keys(LIEUX)), dos_cour: [640, 250, 20, 1, 1, 640, 300] };
/** Quelqu'un de pressé, qui n'a joué que les premiers lieux. */
export const PARTIE_COURTE: Record<string, number[]> = partie(11, 2, ['puits', 'lavoir', 'seuil', 'dehors']);
