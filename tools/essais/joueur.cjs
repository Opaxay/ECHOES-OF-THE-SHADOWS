/**
 * LE JOUEUR NEUF : garde ouvert le jeu (version construite et figée) pour qu'on y joue sans lire une ligne du jeu.
 * Mode d'emploi :  node tools/essais/joueur.cjs <port> [lieu] [point]     (défaut : puits start)
 *   puis          node tools/essais/jouer.cjs <port> "<gestes>"           (node tools/essais/jouer.cjs --aide)
 * Entre deux coups le temps du jeu est arrêté. La réponse ne dit que ce qu'un joueur voit et entend.
 * Images et détail des erreurs : $ESSAIS_DOSSIER (défaut /tmp/work/controles)/joueur-<port>/
 */
const fs = require('node:fs'), http = require('node:http'), path = require('node:path');
const { figer, servir, ouvrir, page } = require('./commun.cjs');
const { decrire } = require('./sons.cjs');
const { lire } = require('./gestes.cjs');

const [port = '5331', lieu = 'puits', point = 'start'] = process.argv.slice(2);
const DIR = path.join(process.env.ESSAIS_DOSSIER || '/tmp/work/controles', `joueur-${port}`);

(async () => {
  fs.mkdirSync(DIR, { recursive: true });
  const jeu = await servir(figer(path.join(DIR, 'jeu'))), nav = await ouvrir(), erreurs = [];
  const p = await page(nav, `${jeu.url}?mute&level=${lieu}&at=${point}`, erreurs);
  await p.evaluate(() => {
    const g = window.__game, a = g.world.audio, oreille = () => g.world.player.pos;
    g.manual = true; window.__sons = []; window.__t = 0;
    const note = (genre, id, o) => { const e = oreille(); window.__sons.push({ genre, id, t: window.__t, dx: o?.x === undefined ? 0 : o.x - e.x, dy: o?.y === undefined ? 0 : o.y - e.y, gain: o?.gain ?? 1 }); };
    const boucles = window.__boucles = new Map();
    const { sfx, loop, music, hush } = a;
    a.sfx = (id, o) => { note('son', id, o); sfx.call(a, id, o); };
    a.loop = (k, id, o) => { if (o) boucles.set(k, { id, x: o.x, y: o.y, gain: o.gain ?? 1 }); else boucles.delete(k); loop.call(a, k, id, o); };
    // au changement de lieu, le monde coupe lui-même ses boucles, sans passer par ici : sans cela on « entendait » le lieu d'avant jusqu'à la fin
    const fond = g.world.deps.audio, coupe = fond.loop; fond.loop = (k, id, o) => { if (!o) boucles.delete(k); coupe.call(fond, k, id, o); };
    a.music = (id, f) => { if (id !== window.__musique) { window.__musique = id; note('musique', id); } music.call(a, id, f); };
    a.hush = (s, b) => { if (!!s !== window.__tu) { window.__tu = !!s; note('silence', s ? 'oui' : 'non'); } hush?.call(a, s, b); };
  });
  await p.mouse.move(480, 270);

  let coup = 0;
  /** avance de n images de jeu, en laissant le temps aux chargements */
  const avance = async n => {
    while (n > 0) {
      const k = Math.min(n, 10); n -= k;
      const charge = await p.evaluate(k => { for (let i = 0; i < k; i++) { window.__game.step(1); window.__t += 1 / 60; } return window.__game.phase === 'load'; }, k);
      if (charge) await p.waitForFunction(() => window.__game.phase !== 'load', null, { timeout: 60000 });
    }
  };
  async function jouer(texte) {
    const gestes = lire(texte), total = gestes.reduce((s, g) => s + g.images, 0), nom = `coup-${String(++coup).padStart(3, '0')}`;
    // de 3 à 6 vignettes, réparties sur toute la durée
    const n = Math.max(3, Math.min(6, Math.ceil(total / 45))), marques = Array.from({ length: n }, (_, i) => Math.round(total * (i + 1) / (n + 1))), vues = [];
    await p.evaluate(() => { window.__sons = []; window.__t = 0; });
    let fait = 0;
    const jusque = async nb => {
      let reste = nb;
      while (marques.length && marques[0] <= fait + reste) { const k = Math.max(0, marques[0] - fait); await avance(k); fait += k; reste -= k; marques.shift(); vues.push({ t: fait / 60, img: await p.evaluate(() => window.__game.shot(1)) }); }
      await avance(reste); fait += reste;
    };
    for (const g of gestes) {
      if (g.viser) await p.mouse.move(g.viser[0], g.viser[1], { steps: 4 });
      if (g.molette) { await p.mouse.wheel(0, g.molette * 120); await p.waitForTimeout(60); }
      for (const k of g.touches) await p.keyboard.down(k);
      if (g.bouton) await p.mouse.down({ button: g.bouton });
      await jusque(g.tenu);
      if (g.bouton) await p.mouse.up({ button: g.bouton });
      for (const k of [...g.touches].reverse()) await p.keyboard.up(k);
      await jusque(g.images - g.tenu);
    }
    const bande = await p.evaluate(async vues => {
      const c = document.createElement('canvas'), L = 480, H = 270; c.width = L * 2 + 4; c.height = Math.ceil(vues.length / 2) * (H + 18);
      const x = c.getContext('2d'); x.fillStyle = '#222'; x.fillRect(0, 0, c.width, c.height); x.font = '13px monospace';
      for (const [i, v] of vues.entries()) { const im = new Image(); im.src = v.img; await im.decode(); const px = (i % 2) * (L + 4), py = Math.floor(i / 2) * (H + 18); x.drawImage(im, px, py + 16); x.fillStyle = '#fff'; x.fillText(`${i + 1}  (${v.t.toFixed(1)} s)`, px + 4, py + 12); }
      return c.toDataURL('image/png');
    }, vues);
    const ecrire = (f, d) => { const c = path.join(DIR, f); fs.writeFileSync(c, Buffer.from(d.split(',')[1], 'base64')); return c; };
    const images = [ecrire(`${nom}-bande.png`, bande), ecrire(`${nom}-fin.png`, await p.evaluate(() => window.__game.shot(2)))];
    const { sons, boucles } = await p.evaluate(() => { const e = window.__game.world.player.pos; return { sons: window.__sons, boucles: [...window.__boucles.values()].map(b => ({ genre: 'boucle', id: b.id, t: 0, dx: b.x === undefined ? 0 : b.x - e.x, dy: b.y === undefined ? 0 : b.y - e.y, gain: b.gain })) }; });
    const r = { joue: `${(total / 60).toFixed(1)} s`, images: { pendant: images[0], maintenant: images[1] }, ...decrire(sons, boucles) };
    if (erreurs.length) { fs.appendFileSync(path.join(DIR, 'erreurs.txt'), `coup ${coup} (${texte}) :\n${erreurs.join('\n')}\n`); erreurs.length = 0; r.probleme = 'le jeu a eu une erreur pendant ce coup (notée à part)'; }
    fs.appendFileSync(path.join(DIR, 'coups.txt'), `${coup}\t${texte}\n`);
    return r;
  }

  // un coup à la fois
  let file = Promise.resolve();
  http.createServer((q, rep) => {
    let corps = ''; q.on('data', d => { corps += d; }); q.on('end', () => {
      file = file.then(async () => {
        try { const r = await jouer(corps); rep.writeHead(200); rep.end(JSON.stringify(r)); }
        catch (e) { if (!e.joueur) fs.appendFileSync(path.join(DIR, 'erreurs.txt'), e.stack + '\n'); rep.writeHead(400); rep.end(JSON.stringify({ erreur: e.joueur ? e.message : 'le coup n\'a pas pu être joué (noté à part)' })); }
      });
    });
  }).listen(Number(port), '127.0.0.1', () => console.log(`joueur prêt sur le port ${port}, processus ${process.pid}`));
  process.on('SIGTERM', () => { nav.close().finally(() => process.exit(0)); });
})().catch(e => { console.error(e); process.exit(1); });
