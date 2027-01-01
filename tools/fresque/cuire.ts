/** CUISSON DE LA FRESQUE DE L'ACCUEIL. `npx tsx tools/fresque/cuire.ts [dossier d'aperçus]` -> public/art/fresque/ : mur.png, fresque.png, fresque.json */
import { writeFileSync, mkdirSync } from 'node:fs';
import { PNG } from 'pngjs';
import { type Carton, PAN } from '../../src/ui/fresque.compo';
import { savePng } from '../paint/kit';
import { apercu, composer } from './apercu';
import { niches } from './chapitres';
import { continuer } from './continuer';
import { credits } from './credits';
import { geantMarche, PAS_GEANT } from './figures';
import { lireMur } from './mur';
import { nouvelle } from './nouvelle';
import { options } from './options';
import { quitter } from './quitter';
import type { ScenePeinte } from './scene';
import { Toile } from './toile';

const OUT = 'public/art/fresque', W = 1024;
interface Morceau { w: number; h: number; c: Uint8Array; g: Uint8Array; id: number }
const images: Morceau[] = [], vus = new Map<string, number>();
/** rogne, et ne garde une image qu'une fois */
function ranger(t: Toile): [number, number, number] {
  let x0 = t.w, y0 = t.h, x1 = -1, y1 = -1; for (let y = 0; y < t.h; y++) for (let x = 0; x < t.w; x++) if (t.c[y * t.w + x]) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); } if (x1 < 0) { x0 = y0 = x1 = y1 = 0; }
  const w = x1 - x0 + 1, h = y1 - y0 + 1, c = new Uint8Array(w * h), g = new Uint8Array(w * h); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = (y + y0) * t.w + x + x0, o = y * w + x; c[o] = t.c[i]! | (t.c[i] ? t.r[i]! << 5 : 0); g[o] = t.c[i]! >= 24 ? t.g[i]! : 0; }
  const cle = `${w},${h},${Buffer.from(c).toString('latin1')}${Buffer.from(g).toString('latin1')}`; let id = vus.get(cle); if (id === undefined) { id = images.length; images.push({ w, h, c, g, id }); vus.set(cle, id); } return [id, x0, y0];
}
const scenes: ScenePeinte[] = [continuer, nouvelle, options, credits, quitter], carton: Carton = { scenes: {}, niches: {}, passant: [], images: [] };
for (const s of scenes) { const t = new Toile(); s.fond(t); carton.scenes[s.nom] = { fond: ranger(t), parties: s.parties.map(p => ({ nom: p.nom, ips: p.ips, geste: p.geste, poses: Array.from({ length: p.poses }, (_, k) => { const q = new Toile(); p.dessine(q, p.geste ? k / Math.max(1, p.poses - 1) : k / p.poses); return ranger(q); }) })) }; }
for (const n of niches()) carton.niches[n.nom] = { ips: n.ips, poses: Array.from({ length: n.poses }, (_, k) => { const t = new Toile(n.w, n.h); n.dessine(t, k / n.poses); return ranger(t); }) };
for (let k = 0; k < PAS_GEANT / 2; k++) { const t = new Toile(120, 120); geantMarche(t, 60, 112, k * 2 / PAS_GEANT); carton.passant.push(ranger(t)); }

// une seule planche, rangée par étagères
let x = 0, y = 0, rang = 0; for (const m of [...images].sort((a, b) => b.h - a.h || b.w - a.w)) { if (x + m.w > W) { x = 0; y += rang; rang = 0; } carton.images[m.id] = [x, y, m.w, m.h]; x += m.w; rang = Math.max(rang, m.h); } const H = y + rang;
const ecrire = (w: number, h: number, px: (i: number) => [number, number, number], f: string) => { const p = new PNG({ width: w, height: h, colorType: 2, inputHasAlpha: true }); for (let i = 0; i < w * h; i++) { const [a, b, c] = px(i); p.data.set([a, b, c, 255], i * 4); } const d = PNG.sync.write(p, { colorType: 2, inputHasAlpha: true, deflateLevel: 9, deflateStrategy: 0, filterType: 0 }); writeFileSync(f, d); return Math.round(d.length / 1024); };
mkdirSync(OUT, { recursive: true }); const pl = new Uint8Array(W * H * 2); for (const m of images) { const [X, Y] = carton.images[m.id]!; for (let j = 0; j < m.h; j++) for (let i = 0; i < m.w; i++) { const o = ((Y + j) * W + X + i) * 2; pl[o] = m.c[j * m.w + i]!; pl[o + 1] = m.g[j * m.w + i]!; } }
const mur = lireMur(), k1 = ecrire(W, H, i => [pl[i * 2]!, pl[i * 2 + 1]!, 0], `${OUT}/fresque.png`), k2 = ecrire(PAN.w, PAN.h * 2, i => { const n = PAN.w * PAN.h; return i < n ? [mur.ton[i]! * 32, mur.ecaille[i]!, mur.rang[i]!] : [128 + mur.nx[i - n]!, 128 + mur.nz[i - n]!, 0]; }, `${OUT}/mur.png`), json = JSON.stringify(carton); writeFileSync(`${OUT}/fresque.json`, json);
console.log(`${images.length} images, planche ${W}x${H} : ${k1} Ko ; mur ${k2} Ko ; carton ${Math.round(json.length / 1024)} Ko`);
if (process.argv[2]) { mkdirSync(process.argv[2], { recursive: true }); for (const s of scenes) { const t = new Toile(); s.fond(t); for (const p of s.parties) if (!p.geste) p.dessine(t, 0); savePng(apercu(composer(t, mur)), `${process.argv[2]}/${s.nom}.png`, 3); } }
