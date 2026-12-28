/**
 * L'IMMOBILITÉ : 75 s sans rien toucher à l'entrée de chaque lieu, puis 75 s encore après une mort dans les lieux dangereux.
 * Mode d'emploi : node tools/essais/immobile.cjs [lieu ...]        (défaut : les 24 ; environ 3 min)
 * Signale : capture, mort, plantage, erreur de page, son en rafale, héros, lanterne ou objet qui bouge sans main.
 * La mort est provoquée par le chemin du jeu lui-même (`recommencer`, comme tests/mort.test.ts). Dernière image de
 * chaque passage : $ESSAIS_DOSSIER (défaut /tmp/work/controles)/immobile/
 */
const fs = require('node:fs'), path = require('node:path');
const { figer, servir, ouvrir, page } = require('./commun.cjs');
const DIR = path.join(process.env.ESSAIS_DOSSIER || '/tmp/work/controles', 'immobile');
const LIEUX = ['puits', 'lavoir', 'seuil', 'dehors', 'toits', 'cour', 'arche', 'dortoir', 'fonderie', 'lampes', 'coulisses', 'salle', 'dessous', 'grenier', 'atelier', 'porte', 'route', 'attelage', 'fenetre', 'murs', 'foyer', 'fond', 'frise', 'rond'];
const DANGER = ['lavoir', 'cour', 'dortoir', 'fonderie', 'lampes', 'grenier', 'route', 'attelage', 'fenetre', 'murs'];
// ce qu'on emporte en arrivant (comme tools/singe.ts) et ce que le vent balance de plein droit
const SAC = { lavoir: 'balle,chaise,manteau', seuil: 'seau,manteau,chaise,balle', dehors: 'manteau', arche: 'manteau,chaise', porte: 'grand_cerfvolant,bobine', salle: 'mannequin,cape_theatre,perche', dessous: 'mannequin' };
const VENT = ['grand_manteau', 'manteau_linge', 'poisson_tole', 'barque', 'tas_barque', 'lampe_fenetre', 'cage', 'grand_cerfvolant'];
const SECONDES = 75;

async function guette(p) {
  return p.evaluate(async ([S, VENT]) => {
    const g = window.__game, w0 = g.world, a = w0.audio, sons = [], dits = [], vus = new Set();
    let t = 0;
    const dis = (genre, detail) => { if (!vus.has(genre)) { vus.add(genre); dits.push(`${genre} (${t.toFixed(0)} s${detail ? ', ' + detail : ''})`); } };
    if (!a.__ecoute) { a.__ecoute = true; const f = a.sfx; a.sfx = (id, o) => { window.__ecoute?.(id); f.call(a, id, o); }; }
    window.__ecoute = id => { sons.push({ id, t }); const n = sons.filter(q => q.id === id && t - q.t < 5).length; if (n >= 10 && !/^(drip|watcher_step)$/.test(id)) dis(`son en rafale : ${id}`, `${n} fois en 5 s`); };
    const morts = () => g.world.reprise.salle?.morts ?? 0, lieu = () => g.world.level.id, depart = lieu(), m0 = morts();
    let repere = null, calme = 0, gele = 0;
    for (let i = 1; i <= S * 60; i++) {
      try { g.step(1); } catch (e) { dis('PLANTAGE', e.message); break; }
      t = i / 60;
      if (g.phase !== 'play') { await new Promise(r => setTimeout(r, 30)); if (g.ui.screen === 'end') { dis('le chapitre se termine seul'); break; } continue; }
      const w = g.world, h = w.player;
      if (lieu() !== depart) { dis('passe au lieu suivant sans qu\'on touche à rien', lieu()); break; }
      if (w.inSnuff || h.anim === 'snuffed') dis('CAPTURE');
      if (morts() > m0) dis('MORT');
      if (i % 30) continue;
      gele = h.frozen ? gele + .5 : 0; calme = h.frozen || w.inEcho || w.inSnuff ? 0 : calme + .5;
      // on laisse 3 s à l'entrée pour se mettre en place, puis rien ne doit plus bouger de lui-même
      if (calme < 3) { repere = null; continue; }
      const ici = { h: [h.pos.x, h.pos.y], l: w.lantern.carried ? null : [w.lantern.pos.x, w.lantern.pos.y, w.lantern.pos.z], o: new Map(w.objects.filter(o => !VENT.includes(o.model)).map(o => [o.uid, [o.pos.x, o.pos.y, o.pos.z, o.model]])) };
      if (!repere) { repere = ici; continue; }
      const loin = (x, y) => Math.hypot(x[0] - y[0], x[1] - y[1], (x[2] ?? 0) - (y[2] ?? 0)) > .5;
      if (loin(ici.h, repere.h)) dis('le héros bouge seul', `${repere.h.map(Math.round)} vers ${ici.h.map(Math.round)}`);
      if (ici.l && repere.l && loin(ici.l, repere.l)) dis('la lanterne bouge seule', `${repere.l.map(Math.round)} vers ${ici.l.map(Math.round)}`);
      for (const [u, o] of ici.o) { const q = repere.o.get(u); if (q && loin(o, q)) dis(`objet qui bouge seul : ${o[3]}`, `${q.slice(0, 3).map(Math.round)} vers ${o.slice(0, 3).map(Math.round)}`); }
      repere = ici;
    }
    window.__ecoute = null;
    const compte = {}; for (const s of sons) compte[s.id] = (compte[s.id] ?? 0) + 1;
    return { dits, gele, sons: sons.length, premiers: Object.entries(compte).sort((a, b) => b[1] - a[1]).slice(0, 3).map(([k, n]) => `${k}×${n}`).join(' '), image: g.shot(2) };
  }, [SECONDES, VENT]);
}

