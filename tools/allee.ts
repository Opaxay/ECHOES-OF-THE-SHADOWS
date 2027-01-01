/**
 * QUATRE JOUEURS DANS L'ALLÉE DU DORTOIR, dix départs chacun, décalés dans l'heure : qui arrive, qui est pris, où, après combien de temps, et ce qu'il a vu et entendu avant.
 *   npx tsx tools/allee.ts [droit,mal,court,bien,presque,cape] [départs]
 */
import { passage } from './allee.joueurs';

const [qui = 'droit,mal,court,bien', nb = '10'] = process.argv.slice(2), N = +nb;
const moy = (l: number[]) => (l.length ? (l.reduce((a, b) => a + b, 0) / l.length).toFixed(1) : '');
for (const j of qui.split(',')) {
  const l = Array.from({ length: N }, (_, i) => passage(j, i, N)), p = l.filter(q => q.pris);
  console.log(`| ${j} | ${l.filter(q => q.arrive).length} | ${p.length} | ${p.length ? `${Math.max(...p.map(q => q.y))} à ${Math.min(...p.map(q => q.y))}` : ''} | ${p.length ? `${Math.min(...p.map(q => q.s))} à ${Math.max(...p.map(q => q.s))}` : ''} | ${moy(l.filter(q => q.arrive).map(q => q.s))} | ${moy(l.map(q => q.remue))} | ${moy(l.map(q => q.debout))} | ${moy(l.map(q => q.glas))} | ${p.length ? Math.min(...p.map(q => q.avant)) : ''} |`);
  if (process.env.LONG) for (const q of l) console.log('   ', JSON.stringify(q));
}
