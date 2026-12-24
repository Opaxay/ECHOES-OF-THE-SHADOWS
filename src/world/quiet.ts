import type { AudioEngine } from '../core/types';

/** Moteur sonore muet : la simulation tourne à l'identique sans haut-parleur (tests, navigateur sans WebAudio). `log` garde les sons joués. */
export function quietAudio(log?: string[]): AudioEngine {
  const no = () => {};
  return { unlock: async () => {}, music: id => { log?.push('music:' + id); }, tension: no, echo: no, sfx: id => { log?.push(id); }, loop: no, listener: no, volumes: no, update: no, hush: (s, back) => { log?.push(s ? `hush:${s.depth}` : `hush:-${back ?? ''}`); } };
}
