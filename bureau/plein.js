/* Le plein écran du jeu devient celui de la fenêtre : Échap reste au jeu, et le programme se rouvre comme on l'a laissé. */
(() => {
  const b = window.bureau; if (!b) return; let on = b.depart;
  const dit = v => { if (v === on) return; on = v; document.dispatchEvent(new Event('fullscreenchange')); };
  Object.defineProperty(document, 'fullscreenEnabled', { get: () => true });
  Object.defineProperty(document, 'fullscreenElement', { get: () => on ? document.documentElement : null });
  Element.prototype.requestFullscreen = () => b.plein(true).then(() => dit(true));
  Document.prototype.exitFullscreen = () => b.plein(false).then(() => dit(false));
  b.change(dit);
  try { const o = JSON.parse(localStorage.getItem('echoes.options') || '{}'); o.fullscreen = on; localStorage.setItem('echoes.options', JSON.stringify(o)); } catch { /* réglages abîmés : le jeu les refait */ }
  addEventListener('load', () => setTimeout(() => document.dispatchEvent(new Event('fullscreenchange')), 1500));
})();
