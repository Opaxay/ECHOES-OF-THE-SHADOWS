import { loadChars, lateChars } from '../../art/chars';
import { Buf } from '../gfx';
import { Parents } from './parents';
import { Nom } from './lettres';
import { Un } from './un';
import { Trois } from './trois';
import { Quatre } from './quatre';
import { Cinq } from './cinq';
import { Sept } from './sept';
import { Six } from './six';
import type { Passage } from './decor';
const c = document.createElement('canvas'); c.width = 480; c.height = 270; document.body.append(c); const ctx = c.getContext('2d')!;
const w = window as unknown as Record<string, unknown>;
w.pret = (async () => { const a = await loadChars(); await lateChars(); return a; })();
const FAIRE: Record<string, (s: { hero: never; veilleur: never; corbeau: never }) => Passage> = { un: s => new Un(s.hero, s.corbeau), deux: s => new Parents(s.hero), trois: s => new Trois(s.hero, s.veilleur), quatre: s => new Quatre(s.hero), cinq: s => new Cinq(s.hero), six: s => new Six(s.hero, s.corbeau), sept: s => new Sept(s.hero, s.corbeau) };
w.film = async (nom: string) => { const s = await (w.pret as Promise<never>), p = FAIRE[nom]!(s), b = new Buf(480, 270); w.p = p; w.b = b; w.pas = (n: number) => { for (let i = 0; i < n; i++) p.step(1 / 60); p.draw(b); ctx.putImageData(new ImageData(new Uint8ClampedArray(b.px.buffer.slice(0) as ArrayBuffer), 480, 270), 0, 0); return c.toDataURL('image/png'); }; return p.dur; };
/** n images brutes, collées, en base64 */
w.lot = (n: number) => { const p = w.p as Passage, b = w.b as Buf, out = new Uint8Array(480 * 270 * 4 * n); for (let i = 0; i < n; i++) { p.step(1 / 60); p.draw(b); out.set(new Uint8Array(b.px.buffer), i * 480 * 270 * 4); } let s = ''; for (let j = 0; j < out.length; j += 32768) s += String.fromCharCode(...out.subarray(j, j + 32768)); return btoa(s); };

/** un nom seul, pour juger ses lettres */
w.nom = (rang: string, mot: string, gris = false) => { const b = new Buf(480, 270), n = new Nom(rang, mot, gris, mot.length > 8 ? 9 : 11); b.clear(0xff3a2030); n.draw(b, 240, 120, 1, { x: 300, y: 20 }, 0); ctx.putImageData(new ImageData(new Uint8ClampedArray(b.px.buffer.slice(0) as ArrayBuffer), 480, 270), 0, 0); return [c.toDataURL('image/png'), n.w]; };
