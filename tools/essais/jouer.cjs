#!/usr/bin/env node
/**
 * LE CLIENT du joueur neuf.  Mode d'emploi : node tools/essais/jouer.cjs <port> "<gestes>"   |   --aide
 */
const { AIDE } = require('./gestes.cjs');
const [port, ...reste] = process.argv.slice(2);
if (!port || port === '--aide' || !reste.length || reste[0] === '--aide') { console.log(`node tools/essais/jouer.cjs <port> "<gestes>"\n\n${AIDE}\n\nLa réponse : « pendant » (vignettes numérotées, dans l'ordre), « maintenant » (l'image en grand), et les sons entendus.`); process.exit(0); }
fetch(`http://127.0.0.1:${Number(port)}/`, { method: 'POST', body: reste.join(' ; ') }).then(async r => { const j = await r.json(); console.log(JSON.stringify(j, null, 1)); process.exit(r.ok ? 0 : 1); }, () => { console.error('pas de joueur sur ce port'); process.exit(1); });
