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
/** `plus` : fichiers ajoutés à la volée (chemin → contenu), sans toucher à la copie */
function servir(dossier, port = 0, plus = {}) {
  const s = http.createServer((q, r) => {
    const u = decodeURIComponent(q.url.split('?')[0]), f = path.join(dossier, u === '/' ? 'index.html' : u);
    if (plus[u]) { r.writeHead(200, { 'content-type': TYPES[path.extname(u)] }); return r.end(plus[u]); }
    if (!f.startsWith(dossier)) { r.writeHead(403); return r.end(); }
    fs.readFile(f, (e, d) => { r.writeHead(e ? 404 : 200, { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream' }); r.end(e ? '' : d); });
  });
  return new Promise((ok, ko) => { s.on('error', ko); s.listen(port, '127.0.0.1', () => ok({ serveur: s, url: `http://127.0.0.1:${s.address().port}/` })); });
}
const ouvrir = () => chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--mute-audio'] });
/** Une page sur le jeu, à 960x540 ; `erreurs` reçoit les erreurs de page. */
async function page(nav, url, erreurs) {
  const p = await nav.newPage({ viewport: { width: 960, height: 540 }, deviceScaleFactor: 1 });
  p.on('pageerror', e => erreurs.push(e.message)); p.on('console', m => { if (m.type() === 'error') erreurs.push(m.text()); }); p.setDefaultTimeout(120000);
  await p.goto(url); await p.waitForFunction(() => window.__game?.ready, null, { timeout: 120000 });
  return p;
}
module.exports = { RACINE, figer, servir, ouvrir, page };
