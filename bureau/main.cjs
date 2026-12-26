/** LE JEU EN PROGRAMME WINDOWS : une fenêtre, les fichiers du jeu, et rien d'autre. Aucun accès à internet. */
const { app, BrowserWindow, Menu, ipcMain, net, protocol } = require('electron');
const { existsSync, mkdirSync, readFileSync, writeFileSync } = require('node:fs');
const { join, normalize, sep } = require('node:path');
const { pathToFileURL } = require('node:url');

const JEU = join(__dirname, 'jeu'), ORIGINE = 'echoes://jeu';
protocol.registerSchemesAsPrivileged([{ scheme: 'echoes', privileges: { standard: true, secure: true, supportFetchAPI: true, stream: true, codeCache: true } }]);
app.commandLine.appendSwitch('force_high_performance_gpu');
app.commandLine.appendSwitch('autoplay-policy', 'no-user-gesture-required');
// sans carte graphique utilisable, le jeu tourne quand même, plus lentement
app.commandLine.appendSwitch('enable-unsafe-swiftshader');
// rien ne part sur internet, pas même les mises à jour et le dictionnaire du moteur
for (const c of ['disable-component-update', 'disable-background-networking', 'disable-domain-reliability', 'no-pings']) app.commandLine.appendSwitch(c);
Menu.setApplicationMenu(null);

const memo = () => join(app.getPath('userData'), 'fenetre.json');
const lire = () => { try { return { plein: true, ...JSON.parse(readFileSync(memo(), 'utf8')) }; } catch { return { plein: true }; } };
const garder = o => { try { mkdirSync(app.getPath('userData'), { recursive: true }); writeFileSync(memo(), JSON.stringify(o)); } catch { /* disque plein ou protégé */ } };

let fen = null;
function ouvrir() {
  const { plein } = lire();
  fen = new BrowserWindow({
    width: 1280, height: 720, minWidth: 640, minHeight: 360, useContentSize: true, fullscreen: plein, show: false,
    backgroundColor: '#07060f', title: 'Echoes of the Shadows', autoHideMenuBar: true,
    webPreferences: { preload: join(__dirname, 'preload.cjs'), sandbox: true, contextIsolation: true, nodeIntegration: false, devTools: false, spellcheck: false },
  });
  fen.once('ready-to-show', () => { fen.show(); fen.focus(); });
  const dire = () => { const p = fen.isFullScreen(); garder({ plein: p }); if (!fen.webContents.isDestroyed()) fen.webContents.send('plein', p); };
  fen.on('enter-full-screen', dire); fen.on('leave-full-screen', dire); fen.on('closed', () => { fen = null; });
  const w = fen.webContents;
  w.setWindowOpenHandler(() => ({ action: 'deny' })); w.on('will-navigate', e => e.preventDefault());
  w.on('before-input-event', (e, i) => { if (i.type === 'keyDown' && !i.isAutoRepeat && (i.key === 'F11' || (i.alt && i.key === 'Enter'))) { e.preventDefault(); fen.setFullScreen(!fen.isFullScreen()); } });
  let chutes = 0; w.on('render-process-gone', (_e, d) => { if (d.reason !== 'clean-exit' && chutes++ < 3) w.reload(); });
  w.session.setSpellCheckerEnabled(false); if (process.platform !== 'darwin') w.session.setSpellCheckerLanguages([]);
  w.session.webRequest.onBeforeRequest((d, ok) => ok({ cancel: !/^(echoes|data|blob|file|devtools):/.test(d.url) }));
  w.session.setPermissionRequestHandler((_w, p, ok) => ok(p === 'fullscreen' || p === 'pointerLock' || p === 'keyboardLock'));
  void w.loadURL(`${ORIGINE}/index.html`);
}

if (!app.requestSingleInstanceLock()) app.quit();
else {
  app.on('second-instance', () => { if (fen) { if (fen.isMinimized()) fen.restore(); fen.focus(); } });
  ipcMain.on('plein?', e => { e.returnValue = !!fen && fen.isFullScreen(); });
  ipcMain.handle('plein', (_e, on) => { fen?.setFullScreen(!!on); });
  app.on('window-all-closed', () => app.quit());
  app.whenReady().then(() => {
    const cale = `<script>${readFileSync(join(__dirname, 'plein.js'), 'utf8')}</script>`;
    protocol.handle('echoes', async q => {
      const f = normalize(join(JEU, decodeURIComponent(new URL(q.url).pathname)));
      if (!f.startsWith(JEU + sep) || !existsSync(f)) return new Response('', { status: 404 });
      if (f.endsWith('index.html')) return new Response(readFileSync(f, 'utf8').replace('<head>', `<head>${cale}`), { headers: { 'content-type': 'text/html; charset=utf-8' } });
      return net.fetch(pathToFileURL(f).toString());
    });
    ouvrir();
  });
}
