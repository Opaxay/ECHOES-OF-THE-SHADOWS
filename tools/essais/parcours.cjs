/**
 * LE PARCOURS : chaque chapitre joué d'un bout à l'autre dans le vrai jeu construit, avec les vraies entrées.
 * Mode d'emploi : node tools/essais/parcours.cjs [chapitres] [douce|dure]     (ex : « 1 2 » ; défaut : I II IV V VI VII III)
 * Une ligne par chapitre et par voie : fini ou non, morts, erreurs de page, durée de jeu, où ça bloque.
 * La voie dure n'est écrite à part que pour les chapitres I et IV. Un blocage accuse d'abord le robot :
 * le vérifier avec le joueur neuf avant d'accuser le jeu. Détail : $ESSAIS_DOSSIER (défaut /tmp/work/controles)/parcours/
 */
const fs = require('node:fs'), path = require('node:path');
const { RACINE, figer, servir, ouvrir, page } = require('./commun.cjs');
const DIR = path.join(process.env.ESSAIS_DOSSIER || '/tmp/work/controles', 'parcours');
const ROMAIN = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII'];

/** Les solutions, assemblées pour le navigateur : ce qui n'y sert pas (essais, fichiers) est remplacé par du vide. */
async function assembler() {
  const { build } = await import('vite');
  const vides = {
    'node:fs': 'export const readFileSync = () => "";',
    vitest: 'const rien = new Proxy(() => rien, { get: () => rien }); export const expect = rien;',
    'world.kit': 'export const bodies = () => ({});',
  };
  const r = await build({
    configFile: false, root: RACINE, logLevel: 'error', define: { 'process.argv': '[]', 'process.env': '{}' },
    plugins: [{ name: 'vides', enforce: 'pre', resolveId: id => { const k = Object.keys(vides).find(v => id === v || id.endsWith('/' + v)); return k ? '\0' + k : null; }, load: id => id[0] === '\0' ? vides[id.slice(1)] : null }],
    build: { write: false, minify: false, target: 'es2022', lib: { entry: path.join(__dirname, 'parcours.page.ts'), formats: ['iife'], name: 'parcours' }, rolldownOptions: { output: { codeSplitting: false } } },
  });
  return [r].flat()[0].output[0].code;
}

(async () => {
  const args = process.argv.slice(2), voies = args.filter(a => a === 'douce' || a === 'dure'), nums = args.filter(a => /^[1-7]$/.test(a)).map(a => a - 1);
  const chapitres = nums.length ? nums : [0, 1, 3, 4, 5, 6, 2];
  fs.mkdirSync(DIR, { recursive: true });
  const code = await assembler(), jeu = await servir(figer(path.join(DIR, 'jeu')), 0, { '/parcours.js': code }), nav = await ouvrir();
  for (const n of chapitres) for (const voie of voies.length ? voies : ['douce', 'dure']) {
    const erreurs = []; let p;
    try {
      p = await page(nav, `${jeu.url}?mute`, erreurs); await p.addScriptTag({ url: '/parcours.js' });
      if (voie === 'dure' && !voies.length && !await p.evaluate(n => window.__parcours.differe(n), n)) { await p.close(); continue; }
      const r = await p.evaluate(([n, v]) => window.__parcours.chapitre(n, v), [n, voie]);
      const ligne = `${ROMAIN[n].padEnd(4)}${voie.padEnd(6)}${r.fini ? 'FINI     ' : 'PAS FINI '} morts ${r.morts}, erreurs de page ${erreurs.length}, ${Math.floor(r.duree / 60)} min ${r.duree % 60} s de jeu${r.bloque ? `, bloque : ${r.bloque}` : ''}`;
      console.log(ligne);
      fs.writeFileSync(path.join(DIR, `${n + 1}-${voie}.json`), JSON.stringify({ ...r, erreurs }, null, 1));
      if (!r.fini) fs.writeFileSync(path.join(DIR, `${n + 1}-${voie}.png`), Buffer.from((await p.evaluate(() => window.__game.shot(2))).split(',')[1], 'base64'));
    } catch (e) { console.log(`${ROMAIN[n].padEnd(4)}${voie.padEnd(6)}PLANTAGE de l'essai : ${e.message.split('\n').slice(0, 3).join(' | ')} ${erreurs.join(' ').slice(0, 200)}`); }
    await p?.close();
  }
  await nav.close(); jeu.serveur.close();
})().catch(e => { console.error(e); process.exit(1); });
