/**
 * LE PROGRAMME WINDOWS : `node bureau/exe.mjs <dossier du jeu construit> <electron-vX-win32-x64.zip> <dossier de sortie>`.
 * Moteur officiel d'Electron + les fichiers de `npm run web` + un installeur NSIS. Se fabrique sous Linux (il faut `makensis` et `unzip`).
 */
import { execFileSync } from 'node:child_process';
import { cpSync, mkdirSync, readdirSync, readFileSync, renameSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createPackage } from '@electron/asar';
import * as ResEdit from 'resedit';

const ici = dirname(fileURLToPath(import.meta.url)), [jeu, zip, sortie] = process.argv.slice(2).map(p => resolve(p));
if (!jeu || !zip || !sortie) throw new Error('usage : node bureau/exe.mjs <jeu> <electron.zip> <sortie>');
const { version, productName } = JSON.parse(readFileSync(join(ici, 'package.json'), 'utf8')), win = join(sortie, 'windows'), app = join(sortie, 'app'), exe = join(win, `${productName}.exe`), ico = join(ici, 'icone.ico');
rmSync(win, { recursive: true, force: true }); rmSync(app, { recursive: true, force: true }); mkdirSync(win, { recursive: true }); mkdirSync(app, { recursive: true });

execFileSync('unzip', ['-q', zip, '-d', win]); renameSync(join(win, 'electron.exe'), exe); rmSync(join(win, 'resources/default_app.asar'));
for (const f of readdirSync(join(win, 'locales'))) if (!/^(fr|en-US|en-GB)\.pak$/.test(f)) rmSync(join(win, 'locales', f));
for (const f of ['main.cjs', 'preload.cjs', 'plein.js']) cpSync(join(ici, f), join(app, f));
writeFileSync(join(app, 'package.json'), JSON.stringify({ name: 'echoes-of-the-shadows', productName, version, main: 'main.cjs' }));
cpSync(jeu, join(app, 'jeu'), { recursive: true }); await createPackage(app, join(win, 'resources/app.asar'));

// l'icône et le nom du jeu, à la place de ceux d'Electron
const pe = ResEdit.NtExecutable.from(readFileSync(exe), { ignoreCert: true }), res = ResEdit.NtExecutableResource.from(pe), LANG = { lang: 1033, codepage: 1200 };
const groupe = ResEdit.Resource.IconGroupEntry.fromEntries(res.entries)[0];
ResEdit.Resource.IconGroupEntry.replaceIconsForResource(res.entries, groupe.id, groupe.lang, ResEdit.Data.IconFile.from(readFileSync(ico)).icons.map(i => i.data));
const v = ResEdit.Resource.VersionInfo.fromEntries(res.entries)[0], n = version.split('.').map(Number);
v.setFileVersion(n[0], n[1], n[2], 0); v.setProductVersion(n[0], n[1], n[2], 0);
v.setStringValues(LANG, { ProductName: productName, FileDescription: productName, CompanyName: 'Tom et Théo', LegalCopyright: 'Tom et Théo', InternalName: productName, OriginalFilename: `${productName}.exe` });
v.outputToResourceEntries(res.entries); res.outputResource(pe); writeFileSync(exe, Buffer.from(pe.generate()));

const setup = join(sortie, 'Echoes-of-the-Shadows.exe');
execFileSync('makensis', ['-V2', '-INPUTCHARSET', 'UTF8', `-DSORTIE=${setup}`, `-DDOSSIER=${win}`, `-DICONE=${ico}`, `-DIMAGE=${join(ici, 'installeur.bmp')}`, `-DVERSION=${version}`, join(ici, 'installeur.nsi')], { stdio: 'inherit' });
console.log(`${setup} : ${(statSync(setup).size / 1e6).toFixed(0)} Mo`);
