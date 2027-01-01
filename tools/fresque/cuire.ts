/** CUISSON DE LA FRESQUE DE L'ACCUEIL. `npx tsx tools/fresque/cuire.ts [dossier d'aperçus]` -> public/art/fresque/ : mur.png, fresque.png, fresque.json */
import { createHash } from 'node:crypto';
import { writeFileSync, mkdirSync } from 'node:fs';
import { PNG } from 'pngjs';
import { type Carton, chemin, type Morceau, NICHES, PASSANT, PAN } from '../../src/ui/fresque.compo';
import { ecrire } from '../../src/ui/fresque.suite';
import { savePng } from '../paint/kit';
import { apercu, composer } from './apercu';
import { dessus, niches } from './chapitres';
import { continuer } from './continuer';
import { credits } from './credits';
import { geantMarche } from './figures';
import { lireMur } from './mur';
import { nouvelle } from './nouvelle';
import { options } from './options';
import { cadrer, compte, type Image, peindre } from './poses';
import { quitter } from './quitter';
import type { Partie, ScenePeinte } from './scene';
import { Toile } from './toile';

const OUT = 'public/art/fresque', W = 1024, scenes: ScenePeinte[] = [continuer, nouvelle, options, credits, quitter], carton: Carton = { suites: [], filets: [0, 0, 0, 0], scenes: {}, niches: {}, dessus: [], passant: 0 };
const suites: { cadre: Carton['suites'][number]; poses: Image[] }[] = [], faites = new Map<string, number>(), bilan: [string, number, number][] = [];
/** peint une partie et la range ; deux suites pareilles ne se gardent qu'une fois, même posées ailleurs */
function ranger(nom: string, p: Partie, w?: number, h?: number, apres?: (t: Toile) => void): { suite: number; de?: [number, number] } {
  const s = cadrer(peindre(p, w, h, apres)), [x, y, ...reste] = s.cadre, H = createHash('sha1').update(reste.join()); for (const q of s.poses) H.update(q.c).update(q.g); const cle = H.digest('hex'), deja = faites.get(cle); if (deja !== undefined) { const c = suites[deja]!.cadre, de: [number, number] = [x - c[0], y - c[1]]; return { suite: deja, de: de[0] || de[1] ? de : undefined }; }
  const id = suites.push(s) - 1; carton.suites.push(s.cadre); faites.set(cle, id); let n = 0; for (let k = s.cadre[5] ? 0 : 1; k < s.poses.length; k++) { const a = s.poses.at(k - 1)!.c, b = s.poses[k]!.c; for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) n++; } bilan.push([nom, compte(p), n]); return { suite: id };
}
const fixe = (nom: string, dessine: (t: Toile) => void): Partie => ({ nom, duree: 0, dessine });
const parties = (ou: string, L: Partie[], w?: number, h?: number, apres?: (t: Toile) => void) => L.map((p): Morceau => ({ nom: p.nom, ips: p.ips ?? 60, ...ranger(`${ou} ${p.nom}`, p, w, h, apres), geste: p.geste, cede: p.cede }));
for (const s of scenes) carton.scenes[s.nom] = { fond: ranger(`${s.nom} fond`, fixe('fond', s.fond)).suite, raccords: s.raccords, chocs: s.chocs, parties: parties(s.nom, s.parties) };
for (const n of niches()) carton.niches[n.nom] = { fond: ranger(`${n.nom} fond`, fixe('fond', n.fond), n.w, n.h).suite, vie: parties(n.nom, n.vie, n.w, n.h, n.abri) };
for (let n = 1; n <= NICHES.petite.n; n++) carton.dessus.push(parties(`dessus${n}`, dessus(n)));
carton.passant = ranger('passant', { nom: 'passant', duree: PASSANT.tour, ips: PASSANT.ips, dessine(t, s) { geantMarche(t, PASSANT.x + chemin(Math.round(s * PASSANT.ips))[1], PASSANT.y, s / PASSANT.tour); } }, 120, 120).suite;

// tout tient dans une image, trois octets par pixel : le navigateur sait déjà la déplier
const { octets, filets } = ecrire(suites); carton.filets = filets; const H = Math.ceil(octets.length / 3 / W);
const ecrirePng = (w: number, h: number, px: (i: number) => [number, number, number], f: string) => { const p = new PNG({ width: w, height: h, colorType: 2, inputHasAlpha: true }); for (let i = 0; i < w * h; i++) { const [a, b, c] = px(i); p.data.set([a, b, c, 255], i * 4); } const d = PNG.sync.write(p, { colorType: 2, inputHasAlpha: true, deflateLevel: 9, deflateStrategy: 0, filterType: 0 }); writeFileSync(f, d); return Math.round(d.length / 1024); };
mkdirSync(OUT, { recursive: true });
const mur = lireMur(), k1 = ecrirePng(W, H, i => [octets[i * 3] ?? 0, octets[i * 3 + 1] ?? 0, octets[i * 3 + 2] ?? 0], `${OUT}/fresque.png`), k2 = ecrirePng(PAN.w, PAN.h * 2, i => { const n = PAN.w * PAN.h; return i < n ? [mur.ton[i]! * 32, mur.ecaille[i]!, mur.rang[i]!] : [128 + mur.nx[i - n]!, 128 + mur.nz[i - n]!, 0]; }, `${OUT}/mur.png`), json = JSON.stringify(carton); writeFileSync(`${OUT}/fresque.json`, json);
for (const [nom, n, m] of bilan) console.log(`${nom.padEnd(20)} ${String(n).padStart(4)} poses ${String(Math.round(m / n)).padStart(5)} pixels changent par pose, ${m} en tout`);
console.log(`${suites.length} suites, ${suites.reduce((n, s) => n + s.poses.length, 0)} poses, filets ${filets.map(f => Math.round(f / 1024)).join(' + ')} Ko ; image ${k1} Ko ; mur ${k2} Ko ; carton ${Math.round(json.length / 1024)} Ko`);
if (process.argv[2]) { mkdirSync(process.argv[2], { recursive: true }); for (const s of scenes) { const t = new Toile(); s.fond(t); for (const p of s.parties) if (!p.geste) p.dessine(t, 0); savePng(apercu(composer(t, mur)), `${process.argv[2]}/${s.nom}.png`, 3); } }
