/** ESSAI SUR UN VRAI WINDOWS : `node bureau/essai.mjs <dossier de l'installeur>`. Installe, lance, joue un instant, relance, désinstalle. */
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readdirSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { _electron } from 'playwright-core';

const dossier = resolve(process.argv[2]), setup = join(dossier, readdirSync(dossier).find(f => f.endsWith('.exe')));
const pose = join(process.env.LOCALAPPDATA, 'Programs', 'Echoes of the Shadows'), exe = join(pose, 'Echoes of the Shadows.exe'), parties = join(process.env.APPDATA, 'Echoes of the Shadows');
const dire = (quoi, ok, plus = '') => { console.log(ok ? 'ok   ' : 'ÉCHEC', quoi, plus); if (!ok) process.exitCode = 1; };
const attendre = async (f, s) => { for (let i = 0; i < s * 2 && !f(); i++) await new Promise(r => setTimeout(r, 500)); return f(); };
mkdirSync('photos', { recursive: true });

execFileSync(setup, ['/S'], { stdio: 'inherit' }); dire('installation', await attendre(() => existsSync(join(pose, 'Desinstaller.exe')) && existsSync(exe), 60), pose);

const ouvre = async () => {
  const app = await _electron.launch({ executablePath: exe, timeout: 90000 }), p = await app.firstWindow(), err = [];
  p.on('pageerror', e => err.push(e.message)); p.on('console', m => m.type() === 'error' && err.push(m.text()));
  await p.waitForFunction(() => window.__game, null, { timeout: 90000 }); await p.evaluate(() => window.__game.whenReady()); await p.waitForTimeout(4000);
  return { app, p, err };
};
const cles = p => p.evaluate(() => Object.keys(localStorage).sort());
let { app, p, err } = await ouvre();
const f = await app.evaluate(({ BrowserWindow, app }) => ({ titre: BrowserWindow.getAllWindows()[0].getTitle(), plein: BrowserWindow.getAllWindows()[0].isFullScreen(), version: app.getVersion() }));
dire('fenêtre', f.titre === 'Echoes of the Shadows' && f.plein, JSON.stringify(f));
dire('dessin', await p.evaluate(() => !!document.createElement('canvas').getContext('webgl2')));
await p.screenshot({ path: 'photos/accueil.png' });
// personne n'a touché à rien : la musique doit déjà jouer. Une machine sans sortie audio ne peut pas le dire
const son = await p.evaluate(async () => ({ ...window.__game.son, sortie: (await navigator.mediaDevices.enumerateDevices()).some(d => d.kind === 'audiooutput') })); dire('son au lancement', !son.sortie || (son.ouvert && son.musique > 0), JSON.stringify(son));
// la fin de l'arrivée attend qu'on sonne ; sans carte graphique, elle dure plus longtemps
await p.waitForTimeout(6000); await p.keyboard.press('Space'); await p.waitForTimeout(4000); await p.keyboard.press('Enter'); await p.waitForTimeout(15000); await p.screenshot({ path: 'photos/debut.png' });
await p.evaluate(async () => { await window.__game.load('lavoir', 'start'); await window.__game.wait(2); }); await p.waitForTimeout(2000);
await p.screenshot({ path: 'photos/lieu.png' }); const avant = await cles(p); dire('partie gardée', avant.includes('echoes.partie'), avant.join(' ')); dire('aucune erreur', !err.length, err.join(' | ')); await app.close();

({ app, p, err } = await ouvre()); const apres = await cles(p); dire('partie retrouvée après fermeture', apres.includes('echoes.partie'), apres.join(' '));
await p.screenshot({ path: 'photos/relance.png' }); dire('aucune erreur à la relance', !err.length, err.join(' | ')); await app.close();

execFileSync(join(pose, 'Desinstaller.exe'), ['/S']); dire('désinstallation', await attendre(() => !existsSync(exe), 60)); dire('les parties restent', existsSync(parties), parties);
