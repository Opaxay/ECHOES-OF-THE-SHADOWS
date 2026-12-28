/**
 * COMMUN aux outils d'essai dans un vrai navigateur (joueur, immobile, parcours).
 * Mode d'emploi : ne se lance pas seul. `figer(dossier)` construit le jeu une fois (la copie ne bouge plus,
 * même si l'on modifie les sources), `servir` la sert en local, `ouvrir` lance Chromium (rendu logiciel).
 */
const { chromium } = require('playwright');
const { execFileSync } = require('node:child_process');
const http = require('node:http'), fs = require('node:fs'), path = require('node:path');
const RACINE = path.resolve(__dirname, '../..');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.json': 'application/json', '.mp3': 'audio/mpeg', '.ogg': 'audio/ogg', '.webm': 'audio/webm' };

function figer(dossier) {
  execFileSync('npx', ['vite', 'build', '--outDir', dossier, '--emptyOutDir', '--logLevel', 'error'], { cwd: RACINE, stdio: ['ignore', 'ignore', 'inherit'] });
  return dossier;
}
/** `plus` : fichiers ajoutés à la volée (chemin → contenu, ou fonction qui reçoit la requête), sans toucher à la copie */
function servir(dossier, port = 0, plus = {}) {
  const s = http.createServer((q, r) => {
    const u = decodeURIComponent(q.url.split('?')[0]), f = path.join(dossier, u === '/' ? 'index.html' : u);
    if (typeof plus[u] === 'function') return plus[u](q, r);
    if (plus[u]) { r.writeHead(200, { 'content-type': TYPES[path.extname(u)] }); return r.end(plus[u]); }
    if (!f.startsWith(dossier)) { r.writeHead(403); return r.end(); }
    fs.readFile(f, (e, d) => { r.writeHead(e ? 404 : 200, { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream' }); r.end(e ? '' : d); });
  });
  return new Promise((ok, ko) => { s.on('error', ko); s.listen(port, '127.0.0.1', () => ok({ serveur: s, url: `http://127.0.0.1:${s.address().port}/` })); });
}
const ouvrir = () => chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--mute-audio'] });
/** Les solutions, assemblées pour le navigateur : ce qui n'y sert pas (essais, fichiers) est remplacé par du vide. */
async function assembler(entree) {
  const { build } = await import('vite');
  const vides = {
    'node:fs': 'export const readFileSync = () => "";',
    vitest: 'const rien = new Proxy(() => rien, { get: () => rien }); export const expect = rien;',
    'world.kit': 'export const bodies = () => ({});',
  };
  const r = await build({
    configFile: false, root: RACINE, logLevel: 'error', define: { 'process.argv': '[]', 'process.env': '{}' },
    plugins: [{ name: 'vides', enforce: 'pre', resolveId: id => { const k = Object.keys(vides).find(v => id === v || id.endsWith('/' + v)); return k ? '\0' + k : null; }, load: id => id[0] === '\0' ? vides[id.slice(1)] : null }],
    build: { write: false, minify: false, target: 'es2022', lib: { entry: path.join(__dirname, entree), formats: ['iife'], name: path.parse(entree).name.replace(/\W/g, '_') }, rolldownOptions: { output: { codeSplitting: false } } },
  });
  return [r].flat()[0].output[0].code;
}
/** Une page sur le jeu, à 960x540, en français comme chez Tom ; `erreurs` reçoit les erreurs de page. */
async function page(nav, url, erreurs, plus = {}) {
  const p = await nav.newPage({ locale: 'fr-FR', ...plus, viewport: { width: 960, height: 540 }, deviceScaleFactor: 1 });
  p.on('pageerror', e => erreurs.push(e.message)); p.on('console', m => { if (m.type() === 'error') erreurs.push(m.text()); }); p.setDefaultTimeout(120000);
  await p.goto(url); await p.waitForFunction(() => window.__game?.ready, null, { timeout: 120000 });
  return p;
}
module.exports = { RACINE, figer, servir, ouvrir, page, assembler };
