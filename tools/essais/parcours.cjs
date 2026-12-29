/**
 * LE PARCOURS : chaque chapitre joué d'un bout à l'autre dans le vrai jeu construit, avec les vraies entrées, depuis le vrai menu.
 * Mode d'emploi : node tools/essais/parcours.cjs [chapitres] [douce|dure] [--reprise] [--suite] [--lieu=<id>]     (ex : « 1 2 » ; défaut : tous)
 *   --reprise    à chaque point enregistré, la page est fermée en plein jeu puis rouverte par « Continuer » : on compare le lieu, le point et le sac
 *   --suite      une seule partie, d'un chapitre au suivant par les vrais passages ; après le dernier, le générique jusqu'à l'accueil
 *   --lieu=<id>  un seul lieu depuis son début, sac vide ou --sac=a,b : pour voir vite où le robot se trompe
 *   --bavard     une ligne par reprise
 * Une ligne par chapitre et par voie : fini ou non, morts, erreurs de page, durée de jeu, où ça bloque, et si les choix voulus ont bien été faits.
 * Un blocage accuse d'abord le robot : le vérifier avec le joueur neuf avant d'accuser le jeu. Détail : $ESSAIS_DOSSIER (défaut /tmp/work/controles)/parcours/
 */
const fs = require('node:fs'), path = require('node:path');
const { figer, servir, ouvrir, page, assembler } = require('./commun.cjs');
const DIR = path.join(process.env.ESSAIS_DOSSIER || '/tmp/work/controles', 'parcours');
const ROMAIN = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII'];

