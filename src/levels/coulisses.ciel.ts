/** Les étoiles de la toile de nuit : des trous d'épingle dans la peinture. Le peintre en tire les points de lumière au sol, le niveau l'image de la toile. */
/** x depuis le milieu de la toile, z depuis le bas ; r : rayon du trou. */
export interface Etoile { x: number; z: number; r: number }
const semer = (): Etoile[] => {
  let g = 7331; const h = () => (g = (Math.imul(g, 1103515245) + 12345) >>> 0) / 4294967296, l: Etoile[] = [];
  // une figure au milieu, sept points : on la reverra
  for (const [x, z] of [[-26, 88], [-13, 96], [2, 92], [12, 80], [26, 78], [31, 63], [15, 60]] as const) l.push({ x, z, r: 1.15 });
  for (let k = 0; k < 900 && l.length < 62; k++) { const e = { x: Math.round((h() - .5) * 98), z: Math.round(30 + 84 * Math.sqrt(h())), r: h() < .2 ? .9 : .5 }; if (l.every(o => Math.hypot(o.x - e.x, o.z - e.z) > (o.r > 1 ? 7 : 4.5))) l.push(e); }
  return l;
};
export const ETOILES: readonly Etoile[] = semer();
