#!/usr/bin/env node
/**
 * LE FILM : une partie jouée par le robot, gardée en planches de six images comme par-dessus l'épaule d'un ami.
 * Mode d'emploi : node tools/essais/film.cjs <lieu> [--flane] [--lache=2] [--planches=3] [--ecart]      ou      node tools/essais/film.cjs passage:3
 *   --voie=douce : l'autre issue du lieu, quand le robot en connaît deux
 *   --flane : on flâne avant de chercher ; --lache=2 : deux fois moins d'images ; --ecart : seulement les souvenirs hors du chemin (sous-dossier a-l-ecart)
 *   --planches=3 : un rappel court, trois planches au plus, les images qui apprennent le plus (sous-dossier rappel)
 *   passage:n : ce qui se joue avant le chapitre n + 1 (0 : la toute première scène)
 * Sortie : $FILM_DOSSIER (défaut /tmp/work/film)/<lieu>/001.png et 001.txt (les bruits, sans un nom du jeu), LISEZMOI.txt pour la direction seule.
 */
const fs = require('node:fs'), path = require('node:path');
const { RACINE, figer, servir, ouvrir, page, assembler } = require('./commun.cjs');
const { raconter, MOTS } = require('./sons.cjs');
const SORTIE = process.env.FILM_DOSSIER || '/tmp/work/film';

/** Le jeu construit, refait seulement si une source a bougé depuis. */
function construit() {
  const d = path.join(SORTIE, 'jeu'), vu = f => { try { return fs.statSync(f).mtimeMs; } catch { return 0; } }, t = vu(path.join(d, 'index.html'));
  const neuf = q => fs.readdirSync(q, { withFileTypes: true }).some(e => e.isDirectory() ? neuf(path.join(q, e.name)) : vu(path.join(q, e.name)) > t);
  return !t || neuf(path.join(RACINE, 'src')) || neuf(path.join(RACINE, 'public')) ? figer(d) : d;
}
(async () => {
  const args = process.argv.slice(2), lieu = args.find(a => !a.startsWith('--')), dit = k => args.find(a => a === `--${k}` || a.startsWith(`--${k}=`)); if (!lieu) { console.log('node tools/essais/film.cjs <lieu|passage:n> [--flane] [--lache=2] [--ecart]'); process.exit(1); }
  const o = { lache: Number(dit('lache')?.split('=')[1] ?? 1), flane: !!dit('flane'), voie: dit('voie')?.split('=')[1], ecart: !!dit('ecart'), planches: Number(dit('planches')?.split('=')[1] ?? 0) }, racine = path.join(SORTIE, lieu.replace(':', '-')), ou = o.ecart ? 'a-l-ecart' : o.planches ? 'rappel' : '', dir = path.join(racine, ou);
  fs.mkdirSync(dir, { recursive: true }); for (const f of fs.readdirSync(dir)) if (/^\d{3}\.(png|txt)$/.test(f)) fs.unlinkSync(path.join(dir, f));
  const inconnus = new Set(), planche = (q, r) => {
    const m = []; q.on('data', d => m.push(d)); q.on('end', () => {
      const p = JSON.parse(Buffer.concat(m)), nom = path.join(dir, String(p.n).padStart(3, '0'));
      for (const s of p.sons) if (s.genre === 'son' && !MOTS[s.id]) inconnus.add(s.id);
      fs.writeFileSync(`${nom}.png`, Buffer.from(p.png, 'base64')); fs.writeFileSync(`${nom}.txt`, raconter(p.sons, p.continus, p.images, p.depuis) + '\n'); r.writeHead(204); r.end();
    });
  };
  const code = await assembler('film.page.ts'), jeu = await servir(construit(), 0, { '/film.js': code, '/planche': planche }), nav = await ouvrir(), erreurs = [];
  try {
    const p = await page(nav, `${jeu.url}?mute`, erreurs, { locale: 'fr-FR' }); p.setDefaultTimeout(0); await p.addScriptTag({ url: '/film.js' });
    const [, n] = lieu.split(':'), r = await p.evaluate(([l, n, o]) => n === undefined ? window.__film.lieu(l, o) : window.__film.passage(Number(n), o), [lieu, n, o]);
    fs.writeFileSync(path.join(dir, 'prise.json'), JSON.stringify({ ...r, erreurs }, null, 1));
    // pour la direction seule : ce qui est obligatoire, ce qui ne l'est pas, ce que vaut chaque prise
    const notes = path.join(racine, 'LISEZMOI.txt'), ici = ou || 'suite', garde = fs.existsSync(notes) ? fs.readFileSync(notes, 'utf8').split('\n').filter(l => l.startsWith('- ') && !l.startsWith(`- ${ici} `)) : [];
    fs.writeFileSync(notes, [`${lieu} (pour la direction ; ne pas donner aux lecteurs, ni prise.json)`, r.note || 'Passage obligatoire, on ne peut pas le couper.', ...[...garde, `- ${ici} : ${r.planches} planches, ${r.images} images, ${r.duree} s de jeu ; souvenirs montrés : ${r.souvenirs.map(s => s.replace('echo_', '')).join(', ') || 'aucun'}${r.bloque ? ` ; INCOMPLET : ${r.bloque}` : ''}`].sort().reverse()].join('\n') + '\n');
    console.log(`${lieu}${o.ecart ? ' (à l’écart)' : ''} : ${r.planches} planches, ${r.images} images, ${r.duree} s de jeu, morts ${r.morts}, erreurs ${erreurs.length}${r.bloque ? `, BLOQUE : ${r.bloque}` : ''}`);
    for (const l of [...r.notes, `souvenirs vus : ${r.souvenirs.join(' ') || 'aucun'}`, ...(inconnus.size ? [`bruits sans mot : ${[...inconnus].join(' ')}`] : []), ...erreurs.slice(0, 3)]) console.log('  ' + l);
  } finally { await nav.close(); jeu.serveur.close(); }
})().catch(e => { console.error(e); process.exit(1); });