(async () => {
  const lieux = process.argv.slice(2).length ? process.argv.slice(2) : LIEUX;
  fs.mkdirSync(DIR, { recursive: true });
  const jeu = await servir(figer(path.join(DIR, 'jeu'))), nav = await ouvrir();
  let signales = 0;
  const rendre = (nom, r, erreurs) => {
    fs.writeFileSync(path.join(DIR, `${nom}.png`), Buffer.from(r.image.split(',')[1], 'base64'));
    const l = [...r.dits, ...erreurs.map(e => `erreur de page : ${e.slice(0, 200)}`)]; if (r.gele >= 60) l.push(`héros sans main depuis ${r.gele.toFixed(0)} s à la fin`);
    signales += l.length ? 1 : 0; erreurs.length = 0;
    console.log(`${nom.padEnd(16)} ${l.length ? l.join(' ; ') : 'rien à signaler'}   [${r.sons} sons${r.premiers ? ' : ' + r.premiers : ''}]`);
  };
  for (const lieu of lieux) {
    const erreurs = []; let p;
    try {
      p = await page(nav, `${jeu.url}?mute&level=${lieu}&at=start${SAC[lieu] ? '&bag=' + SAC[lieu] : ''}`, erreurs);
      await p.evaluate(() => { window.__game.manual = true; });
      rendre(lieu, await guette(p), erreurs);
      if (DANGER.includes(lieu)) { await p.evaluate(() => { const g = window.__game; g.world.recommencer(); for (let i = 0; i < 900 && (i < 240 || g.world.inSnuff); i++) g.step(1); }); rendre(`${lieu}+mort`, await guette(p), erreurs); }
    } catch (e) { signales++; console.log(`${lieu.padEnd(16)} PLANTAGE de l'essai : ${e.message.split('\n')[0]} ${erreurs.join(' ').slice(0, 200)}`); }
    await p?.close();
  }
  console.log(`\n${signales} passage(s) avec quelque chose à signaler. Images : ${DIR}`);
  await nav.close(); jeu.serveur.close();
})().catch(e => { console.error(e); process.exit(1); });