(async () => {
  const args = process.argv.slice(2), voies = args.filter(a => a === 'douce' || a === 'dure'), nums = args.filter(a => /^[1-7]$/.test(a)).map(a => a - 1), a = n => args.includes('--' + n), vaut = n => args.find(q => q.startsWith(`--${n}=`))?.split('=')[1];
  const chapitres = nums.length ? nums : [0, 1, 2, 3, 4, 5, 6], lieu = vaut('lieu'); fs.mkdirSync(DIR, { recursive: true });
  const code = await assembler('parcours.page.ts'), copie = path.join(DIR, 'jeu'), jeu = await servir(process.env.DEJA && fs.existsSync(copie) ? copie : figer(copie), 0, { '/parcours.js': code }), nav = await ouvrir();
  const pret = async p => { await p.waitForFunction(() => window.__game?.ready, null, { timeout: 120000 }); await p.evaluate(() => { window.__game.manual = true; }); await p.addScriptTag({ url: '/parcours.js' }); await p.keyboard.press('ArrowRight'); /* le premier geste, sans lequel l'accueil reste noir */ };
  const ouvre = async (erreurs, loin) => { const p = await page(nav, `${jeu.url}?mute`, erreurs); if (loin) { await p.evaluate(() => { localStorage.setItem('echoes.chapitres', '6'); }); await p.reload(); } await pret(p); return p; };

  /** Du point où l'on est à la fin du chapitre ; avec --reprise, autant de fois qu'il faut. */
  async function joue(p, voie, nom, erreurs) {
    const q = { images: 0, morts: 0, lieux: [], trace: [], coupes: [], ecarts: [] }, deja = a('reprise') ? [] : null; let r;
    for (;;) {
      r = await p.evaluate(([v, d]) => window.__parcours.jouer(v, d), [voie, deja]); q.images += r.images; q.morts += r.morts; q.lieux.push(...r.lieux); q.trace.push(...r.trace); if (!r.coupe) break;
      const { cle, ecrite, avant } = r.coupe, t0 = Date.now(); deja.push(cle); await p.reload(); await pret(p); const e = await p.evaluate(() => window.__parcours.menu('continuer')); if (e) { r.bloque = `reprise à ${cle} : ${e}`; break; }
      await p.evaluate(() => window.__game.step(20)); const apres = await p.evaluate(() => window.__parcours.ou()), ici = apres.lieu === ecrite.level && apres.point === ecrite.checkpoint; q.coupes.push({ cle, avant, apres }); if (a('bavard')) console.log(`      ${cle} : quitté à ${Math.round(q.images / 60)} s de jeu, rouvert en ${((Date.now() - t0) / 1000).toFixed(1)} s`);
      const reste = [...apres.sac, ...apres.tout], perdu = [...avant.sac, ...avant.choses].filter(i => { const k = reste.indexOf(i); if (k >= 0) reste.splice(k, 1); return k < 0; }), sac = [...ecrite.bag].sort().join() !== apres.sac.join();
      if (!ici) q.ecarts.push(`${cle} rouvre ${apres.lieu}/${apres.point}`); if (sac) q.ecarts.push(`${cle} : sac écrit [${ecrite.bag}], rendu [${apres.sac}]`); if (perdu.length) q.ecarts.push(`${cle} : plus là [${perdu}]`); if (avant.grace !== apres.grace || avant.livre > apres.livre) q.ecarts.push(`${cle} : grâce ${avant.grace} → ${apres.grace}, livre ${avant.livre} → ${apres.livre}`);
    }
    const s = Math.round(q.images / 60), d = { ...r, ...q, erreurs: [...erreurs] };
    console.log(`${nom.padEnd(4)}${voie.padEnd(6)}${r.fini ? 'FINI     ' : 'PAS FINI '} morts ${q.morts}, erreurs de page ${erreurs.length}, ${Math.floor(s / 60)} min ${s % 60} s de jeu${deja ? `, ${q.coupes.length} reprises` : ''}${r.bloque ? `, bloque : ${r.bloque}` : ''}${r.fini && r.autres.length && !lieu ? `, CHOIX NON FAITS : ${r.autres}` : ''}`);
    for (const e of q.ecarts) console.log(`      écart ${e}`);
    fs.writeFileSync(path.join(DIR, `${nom}-${voie}.json`), JSON.stringify(d, null, 1)); if (!r.fini) fs.writeFileSync(path.join(DIR, `${nom}-${voie}.png`), Buffer.from((await p.evaluate(() => window.__game.shot(2))).split(',')[1], 'base64'));
    return r.fini;
  }
  const garde = async (nom, voie, erreurs, f) => { let p; try { p = await f(); } catch (e) { console.log(`${nom.padEnd(4)}${voie.padEnd(6)}PLANTAGE de l'essai : ${e.message.split('\n').slice(0, 3).join(' | ')} ${erreurs.join(' ').slice(0, 200)}`); } await p?.close(); };
  /** Après le dernier chapitre : le générique, puis l'accueil. */
  const finir = async (p, erreurs) => { const g = await p.evaluate(() => window.__parcours.generique()); console.log(`    générique : ${g ? `va au bout (${g.secondes} s), retour à l'accueil` : 'NE FINIT PAS'}, erreurs de page ${erreurs.length}`); };

  for (const voie of voies.length ? voies : ['douce', 'dure']) {
    if (a('suite')) await garde('tout', voie, [], async () => {
      const erreurs = [], p = await ouvre(erreurs, chapitres[0] > 0); let e = await p.evaluate(n => window.__parcours.menu(n || 'nouvelle'), chapitres[0]);
      for (let n = chapitres[0]; n < 7 && !e; n++) { if (!await joue(p, voie, ROMAIN[n], erreurs)) return p; if (n < 6) e = await p.evaluate(() => window.__parcours.passage()); else await finir(p, erreurs); } if (e) console.log(`    ${e}`); return p;
    });
    else for (const n of lieu ? [0] : chapitres) { const erreurs = []; await garde(ROMAIN[n], voie, erreurs, async () => {
      const p = await ouvre(erreurs, !lieu); const e = lieu ? await p.evaluate(d => window.__parcours.charge(d), { level: lieu, checkpoint: vaut('point'), bag: vaut('sac')?.split(','), flags: JSON.parse(vaut('reperes') ?? '{}'), n: 6 }) : await p.evaluate(n => window.__parcours.menu(n), n);
      if (e) { console.log(`${ROMAIN[n].padEnd(4)}${voie.padEnd(6)}${e}`); return p; } if (await joue(p, voie, lieu ?? ROMAIN[n], erreurs) && n === 6) await finir(p, erreurs); return p;
    }); }
  }
  await nav.close(); jeu.serveur.close();
})().catch(e => { console.error(e); process.exit(1); });
